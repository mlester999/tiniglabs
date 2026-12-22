import type { PunctuationTone } from "./types.js";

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
 * pronounces years, currency/percents, and Filipino question tags naturally
 * without ever modifying the user's saved/displayed script.
 */
export function normalizeFilipinoSpeechText(raw: string): string {
  let text = raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

  // Currency & percentage clarity for Taglish scripts
  text = text.replace(/₱\s*(\d[\d,]*(?:\.\d+)?)/g, "$1 pesos");
  text = text.replace(/(\d+(?:\.\d+)?)\s*%/g, "$1 percent");

  // Natural English pronunciation for standalone 4-digit historical/modern years (1100-2099)
  // Allows trailing sentence punctuation (",", ".", "?", "!") while skipping decimals/thousands (2026.5, 2026,000)
  text = text.replace(
    /(?<![\d₱$#:/-]|[.,]\d)\b(1[1-9]\d{2}|20\d{2})\b(?![\d:/%-]|[.,]\d|\s*(?:pesos|php|usd|dollars|gb|mb|kb|tb|hz|khz|px|ms|am|pm)\b)/gi,
    (_match, yr: string) => yearToSpokenEnglish(Number(yr)),
  );

  // Split common colloquial Tagalog question tag "diba" -> "di ba" for clearer syllable lift
  text = text.replace(/\bdiba\b/gi, (m) => (m[0] === m[0].toUpperCase() ? "Di ba" : "di ba"));

  // Add a subtle breathing comma before trailing Filipino question tags when missing
  // e.g., "Parang teleserye lang di ba?" -> "Parang teleserye lang, di ba?"
  text = text.replace(
    /(\S+\s+\S+)(?<![,;:!?.\-])\s+(di ba|hindi ba|tama ba)\s*(\?+!*)$/i,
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
  return "statement";
}

export function defaultPauseForTone(tone: PunctuationTone, fallbackPause = 0.34): number {
  switch (tone) {
    case "surprised_question":
      return 0.48;
    case "question":
      return 0.45;
    case "exclamation":
      return 0.40;
    case "ellipsis":
      return 0.48;
    default:
      return Math.min(0.45, Math.max(0.28, fallbackPause));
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
  // Single capital initial like "J." or "F."
  if (/^[a-z]$/.test(token)) return true;
  return false;
}

/**
 * Splits a text block into natural, punctuation-aware phrasing chunks so VoxCPM2
 * never flattens "?" or "!" by racing past them in one continuous breath.
 *
 * Rules:
 * - Always isolates sentences ending in "?", "!", "?!", "!?" (except tiny 1-word exclamations
 *   immediately preceding another "!" sentence so "Grabe! Purong ginto pala!" stays punchy).
 * - Keeps short consecutive "." declarative sentences together (up to ~220 chars) so
 *   news paragraphs stay fast and cohesive.
 * - Never splits inside decimals (3.14) or abbreviations (Dr., Atty., Sen., Brgy.).
 */
export function splitTextByPunctuation(
  text: string,
  options: { maxChars?: number; defaultPauseSec?: number; smartIntonation?: boolean } = {},
): PunctuatedSentence[] {
  const clean = text.trim();
  if (!clean) return [];

  const maxChars = options.maxChars ?? 320;
  const fallbackPause = options.defaultPauseSec ?? 0.34;
  const smart = options.smartIntonation !== false;

  // Step 1: Parse atomic sentences safely
  const rawSentences: string[] = [];
  let segStart = 0;
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (ch === "." || ch === "!" || ch === "?" || ch === "\u2026") {
      // Skip decimals like 1.5 or 3.14
      if (ch === "." && i > 0 && i + 1 < clean.length && /\d/.test(clean[i - 1]) && /\d/.test(clean[i + 1])) {
        i++;
        continue;
      }

      // Consume run of punctuation (..., ?!, !!, ??)
      let end = i;
      while (end + 1 < clean.length && /[.!?\u2026]/.test(clean[end + 1])) {
        end++;
      }
      // Consume optional closing quotes/parens right after punctuation
      while (end + 1 < clean.length && /["')\]]/.test(clean[end + 1])) {
        end++;
      }

      const punctRun = clean.slice(i, end + 1);
      const isSingleDot = punctRun === ".";
      const isEllipsis = /^\.{2,}$|^\u2026$/.test(punctRun.replace(/["')\]]+$/g, ""));

      // Only break when followed by whitespace or end of string
      const atEnd = end + 1 >= clean.length;
      const nextIsSpace = !atEnd && /\s/.test(clean[end + 1]);

      if (atEnd || nextIsSpace) {
        if (isSingleDot && isAbbreviationBeforeDot(clean, i)) {
          i = end + 1;
          continue;
        }
        // Keep mid-sentence ellipsis like "hindi kahoy... kundi ginto." joined if followed by lowercase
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

  // Legacy mode when smartIntonation === false: only pack by maxChars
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

  // Smart Punctuation Mode:
  // - Never merge across ?, !, ?!, !? boundaries (except tiny <= 14 char exclamation opener + exclamation)
  // - Merge consecutive short "." statements up to min(maxChars, 220) for fast, natural flow
  const statementMergeLimit = Math.min(maxChars, 220);
  const grouped: PunctuatedSentence[] = [];

  for (const s of rawSentences) {
    const tone = classifyPunctuationTone(s);
    const prev = grouped[grouped.length - 1];

    const canMergeStatements =
      prev &&
      prev.tone === "statement" &&
      tone === "statement" &&
      prev.text.length + 1 + s.length <= statementMergeLimit;

    const canMergeTinyExclOpener =
      prev &&
      prev.tone === "exclamation" &&
      tone === "exclamation" &&
      prev.text.length <= 14 &&
      prev.text.length + 1 + s.length <= maxChars;

    if (canMergeStatements || canMergeTinyExclOpener) {
      prev.text = `${prev.text} ${s}`;
      prev.tone = tone;
      prev.pauseAfter = defaultPauseForTone(tone, fallbackPause);
    } else {
      grouped.push({
        text: s,
        tone,
        pauseAfter: defaultPauseForTone(tone, fallbackPause),
      });
    }
  }

  return grouped;
}

/**
 * Builds a concise, timbre-safe VoxCPM2 style cue that preserves reference speaker
 * identity (zero gender/age/persona drift) while steering rising "?" questions and
 * punchy "!" exclamations cleanly.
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
  const isGroundedVoice =
    params.voiceDefaultEmotion === "serious" ||
    params.voiceDefaultEmotion === "suspense" ||
    params.voiceDefaultEmotion === "sad";

  if (params.tone === "surprised_question") {
    if (base) {
      return /question|rising|surpris/i.test(lower)
        ? base
        : `${base}, surprised questioning tone`;
    }
    return "surprised, questioning tone";
  }

  if (params.tone === "question") {
    if (base) {
      return /question|rising/i.test(lower)
        ? base
        : `${base}, questioning tone`;
    }
    return isGroundedVoice ? "serious, questioning tone" : "curious, questioning tone";
  }

  if (params.tone === "exclamation") {
    if (base) {
      return /exclam|emphat|expressive|amazed|excited/i.test(lower)
        ? base
        : `${base}, expressive exclamation`;
    }
    return isGroundedVoice ? "emphatic, expressive tone" : "amazed, expressive";
  }

  if (params.tone === "ellipsis") {
    if (base) return base;
    return "thoughtful, gentle trailing pause";
  }

  return base || undefined;
}
