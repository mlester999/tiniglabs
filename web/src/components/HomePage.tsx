import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  Clapperboard,
  Copy,
  Cpu,
  Play,
  SlidersHorizontal,
  Square,
  Terminal,
  Timer,
} from "lucide-react";
import { api } from "../api";
import { formatEtaDuration, tierStyle, VoiceSignatureWave } from "./HardwareMeter";
import type {
  HardwareHealth,
  IntegrationSnippets,
  RenderProgressEvent,
  RenderRecord,
  VoiceProfile,
} from "../types";
import type { PlayerTrack } from "./WaveformPlayer";

interface Props {
  voices: VoiceProfile[];
  health: HardwareHealth | null;
  integrations: IntegrationSnippets | null;
  onOpenStudio: (voiceId?: string, initialScript?: string) => void;
  onOpenPage: (page: "studio" | "voices" | "history" | "mcp" | "settings") => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean) => void;
  onRenderComplete: (record: RenderRecord) => void;
}

const FEATURED_IDS = ["arturo", "jomar", "marco", "clarisse", "lito", "trixie"];

export const HomePage: React.FC<Props> = ({
  voices,
  health,
  integrations,
  onOpenStudio,
  onOpenPage,
  onPlayTrack,
  onRenderComplete,
}) => {
  const featured = useMemo(() => {
    const byId = new Map(voices.map((v) => [v.id, v]));
    const picks = FEATURED_IDS.map((id) => byId.get(id)).filter((v): v is VoiceProfile => Boolean(v));
    return picks.length > 0 ? picks : voices.slice(0, 6);
  }, [voices]);

  const [selectedId, setSelectedId] = useState<string>("jomar");
  const selectedVoice = useMemo(
    () => featured.find((v) => v.id === selectedId) || featured[0],
    [featured, selectedId],
  );

  const [tryText, setTryText] = useState<string>(
    "Alam mo ba, noong 1521, bago pa dumating ang mga Kastila, may mga datu na sa Pilipinas na literal na balot sa ginto mula ulo hanggang paa? Parang teleserye lang diba?",
  );
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState<RenderProgressEvent | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [installTab, setInstallTab] = useState<"npx" | "mcp" | "skills" | "github">("npx");
  const activeJobRef = useRef<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (selectedVoice?.sampleText) {
      setTryText(selectedVoice.sampleText);
    }
  }, [selectedVoice?.id]);

  const perf = health?.performance;
  const estAudioSec = Math.max(2, Math.round((tryText.trim().length / 14.5) * 10) / 10);
  const estRenderSec = Math.max(4, Math.round(estAudioSec * (perf?.estRtf ?? 3.3)));

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedCmd(key);
    setTimeout(() => setCopiedCmd(null), 1800);
  };

  const handleQuickGenerate = async () => {
    if (!selectedVoice || !tryText.trim()) return;
    setErr(null);
    setRendering(true);
    setProgress({
      jobId: "",
      status: "queued",
      beatIndex: 0,
      beatTotal: 1,
      percent: 4,
      message: `Generating ${selectedVoice.name} on ${perf?.acceleratorName || "local engine"}...`,
    });
    try {
      const { jobId } = await api.startRender({
        script: tryText.trim(),
        voiceId: selectedVoice.id,
        emotion: selectedVoice.defaultEmotion,
        mastering: { preset: selectedVoice.defaultMastering },
        format: "wav",
        title: `${selectedVoice.name} · Quick Try`,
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
              subtitle: `${ev.record.voiceName} · ${ev.record.durationSec}s · 48 kHz`,
              audioUrl: ev.record.audioUrl,
              filePath: ev.record.filePath,
              fileName: ev.record.fileName,
              durationSec: ev.record.durationSec,
              peaks: ev.record.peaks,
              badge: "WAV",
            },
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
      ? "npx tinig setup && npx tinig --open"
      : installTab === "mcp"
        ? integrations?.claudeCodeCli || "claude mcp add tinig -- npx -y tinig mcp"
        : installTab === "skills"
          ? integrations?.skillsAddGithub || "npx skills add <your-username>/tinig --skill tinig"
          : "git clone https://github.com/<your-username>/tinig.git && cd tinig && npm install && npm run build && node bin/tinig.js serve --open";

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-10 sm:space-y-12">
        {/* HERO SECTION */}
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400">
                Open-Source Filipino &amp; Taglish Voice Studio · Apache-2.0
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-[-0.03em] text-zinc-50 leading-[1.08]">
                Boses na may damdamin.
              </h1>

              <p className="text-sm sm:text-[15px] text-zinc-400 leading-relaxed max-w-xl">
                Local 48 kHz Tagalog and Taglish voiceovers with beat-by-beat emotion, real pauses, and broadcast de-essing. Commercial-safe for FB Reels, YouTube, Claude Code, and Codex.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  onClick={() => onOpenStudio(selectedVoice?.id)}
                  className="px-4 py-2.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-zinc-950 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
                >
                  Open Director Studio
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => copyText("hero_npx", "npx tinig")}
                  className="px-3.5 py-2.5 rounded-lg panel hover:border-white/[0.18] text-xs font-mono text-zinc-200 flex items-center gap-2 transition cursor-pointer"
                  title="Copy npx command"
                >
                  <span className="text-zinc-500">$</span>
                  <span>npx tinig</span>
                  {copiedCmd === "hero_npx" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                </button>

                <button
                  onClick={() => onOpenPage("mcp")}
                  className="px-3.5 py-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-2 transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-zinc-400" />
                  Connect Claude / Codex
                </button>
              </div>
            </div>

            {/* Quiet Precision Hardware Meter */}
            {perf && (
              <div
                onClick={() => onOpenPage("settings")}
                className="lg:col-span-4 rounded-xl panel hover:border-white/[0.16] p-4 space-y-2.5 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-300 flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${tierStyle(perf.tier).dot}`} />
                    {perf.tierLabel}
                  </span>
                  <span className="font-mono text-zinc-400">{perf.score}/100</span>
                </div>

                <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${tierStyle(perf.tier).bar}`}
                    style={{ width: `${Math.max(8, perf.score)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 gap-2">
                  <span className="truncate flex items-center gap-1">
                    <Cpu className="w-3 h-3 shrink-0" />
                    {perf.acceleratorName}
                  </span>
                  <span className="text-zinc-300 shrink-0">
                    15s {formatEtaDuration(perf.estimates.reel15sSec)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* INTERACTIVE TRY-IT STUDIO BOX */}
          <div className="rounded-xl panel overflow-hidden">
            {/* Voice Cast Tabs (horizontally scrollable on mobile) */}
            <div className="px-3 sm:px-4 py-2.5 border-b border-white/[0.07] bg-[#0F0F12] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {featured.map((v) => {
                  const active = v.id === selectedVoice?.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedId(v.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                        active
                          ? "bg-white/[0.11] text-zinc-50"
                          : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
                      }`}
                    >
                      <span>{v.name}</span>
                      <span className="text-[11px] text-zinc-500 ml-1.5 hidden 2xl:inline">
                        {v.subtitle.split("·")[0].trim()}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedVoice && (
                <button
                  onClick={() =>
                    onPlayTrack(
                      {
                        id: `ref_${selectedVoice.id}`,
                        title: `${selectedVoice.name} · Sample`,
                        subtitle: selectedVoice.subtitle,
                        audioUrl: selectedVoice.audioUrl,
                        filePath: selectedVoice.audioPath,
                        badge: "48kHz",
                      },
                      true,
                    )
                  }
                  className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-white/[0.1] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Listen to {selectedVoice.name}
                </button>
              )}
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <textarea
                rows={3}
                value={tryText}
                onChange={(e) => setTryText(e.target.value)}
                placeholder="Type any Tagalog, Taglish, or English line..."
                className="w-full bg-transparent text-sm sm:text-base leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none resize-none"
              />

              {progress && rendering && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-zinc-300 truncate">{progress.message}</span>
                    <span className="text-zinc-400 ml-3">{progress.percent}%</span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-[#F97316] transition-all duration-300"
                      style={{ width: `${Math.max(5, progress.percent)}%` }}
                    />
                  </div>
                </div>
              )}

              {err && (
                <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                  {err}
                </div>
              )}

              <div className="pt-3 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-500">
                  <span>{tryText.trim().length} chars</span>
                  <span>·</span>
                  <span>~{estAudioSec}s audio</span>
                  <span>·</span>
                  <span className="text-zinc-300 inline-flex items-center gap-1">
                    <Timer className="w-3 h-3" />
                    Est. {formatEtaDuration(estRenderSec)} ({perf?.accelerator === "cpu" ? "CPU" : "GPU"})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onOpenStudio(selectedVoice?.id, tryText)}
                    className="px-3 py-2 rounded-lg border border-white/[0.09] hover:bg-white/[0.05] text-xs font-medium text-zinc-300 transition cursor-pointer"
                  >
                    Direct Beats &amp; Pauses
                  </button>

                  {rendering ? (
                    <button
                      onClick={() => activeJobRef.current && api.cancelJob(activeJobRef.current)}
                      className="px-3.5 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Cancel
                    </button>
                  ) : (
                    <button
                      onClick={handleQuickGenerate}
                      disabled={!tryText.trim()}
                      className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-semibold transition cursor-pointer"
                    >
                      Generate as {selectedVoice?.name || "Jomar"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURED FILIPINO CAST */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-zinc-100">
                Filipino Voice Cast
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                13 named synthetic voices tuned for Tagalog and Taglish reels, news, and narration.
              </p>
            </div>
            <button
              onClick={() => onOpenPage("voices")}
              className="text-xs font-medium text-zinc-300 hover:text-zinc-100 flex items-center gap-1 cursor-pointer"
            >
              {voices.length > 0 ? `View all ${voices.length}` : "View all"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {featured.map((v) => (
              <div
                key={v.id}
                className="rounded-xl panel hover:border-white/[0.16] p-4 flex flex-col justify-between gap-3 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-100">{v.name}</span>
                        {v.pinned && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" title="Featured pick" />
                        )}
                      </div>
                      <div className="text-xs text-zinc-400 truncate mt-0.5">{v.subtitle}</div>
                    </div>
                    <button
                      onClick={() =>
                        onPlayTrack(
                          {
                            id: `ref_${v.id}`,
                            title: v.name,
                            subtitle: v.subtitle,
                            audioUrl: v.audioUrl,
                            filePath: v.audioPath,
                            badge: "REF",
                          },
                          true,
                        )
                      }
                      title={`Listen to ${v.name}`}
                      className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-zinc-100 text-zinc-200 hover:text-zinc-950 flex items-center justify-center transition cursor-pointer shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </button>
                  </div>

                  <VoiceSignatureWave seed={v.id} active={v.pinned} height={22} />
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06] text-xs">
                  <span className="text-zinc-500 truncate">{v.category}</span>
                  <button
                    onClick={() => onOpenStudio(v.id)}
                    className="font-medium text-zinc-200 hover:text-[#F97316] transition cursor-pointer shrink-0"
                  >
                    Use {v.name} →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3 CAPABILITY COLUMNS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <FeatureCard
            icon={Clapperboard}
            title="Director Mode"
            desc="Direct every beat with real emotion ([curious], [suspense], [amused]), exact pauses ([pause 0.6]), and 2-host dialogues."
          />
          <FeatureCard
            icon={SlidersHorizontal}
            title="Broadcast De-Esser & 0.5s Re-Master"
            desc="Eliminates harsh 48 kHz 'S' sibilance with FFmpeg's dynamic de-esser. Tweak warmth and export WAV or MP3 in half a second."
          />
          <FeatureCard
            icon={Bot}
            title="MCP Server & Agent Skill"
            desc="Connect Tinig directly to Claude Code, Codex, Antigravity, or Cursor with one copy-paste prompt."
          />
        </section>

        {/* OPEN-SOURCE QUICK INSTALL BAR */}
        <section className="rounded-xl panel p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-zinc-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Open-Source · Install via npx, MCP, or GitHub
              </h2>
            </div>

            <div className="flex items-center bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-0.5 overflow-x-auto">
              {(
                [
                  { id: "npx", label: "npx" },
                  { id: "mcp", label: "MCP" },
                  { id: "skills", label: "skills add" },
                  { id: "github", label: "GitHub" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setInstallTab(t.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap transition cursor-pointer ${
                    installTab === t.id
                      ? "bg-white/[0.11] text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#0B0B0D] border border-white/[0.08] px-3.5 py-2.5 min-w-0">
            <code className="text-xs font-mono text-zinc-200 overflow-x-auto whitespace-nowrap min-w-0">
              {installCommand}
            </code>
            <button
              onClick={() => copyText("footer_cmd", installCommand)}
              className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              {copiedCmd === "footer_cmd" ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copiedCmd === "footer_cmd" ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

const FeatureCard: React.FC<{
  icon: React.ElementType;
  title: string;
  desc: string;
}> = ({ icon: Icon, title, desc }) => (
  <div className="rounded-xl panel p-4 sm:p-5 space-y-2">
    <Icon className="w-4 h-4 text-zinc-400" />
    <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
    <p className="text-xs text-zinc-400 leading-relaxed">{desc}</p>
  </div>
);
