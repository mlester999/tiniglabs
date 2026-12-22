import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type {
  AppConfig,
  GpuDevice,
  HardwareCheckItem,
  HardwareHealth,
  PerformanceTier,
  SystemPerformanceProfile,
} from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// dist/core -> package root is two levels up
export const PACKAGE_ROOT = path.resolve(__dirname, "..", "..");

export function getDataDir(): string {
  const dir = process.env.TINIG_HOME || process.env.VOXDIRECTOR_HOME
    ? path.resolve(process.env.TINIG_HOME || process.env.VOXDIRECTOR_HOME || "")
    : path.join(os.homedir(), ".tinig");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getConfigPath(): string {
  return path.join(getDataDir(), "config.json");
}

export function getBuiltinVoicesDir(): string {
  return path.join(PACKAGE_ROOT, "voices", "builtin");
}

export function getCustomVoicesDir(): string {
  const dir = path.join(getDataDir(), "voices", "custom");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getOutputsDir(cfg?: AppConfig): string {
  const dir = cfg?.outputDir || path.join(getDataDir(), "outputs");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getHistoryPath(): string {
  const dir = path.join(getDataDir(), "history");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "renders.json");
}

export function getTemplatesPath(): string {
  return path.join(PACKAGE_ROOT, "templates", "presets.json");
}

function fileExists(p: string | undefined): boolean {
  if (!p) return false;
  try {
    return fs.existsSync(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function candidateRuntimeRoots(): string[] {
  const roots: string[] = [];
  if (process.env.TINIGLABS_RUNTIME) roots.push(path.resolve(process.env.TINIGLABS_RUNTIME));
  if (process.env.TINIG_RUNTIME) roots.push(path.resolve(process.env.TINIG_RUNTIME));
  if (process.env.VOXDIRECTOR_RUNTIME) roots.push(path.resolve(process.env.VOXDIRECTOR_RUNTIME));
  roots.push(path.join(getDataDir(), "runtime"));
  roots.push(getDataDir());
  roots.push(path.join(os.homedir(), ".tiniglabs", "runtime"));
  roots.push(path.join(os.homedir(), ".tinig", "runtime"));
  // Optional sibling voxcpm2-vulkan folder (reuses existing local download if present)
  roots.push(path.resolve(PACKAGE_ROOT, "..", "voxcpm2-vulkan"));
  return [...new Set(roots)];
}

export function autoDetectPaths(): { llamaTtsPath: string; modelPath: string; mmprojPath: string } {
  const exeName = process.platform === "win32" ? "llama-tts.exe" : "llama-tts";
  const roots = candidateRuntimeRoots();

  let llamaTtsPath =
    process.env.TINIGLABS_LLAMA_TTS ||
    process.env.TINIG_LLAMA_TTS ||
    process.env.VOXDIRECTOR_LLAMA_TTS ||
    "";
  let modelPath =
    process.env.TINIGLABS_MODEL ||
    process.env.TINIG_MODEL ||
    process.env.VOXDIRECTOR_MODEL ||
    "";
  let mmprojPath =
    process.env.TINIGLABS_MMPROJ ||
    process.env.TINIG_MMPROJ ||
    process.env.VOXDIRECTOR_MMPROJ ||
    "";

  if (!fileExists(llamaTtsPath)) {
    for (const r of roots) {
      for (const rel of [path.join("bin", exeName), exeName]) {
        const candidate = path.join(r, rel);
        if (fileExists(candidate)) {
          llamaTtsPath = candidate;
          break;
        }
      }
      if (fileExists(llamaTtsPath)) break;
    }
  }

  if (!fileExists(llamaTtsPath)) {
    // Try PATH
    try {
      const cmd = process.platform === "win32" ? "where" : "which";
      const found = execFileSync(cmd, [exeName], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
        .split(/\r?\n/)[0]
        ?.trim();
      if (found && fileExists(found)) llamaTtsPath = found;
    } catch {
      // ignore
    }
  }

  const modelCandidates = [
    "VoxCPM2-Q8_0.gguf",
    "VoxCPM2-Q6_K.gguf",
    "VoxCPM2-Q5_K_M.gguf",
    "VoxCPM2-Q4_K_M.gguf",
    "VoxCPM2-F16.gguf",
    "VoxCPM2-BF16.gguf",
  ];
  const mmprojCandidates = ["mmproj-VoxCPM2-BF16.gguf", "mmproj-VoxCPM2-F16.gguf"];

  if (!fileExists(modelPath)) {
    for (const r of roots) {
      for (const dir of [path.join(r, "models"), r]) {
        for (const f of modelCandidates) {
          const c = path.join(dir, f);
          if (fileExists(c)) {
            modelPath = c;
            break;
          }
        }
        if (fileExists(modelPath)) break;
      }
      if (fileExists(modelPath)) break;
    }
  }

  if (!fileExists(mmprojPath)) {
    for (const r of roots) {
      for (const dir of [path.join(r, "models"), r]) {
        for (const f of mmprojCandidates) {
          const c = path.join(dir, f);
          if (fileExists(c)) {
            mmprojPath = c;
            break;
          }
        }
        if (fileExists(mmprojPath)) break;
      }
      if (fileExists(mmprojPath)) break;
    }
  }

  return { llamaTtsPath, modelPath, mmprojPath };
}

export function detectGpuDevices(llamaTtsPath: string): GpuDevice[] {
  if (!fileExists(llamaTtsPath)) return [];
  try {
    const out = execFileSync(llamaTtsPath, ["--list-devices"], {
      encoding: "utf8",
      timeout: 8000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return parseDeviceList(out);
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string };
    const combined = `${e.stdout || ""}\n${e.stderr || ""}`;
    return parseDeviceList(combined);
  }
}

function parseDeviceList(output: string): GpuDevice[] {
  const devices: GpuDevice[] = [];
  const lines = output.split(/\r?\n/);
  // Example: "  Vulkan0: AMD Radeon(TM) Graphics (4096 MiB, 3900 MiB free)"
  // Example: "  Vulkan1: AMD Radeon RX 6700S (8176 MiB, 7500 MiB free)"
  const re = /^\s*(?:Vulkan|CUDA|Metal|ROCm)(\d+)\s*:\s*(.+?)(?:\s*\((\d+)\s*MiB(?:,\s*(\d+)\s*MiB\s*free)?\))?\s*$/i;
  for (const line of lines) {
    const m = line.match(re);
    if (!m) continue;
    const index = m[1];
    const name = m[2].trim();
    const total = m[3] ? Number(m[3]) : undefined;
    const free = m[4] ? Number(m[4]) : undefined;
    const lower = name.toLowerCase();
    const isIntegrated =
      lower.includes("radeon(tm) graphics") ||
      lower.includes("uhd graphics") ||
      lower.includes("iris") ||
      lower.includes("microsoft basic");
    devices.push({
      index,
      name,
      vramTotalMb: total,
      vramFreeMb: free,
      isDiscrete: !isIntegrated,
    });
  }
  return devices;
}

export function pickBestVkDevice(devices: GpuDevice[]): string {
  if (devices.length === 0) return "cpu";
  const discrete = devices.filter((d) => d.isDiscrete);
  if (discrete.length > 0) {
    discrete.sort((a, b) => (b.vramTotalMb || 0) - (a.vramTotalMb || 0));
    return discrete[0].index;
  }
  return devices[0].index;
}

export function loadConfig(): AppConfig {
  const detected = autoDetectPaths();
  let saved: Partial<AppConfig> = {};
  const cfgPath = getConfigPath();
  if (fileExists(cfgPath)) {
    try {
      saved = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as Partial<AppConfig>;
    } catch {
      saved = {};
    }
  }

  const llamaTtsPath = fileExists(saved.llamaTtsPath) ? saved.llamaTtsPath! : detected.llamaTtsPath;
  const modelPath = fileExists(saved.modelPath) ? saved.modelPath! : detected.modelPath;
  const mmprojPath = fileExists(saved.mmprojPath) ? saved.mmprojPath! : detected.mmprojPath;

  let vkDevice = process.env.TINIG_VK_DEVICE || process.env.VOXDIRECTOR_VK_DEVICE || saved.vkDevice || "";
  if (!vkDevice) {
    const devs = detectGpuDevices(llamaTtsPath);
    vkDevice = pickBestVkDevice(devs);
  }

  return {
    llamaTtsPath,
    modelPath,
    mmprojPath,
    vkDevice,
    outputDir: saved.outputDir || path.join(getDataDir(), "outputs"),
    defaultVoice: saved.defaultVoice || "jomar",
    defaultMastering: saved.defaultMastering || "story_warm",
    defaultPauseSec: typeof saved.defaultPauseSec === "number" ? saved.defaultPauseSec : 0.45,
    defaultSeed: typeof saved.defaultSeed === "number" ? saved.defaultSeed : 42,
    defaultTemp: typeof saved.defaultTemp === "number" ? saved.defaultTemp : 1.0,
    port: typeof saved.port === "number" ? saved.port : 4800,
    measuredFps: typeof saved.measuredFps === "number" ? saved.measuredFps : undefined,
  };
}

export function saveConfig(partial: Partial<AppConfig>): AppConfig {
  const current = loadConfig();
  const next: AppConfig = { ...current, ...partial };
  fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
  fs.writeFileSync(getConfigPath(), JSON.stringify(next, null, 2), "utf8");
  return next;
}

export function checkFfmpeg(): { found: boolean; version: string; hasDeesser: boolean } {
  try {
    const verOut = execFileSync("ffmpeg", ["-version"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const firstLine = verOut.split(/\r?\n/)[0]?.trim() || "ffmpeg";
    let hasDeesser = false;
    try {
      const filt = execFileSync("ffmpeg", ["-hide_banner", "-h", "filter=deesser"], {
        encoding: "utf8",
        timeout: 5000,
        stdio: ["ignore", "pipe", "pipe"],
      });
      hasDeesser = filt.toLowerCase().includes("deesser");
    } catch {
      hasDeesser = false;
    }
    return { found: true, version: firstLine, hasDeesser };
  } catch {
    return { found: false, version: "", hasDeesser: false };
  }
}

export function computePerformanceProfile(params: {
  cfg: AppConfig;
  devices: GpuDevice[];
  llamaFound: boolean;
  modelFound: boolean;
  mmprojFound: boolean;
  ffmpegFound: boolean;
}): SystemPerformanceProfile {
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || "Unknown CPU";
  const cpuCores = cpus.length || 4;
  const ramTotalGb = Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10;
  const ramFreeGb = Math.round((os.freemem() / (1024 ** 3)) * 10) / 10;

  const isCpuMode = params.cfg.vkDevice === "cpu" || params.devices.length === 0;
  const activeGpu = isCpuMode
    ? undefined
    : params.devices.find((d) => d.index === params.cfg.vkDevice) || params.devices[0];

  const accelerator: "gpu" | "igpu" | "cpu" = !activeGpu
    ? "cpu"
    : activeGpu.isDiscrete
      ? "gpu"
      : "igpu";

  const vramTotalMb = activeGpu?.vramTotalMb;
  const vramFreeMb = activeGpu?.vramFreeMb;

  // Estimate frames/sec (VoxCPM2 generates ~6.25 frames per 1.0s of 48 kHz audio)
  let estFps: number;
  if (accelerator === "gpu") {
    const vramGb = (vramTotalMb || 8192) / 1024;
    estFps = vramGb >= 12 ? 3.8 : vramGb >= 7 ? 2.2 : 1.5;
  } else if (accelerator === "igpu") {
    estFps = 0.95;
  } else {
    estFps = cpuCores >= 16 ? 0.35 : cpuCores >= 8 ? 0.24 : 0.14;
  }

  const calibrated = Boolean(params.cfg.measuredFps && params.cfg.measuredFps > 0.05);
  if (calibrated && params.cfg.measuredFps) {
    estFps = Math.round(params.cfg.measuredFps * 100) / 100;
  }

  // Include ~15% prompt eval + vocoder + FFmpeg overhead
  const estRtf = Math.round((6.25 / Math.max(0.08, estFps)) * 1.18 * 10) / 10;

  // Score (0-100) across Accelerator (50), VRAM/RAM (25), CPU (10), Runtime readiness (15)
  let score = 0;
  if (accelerator === "gpu") {
    score += (vramTotalMb || 6144) >= 7500 ? 50 : (vramTotalMb || 0) >= 5500 ? 44 : 36;
  } else if (accelerator === "igpu") {
    score += 30;
  } else {
    score += cpuCores >= 12 ? 20 : cpuCores >= 8 ? 15 : 10;
  }

  if (ramTotalGb >= 16) score += 25;
  else if (ramTotalGb >= 12) score += 19;
  else if (ramTotalGb >= 8) score += 12;
  else score += 4;

  score += cpuCores >= 12 ? 10 : cpuCores >= 8 ? 8 : cpuCores >= 4 ? 5 : 2;

  const runtimeReady = params.llamaFound && params.modelFound && params.mmprojFound && params.ffmpegFound;
  if (runtimeReady) score += 15;
  else if (params.llamaFound || params.modelFound) score += 6;

  score = Math.min(100, Math.max(0, Math.round(score)));

  let tier: PerformanceTier;
  let tierLabel: string;
  let headline: string;
  const compatible = ramTotalGb >= 8 && (accelerator !== "cpu" || cpuCores >= 4);

  if (!compatible) {
    tier = "incompatible";
    tierLabel = "Limited Hardware";
    headline = "At least 8 GB RAM (or a 6 GB+ GPU) is recommended for smooth VoxCPM2 rendering.";
  } else if (accelerator === "gpu" && score >= 78) {
    tier = "fast";
    tierLabel = "Fast · Studio GPU";
    headline = `Great match. ${activeGpu?.name} handles 48 kHz Director Mode reels smoothly.`;
  } else if (accelerator === "gpu" || accelerator === "igpu") {
    tier = "decent";
    tierLabel = "Decent · GPU / iGPU";
    headline = `Compatible. ${activeGpu?.name} renders cleanly; switch to a discrete GPU if available for 2–3× speed.`;
  } else {
    tier = "slow";
    tierLabel = "Decent / Slow · CPU Only";
    headline = `Compatible on ${cpuCores}-thread CPU. Renders a 15s clip in about ${Math.round(15 * estRtf)}s.`;
  }

  const checks: HardwareCheckItem[] = [
    {
      id: "accelerator",
      label: accelerator === "cpu" ? "CPU Execution Mode" : "GPU Accelerator",
      status: accelerator === "gpu" ? "great" : accelerator === "igpu" ? "ok" : "warn",
      detail: activeGpu
        ? `${activeGpu.name} (Vulkan ${activeGpu.index})`
        : `${cpuModel} (CPU fallback)`,
      percent: accelerator === "gpu" ? 95 : accelerator === "igpu" ? 62 : 34,
    },
    {
      id: "vram",
      label: accelerator === "cpu" ? "Unified Memory Pool" : "GPU VRAM Headroom",
      status:
        accelerator === "cpu"
          ? ramTotalGb >= 16
            ? "ok"
            : "warn"
          : (vramFreeMb || vramTotalMb || 0) >= 5500
            ? "great"
            : (vramTotalMb || 0) >= 4000
              ? "ok"
              : "warn",
      detail: activeGpu?.vramTotalMb
        ? `${vramFreeMb ?? "?"} / ${vramTotalMb} MiB free (3.5 GB needed)`
        : `${ramFreeGb} / ${ramTotalGb} GB system RAM free`,
      percent: activeGpu?.vramTotalMb
        ? Math.min(100, Math.round(((vramFreeMb ?? vramTotalMb ?? 0) / 8192) * 100))
        : Math.min(100, Math.round((ramTotalGb / 24) * 100)),
    },
    {
      id: "ram",
      label: "System RAM",
      status: ramTotalGb >= 16 ? "great" : ramTotalGb >= 12 ? "ok" : ramTotalGb >= 8 ? "warn" : "fail",
      detail: `${ramTotalGb} GB installed (${ramFreeGb} GB available)`,
      percent: Math.min(100, Math.round((ramTotalGb / 24) * 100)),
    },
    {
      id: "cpu",
      label: "CPU Threads",
      status: cpuCores >= 12 ? "great" : cpuCores >= 8 ? "ok" : "warn",
      detail: `${cpuCores} logical cores · ${cpuModel.replace(/\s+/g, " ").trim()}`,
      percent: Math.min(100, Math.round((cpuCores / 16) * 100)),
    },
    {
      id: "runtime",
      label: "VoxCPM2 + FFmpeg Stack",
      status: runtimeReady ? "great" : "fail",
      detail: runtimeReady
        ? "48 kHz Q8_0 GGUF + BF16 mmproj + De-Esser ready"
        : "Missing voice engine, model weights, or FFmpeg (run `node bin/tiniglabs.js setup`)",
      percent: runtimeReady ? 100 : 20,
    },
  ];

  const estSecFor = (audioSec: number) => Math.max(6, Math.round(audioSec * estRtf));

  return {
    compatible,
    tier,
    tierLabel,
    headline,
    score,
    accelerator,
    acceleratorName: activeGpu ? activeGpu.name : `${cpuModel} (CPU)`,
    cpuModel,
    cpuCores,
    ramTotalGb,
    ramFreeGb,
    vramTotalMb,
    vramFreeMb,
    estRtf,
    estFps,
    calibrated,
    estimates: {
      reel15sSec: estSecFor(15),
      reel45sSec: estSecFor(45),
      video3mSec: estSecFor(180),
    },
    checks,
  };
}

export function getHardwareHealth(): HardwareHealth {
  const cfg = loadConfig();
  const llamaFound = fileExists(cfg.llamaTtsPath);
  const modelFound = fileExists(cfg.modelPath);
  const mmprojFound = fileExists(cfg.mmprojPath);
  const ffmpeg = checkFfmpeg();
  const devices = llamaFound ? detectGpuDevices(cfg.llamaTtsPath) : [];

  const sizeMb = (p: string, ok: boolean) =>
    ok ? Math.round((fs.statSync(p).size / (1024 * 1024)) * 10) / 10 : 0;

  const performance = computePerformanceProfile({
    cfg,
    devices,
    llamaFound,
    modelFound,
    mmprojFound,
    ffmpegFound: ffmpeg.found,
  });

  return {
    ready: llamaFound && modelFound && mmprojFound && ffmpeg.found,
    llamaTts: { found: llamaFound, path: cfg.llamaTtsPath },
    model: { found: modelFound, path: cfg.modelPath, sizeMb: sizeMb(cfg.modelPath, modelFound) },
    mmproj: { found: mmprojFound, path: cfg.mmprojPath, sizeMb: sizeMb(cfg.mmprojPath, mmprojFound) },
    ffmpeg,
    devices,
    activeVkDevice: cfg.vkDevice,
    dataDir: getDataDir(),
    outputDir: getOutputsDir(cfg),
    performance,
  };
}
