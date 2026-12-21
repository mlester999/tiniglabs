import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { autoDetectPaths, detectGpuDevices, getDataDir, pickBestVkDevice, saveConfig } from "./config.js";

const HF_BASE = "https://huggingface.co/ggml-org/VoxCPM2-GGUF/resolve/main";
const MODEL_FILE = "VoxCPM2-Q8_0.gguf";
const MMPROJ_FILE = "mmproj-VoxCPM2-BF16.gguf";

async function downloadFile(url: string, dest: string, onProgress?: (msg: string) => void): Promise<void> {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(`Download failed (${res.status}) for ${url}`);
  }
  const total = Number(res.headers.get("content-length") || 0);
  let received = 0;
  let lastLog = 0;
  const reader = res.body.getReader();
  const out = fs.createWriteStream(tmp);
  const readable = new Readable({
    async read() {
      const { done, value } = await reader.read();
      if (done) {
        this.push(null);
        return;
      }
      received += value.byteLength;
      const now = Date.now();
      if (onProgress && now - lastLog > 1500) {
        lastLog = now;
        const mb = (received / (1024 * 1024)).toFixed(1);
        const totMb = total ? ` / ${(total / (1024 * 1024)).toFixed(1)} MB` : " MB";
        const pct = total ? ` (${Math.round((received / total) * 100)}%)` : "";
        onProgress(`Downloading ${path.basename(dest)}: ${mb}${totMb}${pct}`);
      }
      this.push(Buffer.from(value));
    },
  });
  await pipeline(readable, out);
  fs.renameSync(tmp, dest);
}

interface GithubReleaseAsset {
  name: string;
  browser_download_url: string;
}

async function resolveLlamaCppAsset(): Promise<GithubReleaseAsset> {
  const res = await fetch("https://api.github.com/repos/ggml-org/llama.cpp/releases/latest", {
    headers: { "User-Agent": "VoxDirector-Setup" },
  });
  if (!res.ok) throw new Error(`Failed to fetch llama.cpp release metadata (${res.status})`);
  const rel = (await res.json()) as { assets?: GithubReleaseAsset[] };
  const assets = rel.assets || [];

  const patterns: RegExp[] =
    process.platform === "win32"
      ? [/bin-win-vulkan-x64\.zip$/i, /bin-win-cpu-x64\.zip$/i]
      : process.platform === "darwin"
        ? [/bin-macos-arm64\.tar\.gz$/i, /bin-macos-arm64\.zip$/i, /bin-macos-x64\.tar\.gz$/i]
        : [/bin-ubuntu-vulkan-x64\.(tar\.gz|zip)$/i, /bin-ubuntu-x64\.(tar\.gz|zip)$/i];

  for (const pat of patterns) {
    const found = assets.find((a) => pat.test(a.name));
    if (found) return found;
  }
  throw new Error(`No compatible llama.cpp prebuilt archive found for ${process.platform}/${process.arch}`);
}

export async function runSetup(options: {
  force?: boolean;
  onLog?: (msg: string) => void;
} = {}): Promise<{ llamaTtsPath: string; modelPath: string; mmprojPath: string; vkDevice: string }> {
  const log = options.onLog || ((m: string) => console.error(m));
  const detected = autoDetectPaths();

  let llamaTtsPath = detected.llamaTtsPath;
  let modelPath = detected.modelPath;
  let mmprojPath = detected.mmprojPath;

  const runtimeDir = path.join(getDataDir(), "runtime");
  const binDir = path.join(runtimeDir, "bin");
  const modelsDir = path.join(runtimeDir, "models");
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(modelsDir, { recursive: true });

  if (!llamaTtsPath || options.force) {
    log("Fetching latest official ggml-org/llama.cpp release...");
    const asset = await resolveLlamaCppAsset();
    const archivePath = path.join(runtimeDir, asset.name);
    await downloadFile(asset.browser_download_url, archivePath, log);
    log(`Extracting ${asset.name}...`);
    if (archivePath.endsWith(".zip")) {
      if (process.platform === "win32") {
        execFileSync(
          "powershell",
          ["-NoProfile", "-Command", `Expand-Archive -Path '${archivePath}' -DestinationPath '${binDir}' -Force`],
          { stdio: "inherit" },
        );
      } else {
        execFileSync("unzip", ["-o", archivePath, "-d", binDir], { stdio: "inherit" });
      }
    } else {
      execFileSync("tar", ["-xzf", archivePath, "-C", binDir], { stdio: "inherit" });
    }
    try {
      fs.unlinkSync(archivePath);
    } catch {
      // ignore
    }
    const exeName = process.platform === "win32" ? "llama-tts.exe" : "llama-tts";
    const found = findFileRecursive(binDir, exeName);
    if (!found) throw new Error(`Extracted archive did not contain ${exeName}`);
    llamaTtsPath = found;
    log(`Installed llama-tts at ${llamaTtsPath}`);
  } else {
    log(`Using existing llama-tts: ${llamaTtsPath}`);
  }

  if (!modelPath || options.force) {
    const dest = path.join(modelsDir, MODEL_FILE);
    await downloadFile(`${HF_BASE}/${MODEL_FILE}`, dest, log);
    modelPath = dest;
  } else {
    log(`Using existing VoxCPM2 model: ${modelPath}`);
  }

  if (!mmprojPath || options.force) {
    const dest = path.join(modelsDir, MMPROJ_FILE);
    await downloadFile(`${HF_BASE}/${MMPROJ_FILE}`, dest, log);
    mmprojPath = dest;
  } else {
    log(`Using existing VoxCPM2 mmproj: ${mmprojPath}`);
  }

  const devices = detectGpuDevices(llamaTtsPath);
  const vkDevice = pickBestVkDevice(devices);
  saveConfig({ llamaTtsPath, modelPath, mmprojPath, vkDevice });
  log(`Configured Vulkan device ${vkDevice}${devices.length ? ` (${devices.find((d) => d.index === vkDevice)?.name || ""})` : ""}.`);
  return { llamaTtsPath, modelPath, mmprojPath, vkDevice };
}

function findFileRecursive(dir: string, targetName: string): string | null {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase() === targetName.toLowerCase()) return full;
    if (entry.isDirectory()) {
      const sub = findFileRecursive(full, targetName);
      if (sub) return sub;
    }
  }
  return null;
}
