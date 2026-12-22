import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import {
  applyMastering,
  computeWaveformPeaks,
  concatWavs,
  generateSilence,
  probeAudio,
  resolveMasteringSettings,
  trimAndFadeBeat,
} from "./audio.js";
import { getOutputsDir, loadConfig, saveConfig } from "./config.js";
import { parseDirectorScript } from "./director.js";
import { applyGlossary, loadGlossary } from "./glossary.js";
import {
  buildProsodyCue,
  classifyPunctuationTone,
  normalizeFilipinoSpeechText,
} from "./prosody.js";
import {
  buildSrtFromSegments,
  writeSrtSidecar,
  type SubtitleSegmentInput,
} from "./subtitles.js";
import { getRender, saveRender } from "./history.js";
import { addCustomVoice, getVoice } from "./voices.js";
import type {
  MasteringPresetId,
  MasteringSettings,
  OutputFormat,
  RenderProgressEvent,
  RenderRecord,
  RenderRequest,
  VoiceProfile,
} from "./types.js";

export interface ActiveJob {
  id: string;
  emitter: EventEmitter;
  lastEvent: RenderProgressEvent;
  cancel: () => void;
  promise: Promise<RenderRecord>;
}

const activeJobs = new Map<string, ActiveJob>();

export function getActiveJob(id: string): ActiveJob | undefined {
  return activeJobs.get(id);
}

export function cancelJob(id: string): boolean {
  const job = activeJobs.get(id);
  if (!job) return false;
  job.cancel();
  return true;
}

function makeTitle(script: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim().slice(0, 80);
  const cleaned = script
    .replace(/\[[^\]]+\]/g, "")
    .replace(/@[a-zA-Z0-9_-]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, 56) + (cleaned.length > 56 ? "..." : "") || "Untitled Voiceover";
}

function runLlamaTtsOnce(params: {
  llamaTtsPath: string;
  modelPath: string;
  mmprojPath: string;
  vkDevice: string;
  prompt: string;
  speakerFile?: string;
  seed: number;
  temp: number;
  disableFlashAttn?: boolean;
  outputWav: string;
  signal: AbortSignal;
  onFrame: (frames: number, fps: number) => void;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const isCpu = params.vkDevice === "cpu";
    const useFa = !isCpu && !params.disableFlashAttn;
    const args = [
      "-m", params.modelPath,
      "-mm", params.mmprojPath,
      "-ngl", isCpu ? "0" : "99",
      "-fa", useFa ? "on" : "off",
      "-s", String(params.seed),
      "--temp", String(params.temp),
      "-p", params.prompt,
      "--output", params.outputWav,
    ];
    if (params.speakerFile) {
      args.push("--tts-speaker-file", params.speakerFile);
    }

    const env = { ...process.env };
    if (isCpu) {
      env.GGML_VK_VISIBLE_DEVICES = "-1";
    } else if (params.vkDevice !== "") {
      env.GGML_VK_VISIBLE_DEVICES = params.vkDevice;
    }

    const child: ChildProcess = spawn(params.llamaTtsPath, args, {
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    let errTail = "";
    const frameRe = /frames generated:\s*(\d+),\s*speed:\s*([0-9.]+)\s*frames\/s/i;

    const handleChunk = (buf: Buffer) => {
      const text = buf.toString("utf8");
      errTail = (errTail + text).slice(-2500);
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(frameRe);
        if (m) {
          params.onFrame(Number(m[1]), Number(m[2]));
        }
      }
    };

    child.stdout?.on("data", handleChunk);
    child.stderr?.on("data", handleChunk);

    const onAbort = () => {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
      reject(new Error("Render cancelled by user"));
    };

    if (params.signal.aborted) {
      onAbort();
      return;
    }
    params.signal.addEventListener("abort", onAbort, { once: true });

    child.on("error", (e) => {
      params.signal.removeEventListener("abort", onAbort);
      reject(e);
    });

    child.on("close", (code) => {
      params.signal.removeEventListener("abort", onAbort);
      if (params.signal.aborted) return;
      if (code === 0 && fs.existsSync(params.outputWav)) {
        resolve();
      } else {
        reject(new Error(`llama-tts exited with code ${code}: ${errTail.slice(-400)}`));
      }
    });
  });
}

async function runLlamaTts(params: {
  llamaTtsPath: string;
  modelPath: string;
  mmprojPath: string;
  vkDevice: string;
  prompt: string;
  speakerFile?: string;
  seed: number;
  temp: number;
  outputWav: string;
  signal: AbortSignal;
  onFrame: (frames: number, fps: number) => void;
}): Promise<void> {
  try {
    await runLlamaTtsOnce(params);
  } catch (err: unknown) {
    if (params.signal.aborted) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    const isTransientVulkan = /GGML_ASSERT|alloc|3221226505|vulkan|out of memory/i.test(msg);
    if (!isTransientVulkan) throw err;
    // Brief GPU VRAM cooldown, then retry once with Flash Attention off for stability on 6-8 GB GPUs
    await new Promise((r) => setTimeout(r, 2000));
    if (params.signal.aborted) throw new Error("Render cancelled by user");
    await runLlamaTtsOnce({ ...params, disableFlashAttn: true });
  }
}

export function startRenderJob(request: RenderRequest): ActiveJob {
  const jobId = crypto.randomBytes(6).toString("hex");
  const emitter = new EventEmitter();
  const ac = new AbortController();

  const initial: RenderProgressEvent = {
    jobId,
    status: "queued",
    beatIndex: 0,
    beatTotal: 1,
    percent: 4,
    elapsedSec: 0,
    message: "Preparing your Filipino script...",
  };

  const job: ActiveJob = {
    id: jobId,
    emitter,
    lastEvent: initial,
    cancel: () => ac.abort(),
    promise: Promise.resolve(null as unknown as RenderRecord),
  };
  activeJobs.set(jobId, job);

  const emit = (ev: RenderProgressEvent) => {
    job.lastEvent = ev;
    emitter.emit("progress", ev);
  };

  const promise = (async (): Promise<RenderRecord> => {
    const t0 = Date.now();
    const cfg = loadConfig();
    if (!cfg.llamaTtsPath || !fs.existsSync(cfg.llamaTtsPath)) {
      throw new Error("Voice engine (llama-tts) not found. Run `node bin/tiniglabs.js setup` or configure paths in Hardware & GPU.");
    }
    if (!cfg.modelPath || !fs.existsSync(cfg.modelPath) || !cfg.mmprojPath || !fs.existsSync(cfg.mmprojPath)) {
      throw new Error("VoxCPM2 AI voice model files not found. Run `node bin/tiniglabs.js setup` or configure paths in Hardware & GPU.");
    }

    const smartIntonation = request.smartIntonation !== false;
    const defaultVoiceId = request.voiceId || cfg.defaultVoice || "jomar";
    const defaultVoice = getVoice(defaultVoiceId);
    const parsed = parseDirectorScript(request.script, {
      defaultVoiceId,
      defaultEmotion: request.emotion,
      defaultPauseSec: request.pauseSec ?? cfg.defaultPauseSec,
      maxChars: request.maxChars ?? 320,
      smartIntonation,
    });

    if (parsed.beatCount === 0) {
      throw new Error("Script is empty after parsing tags.");
    }

    const fallbackPreset: MasteringPresetId =
      defaultVoice?.defaultMastering || cfg.defaultMastering || "story_warm";
    const mastering = resolveMasteringSettings(request.mastering, fallbackPreset);
    const format: OutputFormat = request.format === "mp3" ? "mp3" : "wav";
    const baseSeed = request.seed ?? cfg.defaultSeed ?? 42;
    const temp = request.temp ?? cfg.defaultTemp ?? 1.0;

    const outDir = getOutputsDir(cfg);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const slugVoice = request.voiceDesign ? "voicedesign" : defaultVoiceId;
    const defaultFileName = `tinig_${stamp}_${slugVoice}_${jobId.slice(0, 6)}.${format}`;
    const finalPath = request.outputPath ? path.resolve(request.outputPath) : path.join(outDir, defaultFileName);
    const rawStorageDir = path.join(outDir, ".raw");
    fs.mkdirSync(rawStorageDir, { recursive: true });
    const rawBackupPath = path.join(rawStorageDir, `${jobId}_raw.wav`);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tinig-"));
    try {
      const concatFiles: string[] = [];
      const subtitleSegments: SubtitleSegmentInput[] = [];
      let timelineCursorSec = 0;
      const glossaryEntries = loadGlossary();
      let beatIdx = 0;
      let silIdx = 0;
      const speakItems = parsed.items.filter((x) => x.kind === "speak");
      const beatEstFrames = speakItems.map((x) => Math.max(8, Math.round((x.text.length / 14.5) * 6.25)));
      const totalEstFrames = beatEstFrames.reduce((a, b) => a + b, 0);
      let completedEstFrames = 0;
      const fpsSamples: number[] = [];
      const fallbackFps = cfg.measuredFps || (cfg.vkDevice === "cpu" ? 0.25 : 2.1);

      for (const item of parsed.items) {
        if (ac.signal.aborted) throw new Error("Render cancelled by user");

        if (item.kind === "pause") {
          silIdx++;
          const silWav = path.join(tmpDir, `sil_${String(silIdx).padStart(3, "0")}.wav`);
          await generateSilence(item.seconds, silWav);
          concatFiles.push(silWav);
          timelineCursorSec += item.seconds;
          continue;
        }

        beatIdx++;
        const beatVoice = item.voiceId ? getVoice(item.voiceId) : defaultVoice;
        const speakerFile = request.voiceDesign ? undefined : beatVoice?.audioPath;
        if (!request.voiceDesign && !speakerFile) {
          throw new Error(`Voice '${item.voiceId || defaultVoiceId}' not found.`);
        }

        const spokenText = smartIntonation
          ? normalizeFilipinoSpeechText(item.text, glossaryEntries)
          : applyGlossary(item.text, glossaryEntries);
        const tone = item.punctuationTone || classifyPunctuationTone(spokenText);
        const prosodyCue = buildProsodyCue({
          baseCue: item.cue,
          tone,
          voiceDefaultEmotion: beatVoice?.defaultEmotion,
          smartIntonation,
        });

        let prompt = spokenText;
        if (request.voiceDesign) {
          const combinedCue = prosodyCue
            ? `${request.voiceDesign}, ${prosodyCue}`
            : request.voiceDesign;
          prompt = `(${combinedCue})${spokenText}`;
        } else if (prosodyCue) {
          prompt = `(${prosodyCue})${spokenText}`;
        }

        // Keep full expressive temperature (1.0) on playful/story voices and crisp 0.95 on grounded news voices
        const isGrounded =
          beatVoice?.defaultEmotion === "serious" ||
          beatVoice?.defaultEmotion === "suspense" ||
          beatVoice?.defaultEmotion === "sad";
        const beatTemp =
          request.temp === undefined && smartIntonation
            ? isGrounded
              ? Math.min(temp, 0.95)
              : Math.max(temp, 1.0)
            : temp;

        const rawBeat = path.join(tmpDir, `raw_${String(beatIdx).padStart(3, "0")}.wav`);
        const cleanBeat = path.join(tmpDir, `clean_${String(beatIdx).padStart(3, "0")}.wav`);
        const estFrames = beatEstFrames[beatIdx - 1] || 20;
        const remainingBefore = Math.max(0, totalEstFrames - completedEstFrames);
        const avgFpsSoFar =
          fpsSamples.length > 0
            ? fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length
            : fallbackFps;

        const initialEta = Math.max(4, Math.round((remainingBefore / Math.max(0.1, avgFpsSoFar)) * 1.18));
        const basePct =
          beatIdx === 1
            ? 8
            : Math.min(90, Math.max(18, Math.round((completedEstFrames / Math.max(1, totalEstFrames)) * 88) + 8));
        const linePrefix = parsed.beatCount > 1 ? `Line ${beatIdx} of ${parsed.beatCount}: ` : "";
        const deviceLabel = cfg.vkDevice === "cpu" ? "CPU" : "GPU";
        let gotFirstFrame = false;

        emit({
          jobId,
          status: "running",
          beatIndex: beatIdx,
          beatTotal: parsed.beatCount,
          beatText: item.text.slice(0, 90),
          beatCue: item.emotionId || "natural",
          elapsedSec: Math.round((Date.now() - t0) / 1000),
          etaRemainingSec: initialEta,
          percent: basePct,
          message:
            beatIdx === 1
              ? `Loading Filipino AI voice model on your ${deviceLabel}...`
              : `${linePrefix}Warming up voice expression...`,
        });

        // Smooth live heartbeat during initial model load so the bar never freezes at 0%
        const warmupStart = Date.now();
        const warmupTimer = setInterval(() => {
          if (gotFirstFrame || ac.signal.aborted) return;
          const waitSec = Math.round((Date.now() - warmupStart) / 1000);
          const elapsed = Math.round((Date.now() - t0) / 1000);
          const warmPct =
            beatIdx === 1
              ? Math.min(18, 8 + Math.round(waitSec * 0.9))
              : Math.min(basePct + 4, basePct + Math.floor(waitSec / 3));
          const remaining = Math.max(3, initialEta - waitSec);
          const warmMsg =
            beatIdx === 1
              ? waitSec < 4
                ? `Loading Filipino AI voice model on your ${deviceLabel}...`
                : waitSec < 8
                  ? "Matching speaker tone and natural phrasing..."
                  : "Starting Studio HD voice synthesis..."
              : `${linePrefix}Preparing next line...`;
          emit({
            jobId,
            status: "running",
            beatIndex: beatIdx,
            beatTotal: parsed.beatCount,
            beatText: item.text.slice(0, 90),
            beatCue: item.emotionId || "natural",
            elapsedSec: elapsed,
            etaRemainingSec: remaining,
            percent: warmPct,
            message: warmMsg,
          });
        }, 1000);

        try {
          if (beatIdx > 1 && cfg.vkDevice !== "cpu") {
            // Brief VRAM cooldown between consecutive GPU beats prevents Vulkan allocator pressure
            await new Promise((r) => setTimeout(r, 900));
          }
          await runLlamaTts({
            llamaTtsPath: cfg.llamaTtsPath,
            modelPath: cfg.modelPath,
            mmprojPath: cfg.mmprojPath,
            vkDevice: cfg.vkDevice,
            prompt,
            speakerFile,
            seed: baseSeed + beatIdx - 1,
            temp: beatTemp,
            outputWav: rawBeat,
            signal: ac.signal,
            onFrame: (frames, fps) => {
              gotFirstFrame = true;
              if (fps > 0.05) fpsSamples.push(fps);
              const liveFps = fps > 0.05 ? fps : avgFpsSoFar;
              const beatFrac = Math.min(0.96, frames / estFrames);
              const doneFrames = completedEstFrames + beatFrac * estFrames;
              const remFrames = Math.max(2, totalEstFrames - doneFrames);
              const etaSec = Math.max(2, Math.round((remFrames / Math.max(0.1, liveFps)) * 1.15));
              const pct = Math.min(92, Math.max(19, Math.round(18 + (doneFrames / Math.max(1, totalEstFrames)) * 74)));
              emit({
                jobId,
                status: "running",
                beatIndex: beatIdx,
                beatTotal: parsed.beatCount,
                beatText: item.text.slice(0, 90),
                beatCue: item.emotionId || "natural",
                framesGenerated: frames,
                framesPerSec: fps,
                elapsedSec: Math.round((Date.now() - t0) / 1000),
                etaRemainingSec: etaSec,
                percent: pct,
                message:
                  parsed.beatCount > 1
                    ? `Speaking line ${beatIdx} of ${parsed.beatCount} with natural phrasing...`
                    : "Speaking your Tagalog script with natural tone...",
              });
            },
          });
        } finally {
          clearInterval(warmupTimer);
        }

        completedEstFrames += estFrames;

        let beatFinalFile = rawBeat;
        if (parsed.beatCount > 1) {
          await trimAndFadeBeat(rawBeat, cleanBeat);
          beatFinalFile = cleanBeat;
          concatFiles.push(cleanBeat);
        } else {
          concatFiles.push(rawBeat);
        }
        const beatDur = probeAudio(beatFinalFile).durationSec || Math.max(0.4, item.text.length / 14.5);
        subtitleSegments.push({
          text: item.text,
          startSec: timelineCursorSec,
          endSec: timelineCursorSec + beatDur,
        });
        timelineCursorSec += beatDur;
      }

      // Self-calibrate measured speed so future ETA estimates match this user's exact GPU/CPU
      if (fpsSamples.length >= 2) {
        const steady = fpsSamples.slice(-Math.min(8, fpsSamples.length));
        const avgMeasured = Math.round((steady.reduce((a, b) => a + b, 0) / steady.length) * 100) / 100;
        try {
          saveConfig({ measuredFps: avgMeasured });
        } catch {
          // ignore
        }
      }

      emit({
        jobId,
        status: "mastering",
        beatIndex: parsed.beatCount,
        beatTotal: parsed.beatCount,
        elapsedSec: Math.round((Date.now() - t0) / 1000),
        etaRemainingSec: 1,
        percent: 95,
        message: mastering.enabled
          ? 'Applying Sound Polish & smoothing "S" sounds...'
          : "Finalizing Studio HD audio...",
      });

      if (concatFiles.length === 1) {
        fs.copyFileSync(concatFiles[0], rawBackupPath);
      } else {
        await concatWavs(concatFiles, rawBackupPath, tmpDir);
      }

      await applyMastering(rawBackupPath, finalPath, mastering, format);

      const probe = probeAudio(finalPath);
      const peaks = await computeWaveformPeaks(finalPath, 120);
      const elapsedSec = Math.round(((Date.now() - t0) / 1000) * 10) / 10;

      // Write matching CapCut / Premiere .srt captions sidecar using exact measured beat durations
      let srtPath: string | undefined;
      let srtFileName: string | undefined;
      try {
        const srtContent = buildSrtFromSegments(subtitleSegments);
        if (srtContent.trim()) {
          const savedSrt = writeSrtSidecar(finalPath, srtContent);
          srtPath = savedSrt.srtPath;
          srtFileName = savedSrt.srtFileName;
        }
      } catch {
        // non-fatal if srt sidecar write fails
      }

      const record: RenderRecord = {
        id: jobId,
        title: makeTitle(request.script, request.title),
        createdAt: new Date().toISOString(),
        script: request.script,
        voiceId: request.voiceDesign ? "voice_design" : defaultVoiceId,
        voiceName: request.voiceDesign ? "Voice Design" : defaultVoice?.name || defaultVoiceId,
        voiceDesign: request.voiceDesign,
        beatCount: parsed.beatCount,
        durationSec: probe.durationSec,
        sampleRate: probe.sampleRate,
        format,
        filePath: finalPath,
        rawFilePath: rawBackupPath,
        fileName: path.basename(finalPath),
        srtPath,
        srtFileName,
        sizeBytes: probe.sizeBytes,
        mastering,
        seed: baseSeed,
        temp,
        elapsedSec,
        peaks,
      };

      saveRender(record);

      emit({
        jobId,
        status: "completed",
        beatIndex: parsed.beatCount,
        beatTotal: parsed.beatCount,
        elapsedSec,
        etaRemainingSec: 0,
        percent: 100,
        message: `Ready! Created ${probe.durationSec}s Studio HD voiceover`,
        record,
      });

      return record;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const cancelled = ac.signal.aborted;
      emit({
        jobId,
        status: cancelled ? "cancelled" : "failed",
        beatIndex: 0,
        beatTotal: 1,
        percent: 0,
        message: cancelled ? "Cancelled" : `Failed: ${msg}`,
        error: msg,
      });
      throw err;
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
      setTimeout(() => activeJobs.delete(jobId), 5 * 60 * 1000).unref();
    }
  })();

  // Prevent unhandled rejection crashes when callers subscribe via SSE
  promise.catch(() => {});
  job.promise = promise;
  return job;
}

export async function renderScriptSync(request: RenderRequest): Promise<RenderRecord> {
  const job = startRenderJob(request);
  return job.promise;
}

export async function remasterExistingRender(params: {
  renderId?: string;
  inputPath?: string;
  outputPath?: string;
  mastering: Partial<MasteringSettings> & { preset?: MasteringPresetId };
  format?: OutputFormat;
}): Promise<RenderRecord | { filePath: string; durationSec: number; peaks: number[]; mastering: MasteringSettings }> {
  if (params.renderId) {
    const rec = getRender(params.renderId);
    if (!rec) throw new Error(`Render '${params.renderId}' not found.`);
    const sourceWav = rec.rawFilePath && fs.existsSync(rec.rawFilePath) ? rec.rawFilePath : rec.filePath;
    const format: OutputFormat = params.format || rec.format || "wav";
    const settings = resolveMasteringSettings(params.mastering, rec.mastering.preset);
    const outPath =
      params.outputPath ||
      rec.filePath.replace(/\.(wav|mp3)$/i, `.${format}`);

    await applyMastering(sourceWav, outPath, settings, format);
    const probe = probeAudio(outPath);
    const peaks = await computeWaveformPeaks(outPath, 120);

    const updated: RenderRecord = {
      ...rec,
      filePath: outPath,
      fileName: path.basename(outPath),
      format,
      durationSec: probe.durationSec,
      sizeBytes: probe.sizeBytes,
      mastering: settings,
      peaks,
    };
    saveRender(updated);
    return updated;
  }

  if (!params.inputPath || !fs.existsSync(params.inputPath)) {
    throw new Error("Provide renderId or a valid inputPath.");
  }
  const format: OutputFormat = params.format || "wav";
  const settings = resolveMasteringSettings(params.mastering, "broadcast_warm");
  const outPath =
    params.outputPath ||
    params.inputPath.replace(/\.(wav|mp3)$/i, `_mastered.${format}`);
  await applyMastering(params.inputPath, outPath, settings, format);
  const probe = probeAudio(outPath);
  const peaks = await computeWaveformPeaks(outPath, 120);
  return { filePath: outPath, durationSec: probe.durationSec, peaks, mastering: settings };
}

export async function designAndMaybeSaveVoice(params: {
  voiceDescription: string;
  sampleText: string;
  masteringPreset?: MasteringPresetId;
  seed?: number;
  temp?: number;
  save?: {
    id?: string;
    name: string;
    subtitle?: string;
    category?: string;
    gender?: "male" | "female" | "neutral";
    ageGroup?: string;
  };
}): Promise<{ render: RenderRecord; savedVoice?: VoiceProfile }> {
  const render = await renderScriptSync({
    script: params.sampleText,
    voiceDesign: params.voiceDescription,
    mastering: { preset: params.masteringPreset || "story_warm" },
    format: "wav",
    seed: params.seed ?? 101,
    temp: params.temp ?? 1.0,
    title: params.save?.name ? `Voice Design · ${params.save.name}` : "Voice Design Audition",
  });

  let savedVoice: VoiceProfile | undefined;
  if (params.save) {
    savedVoice = await addCustomVoice({
      id: params.save.id,
      name: params.save.name,
      subtitle: params.save.subtitle || "Custom Voice Design",
      category: params.save.category || "Custom Voices",
      gender: params.save.gender,
      ageGroup: params.save.ageGroup,
      description: params.voiceDescription,
      defaultMastering: params.masteringPreset || "story_warm",
      sourceAudioPath: render.filePath,
      designPrompt: params.voiceDescription,
      commercialSafe: true,
    });
  }
  return { render, savedVoice };
}
