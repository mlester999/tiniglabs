import fs from "node:fs";
import path from "node:path";
import { parseDirectorScript } from "./director.js";

export interface SubtitleSegmentInput {
  text: string;
  startSec: number;
  endSec: number;
}

export interface SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

/**
 * Formats seconds into standard SubRip (.srt) timestamp "HH:MM:SS,mmm".
 */
export function formatSrtTimestamp(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return (
    `${String(hours).padStart(2, "0")}:` +
    `${String(minutes).padStart(2, "0")}:` +
    `${String(secs).padStart(2, "0")},` +
    `${String(ms).padStart(3, "0")}`
  );
}

/**
 * Strips any Director Mode tags and normalizes spacing for clean CapCut/Premiere captions.
 */
function cleanCaptionText(raw: string): string {
  return raw
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/@[a-zA-Z0-9_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits a spoken beat into short Reels/Shorts-friendly caption chunks (default <= 42 chars),
 * preferring natural comma/clause breaks so captions look crisp in CapCut & Premiere.
 */
export function splitCaptionChunks(rawText: string, maxCharsPerCue = 42): string[] {
  const clean = cleanCaptionText(rawText);
  if (!clean) return [];
  if (clean.length <= maxCharsPerCue) return [clean];

  // First break softly on clause punctuation when segments are substantial
  const clauses = clean
    .split(/(?<=[,;:.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushWrapped = (phrase: string) => {
    const words = phrase.split(/\s+/).filter(Boolean);
    let line = "";
    for (const w of words) {
      if (!line) {
        line = w;
      } else if (line.length + 1 + w.length <= maxCharsPerCue) {
        line = `${line} ${w}`;
      } else {
        chunks.push(line);
        line = w;
      }
    }
    if (line) chunks.push(line);
  };

  for (const clause of clauses) {
    if (!current) {
      if (clause.length <= maxCharsPerCue) {
        current = clause;
      } else {
        pushWrapped(clause);
      }
      continue;
    }
    if (current.length + 1 + clause.length <= maxCharsPerCue) {
      current = `${current} ${clause}`;
    } else {
      chunks.push(current);
      if (clause.length <= maxCharsPerCue) {
        current = clause;
      } else {
        current = "";
        pushWrapped(clause);
      }
    }
  }
  if (current) chunks.push(current);

  // Avoid orphan 1-word trailing cue by balancing with previous chunk when small
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    if (last.split(/\s+/).length === 1 && prev.length + 1 + last.length <= maxCharsPerCue + 10) {
      chunks[chunks.length - 2] = `${prev} ${last}`;
      chunks.pop();
    }
  }

  return chunks;
}

/**
 * Builds structured SRT cues from measured beat timeline segments.
 */
export function buildSubtitleCues(
  segments: SubtitleSegmentInput[],
  maxCharsPerCue = 42,
): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  let idx = 1;

  for (const seg of segments) {
    const chunks = splitCaptionChunks(seg.text, maxCharsPerCue);
    if (chunks.length === 0) continue;

    const start = Math.max(0, seg.startSec);
    const end = Math.max(start + 0.15, seg.endSec);
    const span = end - start;

    if (chunks.length === 1) {
      cues.push({ index: idx++, startSec: start, endSec: end, text: chunks[0] });
      continue;
    }

    const weights = chunks.map((c) => Math.max(4, c.length));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let cursor = start;

    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1;
      const sliceDur = isLast ? Math.max(0.15, end - cursor) : Math.max(0.15, (weights[i] / totalWeight) * span);
      const nextEnd = isLast ? end : Math.min(end - 0.05, cursor + sliceDur);
      cues.push({
        index: idx++,
        startSec: cursor,
        endSec: Math.max(cursor + 0.12, nextEnd),
        text: chunks[i],
      });
      cursor = Math.max(cursor + 0.12, nextEnd);
    }
  }

  return cues;
}

/**
 * Serializes subtitle segments into a valid UTF-8 .srt document for CapCut, Premiere Pro, and DaVinci Resolve.
 */
export function buildSrtFromSegments(
  segments: SubtitleSegmentInput[],
  maxCharsPerCue = 42,
): string {
  const cues = buildSubtitleCues(segments, maxCharsPerCue);
  if (cues.length === 0) return "";
  return (
    cues
      .map(
        (c) =>
          `${c.index}\n${formatSrtTimestamp(c.startSec)} --> ${formatSrtTimestamp(c.endSec)}\n${c.text}`,
      )
      .join("\n\n") + "\n"
  );
}

/**
 * Generates an estimated .srt file from a script and total audio duration (used as a clean fallback
 * for older renders that were created before .srt sidecars were saved).
 */
export function buildFallbackSrtFromScript(
  script: string,
  totalDurationSec: number,
  defaultPauseSec = 0.45,
): string {
  const parsed = parseDirectorScript(script, { defaultPauseSec });
  const totalDur = Math.max(0.5, totalDurationSec);
  const speakItems = parsed.items.filter((x) => x.kind === "speak");
  if (speakItems.length === 0) {
    const clean = cleanCaptionText(script);
    return clean ? buildSrtFromSegments([{ text: clean, startSec: 0, endSec: totalDur }]) : "";
  }

  const rawPauseSum = parsed.items
    .filter((x) => x.kind === "pause")
    .reduce((a, b) => a + b.seconds, 0);
  const pauseScale = rawPauseSum > totalDur * 0.55 ? (totalDur * 0.45) / Math.max(0.01, rawPauseSum) : 1;
  const effectivePauseSum = rawPauseSum * pauseScale;
  const spokenBudget = Math.max(0.4, totalDur - effectivePauseSum);
  const totalChars = speakItems.reduce((a, b) => a + Math.max(4, b.text.length), 0);

  const segments: SubtitleSegmentInput[] = [];
  let cursor = 0;
  for (const item of parsed.items) {
    if (item.kind === "pause") {
      cursor += item.seconds * pauseScale;
      continue;
    }
    const share = (Math.max(4, item.text.length) / Math.max(1, totalChars)) * spokenBudget;
    const end = Math.min(totalDur, cursor + Math.max(0.2, share));
    segments.push({ text: item.text, startSec: cursor, endSec: end });
    cursor = end;
  }

  return buildSrtFromSegments(segments);
}

/**
 * Writes the .srt sidecar right next to the rendered WAV/MP3 file.
 */
export function writeSrtSidecar(
  audioFilePath: string,
  srtContent: string,
): { srtPath: string; srtFileName: string } {
  const srtPath = audioFilePath.replace(/\.(wav|mp3)$/i, ".srt");
  const finalSrtPath = srtPath === audioFilePath ? `${audioFilePath}.srt` : srtPath;
  fs.mkdirSync(path.dirname(finalSrtPath), { recursive: true });
  fs.writeFileSync(finalSrtPath, srtContent, "utf8");
  return {
    srtPath: finalSrtPath,
    srtFileName: path.basename(finalSrtPath),
  };
}
