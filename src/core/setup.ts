import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import {
  autoDetectPaths,
  detectGpuDevices,
  getDataDir,
  pickBestVkDevice,
  saveConfig,
} from "./config.js";
import type { SetupProgressEvent, SetupStage } from "./types.js";

const HF_BASE = "https://huggingface.co/ggml-org/VoxCPM2-GGUF/resolve/main";
const MODEL_FILE = "VoxCPM2-Q8_0.gguf";
const MMPROJ_FILE = "mmproj-VoxCPM2-BF16.gguf";

function assertTrustedDownloadUrl(rawUrl: string): void {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:") {
    throw new Error(`Refusing non-HTTPS download URL: ${rawUrl}`);
  }
  const trusted =
    (parsed.hostname === "github.com" && parsed.pathname.startsWith("/ggml-org/llama.cpp/")) ||
    parsed.hostname === "objects.githubusercontent.com" ||
    parsed.hostname === "release-assets.githubusercontent.com" ||
    (parsed.hostname === "huggingface.co" && parsed.pathname.startsWith("/ggml-org/VoxCPM2-GGUF/"));
  if (!trusted) {
    throw new Error(`Refusing untrusted download origin: ${parsed.hostname}`);
  }
}

async function downloadFile(
  url: string,
  dest: string,
  options: {
    onLog?: (msg: string) => void;
    onChunk?: (info: { downloadedMb: number; totalMb?: number; frac?: number }) => void;
    signal?: AbortSignal;
  } = {},
): Promise<void> {
  assertTrustedDownloadUrl(url);
  if (options.signal?.aborted) throw new Error("Setup cancelled by user");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  const res = await fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": "TinigLabs-Setup/1.1" },
    signal: options.signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`Download failed (${res.status}) for ${url}`);
  }
  const total = Number(res.headers.get("content-length") || 0);
  const totalMb = total > 0 ? Math.round((total / (1024 * 1024)) * 10) / 10 : undefined;
  let received = 0;
  let lastLog = 0;
  let lastChunkEmit = 0;
  const reader = res.body.getReader();
  const out = fs.createWriteStream(tmp);
  const readable = new Readable({
    async read() {
      try {
        if (options.signal?.aborted) {
          await reader.cancel().catch(() => {});
          this.destroy(new Error("Setup cancelled by user"));
          return;
        }
        const { done, value } = await reader.read();
        if (done) {
          this.push(null);
          return;
        }
        received += value.byteLength;
        const now = Date.now();
        const downloadedMb = Math.round((received / (1024 * 1024)) * 10) / 10;
        const frac = total > 0 ? Math.min(1, received / total) : undefined;
        if (options.onChunk && now - lastChunkEmit > 350) {
          lastChunkEmit = now;
          options.onChunk({ downloadedMb, totalMb, frac });
        }
        if (options.onLog && now - lastLog > 1500) {
          lastLog = now;
          const totStr = totalMb ? ` / ${totalMb.toFixed(1)} MB` : " MB";
          const pct = frac !== undefined ? ` (${Math.round(frac * 100)}%)` : "";
          options.onLog(`Downloading ${path.basename(dest)}: ${downloadedMb.toFixed(1)}${totStr}${pct}`);
        }
        this.push(Buffer.from(value));
      } catch (err) {
        this.destroy(err instanceof Error ? err : new Error(String(err)));
      }
    },
  });
  try {
    await pipeline(readable, out);
    options.onChunk?.({
      downloadedMb: totalMb ?? Math.round((received / (1024 * 1024)) * 10) / 10,
      totalMb,
      frac: 1,
    });
    fs.renameSync(tmp, dest);
  } catch (err) {
    try {
      out.destroy();
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // ignore
    }
    throw err;
  }
}

export interface GithubReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface GithubRelease {
  tag_name?: string;
  draft?: boolean;
  assets?: GithubReleaseAsset[];
}

export function selectLlamaCppAsset(
  assets: GithubReleaseAsset[],
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): GithubReleaseAsset | undefined {
  let patterns: RegExp[];
  if (platform === "win32") {
    patterns =
      arch === "arm64"
        ? [/bin-win-vulkan-arm64\.zip$/i, /bin-win-cpu-arm64\.zip$/i, /bin-win-vulkan-x64\.zip$/i]
        : [/bin-win-vulkan-x64\.zip$/i, /bin-win-cpu-x64\.zip$/i];
  } else if (platform === "darwin") {
    patterns =
      arch === "x64"
        ? [/bin-macos-x64\.tar\.gz$/i, /bin-macos-x64\.zip$/i]
        : [/bin-macos-arm64\.tar\.gz$/i, /bin-macos-arm64\.zip$/i, /bin-macos-x64\.tar\.gz$/i];
  } else {
    patterns =
      arch === "arm64"
        ? [/bin-ubuntu-vulkan-arm64\.(tar\.gz|zip)$/i, /bin-ubuntu-arm64\.(tar\.gz|zip)$/i]
        : [/bin-ubuntu-vulkan-x64\.(tar\.gz|zip)$/i, /bin-ubuntu-x64\.(tar\.gz|zip)$/i];
  }

  for (const pat of patterns) {
    const found = assets.find((a) => pat.test(a.name));
    if (found) return found;
  }
  return undefined;
}

export async function resolveLlamaCppAsset(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
  signal?: AbortSignal,
): Promise<GithubReleaseAsset> {
  // Query recent releases rather than /releases/latest because non-binary tag releases (e.g. v1.2.0) have 0 assets
  const res = await fetch("https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=15", {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "TinigLabs-Setup/1.1",
    },
    signal: signal ?? AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Failed to fetch llama.cpp release metadata (${res.status})`);
  const releases = (await res.json()) as GithubRelease[];

  for (const rel of releases) {
    if (rel.draft || !Array.isArray(rel.assets) || rel.assets.length === 0) continue;
    const found = selectLlamaCppAsset(rel.assets, platform, arch);
    if (found) return found;
  }
  throw new Error(`No compatible llama.cpp prebuilt archive found for ${platform}/${arch}`);
}

export async function runSetup(options: {
  force?: boolean;
  onLog?: (msg: string) => void;
  onProgress?: (ev: Omit<SetupProgressEvent, "jobId">) => void;
  signal?: AbortSignal;
} = {}): Promise<{ llamaTtsPath: string; modelPath: string; mmprojPath: string; vkDevice: string }> {
  const log = options.onLog || ((m: string) => console.error(m));
  const report = (
    stage: SetupStage,
    stepIndex: number,
    percent: number,
    message: string,
    extra: Partial<Omit<SetupProgressEvent, "jobId" | "stage" | "stepIndex" | "stepTotal" | "percent" | "message">> = {},
  ) => {
    options.onProgress?.({
      stage,
      stepIndex,
      stepTotal: 4,
      percent: Math.min(100, Math.max(0, Math.round(percent))),
      message,
      ...extra,
    });
  };

  const detected = autoDetectPaths();

  let llamaTtsPath = detected.llamaTtsPath;
  let modelPath = detected.modelPath;
  let mmprojPath = detected.mmprojPath;

  const runtimeDir = path.join(getDataDir(), "runtime");
  const binDir = path.join(runtimeDir, "bin");
  const modelsDir = path.join(runtimeDir, "models");
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(modelsDir, { recursive: true });

  // Step 1: Voice Engine (0 -> 15%)
  if (!llamaTtsPath || options.force) {
    report("engine", 1, 2, "Checking latest official llama.cpp voice engine...");
    log("Fetching latest official ggml-org/llama.cpp release...");
    const asset = await resolveLlamaCppAsset(process.platform, process.arch, options.signal);
    const safeArchiveName = path.basename(asset.name).replace(/[^a-zA-Z0-9._-]/g, "_");
    const archivePath = path.join(runtimeDir, safeArchiveName);
    await downloadFile(asset.browser_download_url, archivePath, {
      onLog: log,
      signal: options.signal,
      onChunk: ({ downloadedMb, totalMb, frac }) => {
        const pct = 3 + (frac ?? 0.5) * 9;
        report("engine", 1, pct, `Downloading voice engine (${safeArchiveName})...`, {
          fileName: safeArchiveName,
          downloadedMb,
          totalMb,
        });
      },
    });
    report("extracting", 1, 13, `Extracting ${safeArchiveName}...`, { fileName: safeArchiveName });
    log(`Extracting ${safeArchiveName}...`);
    if (archivePath.endsWith(".zip")) {
      if (process.platform === "win32") {
        execFileSync(
          "powershell",
          [
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Expand-Archive -LiteralPath $env:TINIG_ZIP_SRC -DestinationPath $env:TINIG_ZIP_DST -Force",
          ],
          {
            stdio: "inherit",
            env: {
              ...process.env,
              TINIG_ZIP_SRC: archivePath,
              TINIG_ZIP_DST: binDir,
            },
          },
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
    report("engine", 1, 15, "Voice engine installed.");
  } else {
    log(`Using existing llama-tts: ${llamaTtsPath}`);
    report("engine", 1, 15, "Voice engine already installed.");
  }

  // Step 2: VoxCPM2 Model Weights (15 -> 55%)
  if (!modelPath || options.force) {
    const dest = path.join(modelsDir, MODEL_FILE);
    report("model", 2, 16, `Downloading Filipino AI voice model (${MODEL_FILE})...`, {
      fileName: MODEL_FILE,
    });
    await downloadFile(`${HF_BASE}/${MODEL_FILE}`, dest, {
      onLog: log,
      signal: options.signal,
      onChunk: ({ downloadedMb, totalMb, frac }) => {
        const pct = 16 + (frac ?? 0.5) * 39;
        report("model", 2, pct, `Downloading VoxCPM2 AI voice model...`, {
          fileName: MODEL_FILE,
          downloadedMb,
          totalMb,
        });
      },
    });
    modelPath = dest;
  } else {
    log(`Using existing VoxCPM2 model: ${modelPath}`);
    report("model", 2, 55, "VoxCPM2 AI voice model already installed.");
  }

  // Step 3: Studio HD Audio Codec mmproj (55 -> 95%)
  if (!mmprojPath || options.force) {
    const dest = path.join(modelsDir, MMPROJ_FILE);
    report("mmproj", 3, 56, `Downloading Studio HD audio codec (${MMPROJ_FILE})...`, {
      fileName: MMPROJ_FILE,
    });
    await downloadFile(`${HF_BASE}/${MMPROJ_FILE}`, dest, {
      onLog: log,
      signal: options.signal,
      onChunk: ({ downloadedMb, totalMb, frac }) => {
        const pct = 56 + (frac ?? 0.5) * 39;
        report("mmproj", 3, pct, `Downloading Studio HD audio codec...`, {
          fileName: MMPROJ_FILE,
          downloadedMb,
          totalMb,
        });
      },
    });
    mmprojPath = dest;
  } else {
    log(`Using existing VoxCPM2 mmproj: ${mmprojPath}`);
    report("mmproj", 3, 95, "Studio HD audio codec already installed.");
  }

  // Step 4: Detect GPU / CPU and Save Config (95 -> 100%)
  report("configuring", 4, 97, "Detecting GPU and configuring TinigLabs...");
  const devices = detectGpuDevices(llamaTtsPath);
  const vkDevice = pickBestVkDevice(devices);
  saveConfig({ llamaTtsPath, modelPath, mmprojPath, vkDevice });
  log(
    `Configured ${vkDevice === "cpu" ? "CPU Mode" : `Vulkan device ${vkDevice}`}${devices.length ? ` (${devices.find((d) => d.index === vkDevice)?.name || ""})` : ""}.`,
  );
  report("completed", 4, 100, "TinigLabs voice engine and models are ready!");
  return { llamaTtsPath, modelPath, mmprojPath, vkDevice };
}

export interface ActiveSetupJob {
  id: string;
  emitter: EventEmitter;
  lastEvent: SetupProgressEvent;
  cancel: () => void;
  promise: Promise<{ llamaTtsPath: string; modelPath: string; mmprojPath: string; vkDevice: string }>;
}

let currentSetupJob: ActiveSetupJob | null = null;
const setupJobMap = new Map<string, ActiveSetupJob>();

export function getActiveSetupJob(jobId?: string): ActiveSetupJob | undefined {
  if (jobId) return setupJobMap.get(jobId);
  return currentSetupJob ?? undefined;
}

export function cancelSetupJob(jobId?: string): boolean {
  const job = jobId ? setupJobMap.get(jobId) : currentSetupJob;
  if (!job) return false;
  if (["completed", "failed", "cancelled"].includes(job.lastEvent.stage)) return false;
  job.cancel();
  return true;
}

export function startSetupJob(options: { force?: boolean } = {}): ActiveSetupJob {
  if (
    currentSetupJob &&
    !["completed", "failed", "cancelled"].includes(currentSetupJob.lastEvent.stage)
  ) {
    return currentSetupJob;
  }

  const jobId = `setup_${crypto.randomBytes(5).toString("hex")}`;
  const emitter = new EventEmitter();
  const ac = new AbortController();

  const initial: SetupProgressEvent = {
    jobId,
    stage: "engine",
    stepIndex: 1,
    stepTotal: 4,
    percent: 1,
    message: "Preparing local setup download...",
  };

  const job: ActiveSetupJob = {
    id: jobId,
    emitter,
    lastEvent: initial,
    cancel: () => ac.abort(),
    promise: Promise.resolve({ llamaTtsPath: "", modelPath: "", mmprojPath: "", vkDevice: "cpu" }),
  };

  currentSetupJob = job;
  setupJobMap.set(jobId, job);

  const emit = (ev: SetupProgressEvent) => {
    job.lastEvent = ev;
    emitter.emit("progress", ev);
  };

  const promise = (async () => {
    try {
      const res = await runSetup({
        force: options.force,
        signal: ac.signal,
        onLog: () => {},
        onProgress: (ev) => emit({ ...ev, jobId }),
      });
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const cancelled = ac.signal.aborted || /abort|cancel/i.test(msg);
      emit({
        jobId,
        stage: cancelled ? "cancelled" : "failed",
        stepIndex: job.lastEvent.stepIndex,
        stepTotal: 4,
        percent: job.lastEvent.percent,
        message: cancelled ? "Download cancelled." : `Setup failed: ${msg}`,
        error: cancelled ? "Setup cancelled by user" : msg,
      });
      throw err;
    } finally {
      setTimeout(() => {
        setupJobMap.delete(jobId);
        if (currentSetupJob?.id === jobId) currentSetupJob = null;
      }, 10 * 60 * 1000).unref();
    }
  })();

  promise.catch(() => {});
  job.promise = promise;
  return job;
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
