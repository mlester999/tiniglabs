import fs from "node:fs";
import path from "node:path";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import type { MasteringPresetId, MasteringSettings, OutputFormat } from "./types.js";

const execFileAsync = promisify(execFile);

export const MASTERING_PRESETS: Record<MasteringPresetId, MasteringSettings> = {
  broadcast_warm: {
    preset: "broadcast_warm",
    enabled: true,
    highpassHz: 85,
    warmthHz: 135,
    warmthDb: -0.4,
    antiMudDb: -3.2,
    presenceDb: 1.8,
    deessIntensity: 0.2,
    deessAmount: 0.3,
    sibilanceCutDb: -2.4,
    airDb: 2.8,
    compRatio: 2.2,
    lufs: -15,
  },
  story_warm: {
    preset: "story_warm",
    enabled: true,
    highpassHz: 80,
    warmthHz: 145,
    warmthDb: 0.4,
    antiMudDb: -3.0,
    presenceDb: 3.4,
    deessIntensity: 0.16,
    deessAmount: 0.25,
    sibilanceCutDb: -1.6,
    airDb: 4.5,
    compRatio: 2.2,
    lufs: -15,
  },
  kwela_crisp: {
    preset: "kwela_crisp",
    enabled: true,
    highpassHz: 85,
    warmthHz: 155,
    warmthDb: 0.5,
    antiMudDb: -3.2,
    presenceDb: 3.8,
    deessIntensity: 0.16,
    deessAmount: 0.25,
    sibilanceCutDb: -1.6,
    airDb: 4.8,
    compRatio: 2.3,
    lufs: -15,
  },
  deep_bass: {
    preset: "deep_bass",
    enabled: true,
    highpassHz: 90,
    warmthHz: 150,
    warmthDb: -2.0,
    antiMudDb: -4.0,
    presenceDb: 3.6,
    deessIntensity: 0.2,
    deessAmount: 0.3,
    sibilanceCutDb: -2.4,
    airDb: 4.2,
    compRatio: 2.2,
    lufs: -15,
  },
  female_smooth: {
    preset: "female_smooth",
    enabled: true,
    highpassHz: 95,
    warmthHz: 185,
    warmthDb: 0.4,
    antiMudDb: -2.8,
    presenceDb: 2.0,
    deessIntensity: 0.22,
    deessAmount: 0.32,
    sibilanceCutDb: -2.2,
    airDb: 3.0,
    compRatio: 2.2,
    lufs: -15,
  },
  raw: {
    preset: "raw",
    enabled: false,
    highpassHz: 20,
    warmthHz: 120,
    warmthDb: 0,
    antiMudDb: 0,
    presenceDb: 0,
    deessIntensity: 0,
    deessAmount: 0,
    sibilanceCutDb: 0,
    airDb: 0,
    compRatio: 1,
    lufs: -15,
  },
};

export function resolveMasteringSettings(
  input?: Partial<MasteringSettings> & { preset?: MasteringPresetId },
  fallbackPreset: MasteringPresetId = "story_warm",
): MasteringSettings {
  const presetId: MasteringPresetId =
    input?.preset && input.preset in MASTERING_PRESETS ? input.preset : fallbackPreset;
  const base = MASTERING_PRESETS[presetId];
  return {
    ...base,
    ...input,
    preset: presetId,
    enabled: input?.enabled !== undefined ? input.enabled : base.enabled,
  };
}

export function buildPreLoudnessFilter(s: MasteringSettings): string | null {
  if (!s.enabled || s.preset === "raw") return null;
  const filters: string[] = [];

  // Steep 4th-order Butterworth sub-rumble filter (clears low boom without thinning chest voice)
  if (s.highpassHz > 20) {
    const hp = Math.round(s.highpassHz);
    filters.push(`highpass=f=${hp}:poles=2`, `highpass=f=${hp}:poles=2`);
  }
  // Controlled low-body warmth or mud trim
  if (Math.abs(s.warmthDb) >= 0.1) {
    filters.push(`equalizer=f=${Math.round(s.warmthHz)}:t=q:w=1.0:g=${s.warmthDb.toFixed(1)}`);
  }
  // Studio booth de-box / anti-kulob filter (300 Hz cardboard-box resonance)
  if (Math.abs(s.antiMudDb) >= 0.1) {
    filters.push(`equalizer=f=300:t=q:w=1.05:g=${s.antiMudDb.toFixed(1)}`);
  }
  // Close-mic Neumann studio condenser presence (3.25 kHz forward clarity)
  if (Math.abs(s.presenceDb) >= 0.1) {
    filters.push(`equalizer=f=3250:t=q:w=0.9:g=${s.presenceDb.toFixed(1)}`);
  }
  // High-targeted surgical de-esser (f=0.72 catches shrill edge ONLY; zero lispy "bulol" S)
  if (s.deessIntensity > 0.02) {
    const i = Math.min(1, Math.max(0, s.deessIntensity)).toFixed(2);
    const m = Math.min(1, Math.max(0, s.deessAmount || 0.28)).toFixed(2);
    filters.push(`deesser=i=${i}:m=${m}:f=0.72:s=o`);
  }
  // Narrow surgical sibilance polish at 7.3 kHz (leaves 4.5-6.5 kHz crisp S consonants intact)
  if (Math.abs(s.sibilanceCutDb) >= 0.1) {
    filters.push(`equalizer=f=7300:t=q:w=2.2:g=${s.sibilanceCutDb.toFixed(1)}`);
  }
  // Silky studio condenser air sheen above 12 kHz (open, expensive vocal-booth quality)
  if (Math.abs(s.airDb) >= 0.1) {
    filters.push(`highshelf=f=12000:g=${s.airDb.toFixed(1)}`);
  }
  // Smooth LA-2A-style optical compression + transparent true-peak studio limiter
  if (s.compRatio > 1.05) {
    filters.push(
      `acompressor=threshold=-20dB:ratio=${s.compRatio.toFixed(1)}:attack=12:release=110:makeup=2.0`,
    );
  }
  filters.push("alimiter=limit=0.93:attack=3:release=40");
  return filters.join(",");
}

export function buildMasteringFilter(s: MasteringSettings): string | null {
  const pre = buildPreLoudnessFilter(s);
  if (!pre) return null;
  return `${pre},loudnorm=I=${Math.round(s.lufs)}:TP=-1.2:LRA=9`;
}

export async function trimAndFadeBeat(inputWav: string, outputWav: string): Promise<void> {
  await execFileAsync("ffmpeg", [
    "-loglevel", "error", "-y",
    "-i", inputWav,
    "-af",
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04," +
      "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05," +
      "areverse,afade=t=in:d=0.015",
    "-ar", "48000", "-ac", "1",
    outputWav,
  ]);
}

export async function generateSilence(durationSec: number, outputWav: string): Promise<void> {
  await execFileAsync("ffmpeg", [
    "-loglevel", "error", "-y",
    "-f", "lavfi",
    "-i", "anullsrc=r=48000:cl=mono",
    "-t", durationSec.toFixed(3),
    outputWav,
  ]);
}

export async function concatWavs(wavFiles: string[], outputWav: string, tempDir: string): Promise<void> {
  const listPath = path.join(tempDir, `concat_${Date.now()}.txt`);
  const content = wavFiles.map((f) => `file '${f.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n");
  fs.writeFileSync(listPath, content, "utf8");
  await execFileAsync("ffmpeg", [
    "-loglevel", "error", "-y",
    "-f", "concat", "-safe", "0",
    "-i", listPath,
    "-c", "copy",
    outputWav,
  ]);
}

export async function applyMastering(
  inputWav: string,
  outputPath: string,
  settings: MasteringSettings,
  format: OutputFormat = "wav",
): Promise<void> {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const preFilter = buildPreLoudnessFilter(settings);
  let finalFilter = buildMasteringFilter(settings);

  // Two-pass linear loudnorm prevents single-pass dynamic pumping & high-frequency dulling
  if (preFilter) {
    const targetI = Math.round(settings.lufs);
    try {
      const { stderr } = await execFileAsync("ffmpeg", [
        "-hide_banner", "-y",
        "-i", inputWav,
        "-af", `${preFilter},loudnorm=I=${targetI}:TP=-1.2:LRA=9:print_format=json`,
        "-f", "null", "-",
      ]);
      const jsonMatch = stderr.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
      if (jsonMatch) {
        const m = JSON.parse(jsonMatch[0]) as {
          input_i?: string;
          input_tp?: string;
          input_lra?: string;
          input_thresh?: string;
          target_offset?: string;
        };
        if (m.input_i && m.input_tp && m.input_lra && m.input_thresh && m.target_offset && m.input_i !== "-inf") {
          finalFilter =
            `${preFilter},loudnorm=I=${targetI}:TP=-1.2:LRA=9:linear=true` +
            `:measured_I=${m.input_i}:measured_TP=${m.input_tp}` +
            `:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}` +
            `:offset=${m.target_offset}`;
        }
      }
    } catch {
      // Fallback cleanly to single-pass filter if measurement fails
    }
  }

  const args = ["-loglevel", "error", "-y", "-i", inputWav];
  if (finalFilter) args.push("-af", finalFilter);
  args.push("-ar", "48000", "-ac", "1");
  if (format === "mp3") {
    args.push("-codec:a", "libmp3lame", "-b:a", "320k");
  }
  args.push(outputPath);
  await execFileAsync("ffmpeg", args);
}

export async function convertToReferenceWav(inputPath: string, outputWav: string): Promise<void> {
  fs.mkdirSync(path.dirname(outputWav), { recursive: true });
  await execFileAsync("ffmpeg", [
    "-loglevel", "error", "-y",
    "-i", inputPath,
    "-t", "30",
    "-ar", "48000", "-ac", "1",
    outputWav,
  ]);
}

export function probeAudio(filePath: string): {
  durationSec: number;
  sampleRate: number;
  sizeBytes: number;
} {
  const sizeBytes = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
  try {
    const out = execFileSync(
      "ffprobe",
      [
        "-v", "error",
        "-show_entries", "format=duration:stream=sample_rate",
        "-of", "json",
        filePath,
      ],
      { encoding: "utf8", timeout: 5000 },
    );
    const parsed = JSON.parse(out) as {
      format?: { duration?: string };
      streams?: Array<{ sample_rate?: string }>;
    };
    return {
      durationSec: Math.round(Number(parsed.format?.duration || 0) * 100) / 100,
      sampleRate: Number(parsed.streams?.[0]?.sample_rate || 48000),
      sizeBytes,
    };
  } catch {
    return { durationSec: 0, sampleRate: 48000, sizeBytes };
  }
}

export async function computeWaveformPeaks(filePath: string, bars = 120): Promise<number[]> {
  try {
    const { stdout } = await execFileAsync(
      "ffmpeg",
      [
        "-loglevel", "error",
        "-i", filePath,
        "-ac", "1",
        "-ar", "4000",
        "-f", "s16le",
        "pipe:1",
      ],
      { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 },
    );
    const buf = stdout as unknown as Buffer;
    const sampleCount = Math.floor(buf.length / 2);
    if (sampleCount === 0) return Array(bars).fill(0.08);
    const step = Math.max(1, Math.floor(sampleCount / bars));
    const peaks: number[] = [];
    let maxVal = 0.001;
    for (let b = 0; b < bars; b++) {
      const start = b * step;
      const end = Math.min(sampleCount, start + step);
      let peak = 0;
      for (let i = start; i < end; i++) {
        const val = Math.abs(buf.readInt16LE(i * 2)) / 32768;
        if (val > peak) peak = val;
      }
      if (peak > maxVal) maxVal = peak;
      peaks.push(peak);
    }
    return peaks.map((p) => Math.max(0.05, Math.round((p / maxVal) * 100) / 100));
  } catch {
    return Array(bars).fill(0.15);
  }
}
