import type {
  AppConfig,
  EmotionPreset,
  GitHubRepoStats,
  HardwareHealth,
  IntegrationSnippets,
  MasteringPresetId,
  MasteringSettings,
  OutputFormat,
  RenderProgressEvent,
  RenderRecord,
  ScriptTemplate,
  VoiceProfile,
} from "./types";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getHealth: () => jsonFetch<{ health: HardwareHealth; config: AppConfig }>("/api/health"),
  saveConfig: (patch: Partial<AppConfig>) =>
    jsonFetch<{ health: HardwareHealth; config: AppConfig }>("/api/config", {
      method: "POST",
      body: JSON.stringify(patch),
    }),
  autodetectConfig: () =>
    jsonFetch<{ health: HardwareHealth; config: AppConfig }>("/api/config/autodetect", {
      method: "POST",
    }),
  getVoices: () => jsonFetch<VoiceProfile[]>("/api/voices"),
  deleteVoice: (id: string) =>
    jsonFetch<{ ok: boolean }>(`/api/voices/${encodeURIComponent(id)}`, { method: "DELETE" }),
  saveVoiceFromRender: (payload: {
    renderId: string;
    name: string;
    subtitle?: string;
    category?: string;
    gender?: string;
    ageGroup?: string;
    description?: string;
  }) =>
    jsonFetch<VoiceProfile>("/api/voices/save-from-render", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadVoice: async (formData: FormData): Promise<VoiceProfile> => {
    const res = await fetch("/api/voices/upload", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || "Upload failed");
    return data as VoiceProfile;
  },
  getEmotions: () => jsonFetch<EmotionPreset[]>("/api/emotions"),
  getMasteringPresets: () =>
    jsonFetch<Record<MasteringPresetId, MasteringSettings>>("/api/mastering-presets"),
  getTemplates: () => jsonFetch<ScriptTemplate[]>("/api/templates"),
  getIntegrations: () => jsonFetch<IntegrationSnippets>("/api/integrations"),
  getGitHubStats: () => jsonFetch<GitHubRepoStats>("/api/github/stats"),
  getRenders: () => jsonFetch<RenderRecord[]>("/api/renders"),
  revealRender: (id: string) =>
    jsonFetch<{ ok: boolean; path: string }>(`/api/renders/${encodeURIComponent(id)}/reveal`, {
      method: "POST",
    }),
  openOutputFolder: () =>
    jsonFetch<{ ok: boolean; path: string }>("/api/system/open-output-dir", {
      method: "POST",
    }),
  deleteRender: (id: string) =>
    jsonFetch<{ ok: boolean }>(`/api/renders/${encodeURIComponent(id)}`, { method: "DELETE" }),
  remasterRender: (
    id: string,
    mastering: Partial<MasteringSettings>,
    format?: OutputFormat,
  ) =>
    jsonFetch<RenderRecord>(`/api/renders/${encodeURIComponent(id)}/remaster`, {
      method: "POST",
      body: JSON.stringify({ mastering, format }),
    }),
  startRender: (payload: {
    script: string;
    voiceId?: string;
    voiceDesign?: string;
    emotion?: string;
    mastering?: Partial<MasteringSettings>;
    format?: OutputFormat;
    pauseSec?: number;
    smartIntonation?: boolean;
    seed?: number;
    temp?: number;
    title?: string;
  }) =>
    jsonFetch<{ jobId: string }>("/api/render", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelJob: (jobId: string) =>
    jsonFetch<{ ok: boolean }>(`/api/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: "POST",
    }),
  subscribeJob: (jobId: string, onEvent: (ev: RenderProgressEvent) => void): (() => void) => {
    const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/stream`);
    es.onmessage = (msg) => {
      try {
        const ev = JSON.parse(msg.data) as RenderProgressEvent;
        onEvent(ev);
        if (["completed", "failed", "cancelled"].includes(ev.status)) {
          es.close();
        }
      } catch {
        // ignore
      }
    };
    es.onerror = () => {
      es.close();
    };
    return () => es.close();
  },
};
