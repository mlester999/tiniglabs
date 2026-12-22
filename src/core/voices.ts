import fs from "node:fs";
import path from "node:path";
import {
  getBuiltinVoicesDir,
  getCustomVoicesDir,
  getDataDir,
  getTemplatesPath,
} from "./config.js";
import { convertToReferenceWav } from "./audio.js";
import type { MasteringPresetId, ScriptTemplate, VoiceProfile } from "./types.js";

interface BuiltinManifestEntry {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  language: string;
  gender: "male" | "female" | "neutral";
  ageGroup: string;
  description: string;
  defaultMastering: MasteringPresetId;
  defaultEmotion: string;
  file: string;
  commercialSafe: boolean;
  pinned?: boolean;
  sampleText?: string;
  designPrompt?: string;
}

const LEGACY_VOICE_ALIASES: Record<string, string> = {
  reporter: "arturo",
  historyahe_story: "jomar",
  historyahe_prof: "marco",
  reporter_veteran: "ramon",
  reporter_bass: "ernesto",
  historyahe_kwela: "miggy",
  historyahe_bida: "paolo",
  historyahe_dj: "bong",
  docu: "dante",
  storyteller: "benjie",
  mystery: "lito",
  pinay_warm: "clarisse",
  pinay_vlogger: "trixie",
};

function getCustomRegistryPath(): string {
  const dir = path.join(getDataDir(), "voices");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "registry.json");
}

function loadBuiltinVoices(): VoiceProfile[] {
  const dir = getBuiltinVoicesDir();
  const manifestPath = path.join(dir, "manifest.json");
  if (!fs.existsSync(manifestPath)) return [];
  const entries = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as BuiltinManifestEntry[];
  return entries
    .map((e) => {
      const candidateAvatar = path.join(dir, "avatars", `${e.id}.webp`);
      const candidatePreview = path.join(dir, "previews", `${e.id}.mp3`);
      return {
        id: e.id,
        name: e.name,
        subtitle: e.subtitle,
        category: e.category,
        language: e.language,
        gender: e.gender,
        ageGroup: e.ageGroup,
        description: e.description,
        defaultMastering: e.defaultMastering,
        defaultEmotion: e.defaultEmotion,
        audioPath: path.join(dir, e.file),
        previewPath: fs.existsSync(candidatePreview) ? candidatePreview : undefined,
        avatarPath: fs.existsSync(candidateAvatar) ? candidateAvatar : undefined,
        builtin: true,
        commercialSafe: e.commercialSafe,
        pinned: e.pinned,
        sampleText: e.sampleText,
        designPrompt: e.designPrompt,
      };
    })
    .filter((v) => fs.existsSync(v.audioPath));
}

function loadCustomVoices(): VoiceProfile[] {
  const regPath = getCustomRegistryPath();
  if (!fs.existsSync(regPath)) return [];
  try {
    const list = JSON.parse(fs.readFileSync(regPath, "utf8")) as VoiceProfile[];
    return list.filter((v) => fs.existsSync(v.audioPath));
  } catch {
    return [];
  }
}

function saveCustomRegistry(voices: VoiceProfile[]): void {
  fs.writeFileSync(getCustomRegistryPath(), JSON.stringify(voices, null, 2), "utf8");
}

export function listVoices(): VoiceProfile[] {
  return [...loadBuiltinVoices(), ...loadCustomVoices()];
}

export function getVoice(id: string): VoiceProfile | undefined {
  const canonical = LEGACY_VOICE_ALIASES[id.toLowerCase()] || id;
  return listVoices().find((v) => v.id === canonical || v.id === id);
}

export function slugifyVoiceId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return slug || `voice_${Date.now()}`;
}

export async function addCustomVoice(params: {
  id?: string;
  name: string;
  subtitle?: string;
  category?: string;
  language?: string;
  gender?: "male" | "female" | "neutral";
  ageGroup?: string;
  description?: string;
  defaultMastering?: MasteringPresetId;
  defaultEmotion?: string;
  sourceAudioPath: string;
  designPrompt?: string;
  commercialSafe?: boolean;
}): Promise<VoiceProfile> {
  const existing = listVoices();
  let id = params.id ? slugifyVoiceId(params.id) : slugifyVoiceId(params.name);
  if (existing.some((v) => v.id === id && v.builtin)) {
    id = `${id}_custom`;
  }
  const dstPath = path.join(getCustomVoicesDir(), `${id}.wav`);
  await convertToReferenceWav(params.sourceAudioPath, dstPath);

  const profile: VoiceProfile = {
    id,
    name: params.name.trim(),
    subtitle: params.subtitle?.trim() || (params.designPrompt ? "Custom Voice Design" : "Custom Cloned Voice"),
    category: params.category?.trim() || "Custom Voices",
    language: params.language?.trim() || "Tagalog / English",
    gender: params.gender || "neutral",
    ageGroup: params.ageGroup?.trim() || "Adult",
    description: params.description?.trim() || params.designPrompt || "Custom voice saved to Tinig.",
    defaultMastering: params.defaultMastering || "story_warm",
    defaultEmotion: params.defaultEmotion || "neutral",
    audioPath: dstPath,
    builtin: false,
    commercialSafe: params.commercialSafe ?? true,
    pinned: false,
    designPrompt: params.designPrompt,
    createdAt: new Date().toISOString(),
  };

  const custom = loadCustomVoices().filter((v) => v.id !== id);
  custom.unshift(profile);
  saveCustomRegistry(custom);
  return profile;
}

export function deleteCustomVoice(id: string): boolean {
  const custom = loadCustomVoices();
  const target = custom.find((v) => v.id === id);
  if (!target) return false;
  const remaining = custom.filter((v) => v.id !== id);
  saveCustomRegistry(remaining);
  try {
    if (fs.existsSync(target.audioPath)) fs.unlinkSync(target.audioPath);
  } catch {
    // ignore
  }
  return true;
}

export function loadTemplates(): ScriptTemplate[] {
  const p = getTemplatesPath();
  if (!fs.existsSync(p)) return [];
  try {
    return JSON.parse(fs.readFileSync(p, "utf8")) as ScriptTemplate[];
  } catch {
    return [];
  }
}
