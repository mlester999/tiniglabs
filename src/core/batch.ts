import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { loadConfig } from "./config.js";
import { cancelJob, startRenderJob } from "./engine.js";
import type {
  BatchQueueItem,
  BatchQueueSnapshot,
  MasteringPresetId,
  OutputFormat,
} from "./types.js";

export interface EnqueueBatchInput {
  title?: string;
  script: string;
  voiceId?: string;
  format?: OutputFormat;
  masteringPreset?: MasteringPresetId;
  smartIntonation?: boolean;
  pauseSec?: number;
  seed?: number;
  temp?: number;
}

export const batchEmitter = new EventEmitter();

const queueItems: BatchQueueItem[] = [];
let isProcessing = false;
let isPaused = false;
let activeItemId: string | null = null;
let activeRenderJobId: string | null = null;

function makeAutoTitle(script: string, index: number): string {
  const cleaned = script
    .replace(/\[[^\]]+\]/g, "")
    .replace(/@[a-zA-Z0-9_-]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return `Batch Clip #${index}`;
  return cleaned.slice(0, 48) + (cleaned.length > 48 ? "..." : "");
}

/**
 * Splits a multi-script paste separated by horizontal rules (`---`) into individual batch clips.
 * Supports an optional `# Clip Title` heading on the first line of each block.
 */
export function parseBulkScriptsText(rawText: string): Array<{ title?: string; script: string }> {
  const blocks = rawText
    .split(/\r?\n\s*---+\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      const lines = block.split(/\r?\n/);
      let title: string | undefined;
      if (lines.length >= 2 && /^#\s+/.test(lines[0].trim())) {
        title = lines[0].trim().replace(/^#\s+/, "").trim().slice(0, 80);
        const rest = lines.slice(1).join("\n").trim();
        return { title, script: rest };
      }
      return { script: block };
    })
    .filter((b) => b.script.length > 0);
}

export function getBatchSnapshot(): BatchQueueSnapshot {
  const counts = {
    total: queueItems.length,
    queued: 0,
    running: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const item of queueItems) {
    counts[item.status]++;
  }
  return {
    running: isProcessing,
    paused: isPaused,
    activeItemId,
    counts,
    items: queueItems.map((i) => ({ ...i })),
  };
}

function broadcast(): void {
  batchEmitter.emit("update", getBatchSnapshot());
}

async function processNext(): Promise<void> {
  if (isProcessing || isPaused) return;
  const next = queueItems.find((x) => x.status === "queued");
  if (!next) {
    activeItemId = null;
    activeRenderJobId = null;
    broadcast();
    return;
  }

  isProcessing = true;
  activeItemId = next.id;
  next.status = "running";
  next.percent = 4;
  next.startedAt = new Date().toISOString();
  next.error = undefined;
  next.message = "Starting Studio HD render...";
  broadcast();

  try {
    const job = startRenderJob({
      title: next.title,
      script: next.script,
      voiceId: next.voiceId,
      format: next.format,
      mastering: next.masteringPreset ? { preset: next.masteringPreset } : undefined,
      smartIntonation: next.smartIntonation,
      pauseSec: next.pauseSec,
      seed: next.seed,
      temp: next.temp,
    });
    activeRenderJobId = job.id;

    job.emitter.on("progress", (ev) => {
      if (next.status !== "running") return;
      next.percent = ev.percent;
      next.message = ev.message;
      broadcast();
    });

    const record = await job.promise;
    next.status = "completed";
    next.percent = 100;
    next.completedAt = new Date().toISOString();
    next.renderId = record.id;
    next.filePath = record.filePath;
    next.fileName = record.fileName;
    next.srtPath = record.srtPath;
    next.srtFileName = record.srtFileName;
    next.durationSec = record.durationSec;
    next.audioUrl = `/api/renders/${encodeURIComponent(record.id)}/audio?v=${Date.now()}`;
    next.srtUrl = `/api/renders/${encodeURIComponent(record.id)}/srt`;
    next.message = `Completed (${record.durationSec}s ${record.format.toUpperCase()} + SRT)`;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const wasCancelled = /cancelled/i.test(msg);
    next.status = wasCancelled ? "cancelled" : "failed";
    next.completedAt = new Date().toISOString();
    next.percent = 0;
    next.error = msg;
    next.message = wasCancelled ? "Cancelled" : msg;
  } finally {
    isProcessing = false;
    activeItemId = null;
    activeRenderJobId = null;
    broadcast();

    // Brief VRAM cooldown between back-to-back overnight clips for 6-8 GB GPU stability
    if (!isPaused && queueItems.some((x) => x.status === "queued")) {
      setTimeout(() => {
        void processNext();
      }, 1500).unref();
    }
  }
}

export function enqueueBatchItems(
  inputs: EnqueueBatchInput[],
  options: { autoStart?: boolean } = {},
): BatchQueueItem[] {
  const cfg = loadConfig();
  const added: BatchQueueItem[] = [];

  for (const raw of inputs.slice(0, 50)) {
    const script = String(raw.script || "").trim();
    if (!script) continue;
    const id = `bq_${crypto.randomBytes(5).toString("hex")}`;
    const item: BatchQueueItem = {
      id,
      title: raw.title?.trim() ? raw.title.trim().slice(0, 80) : makeAutoTitle(script, queueItems.length + 1),
      script: script.slice(0, 25000),
      voiceId: raw.voiceId?.trim() || cfg.defaultVoice || "jomar",
      format: raw.format === "mp3" ? "mp3" : "wav",
      masteringPreset: raw.masteringPreset,
      smartIntonation: raw.smartIntonation !== false,
      pauseSec: typeof raw.pauseSec === "number" ? raw.pauseSec : undefined,
      seed: typeof raw.seed === "number" ? raw.seed : undefined,
      temp: typeof raw.temp === "number" ? raw.temp : undefined,
      status: "queued",
      percent: 0,
      message: "Waiting in queue...",
      createdAt: new Date().toISOString(),
    };
    queueItems.push(item);
    added.push(item);
  }

  broadcast();
  if (options.autoStart !== false && !isPaused && added.length > 0) {
    void processNext();
  }
  return added;
}

export function startBatchQueue(): BatchQueueSnapshot {
  isPaused = false;
  broadcast();
  void processNext();
  return getBatchSnapshot();
}

export function pauseBatchQueue(): BatchQueueSnapshot {
  isPaused = true;
  broadcast();
  return getBatchSnapshot();
}

export function cancelCurrentBatchItem(): boolean {
  if (!activeRenderJobId) return false;
  return cancelJob(activeRenderJobId);
}

export function retryBatchItem(id: string): boolean {
  const item = queueItems.find((x) => x.id === id);
  if (!item || (item.status !== "failed" && item.status !== "cancelled")) return false;
  item.status = "queued";
  item.percent = 0;
  item.error = undefined;
  item.completedAt = undefined;
  item.message = "Re-queued...";
  broadcast();
  if (!isPaused) void processNext();
  return true;
}

export function removeBatchItem(id: string): boolean {
  const idx = queueItems.findIndex((x) => x.id === id);
  if (idx === -1) return false;
  if (queueItems[idx].status === "running") {
    cancelCurrentBatchItem();
    return true;
  }
  queueItems.splice(idx, 1);
  broadcast();
  return true;
}

export function clearCompletedBatchItems(): number {
  let removed = 0;
  for (let i = queueItems.length - 1; i >= 0; i--) {
    if (["completed", "failed", "cancelled"].includes(queueItems[i].status)) {
      queueItems.splice(i, 1);
      removed++;
    }
  }
  broadcast();
  return removed;
}
