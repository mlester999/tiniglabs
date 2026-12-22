import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDataDir } from "./config.js";
import type { GlossaryEntry } from "./types.js";

export const FILIPINO_GLOSSARY_PRESETS: Array<Omit<GlossaryEntry, "id">> = [
  { term: "DOTr", spoken: "D O T R", matchCase: false, wholeWord: true, enabled: true, note: "Department of Transportation" },
  { term: "DPWH", spoken: "D P W H", matchCase: false, wholeWord: true, enabled: true, note: "Public Works & Highways" },
  { term: "PAGASA", spoken: "Pah-gah-sah", matchCase: false, wholeWord: true, enabled: true, note: "Weather bureau pronunciation" },
  { term: "EDSA", spoken: "Ed-sah", matchCase: false, wholeWord: true, enabled: true, note: "Avoid letter-by-letter spelling" },
  { term: "LTO", spoken: "L T O", matchCase: false, wholeWord: true, enabled: true, note: "Land Transportation Office" },
  { term: "NBI", spoken: "N B I", matchCase: false, wholeWord: true, enabled: true, note: "National Bureau of Investigation" },
  { term: "BIR", spoken: "B I R", matchCase: false, wholeWord: true, enabled: true, note: "Bureau of Internal Revenue" },
  { term: "SSS", spoken: "S S S", matchCase: false, wholeWord: true, enabled: true, note: "Social Security System" },
  { term: "PhilHealth", spoken: "Fil-Health", matchCase: false, wholeWord: true, enabled: true, note: "Clear Filipino brand stress" },
  { term: "BSP", spoken: "B S P", matchCase: false, wholeWord: true, enabled: true, note: "Bangko Sentral ng Pilipinas" },
];

export function getGlossaryPath(): string {
  return path.join(getDataDir(), "glossary.json");
}

function sanitizeEntry(raw: Partial<GlossaryEntry>, idx: number): GlossaryEntry | null {
  const term = String(raw.term || "").trim().slice(0, 120);
  const spoken = String(raw.spoken || "").trim().slice(0, 180);
  if (!term || !spoken) return null;
  if (term.includes("\0") || spoken.includes("\0")) return null;
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim().slice(0, 40)
      : `g_${crypto.randomBytes(4).toString("hex")}_${idx}`;
  return {
    id,
    term,
    spoken,
    matchCase: Boolean(raw.matchCase),
    wholeWord: raw.wholeWord !== false,
    enabled: raw.enabled !== false,
    note: typeof raw.note === "string" && raw.note.trim() ? raw.note.trim().slice(0, 120) : undefined,
  };
}

export function loadGlossary(): GlossaryEntry[] {
  const p = getGlossaryPath();
  if (!fs.existsSync(p)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!Array.isArray(parsed)) return [];
    const out: GlossaryEntry[] = [];
    parsed.forEach((item, idx) => {
      const clean = sanitizeEntry(item as Partial<GlossaryEntry>, idx);
      if (clean) out.push(clean);
    });
    return out.slice(0, 250);
  } catch {
    return [];
  }
}

export function saveGlossary(entries: Array<Partial<GlossaryEntry>>): GlossaryEntry[] {
  const clean: GlossaryEntry[] = [];
  const seen = new Set<string>();
  entries.slice(0, 250).forEach((item, idx) => {
    const sanitized = sanitizeEntry(item, idx);
    if (!sanitized) return;
    const dedupeKey = `${sanitized.term.toLowerCase()}::${sanitized.matchCase ? "1" : "0"}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    clean.push(sanitized);
  });
  const p = getGlossaryPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(clean, null, 2), "utf8");
  return clean;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Applies enabled custom pronunciation glossary entries right before TTS synthesis.
 * Longest terms are applied first so multi-word names override shorter abbreviations cleanly.
 * Original script text and .srt captions remain completely untouched.
 */
export function applyGlossary(text: string, entries?: GlossaryEntry[]): string {
  const list = (entries ?? loadGlossary()).filter((e) => e.enabled && e.term.trim() && e.spoken.trim());
  if (list.length === 0 || !text) return text;

  const sorted = [...list].sort((a, b) => b.term.length - a.term.length);
  let out = text;

  for (const entry of sorted) {
    const escaped = escapeRegex(entry.term);
    const startsWord = /^[a-zA-Z0-9_]/.test(entry.term);
    const endsWord = /[a-zA-Z0-9_]$/.test(entry.term);
    const leftBound = entry.wholeWord !== false && startsWord ? "\\b" : "";
    const rightBound = entry.wholeWord !== false && endsWord ? "\\b" : "";
    const flags = entry.matchCase ? "g" : "gi";
    const re = new RegExp(`${leftBound}${escaped}${rightBound}`, flags);
    out = out.replace(re, () => entry.spoken);
  }

  return out;
}
