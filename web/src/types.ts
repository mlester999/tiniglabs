export type MasteringPresetId =
  | "broadcast_warm"
  | "story_warm"
  | "kwela_crisp"
  | "deep_bass"
  | "female_smooth"
  | "raw";

export type OutputFormat = "wav" | "mp3";

export interface MasteringSettings {
  preset: MasteringPresetId;
  enabled: boolean;
  highpassHz: number;
  warmthHz: number;
  warmthDb: number;
  antiMudDb: number;
  presenceDb: number;
  deessIntensity: number;
  deessAmount: number;
  sibilanceCutDb: number;
  airDb: number;
  compRatio: number;
  lufs: number;
}

export interface VoiceProfile {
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
  audioPath: string;
  audioUrl: string;
  avatarUrl?: string;
  builtin: boolean;
  commercialSafe: boolean;
  pinned?: boolean;
  sampleText?: string;
  designPrompt?: string;
}

export interface EmotionPreset {
  id: string;
  label: string;
  shortDesc: string;
  prompt: string;
  color: string;
}

export interface BeatCardData {
  uid: string;
  voiceId: string; // "" means inherit primary voice
  emotionId: string;
  customCue: string;
  text: string;
  pauseAfter: number;
}

export interface GpuDevice {
  index: string;
  name: string;
  vramFreeMb?: number;
  vramTotalMb?: number;
  isDiscrete: boolean;
}

export interface AppConfig {
  llamaTtsPath: string;
  modelPath: string;
  mmprojPath: string;
  vkDevice: string;
  outputDir: string;
  defaultVoice: string;
  defaultMastering: MasteringPresetId;
  defaultPauseSec: number;
  defaultSeed: number;
  defaultTemp: number;
  port: number;
}

export type PerformanceTier = "fast" | "decent" | "slow" | "incompatible";

export interface HardwareCheckItem {
  id: string;
  label: string;
  status: "great" | "ok" | "warn" | "fail";
  detail: string;
  percent: number;
}

export interface SystemPerformanceProfile {
  compatible: boolean;
  tier: PerformanceTier;
  tierLabel: string;
  headline: string;
  score: number;
  accelerator: "gpu" | "igpu" | "cpu";
  acceleratorName: string;
  cpuModel: string;
  cpuCores: number;
  ramTotalGb: number;
  ramFreeGb: number;
  vramTotalMb?: number;
  vramFreeMb?: number;
  estRtf: number;
  estFps: number;
  calibrated: boolean;
  estimates: {
    reel15sSec: number;
    reel45sSec: number;
    video3mSec: number;
  };
  checks: HardwareCheckItem[];
}

export interface HardwareHealth {
  ready: boolean;
  llamaTts: { found: boolean; path: string };
  model: { found: boolean; path: string; sizeMb: number };
  mmproj: { found: boolean; path: string; sizeMb: number };
  ffmpeg: { found: boolean; version: string; hasDeesser: boolean };
  devices: GpuDevice[];
  activeVkDevice: string;
  dataDir: string;
  outputDir: string;
  performance: SystemPerformanceProfile;
}

export interface RenderRecord {
  id: string;
  title: string;
  createdAt: string;
  script: string;
  voiceId: string;
  voiceName: string;
  voiceDesign?: string;
  beatCount: number;
  durationSec: number;
  sampleRate: number;
  format: OutputFormat;
  filePath: string;
  fileName: string;
  srtPath?: string;
  srtFileName?: string;
  sizeBytes: number;
  mastering: MasteringSettings;
  seed: number;
  temp: number;
  elapsedSec: number;
  peaks: number[];
  audioUrl: string;
  srtUrl?: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  spoken: string;
  matchCase?: boolean;
  wholeWord?: boolean;
  enabled: boolean;
  note?: string;
}

export type SetupStage =
  | "idle"
  | "engine"
  | "extracting"
  | "model"
  | "mmproj"
  | "configuring"
  | "completed"
  | "failed"
  | "cancelled";

export interface SetupProgressEvent {
  jobId: string;
  stage: SetupStage;
  stepIndex: number;
  stepTotal: number;
  percent: number;
  fileName?: string;
  downloadedMb?: number;
  totalMb?: number;
  message: string;
  error?: string;
  health?: HardwareHealth;
  config?: AppConfig;
}

export type BatchItemStatus = "queued" | "running" | "completed" | "failed" | "cancelled";

export interface BatchQueueItem {
  id: string;
  title: string;
  script: string;
  voiceId: string;
  format: OutputFormat;
  masteringPreset?: MasteringPresetId;
  smartIntonation: boolean;
  status: BatchItemStatus;
  percent: number;
  message: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  renderId?: string;
  filePath?: string;
  fileName?: string;
  srtPath?: string;
  srtFileName?: string;
  durationSec?: number;
  audioUrl?: string;
  srtUrl?: string;
  error?: string;
}

export interface BatchQueueSnapshot {
  running: boolean;
  paused: boolean;
  activeItemId: string | null;
  counts: {
    total: number;
    queued: number;
    running: number;
    completed: number;
    failed: number;
    cancelled: number;
  };
  items: BatchQueueItem[];
}

export interface RenderProgressEvent {
  jobId: string;
  status: "queued" | "running" | "mastering" | "completed" | "failed" | "cancelled";
  beatIndex: number;
  beatTotal: number;
  beatText?: string;
  beatCue?: string;
  framesGenerated?: number;
  framesPerSec?: number;
  etaRemainingSec?: number;
  elapsedSec?: number;
  percent: number;
  message: string;
  record?: RenderRecord;
  error?: string;
}

export interface ScriptTemplate {
  id: string;
  name: string;
  description?: string;
  channel: string;
  defaultVoice: string;
  defaultMastering: MasteringPresetId;
  script: string;
}

export interface IntegrationSnippets {
  localBinPath: string;
  installMdLocal: string;
  installMdGithub: string;
  lastMcpActivity: { lastTool: string; timestamp: string } | null;
  prompts: {
    claude: { local: string; github: string };
    codex: { local: string; github: string };
    antigravity: { local: string; github: string };
    cursor: { local: string; github: string };
    other: { local: string; github: string };
  };
  testPrompt: string;
  claudeCodeCli: string;
  claudeCodeNpx: string;
  claudeJson: string;
  codexCli: string;
  codexToml: string;
  antigravityJson: string;
  cursorJson: string;
  skillsAddGithub: string;
  skillsAddLocal: string;
  tools: Array<{ name: string; desc: string }>;
}

export interface GitHubRepoStats {
  repo: string;
  url: string;
  stars: number | null;
  forks: number | null;
  license: string;
  fetchedAt: string | null;
}
