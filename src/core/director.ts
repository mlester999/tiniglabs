import type { DirectorItem, EmotionPreset, ParsedScriptPreview } from "./types.js";
import { splitTextByPunctuation } from "./prosody.js";

export const EMOTIONS: EmotionPreset[] = [
  {
    id: "curious",
    label: "Curious",
    shortDesc: "Leaning in, warm inviting hook",
    prompt: "curious, warm conversational storyteller, leaning in closely, natural unhurried pace",
    color: "#38BDF8",
  },
  {
    id: "suspense",
    label: "Suspense",
    shortDesc: "Soft, hushed, atmospheric slow pace",
    prompt: "soft hushed suspenseful storytelling tone, slower pace, building atmosphere with genuine emotion",
    color: "#A855F7",
  },
  {
    id: "whisper",
    label: "Whisper",
    shortDesc: "Intimate quiet mystery & tension",
    prompt: "very soft intimate whispery storytelling voice, quiet mysterious suspense, slow careful pauses",
    color: "#6366F1",
  },
  {
    id: "amused",
    label: "Amused",
    shortDesc: "Wry smiling plot-twist banter",
    prompt: "playful, amused, wry smiling storytelling tone like sharing a funny plot twist with a friend, controlled close-mic studio volume, never shouting",
    color: "#F59E0B",
  },
  {
    id: "kwela",
    label: "Kwela",
    shortDesc: "Witty Pinoy humor, smiling, non-OA",
    prompt: "lighthearted witty Pinoy storyteller, smiling upbeat conversational tone, playful comedic timing at controlled close-mic studio volume, never shouting",
    color: "#FB923C",
  },
  {
    id: "amazed",
    label: "Amazed",
    shortDesc: "Genuine enthusiastic reveal (no shouting)",
    prompt: "genuinely amazed and expressive, warm enthusiastic reveal at controlled studio volume, never screaming",
    color: "#EC4899",
  },
  {
    id: "serious",
    label: "Serious",
    shortDesc: "Grounded broadcast news authority",
    prompt: "calm serious grounded broadcast tone, measured authoritative delivery with thoughtful pauses",
    color: "#94A3B8",
  },
  {
    id: "sad",
    label: "Heartfelt",
    shortDesc: "Gentle empathetic somber delivery",
    prompt: "gentle empathetic somber storytelling tone, soft emotional delivery, slower heartfelt pace",
    color: "#60A5FA",
  },
  {
    id: "excited",
    label: "Excited",
    shortDesc: "Lively upbeat high-retention energy",
    prompt: "lively energetic upbeat tone, enthusiastic bright delivery without screaming",
    color: "#EF4444",
  },
  {
    id: "warm",
    label: "Warm",
    shortDesc: "Friendly heartfelt storyteller close",
    prompt: "warm smiling relatable Filipino storyteller, relaxed heartfelt closing tone",
    color: "#10B981",
  },
  {
    id: "neutral",
    label: "Natural",
    shortDesc: "Pure voice timbre, no acting override",
    prompt: "",
    color: "#64748B",
  },
];

export const EMOTION_MAP = new Map<string, EmotionPreset>(EMOTIONS.map((e) => [e.id, e]));

export function resolveEmotionCue(tag?: string): { emotionId?: string; cue?: string } {
  if (!tag) return {};
  const trimmed = tag.trim();
  if (!trimmed) return {};
  if (trimmed.toLowerCase().startsWith("act:")) {
    const custom = trimmed.slice(4).trim();
    return custom ? { emotionId: "custom", cue: custom } : {};
  }
  const preset = EMOTION_MAP.get(trimmed.toLowerCase());
  if (preset) {
    return preset.prompt ? { emotionId: preset.id, cue: preset.prompt } : { emotionId: preset.id };
  }
  return { emotionId: "custom", cue: trimmed };
}

const PAUSE_RE = /\[pause\s+([0-9]+(?:\.[0-9]+)?)s?\]/gi;
const VOICE_TAG_RE = /^(?:\[voice\s*:\s*([a-zA-Z0-9_-]+)\]|@([a-zA-Z0-9_-]+))\s*/i;
const EMOTION_TAG_RE = /^\[(act\s*:\s*[^\]]+|[a-zA-Z_]+)\]\s*/i;

export function splitLongSegment(text: string, maxChars = 320): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  let buf = "";
  for (const s of sentences) {
    if (buf && buf.length + 1 + s.length > maxChars) {
      out.push(buf.trim());
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

export function parseDirectorScript(
  rawScript: string,
  options: {
    defaultVoiceId?: string;
    defaultEmotion?: string;
    defaultPauseSec?: number;
    maxChars?: number;
    smartIntonation?: boolean;
  } = {},
): ParsedScriptPreview {
  const defaultPause = options.defaultPauseSec ?? 0.45;
  const maxChars = options.maxChars ?? 320;
  const smartIntonation = options.smartIntonation !== false;
  const defaultResolved = resolveEmotionCue(options.defaultEmotion);

  const items: DirectorItem[] = [];
  const hasDirectorSyntax =
    /\[pause\s+[0-9]/i.test(rawScript) ||
    /^\s*(?:\[(?:act\s*:|voice\s*:|[a-zA-Z_]+\])|@[a-zA-Z0-9_-]+)/m.test(rawScript);

  const blocks = hasDirectorSyntax
    ? rawScript.split(/\r?\n/).map((l) => l.trim())
    : rawScript
        .trim()
        .split(/\r?\n\s*\r?\n+/)
        .map((p) => p.replace(/\r?\n/g, " ").trim())
        .filter(Boolean);

  let activeVoiceId = options.defaultVoiceId;

  for (const block of blocks) {
    if (!block) {
      if (items.length > 0 && items[items.length - 1].kind === "speak") {
        items.push({ kind: "pause", seconds: defaultPause });
      }
      continue;
    }

    // Split inline [pause X] tokens
    const tokens: Array<{ kind: "text"; value: string } | { kind: "pause"; seconds: number }> = [];
    let lastIdx = 0;
    PAUSE_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = PAUSE_RE.exec(block)) !== null) {
      const before = block.slice(lastIdx, m.index).trim();
      if (before) tokens.push({ kind: "text", value: before });
      tokens.push({ kind: "pause", seconds: Math.max(0.05, Math.min(10, Number(m[1]))) });
      lastIdx = m.index + m[0].length;
    }
    const tail = block.slice(lastIdx).trim();
    if (tail) tokens.push({ kind: "text", value: tail });

    for (const tok of tokens) {
      if (tok.kind === "pause") {
        if (items.length > 0) {
          const prev = items[items.length - 1];
          if (prev.kind === "pause") {
            prev.seconds = Math.max(prev.seconds, tok.seconds);
          } else {
            items.push({ kind: "pause", seconds: tok.seconds });
          }
        }
        continue;
      }

      let seg = tok.value.trim();
      let beatVoice = activeVoiceId;
      let emotionId = defaultResolved.emotionId;
      let cue = defaultResolved.cue;

      // Consume leading [voice: id] / @id and [emotion] tags in either order
      for (let pass = 0; pass < 3; pass++) {
        const vm = seg.match(VOICE_TAG_RE);
        if (vm) {
          beatVoice = (vm[1] || vm[2]).trim();
          activeVoiceId = beatVoice;
          seg = seg.slice(vm[0].length).trim();
          continue;
        }
        const em = seg.match(EMOTION_TAG_RE);
        if (em) {
          const rawTag = em[1].trim();
          if (rawTag.toLowerCase().startsWith("act:") || EMOTION_MAP.has(rawTag.toLowerCase())) {
            const resolved = resolveEmotionCue(rawTag);
            emotionId = resolved.emotionId;
            cue = resolved.cue;
            seg = seg.slice(em[0].length).trim();
            continue;
          }
        }
        break;
      }

      if (!seg) continue;

      const subChunks = splitTextByPunctuation(seg, {
        maxChars,
        defaultPauseSec: defaultPause,
        smartIntonation,
      });
      for (let i = 0; i < subChunks.length; i++) {
        if (items.length > 0 && items[items.length - 1].kind === "speak") {
          items.push({ kind: "pause", seconds: defaultPause });
        }
        items.push({
          kind: "speak",
          voiceId: beatVoice,
          emotionId,
          cue,
          text: subChunks[i].text,
          punctuationTone: subChunks[i].tone,
        });
        if (i < subChunks.length - 1) {
          items.push({ kind: "pause", seconds: subChunks[i].pauseAfter });
        }
      }
    }
  }

  while (items.length > 0 && items[items.length - 1].kind === "pause") {
    items.pop();
  }

  let beatCount = 0;
  let totalChars = 0;
  let totalPauseSec = 0;
  const voicesSet = new Set<string>();
  const emotionsSet = new Set<string>();

  for (const item of items) {
    if (item.kind === "pause") {
      totalPauseSec += item.seconds;
    } else {
      beatCount++;
      totalChars += item.text.length;
      if (item.voiceId) voicesSet.add(item.voiceId);
      if (item.emotionId) emotionsSet.add(item.emotionId);
    }
  }

  // Empirical Tagalog/English speech rate: ~14.5 chars/sec in storytelling delivery
  const estimatedDurationSec = Math.round((totalChars / 14.5 + totalPauseSec) * 10) / 10;

  return {
    items,
    beatCount,
    totalChars,
    totalPauseSec: Math.round(totalPauseSec * 100) / 100,
    estimatedDurationSec,
    voicesUsed: [...voicesSet],
    emotionsUsed: [...emotionsSet],
  };
}

export function serializeDirectorItems(
  items: DirectorItem[],
  defaultVoiceId?: string,
): string {
  const lines: string[] = [];
  let currentVoice = defaultVoiceId;
  for (const item of items) {
    if (item.kind === "pause") {
      lines.push(`[pause ${Number(item.seconds.toFixed(2))}]`);
    } else {
      const prefixes: string[] = [];
      if (item.voiceId && item.voiceId !== currentVoice) {
        prefixes.push(`[voice: ${item.voiceId}]`);
        currentVoice = item.voiceId;
      }
      if (item.emotionId && item.emotionId !== "neutral") {
        if (item.emotionId === "custom" && item.cue) {
          prefixes.push(`[act: ${item.cue}]`);
        } else {
          prefixes.push(`[${item.emotionId}]`);
        }
      }
      lines.push(prefixes.length > 0 ? `${prefixes.join(" ")} ${item.text}` : item.text);
    }
  }
  return lines.join("\n");
}
