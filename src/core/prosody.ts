import type { GlossaryEntry, PunctuationTone } from "./types.js";
import { applyGlossary } from "./glossary.js";

export interface PunctuatedSentence {
  text: string;
  tone: PunctuationTone;
  pauseAfter: number;
}

const ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

function twoDigitWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o === 0 ? TENS[t] : `${TENS[t]}-${ONES[o]}`;
}

/**
 * Converts a 4-digit year (1100-2099) into natural spoken English
 * (e.g., 1521 -> "fifteen twenty-one", 1987 -> "nineteen eighty-seven",
 * 2005 -> "two thousand five", 2026 -> "twenty twenty-six").
 */
export function yearToSpokenEnglish(year: number): string {
  if (!Number.isInteger(year) || year < 1100 || year > 2099) return String(year);
  if (year === 2000) return "two thousand";
  if (year > 2000 && year < 2010) return `two thousand ${ONES[year - 2000]}`;

  const hi = Math.floor(year / 100);
  const lo = year % 100;
  const hiWords = twoDigitWords(hi);
  if (lo === 0) return `${hiWords} hundred`;
  if (lo < 10) return `${hiWords} oh-${ONES[lo]}`;
  return `${hiWords} ${twoDigitWords(lo)}`;
}

/**
 * Normalizes Tagalog/Taglish script text right before TTS synthesis so VoxCPM2
 * pronounces custom Filipino glossary terms, years, currency/percents, and
 * Filipino question tags naturally without ever modifying the saved script or .srt captions.
 */
export function normalizeFilipinoSpeechText(
  raw: string,
  glossaryEntries?: GlossaryEntry[],
): string {
  let text = raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

  // Apply custom user Filipino/Taglish pronunciation glossary first so explicit overrides always win
  if (glossaryEntries && glossaryEntries.length > 0) {
    text = applyGlossary(text, glossaryEntries);
  }

  // Currency shorthand & percentage clarity for Taglish Reels scripts
  // e.g. "₱1.5B" -> "1.5 billion pesos", "₱500M" -> "500 million pesos", "PHP 250" -> "250 pesos"
  const magMap: Record<string, string> = {
    k: "thousand",
    m: "million",
    b: "billion",
    t: "trillion",
  };
  text = text.replace(
    /(?:₱|php\.?\s*)(\d[\d,]*(?:\.\d+)?)\s*([kmbt])\b/gi,
    (_m, num: string, unit: string) => `${num} ${magMap[unit.toLowerCase()] || unit} pesos`,
  );
  text = text.replace(/(?:₱|php\.?\s*)(\d[\d,]*(?:\.\d+)?)/gi, "$1 pesos");
  text = text.replace(/(\d+(?:\.\d+)?)\s*%/g, "$1 percent");

  // Natural English pronunciation for standalone 4-digit historical/modern years (1100-2099)
  // Allows trailing sentence punctuation (",", ".", "?", "!") while skipping decimals/thousands (2026.5, 2026,000)
  text = text.replace(
    /(?<![\d₱$#:/-]|[.,]\d)\b(1[1-9]\d{2}|20\d{2})\b(?![\d:/%-]|[.,]\d|\s*(?:pesos|php|usd|dollars|gb|mb|kb|tb|hz|khz|px|ms|am|pm)\b)/gi,
    (_match, yr: string) => yearToSpokenEnglish(Number(yr)),
  );

  // Split common colloquial Tagalog question tag "diba" -> "di ba" for clearer syllable lift
  text = text.replace(/\bdiba\b/gi, (m) => (m[0] === m[0].toUpperCase() ? "Di ba" : "di ba"));

  // Add a subtle breathing comma before trailing Filipino/regional question tags when missing
  // Supports Tagalog (di ba, hindi ba, tama ba), Bisaya (dili ba), Ilonggo (indi bala), Ilocano (saan kadi), Batangueño (hindi ga)
  text = text.replace(
    /(\S+\s+\S+)(?<![,;:!?.\-])\s+(di ba|hindi ba|tama ba|dili ba|indi bala|saan kadi|hindi ga)\s*(\?+!*)$/i,
    "$1, $2$3",
  );

  return text.trim();
}

/**
 * Classifies the final punctuation of a spoken beat for prosody control.
 */
export function classifyPunctuationTone(text: string): PunctuationTone {
  const cleaned = text.trim().replace(/["')\]\u201D\u2019]+$/g, "").trim();
  if (!cleaned) return "statement";
  if (/(?:\?!|!\?)+$/.test(cleaned)) return "surprised_question";
  if (/\?+$/.test(cleaned)) return "question";
  if (/!+$/.test(cleaned)) return "exclamation";
  if (/(?:\.{3}|\u2026)$/.test(cleaned)) return "ellipsis";
  if (/[,;:]$/.test(cleaned)) return "continuation";
  return "statement";
}

export function defaultPauseForTone(tone: PunctuationTone, fallbackPause = 0.38): number {
  switch (tone) {
    case "surprised_question":
      return 0.52;
    case "question":
      return 0.48;
    case "exclamation":
      return 0.42;
    case "ellipsis":
      return 0.50;
    case "continuation":
      return 0.24;
    default:
      return Math.min(0.50, Math.max(0.36, fallbackPause));
  }
}

const ABBREVIATIONS = new Set([
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "atty",
  "engr",
  "sen",
  "rep",
  "gov",
  "pres",
  "gen",
  "capt",
  "sgt",
  "brgy",
  "st",
  "jr",
  "sr",
  "inc",
  "corp",
  "ltd",
  "no",
  "ph",
  "vs",
  "etc",
  "e.g",
  "i.e",
  "u.s",
  "u.k",
]);

function isAbbreviationBeforeDot(text: string, dotIndex: number): boolean {
  let start = dotIndex - 1;
  while (start >= 0 && /[a-zA-Z.]/.test(text[start])) start--;
  const token = text.slice(start + 1, dotIndex).toLowerCase();
  if (!token) return false;
  if (ABBREVIATIONS.has(token)) return true;
  if (/^[a-z]$/.test(token)) return true;
  return false;
}

function capitalizeClauseStart(s: string): string {
  const trimmed = s.trim();
  if (!trimmed) return trimmed;
  return trimmed.replace(/^([a-z])/, (m) => m.toUpperCase());
}

/**
 * Splits overly long comma/semicolon-heavy sentences (> 95 chars) at a natural
 * balanced clause boundary so every chunk stays expressive (30-95 chars) with
 * a crisp 0.24s breathing pause at the comma instead of rushing dere-deretso.
 * Never splits tiny clauses (< 30 chars) so VoxCPM2 never hallucinates short fragments.
 */
function splitLongSentenceAtClause(
  sentence: string,
  tone: PunctuationTone,
  fallbackPause: number,
  clauseTargetMax = 95,
): PunctuatedSentence[] {
  const clean = sentence.trim();
  if (clean.length <= clauseTargetMax) {
    return [{ text: clean, tone, pauseAfter: defaultPauseForTone(tone, fallbackPause) }];
  }

  // Find candidate split points at ", ", "; ", ": " with at least 30 chars on both sides
  const minSide = 30;
  const candidates: number[] = [];
  for (let i = minSide; i <= clean.length - minSide; i++) {
    const ch = clean[i];
    if ((ch === "," || ch === ";" || ch === ":") && i + 1 < clean.length && /\s/.test(clean[i + 1])) {
      // Skip thousands separator like 1,000
      if (ch === "," && i > 0 && /\d/.test(clean[i - 1]) && /\d/.test(clean[i + 1])) continue;
      candidates.push(i);
    }
  }

  if (candidates.length === 0) {
    return [{ text: clean, tone, pauseAfter: defaultPauseForTone(tone, fallbackPause) }];
  }

  // Pick the comma closest to the midpoint so both halves feel balanced & natural
  const mid = clean.length / 2;
  let bestIdx = candidates[0];
  let bestDist = Math.abs(bestIdx - mid);
  for (const idx of candidates) {
    const d = Math.abs(idx - mid);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = idx;
    }
  }

  const left = clean.slice(0, bestIdx + 1).trim();
  const right = capitalizeClauseStart(clean.slice(bestIdx + 1));

  // Recursively handle very long 200+ char multi-comma sentences if right side is still > clauseTargetMax
  const leftPart: PunctuatedSentence = {
    text: left,
    tone: "continuation",
    pauseAfter: defaultPauseForTone("continuation", fallbackPause),
  };
  const rightParts =
    right.length > clauseTargetMax + 25
      ? splitLongSentenceAtClause(right, tone, fallbackPause, clauseTargetMax)
      : [{ text: right, tone, pauseAfter: defaultPauseForTone(tone, fallbackPause) }];

  return [leftPart, ...rightParts];
}

/**
 * Splits a text block into natural, punctuation-aware phrasing beats so VoxCPM2
 * honors EVERY period (.), comma (,), question mark (?), exclamation (!), and
 * ellipsis (...) with real breathing pauses and rich vocal emotion instead of
 * rushing dere-deretso in one flat breath.
 */
export function splitTextByPunctuation(
  text: string,
  options: { maxChars?: number; defaultPauseSec?: number; smartIntonation?: boolean } = {},
): PunctuatedSentence[] {
  const clean = text.trim();
  if (!clean) return [];

  const maxChars = options.maxChars ?? 320;
  const fallbackPause = options.defaultPauseSec ?? 0.38;
  const smart = options.smartIntonation !== false;

  // Step 1: Parse atomic sentences safely (protecting abbreviations & decimals)
  const rawSentences: string[] = [];
  let segStart = 0;
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (ch === "." || ch === "!" || ch === "?" || ch === "\u2026") {
      if (ch === "." && i > 0 && i + 1 < clean.length && /\d/.test(clean[i - 1]) && /\d/.test(clean[i + 1])) {
        i++;
        continue;
      }

      let end = i;
      while (end + 1 < clean.length && /[.!?\u2026]/.test(clean[end + 1])) {
        end++;
      }
      while (end + 1 < clean.length && /["')\]]/.test(clean[end + 1])) {
        end++;
      }

      const punctRun = clean.slice(i, end + 1);
      const isSingleDot = punctRun === ".";
      const isEllipsis = /^\.{2,}$|^\u2026$/.test(punctRun.replace(/["')\]]+$/g, ""));

      const atEnd = end + 1 >= clean.length;
      const nextIsSpace = !atEnd && /\s/.test(clean[end + 1]);

      if (atEnd || nextIsSpace) {
        if (isSingleDot && isAbbreviationBeforeDot(clean, i)) {
          i = end + 1;
          continue;
        }
        if (isEllipsis && !atEnd) {
          let nextNonSpace = end + 1;
          while (nextNonSpace < clean.length && /\s/.test(clean[nextNonSpace])) nextNonSpace++;
          if (nextNonSpace < clean.length && /[a-z]/.test(clean[nextNonSpace])) {
            i = end + 1;
            continue;
          }
        }

        const piece = clean.slice(segStart, end + 1).trim();
        if (piece) rawSentences.push(piece);
        segStart = end + 1;
        while (segStart < clean.length && /\s/.test(clean[segStart])) segStart++;
        i = segStart;
        continue;
      }
    }
    i++;
  }
  const remainder = clean.slice(segStart).trim();
  if (remainder) rawSentences.push(remainder);

  if (rawSentences.length === 0) return [];

  // Legacy literal mode when smartIntonation === false: pack up to maxChars
  if (!smart) {
    const out: PunctuatedSentence[] = [];
    let buf = "";
    for (const s of rawSentences) {
      if (buf && buf.length + 1 + s.length > maxChars) {
        const tone = classifyPunctuationTone(buf);
        out.push({ text: buf.trim(), tone, pauseAfter: fallbackPause });
        buf = s;
      } else {
        buf = buf ? `${buf} ${s}` : s;
      }
    }
    if (buf.trim()) {
      const tone = classifyPunctuationTone(buf);
      out.push({ text: buf.trim(), tone, pauseAfter: fallbackPause });
    }
    return out;
  }

  // Smart Pauses & Expressive Intonation Mode:
  // 1. Honor EVERY period (.), question (?), exclamation (!), and ellipsis (...) with its own beat & pause!
  //    Only merge ultra-short 1-2 word fragments (<= 16 chars, e.g. "Oo." or "Grabe!") with a same-tone
  //    neighbor so VoxCPM2 never hallucinates on tiny fragments.
  // 2. Break long comma-heavy sentences (> 95 chars) cleanly at a balanced comma with a 0.24s comma pause.
  const mergedTiny: Array<{ text: string; tone: PunctuationTone }> = [];
  for (const s of rawSentences) {
    const tone = classifyPunctuationTone(s);
    const prev = mergedTiny[mergedTiny.length - 1];
    const shouldMergeTinyOpener =
      prev &&
      prev.text.length <= 16 &&
      prev.tone === tone &&
      (tone === "statement" || tone === "exclamation") &&
      prev.text.length + 1 + s.length <= maxChars;

    if (shouldMergeTinyOpener) {
      prev.text = `${prev.text} ${s}`;
    } else {
      mergedTiny.push({ text: s, tone });
    }
  }

  const finalChunks: PunctuatedSentence[] = [];
  for (const seg of mergedTiny) {
    const parts = splitLongSentenceAtClause(seg.text, seg.tone, fallbackPause, 95);
    finalChunks.push(...parts);
  }
  return finalChunks;
}

const STUDIO_MIC_ANCHOR = "close-mic studio condenser microphone, soundproof vocal booth";

/**
 * Builds vivid, timbre-safe VoxCPM2 prosody & acting cues anchored in a dry
 * close-mic studio condenser vocal booth (zero indoor/room-mic drift, zero
 * age/gender drift) with genuine human emotion, rising "?" pitch, lively "!"
 * punch, and deliberate unhurried pauses on "," and ".".
 */
export function buildProsodyCue(params: {
  baseCue?: string;
  tone: PunctuationTone;
  voiceDefaultEmotion?: string;
  smartIntonation?: boolean;
}): string | undefined {
  const base = params.baseCue?.trim() || "";
  if (params.smartIntonation === false) {
    return base || undefined;
  }

  const lower = base.toLowerCase();
  const hasStudioAnchor = /microphone|condenser|vocal booth/i.test(lower);
  const withStudio = (cue: string) =>
    hasStudioAnchor || /microphone|condenser|vocal booth/i.test(cue)
      ? cue
      : `${STUDIO_MIC_ANCHOR}, ${cue}`;

  const isGroundedVoice =
    params.voiceDefaultEmotion === "serious" ||
    params.voiceDefaultEmotion === "suspense" ||
    params.voiceDefaultEmotion === "sad";

  if (params.tone === "surprised_question") {
    if (base) {
      return withStudio(
        /question|rising/i.test(lower)
          ? base
          : `${base}, surprised animated questioning tone, clear rising questioning intonation at the end`,
      );
    }
    return withStudio(
      "genuinely surprised expressive tone, animated pitch variation, clear rising questioning intonation, controlled studio volume",
    );
  }

  if (params.tone === "question") {
    if (base) {
      return withStudio(
        /question|rising/i.test(lower)
          ? base
          : `${base}, expressive pacing with natural pauses, clear rising questioning intonation at the end`,
      );
    }
    return withStudio(
      isGroundedVoice
        ? "serious expressive tone, unhurried pace with clear pauses, asking a direct question with rising questioning intonation"
        : "expressive animated curious tone, warm smiling delivery, unhurried pace with natural pauses, clear rising questioning intonation",
    );
  }

  if (params.tone === "exclamation") {
    if (base) {
      return withStudio(
        /exclam|emphat|amazed|excited/i.test(lower)
          ? base
          : `${base}, lively expressive exclamation with warm emphasis and natural pauses, controlled studio volume`,
      );
    }
    return withStudio(
      isGroundedVoice
        ? "firm emphatic expressive exclamation, deliberate punchy emphasis and warmth, clear pauses, controlled studio volume"
        : "genuinely amazed expressive enthusiastic exclamation, lively warm pitch variation, controlled studio volume",
    );
  }

  if (params.tone === "continuation") {
    if (base) {
      return withStudio(
        /pause|unhurried/i.test(lower)
          ? base
          : `${base}, unhurried pace with clear natural pauses at commas`,
      );
    }
    return withStudio(
      isGroundedVoice
        ? "authoritative warm expressive delivery, unhurried deliberate pacing, clear natural pauses at commas"
        : "warm expressive engaging storytelling, animated pitch variation, unhurried pace with clear natural pauses at commas",
    );
  }

  if (params.tone === "ellipsis") {
    if (base) {
      return withStudio(
        /pause|slow|trail/i.test(lower)
          ? base
          : `${base}, slower deliberate pace with gentle suspenseful trailing pause`,
      );
    }
    return withStudio(
      "warm expressive thoughtful tone, slower deliberate pace, gentle suspenseful trailing pause",
    );
  }

  // Statement ("."): natural studio emotion and comma/period pacing
  if (base) {
    return withStudio(
      /pause|unhurried|deliberate/i.test(lower)
        ? base
        : `${base}, expressive natural intonation, unhurried pace with clear pauses at commas`,
    );
  }
  return withStudio(
    isGroundedVoice
      ? "authoritative warm expressive broadcast delivery, unhurried deliberate pacing, clear emphasis and natural pauses at commas"
      : "warm expressive engaging storytelling, animated pitch variation, unhurried pace with clear natural pauses at commas",
  );
}
