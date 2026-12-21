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
    highpassHz: 65,
    warmthHz: 120,
    warmthDb: 3.2,
    antiMudDb: -1.5,
    presenceDb: 0,
    deessIntensity: 0.55,
    deessAmount: 0.6,
    sibilanceCutDb: -4.5,
    airDb: -3.0,
    compRatio: 2.4,
    lufs: -16,
  },
  story_warm: {
    preset: "story_warm",
    enabled: true,
    highpassHz: 75,
    warmthHz: 145,
    warmthDb: 2.2,
    antiMudDb: -1.4,
    presenceDb: 0,
    deessIntensity: 0.55,
    deessAmount: 0.6,
    sibilanceCutDb: -4.5,
    airDb: -3.0,
    compRatio: 2.3,
    lufs: -16,
  },
  kwela_crisp: {
    preset: "kwela_crisp",
    enabled: true,
    highpassHz: 85,
    warmthHz: 160,
    warmthDb: 1.8,
    antiMudDb: -1.5,
    presenceDb: 1.0,
    deessIntensity: 0.58,
    deessAmount: 0.62,
    sibilanceCutDb: -4.8,
    airDb: -3.0,
    compRatio: 2.5,
    lufs: -16,
  },
  deep_bass: {
    preset: "deep_bass",
    enabled: true,
    highpassHz: 60,
    warmthHz: 110,
    warmthDb: 3.0,
    antiMudDb: -1.5,
    presenceDb: 0,
    deessIntensity: 0.55,
    deessAmount: 0.6,
    sibilanceCutDb: -4.5,
    airDb: -3.0,
    compRatio: 2.3,
    lufs: -16,
  },
  female_smooth: {
    preset: "female_smooth",
    enabled: true,
    highpassHz: 85,
    warmthHz: 185,
    warmthDb: 1.8,
    antiMudDb: -1.0,
    presenceDb: 0,
    deessIntensity: 0.55,
    deessAmount: 0.6,
    sibilanceCutDb: -4.5,
    airDb: -3.0,
    compRatio: 2.3,
    lufs: -16,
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
    lufs: -16,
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

export function buildMasteringFilter(s: MasteringSettings): string | null {
  if (!s.enabled || s.preset === "raw") return null;
  const filters: string[] = [];

  if (s.highpassHz > 20) {
    filters.push(`highpass=f=${Math.round(s.highpassHz)}`);
  }
  if (Math.abs(s.warmthDb) >= 0.1) {
    filters.push(`equalizer=f=${Math.round(s.warmthHz)}:t=q:w=0.95:g=${s.warmthDb.toFixed(1)}`);
  }
  if (Math.abs(s.antiMudDb) >= 0.1) {
    filters.push(`equalizer=f=420:t=q:w=1.2:g=${s.antiMudDb.toFixed(1)}`);
  }
  if (Math.abs(s.presenceDb) >= 0.1) {
    filters.push(`equalizer=f=2400:t=q:w=1.4:g=${s.presenceDb.toFixed(1)}`);
  }
  if (s.deessIntensity > 0.02) {
    const i = Math.min(1, Math.max(0, s.deessIntensity)).toFixed(2);
    const m = Math.min(1, Math.max(0, s.deessAmount || 0.6)).toFixed(2);
    filters.push(`deesser=i=${i}:m=${m}:f=0.5:s=o`);
  }
  if (Math.abs(s.sibilanceCutDb) >= 0.1) {
    filters.push(`equalizer=f=6800:t=q:w=1.1:g=${s.sibilanceCutDb.toFixed(1)}`);
  }
  if (Math.abs(s.airDb) >= 0.1) {
    filters.push(`highshelf=f=9000:g=${s.airDb.toFixed(1)}`);
  }
  if (s.compRatio > 1.05) {
    filters.push(
      `acompressor=threshold=-18dB:ratio=${s.compRatio.toFixed(1)}:attack=12:release=140:makeup=2.0`,
    );
  }
  filters.push(`loudnorm=I=${Math.round(s.lufs)}:TP=-1.5:LRA=11`);
  return filters.join(",");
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
  const filter = buildMasteringFilter(settings);
  const args = ["-loglevel", "error", "-y", "-i", inputWav];
  if (filter) args.push("-af", filter);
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
