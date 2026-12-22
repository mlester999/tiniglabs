import type {
  AppConfig,
  BatchQueueItem,
  BatchQueueSnapshot,
  EmotionPreset,
  GitHubRepoStats,
  GlossaryEntry,
  HardwareHealth,
  IntegrationSnippets,
  MasteringPresetId,
  MasteringSettings,
  OutputFormat,
  RenderProgressEvent,
  RenderRecord,
  ScriptTemplate,
  SetupProgressEvent,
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
  // --- 1-Click In-App Setup Downloader ---
  getSetupStatus: () =>
    jsonFetch<{ active: boolean; jobId: string | null; event: SetupProgressEvent | null }>(
      "/api/setup/status",
    ),
  startSetup: (force = false) =>
    jsonFetch<{ jobId: string; event: SetupProgressEvent }>("/api/setup/start", {
      method: "POST",
      body: JSON.stringify({ force }),
    }),
  cancelSetup: (jobId: string) =>
    jsonFetch<{ ok: boolean }>(`/api/setup/${encodeURIComponent(jobId)}/cancel`, {
      method: "POST",
    }),
  subscribeSetup: (jobId: string, onEvent: (ev: SetupProgressEvent) => void): (() => void) => {
    const es = new EventSource(`/api/setup/${encodeURIComponent(jobId)}/stream`);
    es.onmessage = (msg) => {
      try {
        const ev = JSON.parse(msg.data) as SetupProgressEvent;
        onEvent(ev);
        if (["completed", "failed", "cancelled"].includes(ev.stage)) {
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
  // --- Filipino / Taglish Pronunciation Glossary ---
  getGlossary: () =>
    jsonFetch<{ entries: GlossaryEntry[]; presets: Array<Omit<GlossaryEntry, "id">> }>(
      "/api/glossary",
    ),
  saveGlossary: (entries: Array<Partial<GlossaryEntry>>) =>
    jsonFetch<{ entries: GlossaryEntry[] }>("/api/glossary", {
      method: "PUT",
      body: JSON.stringify({ entries }),
    }),
  previewGlossary: (text: string, entries?: GlossaryEntry[]) =>
    jsonFetch<{ original: string; spoken: string }>("/api/glossary/preview", {
      method: "POST",
      body: JSON.stringify({ text, entries }),
    }),
  // --- Batch Script Queue ---
  getBatch: () => jsonFetch<BatchQueueSnapshot>("/api/batch"),
  enqueueBatch: (payload: {
    items?: Array<{
      title?: string;
      script: string;
      voiceId?: string;
      format?: OutputFormat;
      masteringPreset?: MasteringPresetId;
      smartIntonation?: boolean;
    }>;
    bulkText?: string;
    voiceId?: string;
    format?: OutputFormat;
    masteringPreset?: MasteringPresetId;
    smartIntonation?: boolean;
    autoStart?: boolean;
  }) =>
    jsonFetch<{ added: BatchQueueItem[]; snapshot: BatchQueueSnapshot }>("/api/batch/enqueue", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  startBatch: () => jsonFetch<BatchQueueSnapshot>("/api/batch/start", { method: "POST" }),
  pauseBatch: () => jsonFetch<BatchQueueSnapshot>("/api/batch/pause", { method: "POST" }),
  cancelBatchCurrent: () =>
    jsonFetch<{ ok: boolean; snapshot: BatchQueueSnapshot }>("/api/batch/cancel-current", {
      method: "POST",
    }),
  clearCompletedBatch: () =>
    jsonFetch<{ removed: number; snapshot: BatchQueueSnapshot }>("/api/batch/clear-completed", {
      method: "POST",
    }),
  retryBatchItem: (id: string) =>
    jsonFetch<{ ok: boolean; snapshot: BatchQueueSnapshot }>(
      `/api/batch/${encodeURIComponent(id)}/retry`,
      { method: "POST" },
    ),
  removeBatchItem: (id: string) =>
    jsonFetch<{ ok: boolean; snapshot: BatchQueueSnapshot }>(
      `/api/batch/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),
  subscribeBatch: (onSnapshot: (snap: BatchQueueSnapshot) => void): (() => void) => {
    const es = new EventSource("/api/batch/stream");
    es.onmessage = (msg) => {
      try {
        onSnapshot(JSON.parse(msg.data) as BatchQueueSnapshot);
      } catch {
        // ignore
      }
    };
    es.onerror = () => {
      // EventSource retries automatically on transient disconnects
    };
    return () => es.close();
  },
};
