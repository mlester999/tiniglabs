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
  warmthDb: number;        // 120-160 Hz chest body
  warmthHz: number;
  antiMudDb: number;       // 420 Hz mud reduction
  presenceDb: number;      // 2400 Hz clarity (below sibilance)
  deessIntensity: number;  // 0.0 - 1.0
  deessAmount: number;     // 0.0 - 1.0
  sibilanceCutDb: number;  // 6800 Hz notch (-8 to 0 dB)
  airDb: number;           // 9000 Hz high-shelf (-6 to +3 dB)
  compRatio: number;       // 1.5 - 4.0
  lufs: number;            // -14, -16, -18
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
  previewPath?: string;
  avatarPath?: string;
  builtin: boolean;
  commercialSafe: boolean;
  pinned?: boolean;
  sampleText?: string;
  designPrompt?: string;
  createdAt?: string;
}

export interface EmotionPreset {
  id: string;
  label: string;
  shortDesc: string;
  prompt: string;
  color: string;
}

export type PunctuationTone =
  | "statement"
  | "continuation"
  | "question"
  | "surprised_question"
  | "exclamation"
  | "ellipsis";

export interface DirectorSpeakBeat {
  kind: "speak";
  voiceId?: string;
  emotionId?: string;
  cue?: string;
  text: string;
  punctuationTone?: PunctuationTone;
}

export interface DirectorPauseBeat {
  kind: "pause";
  seconds: number;
}

export type DirectorItem = DirectorSpeakBeat | DirectorPauseBeat;

export interface ParsedScriptPreview {
  items: DirectorItem[];
  beatCount: number;
  totalChars: number;
  totalPauseSec: number;
  estimatedDurationSec: number;
  voicesUsed: string[];
  emotionsUsed: string[];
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
  vkDevice: string; // GPU device index ("0", "1") or "cpu"
  outputDir: string;
  defaultVoice: string;
  defaultMastering: MasteringPresetId;
  defaultPauseSec: number;
  defaultSeed: number;
  defaultTemp: number;
  port: number;
  measuredFps?: number; // Self-calibrated live frames/sec on this machine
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
  score: number; // 0 - 100
  accelerator: "gpu" | "igpu" | "cpu";
  acceleratorName: string;
  cpuModel: string;
  cpuCores: number;
  ramTotalGb: number;
  ramFreeGb: number;
  vramTotalMb?: number;
  vramFreeMb?: number;
  estRtf: number; // seconds of compute per 1s of audio (lower = faster)
  estFps: number; // frames/sec (VoxCPM2 audio is ~6.25 frames/sec)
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

export interface RenderRequest {
  script: string;
  voiceId?: string;
  voiceDesign?: string;
  emotion?: string;
  mastering?: Partial<MasteringSettings> & { preset?: MasteringPresetId };
  format?: OutputFormat;
  pauseSec?: number;
  seed?: number;
  temp?: number;
  maxChars?: number;
  smartIntonation?: boolean;
  outputPath?: string;
  title?: string;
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
  rawFilePath?: string;
  fileName: string;
  srtPath?: string;
  srtFileName?: string;
  sizeBytes: number;
  mastering: MasteringSettings;
  seed: number;
  temp: number;
  elapsedSec: number;
  peaks: number[];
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
  pauseSec?: number;
  seed?: number;
  temp?: number;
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

export interface ScriptTemplate {
  id: string;
  name: string;
  channel: string;
  defaultVoice: string;
  defaultMastering: MasteringPresetId;
  script: string;
}
