import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  Cpu,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  ShieldCheck,
  Sliders,
  Square,
  Terminal,
  Timer,
} from "lucide-react";
import { api } from "../api";
import {
  AgentBrandLogo,
  DeEsserCurveSvg,
  GitHubLogo,
  LiveEqBars,
  PhFlagBadge,
  PlatformEmblem,
  VoicePlate,
} from "./StudioVisualizer";
import { VoiceGenerationProgress } from "./VoiceGenerationProgress";
import { GitHubStarPill, HomeGitHubSupportBanner } from "./GitHubStarWidget";
import { SetupDownloaderCard } from "./SetupDownloaderCard";
import type {
  AppConfig,
  GitHubRepoStats,
  HardwareHealth,
  IntegrationSnippets,
  MasteringPresetId,
  RenderProgressEvent,
  RenderRecord,
  ScriptTemplate,
  VoiceProfile,
} from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

interface Props {
  voices: VoiceProfile[];
  templates: ScriptTemplate[];
  health: HardwareHealth | null;
  integrations: IntegrationSnippets | null;
  githubStats: GitHubRepoStats | null;
  playback: ActivePlayback;
  onOpenStudio: (voiceId?: string, initialScript?: string) => void;
  onLoadTemplate: (tpl: ScriptTemplate) => void;
  onOpenPage: (page: "studio" | "voices" | "batch" | "history" | "mcp" | "settings") => void;
  onOpenHardwareCheck: () => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
  onRenderComplete: (record: RenderRecord) => void;
  onSetupComplete?: (next: { health: HardwareHealth; config: AppConfig }) => void;
}

const FEATURED_ORDER = [
  "jomar",
  "arturo",
  "junrey",
  "marisol",
  "berto",
  "nilo",
  "marco",
  "clarisse",
  "ramon",
  "dante",
  "miggy",
  "benjie",
  "ernesto",
  "paolo",
  "bong",
  "lito",
  "trixie",
];

const QUICK_MOODS = [
  { tag: "[curious]", label: "Curious" },
  { tag: "[suspense]", label: "Suspense" },
  { tag: "[amused]", label: "Funny" },
  { tag: "[serious]", label: "Serious" },
  { tag: "[warm]", label: "Warm" },
  { tag: "[pause 0.6]", label: "+ 0.6s Pause" },
];

const FRIENDLY_STYLE_LABELS: Record<MasteringPresetId, string> = {
  broadcast_warm: "News Anchor",
  story_warm: "Warm Storyteller",
  kwela_crisp: "Upbeat Reels",
  deep_bass: "Deep Documentary",
  female_smooth: "Smooth Podcast",
  raw: "Natural (Unprocessed)",
};

const PAGE_SIZE = 3;

const QUICK_SAMPLE_SCRIPTS: Array<{ id: string; label: string; text: string }> = [
  {
    id: "history",
    label: "History Hook",
    text: "[curious] Alam mo ba, noong 1521, bago pa dumating ang mga Kastila, may mga datu na sa Pilipinas na literal na balot sa ginto mula ulo hanggang paa? [pause 0.6] [amused] Parang teleserye lang diba?",
  },
  {
    id: "news",
    label: "News Intro",
    text: "[serious] Sa pinakahuling ulat ngayong araw, masusing binabantayan ng publiko ang bagong panukala sa Senado. [pause 0.6] Alamin natin ang buong detalye at kung paano ito makakaapekto sa bawat Pilipino.",
  },
];

type HomeAgentId = "claude" | "codex" | "antigravity" | "cursor";

const HOME_AGENTS: Array<{ id: HomeAgentId; name: string; hint: string }> = [
  {
    id: "claude",
    name: "Claude Code",
    hint: "Open Claude Code in your terminal, paste this prompt, and press Enter:",
  },
  {
    id: "codex",
    name: "Codex",
    hint: "Open a new Codex chat, paste this prompt, and press Enter:",
  },
  {
    id: "antigravity",
    name: "Antigravity",
    hint: "Open a chat in Antigravity, paste this prompt, and press Enter:",
  },
  {
    id: "cursor",
    name: "Cursor",
    hint: "Open Cursor Chat (Ctrl+L), paste this prompt, and press Enter:",
  },
];

type LanguageTabId = "all" | "filipino" | "bisaya" | "ilonggo" | "ilocano" | "batangueno";

const LANGUAGE_TABS: Array<{
  id: LanguageTabId;
  label: string;
  match: (v: VoiceProfile) => boolean;
}> = [
  { id: "all", label: "All", match: () => true },
  {
    id: "filipino",
    label: "Filipino / Tagalog",
    match: (v) =>
      /tagalog|taglish|filipino/i.test(v.language) && !/batangue/i.test(v.language),
  },
  { id: "bisaya", label: "Bisaya", match: (v) => /bisaya|cebuano/i.test(v.language) },
  { id: "ilonggo", label: "Ilonggo", match: (v) => /ilonggo|hiligaynon/i.test(v.language) },
  { id: "ilocano", label: "Ilocano", match: (v) => /ilocano/i.test(v.language) },
  { id: "batangueno", label: "Batangueño", match: (v) => /batangue/i.test(v.language) },
];

const GITHUB_VOICE_REQUEST_URL =
  "https://github.com/mlester999/tiniglabs/issues/new?template=voice-request.yml";

export const HomePage: React.FC<Props> = ({
  voices,
  templates,
  health,
  integrations,
  githubStats,
  playback,
  onOpenStudio,
  onLoadTemplate,
  onOpenPage,
  onOpenHardwareCheck,
  onPlayTrack,
  onRenderComplete,
  onSetupComplete,
}) => {
  const [consoleMode, setConsoleMode] = useState<"audition" | "director" | "mcp">("audition");
  const [homeAgent, setHomeAgent] = useState<HomeAgentId>("codex");
  const [langTab, setLangTab] = useState<LanguageTabId>("all");
  const [selectedId, setSelectedId] = useState<string>("jomar");
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [slideNonce, setSlideNonce] = useState<number>(0);
  const [text, setText] = useState<string>(
    "Alam mo ba, noong 1521, bago pa dumating ang mga Kastila, may mga datu na sa Pilipinas na literal na balot sa ginto mula ulo hanggang paa? Parang teleserye lang diba?",
  );
  const [hasCustomScript, setHasCustomScript] = useState(false);
  const [smartIntonation, setSmartIntonation] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState<RenderProgressEvent | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [installTab, setInstallTab] = useState<"npx" | "mcp" | "skills" | "github">("npx");

  const activeJobRef = useRef<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const soundstageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => unsubRef.current?.();
  }, []);

  const orderedVoices = useMemo(() => {
    const rank = (id: string) => {
      const idx = FEATURED_ORDER.indexOf(id);
      return idx === -1 ? 999 : idx;
    };
    return [...voices].sort((a, b) => rank(a.id) - rank(b.id));
  }, [voices]);

  const activeLangDef = useMemo(
    () => LANGUAGE_TABS.find((t) => t.id === langTab) || LANGUAGE_TABS[0],
    [langTab],
  );

  const langCounts = useMemo(() => {
    const counts: Record<LanguageTabId, number> = {
      all: orderedVoices.length,
      filipino: 0,
      bisaya: 0,
      ilonggo: 0,
      ilocano: 0,
      batangueno: 0,
    };
    for (const tab of LANGUAGE_TABS) {
      if (tab.id !== "all") {
        counts[tab.id] = orderedVoices.filter(tab.match).length;
      }
    }
    return counts;
  }, [orderedVoices]);

  const filteredVoices = useMemo(
    () => orderedVoices.filter(activeLangDef.match),
    [orderedVoices, activeLangDef],
  );

  const totalPages = Math.max(1, Math.ceil(filteredVoices.length / PAGE_SIZE));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const visibleVoices = filteredVoices.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  const handleSelectLangTab = (nextTab: LanguageTabId) => {
    if (nextTab === langTab) return;
    setLangTab(nextTab);
    setPageIdx(0);
    setSlideDir("next");
    setSlideNonce((n) => n + 1);
    const def = LANGUAGE_TABS.find((t) => t.id === nextTab) || LANGUAGE_TABS[0];
    const nextList = orderedVoices.filter(def.match);
    if (nextList.length > 0 && !nextList.some((v) => v.id === selectedId)) {
      const first = nextList[0];
      setSelectedId(first.id);
      if (!hasCustomScript && first.sampleText) {
        setText(first.sampleText);
      }
    }
  };

  const selectedVoice = useMemo(
    () => orderedVoices.find((v) => v.id === selectedId) || orderedVoices[0],
    [orderedVoices, selectedId],
  );

  const arturo = useMemo(
    () => orderedVoices.find((v) => v.id === "arturo") || orderedVoices[0],
    [orderedVoices],
  );

  const perf = health?.performance;

  const estAudioSec = useMemo(() => {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(2, Number((words / 2.6).toFixed(1)));
  }, [text]);

  const estRenderSec = useMemo(() => {
    const rtf = perf?.estRtf || 3.4;
    return Math.max(2, Math.round(estAudioSec * rtf));
  }, [estAudioSec, perf?.estRtf]);

  const formatShortSec = (sec: number) => {
    const s = Math.max(1, Math.round(sec));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const selectVoiceCard = (v: VoiceProfile) => {
    setSelectedId(v.id);
    if (!hasCustomScript && v.sampleText) {
      setText(v.sampleText);
    }
  };

  const auditionVoice = (v: VoiceProfile) => {
    selectVoiceCard(v);
    onPlayTrack(
      {
        id: `ref_${v.id}`,
        title: v.name,
        subtitle: `${v.subtitle} · Pre-recorded Voice Sample`,
        audioUrl: v.audioUrl,
        filePath: v.audioPath,
        badge: "Voice Sample",
      },
      true,
    );
  };

  const appendCue = (tag: string) => {
    setText((prev) => {
      const trimmed = prev.trim();
      if (tag.startsWith("[pause")) return `${trimmed} ${tag} `;
      if (trimmed.startsWith("[")) return trimmed.replace(/^\[[^\]]+\]\s*/, `${tag} `);
      return `${tag} ${trimmed}`;
    });
  };

  const handleQuickRender = async () => {
    if (!selectedVoice || !text.trim() || rendering) return;
    setRendering(true);
    setErr(null);
    setProgress(null);
    try {
      const { jobId } = await api.startRender({
        title: `Quick Take: ${selectedVoice.name}`,
        voiceId: selectedVoice.id,
        script: text.trim(),
        mastering: { preset: selectedVoice.defaultMastering },
        format: "wav",
        smartIntonation,
      });
      activeJobRef.current = jobId;
      unsubRef.current?.();
      unsubRef.current = api.subscribeJob(jobId, (ev) => {
        setProgress(ev);
        if (ev.status === "completed" && ev.record) {
          setRendering(false);
          activeJobRef.current = null;
          onRenderComplete(ev.record);
          onPlayTrack(
            {
              id: ev.record.id,
              title: ev.record.title,
              subtitle: `${ev.record.voiceName} · ${ev.record.durationSec}s · Studio HD`,
              audioUrl: ev.record.audioUrl,
              srtUrl: ev.record.srtUrl || `/api/renders/${encodeURIComponent(ev.record.id)}/srt`,
              filePath: ev.record.filePath,
              fileName: ev.record.fileName,
              srtFileName: ev.record.srtFileName,
              durationSec: ev.record.durationSec,
              peaks: ev.record.peaks,
              badge: "WAV",
            },
            true,
            true,
          );
        } else if (ev.status === "failed" || ev.status === "cancelled") {
          setRendering(false);
          activeJobRef.current = null;
          if (ev.error) setErr(ev.error);
        }
      });
    } catch (e: unknown) {
      setRendering(false);
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const installCommand =
    installTab === "npx"
      ? "npx tiniglabs setup && npx tiniglabs --open"
      : installTab === "mcp"
        ? integrations?.claudeCodeCli || "claude mcp add tiniglabs -- npx -y tiniglabs mcp"
        : installTab === "skills"
          ? integrations?.skillsAddGithub || "npx skills add mlester999/tiniglabs --skill tiniglabs"
          : "git clone https://github.com/mlester999/tiniglabs.git && cd tiniglabs && npm install && npm run build && node bin/tiniglabs.js serve --open";

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAF8F4] scroll-smooth">
      {/* FULL-FOLD FIRST SCREEN: Top Strip + Centered Editorial Hero flush to bottom Waveform Player */}
      <div className="md:min-h-full flex flex-col">
        {/* Top Broadcast Status Strip */}
        <div className="shrink-0 border-b border-[#E3DDD2] bg-[#F3EFE7] px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-[#DFD8CA] font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-[0.08em] text-[#171614] font-semibold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C84B31] tally-live" />
              Local Studio
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="hidden lg:inline-flex">
              <GitHubStarPill stats={githubStats} />
            </span>
            <button
              onClick={onOpenHardwareCheck}
              className="h-7 px-2.5 rounded-lg bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] font-mono text-[10px] sm:text-[10.5px] text-[#171614] flex items-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>Check My PC</span>
              <ArrowRight className="w-3 h-3 shrink-0" />
            </button>
          </div>
        </div>

        {/* CENTERED EDITORIAL HERO SECTION (Vertically centered across full viewport fold on desktop) */}
        <div className="flex-1 studio-draft-grid border-b border-[#E3DDD2] flex flex-col justify-between">
          <div className="flex-1 flex flex-col items-center justify-center max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20 text-center space-y-5 sm:space-y-6">
            <div className="inline-flex items-center justify-center gap-2 sm:gap-2.5 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.09em] sm:tracking-[0.14em] text-stone-600 max-w-full">
              <span className="w-3 sm:w-5 h-[1.5px] bg-[#C84B31] shrink-0" />
              <span className="leading-snug">TinigLabs · Filipino &amp; Taglish AI Voice Studio</span>
              <span className="w-3 sm:w-5 h-[1.5px] bg-[#C84B31] shrink-0" />
            </div>

            <h1 className="font-editorial text-[38px] min-[400px]:text-[46px] sm:text-[62px] lg:text-[74px] leading-[1.02] sm:leading-[0.96] tracking-[-0.025em] text-[#171614] max-w-full">
              Bringing Filipino voices
              <br />
              to life, with{" "}
              <span className="italic text-[#C84B31]">feeling</span>.
            </h1>

            <p className="text-[14px] sm:text-[16.5px] text-stone-600 leading-relaxed max-w-2xl mx-auto">
              Create natural Filipino and Taglish voiceovers for{" "}
              <strong className="font-semibold text-[#171614]">
                Facebook Reels, YouTube Shorts, TikTok, podcasts, and client work
              </strong>
              . 100% free and safe to monetize commercially, running privately on your own computer
              with zero subscriptions.
            </p>

            <div className="w-full sm:w-auto max-w-[340px] sm:max-w-none flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5 pt-1">
              <button
                onClick={() => onOpenStudio(selectedVoice?.id)}
                className="btn-press h-10 px-5 rounded-lg bg-[#171614] hover:bg-[#2a2824] text-[#FAF8F4] text-sm font-medium flex items-center justify-center gap-2 shadow-xs transition cursor-pointer whitespace-nowrap"
              >
                <span className="w-2 h-2 rounded-full bg-[#C84B31] shrink-0" />
                <span>Open Studio</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => copyText("hero_npx", "npx tiniglabs")}
                className="btn-press h-10 px-3.5 sm:px-4 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#D8D0C3] text-[13px] sm:text-sm font-mono text-[#171614] flex items-center justify-center gap-2 transition cursor-pointer min-w-0 max-w-full"
                title="Copy npx install command"
              >
                <span className="text-stone-400 shrink-0">$</span>
                <span className="truncate">npx tiniglabs</span>
                {copiedKey === "hero_npx" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                )}
              </button>

              <button
                onClick={() => onOpenPage("mcp")}
                className="btn-press h-10 px-4 rounded-lg bg-white/80 hover:bg-[#EFEAE0] border border-[#D8D0C3] text-sm font-medium text-stone-700 flex items-center justify-center transition cursor-pointer whitespace-nowrap"
              >
                Connect AI Agents
              </button>
            </div>

            {/* Sculpted Platform + Commercial Guarantee Dock & AI Voice Model Hardware Nameplate */}
            <div className="pt-2 sm:pt-3 w-full flex flex-col items-center gap-3 sm:gap-3.5">
              {/* Tier 1: Elevated Creator Platform & Monetization Dock */}
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl bg-white/95 border border-[#DFD8CA] shadow-[0_1px_0_rgba(255,255,255,0.95)_inset,0_10px_26px_-18px_rgba(23,22,20,0.24)] max-w-full">
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-gradient-to-b from-emerald-50 to-emerald-100/75 border border-emerald-200/90 text-[11px] sm:text-[11.5px] font-semibold text-emerald-950 shadow-[0_1px_0_rgba(255,255,255,0.85)_inset] whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>100% Free &amp; Monetizable</span>
                </span>

                <span className="hidden md:block h-5 w-px bg-[#E5DEC9] mx-0.5" aria-hidden="true" />

                {(
                  [
                    { kind: "fb", label: "FB Reels" },
                    { kind: "yt", label: "YT Shorts" },
                    { kind: "tiktok", label: "TikTok" },
                    { kind: "podcast", label: "Podcasts & Clients" },
                  ] as const
                ).map((p) => (
                  <span
                    key={p.kind}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-2 sm:pr-2.5 py-1 rounded-xl bg-[#FAF8F4] hover:bg-white border border-[#E7E1D6] hover:border-[#CFC6B8] text-[11px] sm:text-[11.5px] font-semibold text-[#171614] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] transition whitespace-nowrap"
                  >
                    <PlatformEmblem kind={p.kind} size="sm" />
                    <span>{p.label}</span>
                  </span>
                ))}
              </div>

              {/* Tier 2: Smoked-Espresso Hardware Nameplate for the Open-Source AI Voice Model */}
              <button
                type="button"
                onClick={() => onOpenPage("settings")}
                title="Inspect local VoxCPM2 AI voice engine and GPU speed"
                className="group w-full sm:w-auto max-w-[440px] sm:max-w-full flex flex-col sm:inline-flex sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 px-3 py-2.5 sm:pl-2.5 sm:pr-3 sm:py-2 rounded-2xl console-bezel border border-[#302D28] hover:border-[#C84B31]/75 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset,0_14px_28px_-16px_rgba(23,22,20,0.48)] transition cursor-pointer"
              >
                <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-[#2C2824] to-[#191715] border border-white/10 flex items-center justify-center shrink-0">
                      <Cpu className="w-4 h-4 text-[#E87A5D]" />
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#191715]" />
                    </span>

                    <div className="text-left leading-tight min-w-0">
                      <div className="text-[9px] font-mono uppercase tracking-[0.12em] sm:tracking-[0.14em] text-stone-400 truncate">
                        Open-Source AI Voice Model
                      </div>
                      <div className="text-[13px] font-semibold text-[#FAF8F4] flex items-center gap-1.5 mt-0.5">
                        <span>VoxCPM2</span>
                        <span className="text-[11px] font-normal text-stone-400 truncate">
                          · Local Neural TTS
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="sm:hidden w-6 h-6 rounded-lg bg-white/[0.08] group-hover:bg-[#C84B31] flex items-center justify-center transition shrink-0">
                    <ArrowRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-white transition" />
                  </span>
                </div>

                <span className="hidden sm:block h-6 w-px bg-white/10 shrink-0" aria-hidden="true" />

                <div className="flex flex-wrap items-center justify-start sm:justify-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-[10px] font-mono font-medium text-[#F3EFE7] whitespace-nowrap">
                    Studio HD Audio
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#A87C2D]/20 border border-[#A87C2D]/40 text-[10px] font-mono font-semibold text-[#F0D399] whitespace-nowrap">
                    {orderedVoices.length || 17} PH Voices
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono font-semibold text-emerald-300 whitespace-nowrap">
                    Apache-2.0 · Offline
                  </span>
                </div>

                <span className="hidden sm:flex w-6 h-6 rounded-lg bg-white/[0.08] group-hover:bg-[#C84B31] items-center justify-center transition shrink-0">
                  <ArrowRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-white transition" />
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Scroll-Down Cue anchored cleanly above the bottom player fold */}
          <div className="pb-5 pt-1 flex justify-center px-4">
            <button
              type="button"
              onClick={() =>
                soundstageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="group btn-press inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-[#171614] hover:text-[#FAF8F4] border border-[#DFD8CA] hover:border-[#171614] text-[11px] font-medium text-stone-600 shadow-2xs transition cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#C84B31]" />
              <span>Try all {orderedVoices.length || 17} Filipino voices below</span>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#FAF8F4] group-hover:translate-y-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT BODY */}
      <div
        ref={soundstageRef}
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12 sm:space-y-16"
      >
        {/* FIRST-TIME USER 1-CLICK IN-APP SETUP DOWNLOADER (visible only if engine/model/FFmpeg missing) */}
        <SetupDownloaderCard
          health={health}
          variant="banner"
          onSetupComplete={onSetupComplete}
          onOpenSettings={() => onOpenPage("settings")}
        />

        {/* SIGNATURE CENTERPIECE: THE TINIGLABS SOUNDSTAGE CONSOLE */}
        <section className="surface-console rounded-2xl overflow-hidden">
          {/* Smoked-Espresso Hardware Console Bezel */}
          <div className="console-bezel px-3 sm:px-5 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3 border-b border-[#2c2925]">
            <div className="grid grid-cols-3 sm:flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto">
              {(
                [
                  { id: "audition", num: "01", label: "Try a Voice", shortLabel: "Try Voice" },
                  { id: "director", num: "02", label: "Story Scripts", shortLabel: "Scripts" },
                  { id: "mcp", num: "03", label: "AI Agents", shortLabel: "Agents" },
                ] as const
              ).map((tab) => {
                const active = consoleMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setConsoleMode(tab.id)}
                    className={`h-8 px-2 sm:px-3.5 rounded-md text-xs font-medium flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 transition cursor-pointer whitespace-nowrap min-w-0 ${
                      active
                        ? "bg-[#2C2925] text-[#FAF8F4] ring-1 ring-white/12"
                        : "text-stone-400 hover:text-stone-200 hover:bg-white/5"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        active ? "bg-[#C84B31]" : "bg-stone-600"
                      }`}
                    />
                    <span className="font-mono text-[10px] text-stone-500 hidden sm:inline">
                      {tab.num}
                    </span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden truncate">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 text-[10.5px] sm:text-[11px]">
              <button
                onClick={() => onOpenPage("settings")}
                title="Open-source VoxCPM2 AI voice engine running locally on your computer"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-stone-100 transition cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-mono text-stone-400">AI MODEL</span>
                <span className="font-semibold">VoxCPM2</span>
              </button>
              <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.08] text-stone-100 border border-white/10 font-medium max-w-full text-center">
                <PhFlagBadge size={13} />
                <span className="truncate">Tagalog · Bisaya · Ilonggo · Ilocano</span>
              </span>
            </div>
          </div>

          {/* MODE 01: SPACIOUS 3-CARD VOICE SHOWCASE + SCRIPT & GENERATE DECK */}
          {consoleMode === "audition" && (
            <div key="mode-audition" className="tab-enter">
              {/* Upper Voice Selection Showcase (3 generous portrait cards with full names & bios!) */}
              <div className="p-4 sm:p-5 bg-[#F7F4ED] border-b border-[#E3DDD2] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#171614]">
                      Choose a Filipino Voice
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#E3DDD2] text-[10.5px] font-mono text-stone-600">
                      {totalPages > 1 ? `Page ${safePage + 1} of ${totalPages} · ` : ""}
                      {filteredVoices.length} {filteredVoices.length === 1 ? "voice" : "voices"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenPage("voices")}
                      className="inline-flex text-[11.5px] sm:text-xs font-medium text-stone-600 hover:text-[#C84B31] mr-0.5 sm:mr-1 transition cursor-pointer whitespace-nowrap"
                    >
                      <span className="hidden sm:inline">Browse all {orderedVoices.length} voices →</span>
                      <span className="sm:hidden">All {orderedVoices.length} →</span>
                    </button>

                    {/* Animated Clickable Page Dots */}
                    {totalPages > 1 && (
                      <>
                        <div className="hidden sm:flex items-center gap-1 mr-1" aria-label="Voice pages">
                          {Array.from({ length: totalPages }, (_, i) => {
                            const isCur = i === safePage;
                            return (
                              <button
                                key={i}
                                type="button"
                                onClick={() => {
                                  if (i === safePage) return;
                                  setSlideDir(i > safePage ? "next" : "prev");
                                  setPageIdx(i);
                                  setSlideNonce((n) => n + 1);
                                }}
                                aria-label={`Go to voice page ${i + 1}`}
                                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                                  isCur
                                    ? "w-5 bg-[#C84B31]"
                                    : "w-1.5 bg-[#D5CCB9] hover:bg-stone-500"
                                }`}
                              />
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSlideDir("prev");
                              setPageIdx((p) => (p - 1 + totalPages) % totalPages);
                              setSlideNonce((n) => n + 1);
                            }}
                            aria-label="Previous voices"
                            className="group btn-press w-7 h-7 rounded-md bg-white border border-[#DCD5C8] hover:border-[#171614] hover:bg-[#FAF8F4] flex items-center justify-center text-stone-700 cursor-pointer shadow-2xs"
                          >
                            <ChevronLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSlideDir("next");
                              setPageIdx((p) => (p + 1) % totalPages);
                              setSlideNonce((n) => n + 1);
                            }}
                            aria-label="Next voices"
                            className="group btn-press w-7 h-7 rounded-md bg-white border border-[#DCD5C8] hover:border-[#171614] hover:bg-[#FAF8F4] flex items-center justify-center text-stone-700 cursor-pointer shadow-2xs"
                          >
                            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Language / Dialect Switcher Tabs */}
                <div
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                  role="tablist"
                  aria-label="Filter voices by Philippine language or dialect"
                >
                  {LANGUAGE_TABS.map((t) => {
                    const count = langCounts[t.id] || 0;
                    if (t.id !== "all" && count === 0) return null;
                    const isActive = langTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => handleSelectLangTab(t.id)}
                        className={`btn-press px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer ${
                          isActive
                            ? "bg-[#171614] border-[#171614] text-white shadow-2xs"
                            : "bg-white border-[#E3DDD2] text-stone-600 hover:text-[#171614] hover:border-[#C7BEB0]"
                        }`}
                      >
                        <span>{t.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-mono leading-tight ${
                            isActive
                              ? "bg-white/15 text-stone-200"
                              : "bg-[#F3EFE7] text-stone-500"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  key={`voices-page-${langTab}-${safePage}-${slideNonce}`}
                  className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 overflow-hidden py-0.5"
                  role="radiogroup"
                  aria-label="Choose a Filipino Voice"
                >
                  {visibleVoices.map((v, cardIdx) => {
                    const active = v.id === selectedVoice?.id;
                    const isThisPlaying = playback.playing && playback.audioUrl === v.audioUrl;
                    const slideClass =
                      slideNonce > 0 ? (slideDir === "next" ? "slide-next" : "slide-prev") : "";
                    const spanTabletThird =
                      visibleVoices.length === 3 && cardIdx === 2 ? "sm:col-span-2 xl:col-span-1" : "";
                    return (
                      <div
                        key={v.id}
                        role="radio"
                        aria-checked={active}
                        tabIndex={0}
                        style={slideNonce > 0 ? { animationDelay: `${cardIdx * 45}ms` } : undefined}
                        onClick={() => selectVoiceCard(v)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            selectVoiceCard(v);
                          }
                        }}
                        className={`card-lift relative p-3.5 sm:p-4 rounded-xl border cursor-pointer flex flex-col justify-between gap-3.5 overflow-hidden min-w-0 ${spanTabletThird} ${slideClass} ${
                          isThisPlaying
                            ? "bg-white border-[#C84B31] shadow-sm"
                            : active
                              ? "bg-white border-[#171614] shadow-sm"
                              : "bg-white/85 border-[#E3DDD2] hover:bg-white hover:border-[#C7BEB0]"
                        }`}
                      >
                        {(active || isThisPlaying) && (
                          <span className="absolute top-0 inset-x-0 h-[2.5px] bg-[#C84B31]" />
                        )}

                        <div className="space-y-3">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <VoicePlate
                              id={v.id}
                              avatarUrl={v.avatarUrl}
                              size="md"
                              selected={active}
                              playing={isThisPlaying}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[14px] font-semibold text-[#171614] leading-snug">
                                {v.name}
                              </div>
                              <div className="text-xs text-stone-500 leading-snug mt-0.5">
                                {v.subtitle}
                              </div>
                            </div>
                          </div>

                          <p className="text-xs text-stone-600 leading-relaxed line-clamp-2">
                            {v.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#EFEAE0] min-w-0">
                          {isThisPlaying ? (
                            <span className="h-7 px-2.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[#C84B31] font-mono text-[10.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0">
                              <LiveEqBars colorClass="bg-[#C84B31]" />
                              <span>Playing</span>
                            </span>
                          ) : (
                            <span className="h-7 px-2.5 rounded-md bg-[#F7F4ED] border border-[#E7E1D6] text-[10.5px] font-medium text-stone-600 inline-flex items-center min-w-0 max-w-full">
                              <span className="truncate">
                                {v.category === "Regional Voices" ? v.language : v.category}
                              </span>
                            </span>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              auditionVoice(v);
                            }}
                            title={
                              isThisPlaying
                                ? `Pause ${v.name} sample`
                                : `Hear a quick pre-recorded voice sample of ${v.name}`
                            }
                            aria-label={
                              isThisPlaying
                                ? `Pause ${v.name} sample`
                                : `Hear ${v.name} voice sample`
                            }
                            aria-pressed={isThisPlaying}
                            className={`btn-press h-7 px-3 rounded-md text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 ${
                              isThisPlaying
                                ? "bg-[#C84B31] text-white hover:bg-[#B23F27]"
                                : active
                                  ? "bg-[#171614] text-white hover:bg-[#C84B31]"
                                  : "bg-[#F3EFE7] text-[#171614] hover:bg-[#171614] hover:text-white border border-[#DFD8CA]"
                            }`}
                          >
                            {isThisPlaying ? (
                              <>
                                <Pause className="w-3 h-3 fill-current" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 fill-current" />
                                <span>Sample</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {langTab !== "all" && visibleVoices.length < PAGE_SIZE && (
                    <div
                      className={`rounded-xl border border-dashed border-[#D6CEC0] bg-white/55 p-4 flex flex-col justify-between gap-3 ${
                        visibleVoices.length === 1 ? "sm:col-span-1 xl:col-span-2" : "sm:col-span-2 xl:col-span-1"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] font-mono uppercase tracking-[0.08em] text-[#C84B31] font-semibold">
                          Regional Voice Expansion
                        </span>
                        <div className="text-[14px] font-semibold text-[#171614]">
                          Want more {activeLangDef.label} voices?
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed max-w-lg">
                          Need a female {activeLangDef.label} host, news anchor, or provincial
                          accent? Design or clone one privately in Voice Cast, or request a new
                          community voice on GitHub.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFEAE0]">
                        <button
                          type="button"
                          onClick={() => onOpenPage("voices")}
                          className="btn-press h-7 px-3 rounded-md bg-[#171614] hover:bg-[#C84B31] text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          Open Voice Cast →
                        </button>
                        <a
                          href={GITHUB_VOICE_REQUEST_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="h-7 px-3 rounded-md bg-white hover:bg-[#F3EFE7] border border-[#DFD8CA] text-[11px] font-semibold text-[#171614] inline-flex items-center transition"
                        >
                          Request {activeLangDef.label} Voice
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Lower Two-Zone Script & Beginner-Friendly Generate Deck */}
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E3DDD2]">
                {/* Left 6/7 Cols: Full-Height Script Composer (Zero Empty Void!) */}
                <div className="lg:col-span-6 xl:col-span-7 p-4 sm:p-6 flex flex-col gap-3.5 bg-white min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#171614]">
                      Your {selectedVoice?.language || "Filipino"} Script
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10.5px] font-mono text-stone-700">
                        {formatShortSec(estAudioSec)} audio
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCD5C8] text-[10.5px] font-mono font-semibold text-[#171614]">
                        Est. {formatShortSec(estRenderSec)} on {perf?.accelerator === "cpu" ? "CPU" : "GPU"}
                      </span>
                    </div>
                  </div>

                  {/* Flex-Grow Studio Script Box with Built-In Word Count & 1-Click Samples */}
                  <div className="flex-1 flex flex-col min-h-[208px] rounded-xl bg-[#FAF8F4] border border-[#E3DDD2] focus-within:border-[#171614] overflow-hidden transition">
                    <textarea
                      value={text}
                      onChange={(e) => {
                        setText(e.target.value);
                        setHasCustomScript(true);
                      }}
                      placeholder={`Type your ${selectedVoice?.language || "Tagalog or Taglish"} lines here, then click Generate Voiceover on the right...`}
                      className="flex-1 w-full bg-transparent px-4 pt-3.5 pb-3 text-[15px] leading-relaxed text-[#171614] placeholder:text-stone-400 focus:outline-none resize-none"
                    />
                    <div className="px-3.5 py-2 border-t border-[#ECE7DD] bg-[#F4EFE6]/85 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10.5px] font-mono text-stone-500">
                        {text.trim() ? text.trim().split(/\s+/).length : 0} words · {text.length} chars
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] text-stone-400 hidden sm:inline">Samples:</span>
                        {QUICK_SAMPLE_SCRIPTS.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setText(s.text);
                              setHasCustomScript(true);
                            }}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-[10.5px] font-medium text-stone-700 transition cursor-pointer whitespace-nowrap"
                          >
                            {s.label}
                          </button>
                        ))}
                        {text.trim().length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setText("");
                              setHasCustomScript(true);
                            }}
                            className="px-2 py-0.5 rounded-md hover:bg-white text-[10.5px] font-medium text-stone-500 hover:text-[#C84B31] transition cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Friendly Single-Row Mood & Pause Bar */}
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-mono uppercase tracking-[0.08em] text-stone-500 font-medium">
                      Add emotion or pause
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {QUICK_MOODS.map((mood) => {
                        const isPause = mood.tag.startsWith("[pause");
                        return (
                          <button
                            key={mood.tag}
                            type="button"
                            onClick={() => appendCue(mood.tag)}
                            title={`Insert ${mood.tag}`}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition cursor-pointer ${
                              isPause
                                ? "bg-[#C84B31]/8 hover:bg-[#C84B31] border-[#C84B31]/25 text-[#C84B31] hover:text-white font-semibold"
                                : "bg-[#F3EFE7] hover:bg-[#171614] hover:text-white border-[#E3DDD2] text-stone-700"
                            }`}
                          >
                            {isPause && <Timer className="w-3 h-3 shrink-0" />}
                            <span>{mood.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 6/5 Cols: Selected Voice Summary & Generate Button (Crisp Uniform Alignment) */}
                <div className="lg:col-span-6 xl:col-span-5 p-4 sm:p-6 bg-[#FAF8F4] flex flex-col justify-between gap-4 min-w-0">
                  {selectedVoice && (
                    <div className="space-y-3.5 min-w-0">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <VoicePlate
                          id={selectedVoice.id}
                          avatarUrl={selectedVoice.avatarUrl}
                          size="md"
                          selected
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] font-semibold text-[#171614] leading-snug truncate">
                            {selectedVoice.name}
                          </div>
                          <div className="text-xs text-stone-500 leading-snug mt-0.5 truncate">
                            {selectedVoice.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white border border-[#E3DDD2] divide-y divide-[#F1ECE2] text-xs">
                        <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                          <span className="text-stone-500 min-w-0">Voice Style</span>
                          <span className="h-6 px-2.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[11px] font-semibold text-[#171614] inline-flex items-center whitespace-nowrap shrink-0">
                            {FRIENDLY_STYLE_LABELS[selectedVoice.defaultMastering]}
                          </span>
                        </div>
                        <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                          <span className="text-stone-500 min-w-0">Sound Polish</span>
                          <span
                            title="Studio Condenser Booth mastering: removes boxy kulob tone, adds crisp 48 kHz studio mic air, and gently smooths sharp S without lisping"
                            className="h-6 px-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Check className="w-3 h-3 shrink-0" />
                            <span>Studio Booth ON</span>
                          </span>
                        </div>
                        <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                          <span className="text-stone-500 min-w-0">Smart Pauses &amp; Tone</span>
                          <button
                            type="button"
                            onClick={() => setSmartIntonation((v) => !v)}
                            title="Automatically adds natural pauses at commas (,) and periods (.), expressive rising tone on (?), lively punch on (!), and English years like 1521 or 1987"
                            className={`h-6 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition cursor-pointer ${
                              smartIntonation
                                ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800"
                                : "bg-[#F3EFE7] hover:bg-[#EAE4D8] border-[#DFD8CA] text-stone-600"
                            }`}
                          >
                            {smartIntonation && <Check className="w-3 h-3 shrink-0" />}
                            <span>{smartIntonation ? "Expressive ON" : "Literal OFF"}</span>
                          </button>
                        </div>
                        <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                          <span className="text-stone-500 min-w-0">Audio Quality</span>
                          <span className="h-6 px-2.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] text-[11px] font-semibold text-[#171614] inline-flex items-center whitespace-nowrap shrink-0">
                            Studio HD (WAV)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {rendering && (
                    <VoiceGenerationProgress
                      progress={progress}
                      voiceName={selectedVoice?.name}
                      estTotalSec={estRenderSec}
                      accelerator={perf?.accelerator}
                      compact
                    />
                  )}

                  {err && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {err}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {rendering ? (
                      <button
                        onClick={() => activeJobRef.current && api.cancelJob(activeJobRef.current)}
                        className="w-full min-h-[42px] px-4 py-2.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>Cancel Generation</span>
                      </button>
                    ) : (
                      <button
                        onClick={handleQuickRender}
                        disabled={!selectedVoice || !text.trim()}
                        className="btn-press w-full min-h-[42px] px-4 py-2.5 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] disabled:bg-stone-300 text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shadow-xs cursor-pointer"
                      >
                        {rendering ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-white shrink-0" />
                        )}
                        <span>Generate My Script</span>
                      </button>
                    )}

                    <button
                      onClick={() => onOpenStudio(selectedVoice?.id, text)}
                      className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#DFD8CA] text-xs font-medium text-[#171614] flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer"
                    >
                      <Clapperboard className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                      <span>Open Full Director Studio</span>
                    </button>

                    <div className="rounded-lg bg-emerald-50/80 border border-emerald-200/80 px-3 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-900 text-center">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>100% free to monetize on FB Reels, YT Shorts &amp; TikTok</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 02: READY-TO-USE STORY SCRIPTS */}
          {consoleMode === "director" && (
            <div key="mode-director" className="tab-enter p-5 sm:p-7 bg-white space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="font-editorial text-2xl sm:text-3xl text-[#171614]">
                    Ready-made Tagalog &amp; Taglish story scripts
                  </h3>
                  <p className="text-sm text-stone-600 mt-0.5">
                    See how emotions, natural pauses, and two-host conversations work. Click any
                    example to load it straight into Director Studio.
                  </p>
                </div>
                <button
                  onClick={() => onOpenStudio(selectedVoice?.id)}
                  className="h-9 px-4 rounded-lg bg-[#171614] hover:bg-[#2a2824] text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span>Open Blank Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {templates.slice(0, 3).map((tpl, idx) => (
                  <button
                    key={tpl.id}
                    onClick={() => onLoadTemplate(tpl)}
                    className={`p-4 rounded-xl bg-[#FAF8F4] hover:bg-white border border-[#E3DDD2] hover:border-[#171614] text-left flex flex-col justify-between gap-4 transition cursor-pointer group min-w-0 ${
                      idx === 2 ? "sm:col-span-2 xl:col-span-1" : ""
                    }`}
                  >
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#F3EFE7] text-[10px] font-mono uppercase tracking-wider text-[#C84B31] font-semibold">
                          Starter 0{idx + 1}
                        </span>
                        <VoicePlate id={tpl.defaultVoice} size="xs" />
                      </div>
                      <div className="text-sm font-semibold text-[#171614]">{tpl.name}</div>
                      <p className="text-xs text-stone-500 leading-relaxed">{tpl.description}</p>
                      <div className="p-2.5 rounded-lg bg-white border border-[#E3DDD2] text-[11px] font-mono text-stone-600 leading-relaxed">
                        <p className="line-clamp-3 break-words">{tpl.script}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#171614] group-hover:text-[#C84B31] flex items-center gap-1 transition">
                      Load into Studio <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* MODE 03: INTERACTIVE AGENT MCP STEP-BY-STEP GUIDE */}
          {consoleMode === "mcp" && (() => {
            const activeHomeAgent = HOME_AGENTS.find((a) => a.id === homeAgent) || HOME_AGENTS[1];
            const activePrompt =
              integrations?.prompts?.[homeAgent]?.github ||
              `Set up TinigLabs in ${activeHomeAgent.name} using the guide at ${integrations?.installMdGithub || "https://github.com/mlester999/tiniglabs/blob/master/INSTALL.md"}. Register the local TinigLabs MCP server, install the tiniglabs skill, and list my ${orderedVoices.length || 17} Filipino voices.`;

            return (
              <div key="mode-mcp" className="tab-enter p-5 sm:p-7 bg-white grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 5 Cols: Pick Your AI Agent */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.1em] text-[#C84B31] font-semibold">
                      <Bot className="w-3.5 h-3.5" />
                      <span>Step-by-Step MCP Setup</span>
                    </div>
                    <h3 className="font-editorial text-2xl sm:text-3xl text-[#171614] leading-tight">
                      Connect your coding agent in 1 prompt
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      Pick your AI agent below to get exact paste-and-go installation steps. 100% free
                      and runs locally on your PC.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                    {HOME_AGENTS.map((ag) => {
                      const active = homeAgent === ag.id;
                      return (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => setHomeAgent(ag.id)}
                          className={`px-2.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer min-w-0 ${
                            active
                              ? "bg-[#171614] border-[#171614] text-[#FAF8F4] shadow-2xs"
                              : "bg-[#FAF8F4] hover:bg-white border-[#E3DDD2] text-[#171614]"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <AgentBrandLogo id={ag.id} size="sm" inverted={active} />
                            <span className="truncate">{ag.name}</span>
                          </span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              active ? "bg-[#C84B31]" : "bg-stone-300"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => onOpenPage("mcp")}
                    className="w-full h-10 px-4 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <span className="truncate">Open Full {activeHomeAgent.name} Setup Guide</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                {/* Right 7 Cols: Live Tailored 1-2-3 Steps for the Selected Agent */}
                <div
                  key={`home-agent-${homeAgent}`}
                  className="tab-enter lg:col-span-7 rounded-2xl bg-[#FAF8F4] border border-[#E3DDD2] p-3.5 sm:p-5 space-y-4 min-w-0"
                >
                  {/* Step 01 */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-3 min-w-0">
                    <span className="hidden sm:flex w-6 h-6 rounded-md bg-[#171614] text-[#FAF8F4] font-mono text-[10.5px] font-semibold items-center justify-center shrink-0 mt-0.5">
                      01
                    </span>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="sm:hidden w-5 h-5 rounded-md bg-[#171614] text-[#FAF8F4] font-mono text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
                            01
                          </span>
                          <span className="text-xs font-semibold text-[#171614]">
                            Send this prompt to {activeHomeAgent.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText("home_mcp_prompt", activePrompt)}
                          className="px-2.5 py-1 rounded-md bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-[11px] font-semibold text-[#171614] inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          {copiedKey === "home_mcp_prompt" ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === "home_mcp_prompt" ? (
                              "Copied!"
                            ) : (
                              <>
                                <span className="hidden sm:inline">Copy for {activeHomeAgent.name}</span>
                                <span className="sm:hidden">Copy</span>
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                      <p className="text-[11px] text-stone-500">{activeHomeAgent.hint}</p>
                      <pre className="p-3 rounded-xl bg-white border border-[#E3DDD2] text-[11.5px] font-mono text-[#171614] whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed overflow-x-auto max-w-full">
                        {activePrompt}
                      </pre>
                    </div>
                  </div>

                  {/* Step 02 & 03 Compact Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#ECE7DD]">
                    <div className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-md bg-[#F3EFE7] border border-[#DFD8CA] text-[#171614] font-mono text-[10.5px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        02
                      </span>
                      <div className="text-[11px] leading-relaxed">
                        <div className="font-semibold text-[#171614]">Approve local MCP setup</div>
                        <p className="text-stone-600 mt-0.5">
                          100% free on your own PC. Zero sign-in or API keys needed.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-md bg-[#F3EFE7] border border-[#DFD8CA] text-[#171614] font-mono text-[10.5px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        03
                      </span>
                      <div className="text-[11px] leading-relaxed">
                        <div className="font-semibold text-[#171614]">Check it works</div>
                        <p className="text-stone-600 mt-0.5">
                          Ask {activeHomeAgent.name} to list your {orderedVoices.length || 17} Filipino voices and generate a reel.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        {/* 100% FREE & COMMERCIAL MONETIZATION GUARANTEE BANNER */}
        <section className="rounded-2xl bg-gradient-to-br from-white via-[#FAF8F4] to-emerald-50/55 border border-emerald-200/90 p-4 sm:p-6 xl:p-7 flex flex-col xl:flex-row xl:items-center justify-between gap-5 xl:gap-6 shadow-2xs">
          <div className="space-y-2.5 max-w-xl min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] sm:text-[10.5px] font-mono font-semibold uppercase tracking-wide text-emerald-900">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Commercial &amp; Monetization Safe</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C84B31]/10 border border-[#C84B31]/25 text-[10px] sm:text-[10.5px] font-mono font-semibold text-[#C84B31]">
                100% Free · Apache-2.0
              </span>
            </div>

            <h2 className="font-editorial text-[26px] sm:text-[34px] leading-tight text-[#171614]">
              Free to monetize everywhere you publish.
            </h2>

            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Keep 100% of your ad revenue and client fees with{" "}
              <strong className="font-semibold text-[#171614]">
                zero monthly subscriptions, zero royalties, and zero watermarks
              </strong>
              . Every built-in Filipino voice is 100% synthetic and cleared for commercial use.
            </p>
          </div>

          <div className="w-full xl:w-auto xl:shrink-0 grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
            {(
              [
                { kind: "fb", label: "Facebook Reels" },
                { kind: "yt", label: "YouTube & Shorts" },
                { kind: "tiktok", label: "TikTok & Ads" },
                { kind: "podcast", label: "Podcasts & Audio" },
                { kind: "client", label: "Client Projects" },
                { kind: "watermark", label: "No Watermarks" },
              ] as const
            ).map((item) => (
              <div
                key={item.label}
                className="min-w-0 px-2.5 py-2 sm:pl-2 sm:pr-3 rounded-xl bg-white border border-[#E3DDD2] hover:border-emerald-300 text-[11.5px] sm:text-xs font-semibold text-[#171614] flex items-center gap-2 leading-tight shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_4px_12px_-6px_rgba(23,22,20,0.12)] transition"
              >
                <PlatformEmblem kind={item.kind} size="md" />
                <span className="min-w-0 break-words">{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ASYMMETRIC STUDIO MONOGRAPH SHOWCASE */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD2] pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C84B31] font-semibold">
                Why Creators Use TinigLabs
              </div>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#171614] mt-1">
                Built for natural Tagalog storytelling
              </h2>
            </div>
            <p className="text-sm text-stone-600 max-w-md">
              Designed to fix the exact issues Filipino creators hit with generic AI voices: flat
              robotic pacing, sharp &ldquo;S&rdquo; sounds, and expensive monthly fees.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Wide Left Panel: Deep Smoked Espresso Director Mode Stage */}
            <div className="lg:col-span-7 stage-dark rounded-2xl p-4 sm:p-6 lg:p-7 text-[#FAF8F4] flex flex-col justify-between gap-5 sm:gap-6 min-w-0">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px] font-mono text-stone-400">
                  <span className="uppercase tracking-[0.12em] text-[#E37A5E]">
                    01 · Director Mode
                  </span>
                  <span>11 MOODS + REAL PAUSES</span>
                </div>
                <h3 className="font-editorial text-[26px] sm:text-[34px] leading-tight text-white">
                  Direct every pause, mood, and punchline.
                </h3>
                <p className="text-sm text-stone-300 leading-relaxed max-w-lg">
                  Instead of reading your script in one rushed breath, TinigLabs speaks each line
                  with the emotion you choose and inserts real silence between thoughts.
                </p>
              </div>

              <div className="space-y-2">
                {[
                  {
                    idx: "01",
                    cue: "Curious",
                    line: "Alam mo ba kung ano ang nakita ng mga Kastila sa Cebu noong 1521?",
                    color: "text-[#F2C57C]",
                  },
                  {
                    idx: "||",
                    cue: "0.6s PAUSE",
                    line: "Clean breathing silence before the big reveal",
                    pause: true,
                    color: "text-stone-400",
                  },
                  {
                    idx: "02",
                    cue: "Suspense",
                    line: "Hindi raw kahoy ang suot ng mga datu... kundi purong ginto.",
                    color: "text-[#E8795E]",
                  },
                ].map((b) => (
                  <div
                    key={b.idx}
                    className={`px-3.5 py-2.5 rounded-xl border flex items-start gap-3 ${
                      b.pause
                        ? "bg-white/[0.03] border-dashed border-white/15"
                        : "bg-white/[0.06] border-white/10"
                    }`}
                  >
                    <span className="font-mono text-[10px] text-stone-400 pt-0.5 shrink-0">
                      {b.idx}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className={`font-mono text-[11px] font-semibold mr-2 ${b.color}`}>
                        {b.cue}
                      </span>
                      <span
                        className={`text-xs ${
                          b.pause ? "text-stone-400 italic" : "text-stone-100"
                        }`}
                      >
                        {b.line}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  onClick={() => onOpenStudio("jomar")}
                  className="h-9 px-4 rounded-lg bg-[#FAF8F4] hover:bg-white text-[#171614] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span>Open Director Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] text-stone-400">
                  Switch speakers anytime for 2-host dialogues
                </span>
              </div>
            </div>

            {/* Right 5 Cols: Stacked Studio Clarity + Open-Source VoxCPM2 Engine Card */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              {/* Studio Clarity & Soft "S" Polish Card */}
              <div className="surface-card rounded-2xl p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#C84B31] font-semibold">
                      02 · Automatic Sound Polish
                    </div>
                    <h3 className="text-lg font-semibold text-[#171614] mt-0.5">
                      Softens sharp &ldquo;S&rdquo; sounds automatically
                    </h3>
                  </div>
                  <Sliders className="w-4 h-4 text-stone-400 shrink-0 mt-1" />
                </div>

                <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E3DDD2]">
                  <DeEsserCurveSvg />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                  <span>Warm studio voice, re-tunable in 0.5s with no AI wait.</span>
                  {arturo && (
                    <button
                      onClick={() => auditionVoice(arturo)}
                      className={`text-xs font-semibold flex items-center gap-1 shrink-0 transition cursor-pointer ${
                        playback.playing && playback.audioUrl === arturo.audioUrl
                          ? "text-[#C84B31]"
                          : "text-[#171614] hover:text-[#C84B31]"
                      }`}
                    >
                      {playback.playing && playback.audioUrl === arturo.audioUrl ? (
                        <>
                          <Pause className="w-3 h-3 fill-current" />
                          <span>Pause Arturo</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>Hear Arturo</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Open-Source Model & Local PC Speed Card */}
              <div className="surface-linen rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
                    <Cpu className="w-4 h-4 text-[#C84B31] shrink-0" />
                    <span>Powered by Open-Source VoxCPM2</span>
                  </div>
                  <button
                    onClick={() => onOpenPage("settings")}
                    className="px-2 py-0.5 rounded-md bg-white border border-[#DCD5C8] hover:border-[#171614] text-[10.5px] font-mono font-semibold text-[#171614] transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {perf ? `Score ${perf.score}/100 →` : "Check PC →"}
                  </button>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Runs the free <strong className="text-[#171614]">VoxCPM2 (Apache-2.0)</strong>{" "}
                  speech model right on your GPU or CPU. No cloud account needed, and includes{" "}
                  <strong className="text-[#171614]">CPU Mode</strong> for laptops without a
                  graphics card.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* OPEN-SOURCE TERMINAL SPEC SHEET */}
        <section className="surface-card rounded-2xl p-4 sm:p-6 xl:p-7 flex flex-col xl:flex-row xl:items-center justify-between gap-5 xl:gap-6">
          <div className="space-y-1.5 max-w-md min-w-0">
            <div className="inline-flex items-center gap-2 text-[10.5px] sm:text-[11px] font-mono uppercase tracking-[0.1em] sm:tracking-[0.12em] text-stone-500">
              <Terminal className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
              <span>100% Open Source · Apache-2.0 License</span>
            </div>
            <h3 className="font-editorial text-2xl sm:text-3xl text-[#171614]">
              Install via npx, MCP, or GitHub
            </h3>
            <p className="text-xs sm:text-sm text-stone-600">
              100% free with no subscriptions. Safe for monetized Facebook Reels, YouTube, TikTok,
              podcasts, and client deliverables.
            </p>
          </div>

          <div className="flex-1 min-w-0 w-full xl:max-w-xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap sm:flex-nowrap max-w-full rounded-lg bg-[#F3EFE7] p-1 border border-[#E3DDD2] gap-0.5">
                {(
                  [
                    { id: "npx", label: "npx CLI" },
                    { id: "mcp", label: "MCP Server" },
                    { id: "skills", label: "skills add" },
                    { id: "github", label: "GitHub" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setInstallTab(t.id)}
                    className={`px-2.5 sm:px-3 py-1 rounded-md text-[11.5px] sm:text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                      installTab === t.id
                        ? "bg-white text-[#171614] shadow-2xs"
                        : "text-stone-600 hover:text-[#171614]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onOpenPage("mcp")}
                  className="text-xs font-medium text-stone-600 hover:text-[#C84B31] flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                >
                  <span>Agent setup</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <a
                  href="https://github.com/mlester999/tiniglabs"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-[#171614] hover:text-[#C84B31] inline-flex items-center gap-1.5 transition whitespace-nowrap"
                >
                  <GitHubLogo className="w-3.5 h-3.5" />
                  <span>View on GitHub</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#171614] text-[#FAF8F4] px-3 sm:px-4 py-2.5">
              <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar font-mono text-xs whitespace-nowrap">
                <span className="text-[#C84B31] mr-2 select-none">$</span>
                <span>{installCommand}</span>
              </div>
              <button
                onClick={() => copyText("footer_cmd", installCommand)}
                className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-sans font-medium text-white flex items-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                {copiedKey === "footer_cmd" ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedKey === "footer_cmd" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* COMMUNITY SUPPORT & GITHUB STAR BANNER */}
        <HomeGitHubSupportBanner stats={githubStats} />
      </div>
    </div>
  );
};
