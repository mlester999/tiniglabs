import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  Clapperboard,
  Copy,
  Cpu,
  Gauge,
  Play,
  ShieldCheck,
  Sliders,
  Sparkles,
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

function paletteForCategory(cat: string) {
  if (cat.includes("Balita")) return { from: "#F59E0B", to: "#EA580C", dot: "bg-amber-400" };
  if (cat.includes("Kuwento")) return { from: "#FB923C", to: "#FACC15", dot: "bg-orange-400" };
  if (cat.includes("Dokyu")) return { from: "#818CF8", to: "#A855F7", dot: "bg-indigo-400" };
  return { from: "#14B8A6", to: "#38BDF8", dot: "bg-teal-400" };
}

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
      <div className="max-w-6xl mx-auto px-7 py-8 space-y-10">
        {/* HERO SECTION */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-full px-3 py-1">
              <Sparkles className="w-3.5 h-3.5" />
              Open-Source Filipino &amp; Taglish AI Voice Studio
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-3 py-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Apache-2.0 · 100% Commercial-Safe
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <h1 className="text-4xl lg:text-[46px] font-extrabold tracking-tight text-zinc-100 leading-[1.08]">
                Boses na may{" "}
                <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                  damdamin.
                </span>
              </h1>
              <p className="text-sm lg:text-base text-zinc-400 leading-relaxed max-w-2xl">
                Studio-grade 48 kHz <strong className="text-zinc-200">Tagalog &amp; Taglish</strong> AI voiceovers running 100% locally on your GPU or CPU. Direct pauses, emotion beats, and broadcast de-essing — built for Filipino Reels creators, podcasts, Claude Code, Codex &amp; Antigravity.
              </p>

              {/* Primary CTAs + npx Quick Copy */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => onOpenStudio(selectedVoice?.id)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
                >
                  Open Director Studio
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={() => copyText("hero_npx", "npx tinig")}
                  className="px-4 py-2.5 rounded-xl bg-black/50 hover:bg-white/[0.06] border border-white/[0.12] text-xs font-mono text-zinc-200 flex items-center gap-2.5 transition cursor-pointer"
                  title="Copy npx install command"
                >
                  <span className="text-amber-400">$</span>
                  <span>npx tinig</span>
                  {copiedCmd === "hero_npx" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  )}
                </button>

                <button
                  onClick={() => onOpenPage("mcp")}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-2 transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-amber-400" />
                  Connect Claude / Codex MCP
                </button>
              </div>
            </div>

            {/* Live Hardware Readiness Mini-Summary */}
            {perf && (
              <div
                onClick={() => onOpenPage("settings")}
                className="lg:col-span-5 rounded-2xl studio-surface border border-white/[0.09] hover:border-white/[0.18] p-4 space-y-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold text-zinc-100">Your Hardware Readiness</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                      tierStyle(perf.tier).badge
                    }`}
                  >
                    {perf.tierLabel} · {perf.score}/100
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-black/55 border border-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${tierStyle(perf.tier).bar}`}
                    style={{ width: `${Math.max(8, perf.score)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span className="truncate flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                    {perf.acceleratorName}
                  </span>
                  <span className="text-amber-300 shrink-0 ml-2">
                    15s Reel {formatEtaDuration(perf.estimates.reel15sSec)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* INTERACTIVE ELEVENLABS-STYLE HERO DEMO CARD */}
          <div className="rounded-3xl studio-surface border border-white/[0.10] overflow-hidden">
            {/* Voice Talent Pill Bar */}
            <div className="px-5 py-3.5 border-b border-white/[0.07] bg-white/[0.015] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {featured.map((v) => {
                  const active = v.id === selectedVoice?.id;
                  const pal = paletteForCategory(v.category);
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedId(v.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-2 transition cursor-pointer ${
                        active
                          ? "bg-amber-500/18 border-amber-500/45 text-amber-100 shadow-sm shadow-amber-500/10"
                          : "bg-black/35 border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.16]"
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${pal.dot}`} />
                      <span>{v.name}</span>
                      <span className="text-[10px] font-normal text-zinc-500 hidden sm:inline">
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
                        title: `${selectedVoice.name} · Voice Sample`,
                        subtitle: `${selectedVoice.subtitle} · 48 kHz Pure VoxCPM2`,
                        audioUrl: selectedVoice.audioUrl,
                        filePath: selectedVoice.audioPath,
                        badge: "48kHz",
                      },
                      true,
                    )
                  }
                  className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-amber-500/20 border border-white/[0.1] text-xs font-semibold text-zinc-100 hover:text-amber-200 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Listen to {selectedVoice.name}
                </button>
              )}
            </div>

            {/* Interactive Script Area */}
            <div className="p-5 space-y-4">
              <textarea
                rows={3}
                value={tryText}
                onChange={(e) => setTryText(e.target.value)}
                placeholder="Type any Tagalog, Taglish, or English line here..."
                className="w-full bg-transparent text-base lg:text-lg leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none resize-none"
              />

              {progress && rendering && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-amber-200 truncate">{progress.message}</span>
                    <span className="text-amber-300 ml-3">{progress.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden relative">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 via-orange-400 to-teal-400 relative progress-shimmer"
                      style={{ width: `${Math.max(5, progress.percent)}%` }}
                    />
                  </div>
                </div>
              )}

              {err && (
                <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                  {err}
                </div>
              )}

              {/* Bottom Hero Card Action Bar */}
              <div className="pt-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-zinc-400">
                  <span>{tryText.trim().length} chars</span>
                  <span className="text-zinc-700">·</span>
                  <span>~{estAudioSec}s audio</span>
                  <span className="text-zinc-700">·</span>
                  <span className="text-amber-300 flex items-center gap-1">
                    <Timer className="w-3.5 h-3.5" />
                    Est. {formatEtaDuration(estRenderSec)} on {perf?.accelerator === "cpu" ? "CPU" : "GPU"}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => onOpenStudio(selectedVoice?.id, tryText)}
                    className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.09] text-xs font-semibold text-zinc-200 transition cursor-pointer"
                  >
                    Direct Beats &amp; Pauses →
                  </button>

                  {rendering ? (
                    <button
                      onClick={() => activeJobRef.current && api.cancelJob(activeJobRef.current)}
                      className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Cancel
                    </button>
                  ) : (
                    <button
                      onClick={handleQuickGenerate}
                      disabled={!tryText.trim()}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 text-zinc-950 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate as {selectedVoice?.name || "Jomar"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* MEET THE FILIPINO VOICE CAST */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-zinc-100">
                Kilalanin ang Filipino Voice Cast
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                13 named commercial-safe Tagalog &amp; Taglish talents — ready for FB Reels, YouTube, news, comedy, and horror.
              </p>
            </div>
            <button
              onClick={() => onOpenPage("voices")}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
            >
              Browse All {voices.length} Voices
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featured.map((v) => {
              const pal = paletteForCategory(v.category);
              return (
                <div
                  key={v.id}
                  className="rounded-2xl studio-surface border border-white/[0.08] hover:border-white/[0.18] overflow-hidden transition flex flex-col justify-between"
                >
                  <div className="px-4 pt-3.5 pb-2 border-b border-white/[0.05]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-zinc-100">{v.name}</span>
                          {v.pinned && (
                            <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              Top Pick
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-amber-300/80">{v.subtitle}</div>
                      </div>
                      <button
                        onClick={() =>
                          onPlayTrack(
                            {
                              id: `ref_${v.id}`,
                              title: v.name,
                              subtitle: `${v.subtitle} · 48 kHz`,
                              audioUrl: v.audioUrl,
                              filePath: v.audioPath,
                              badge: "REF",
                            },
                            true,
                          )
                        }
                        title={`Listen to ${v.name}`}
                        className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-amber-500 text-zinc-200 hover:text-zinc-950 flex items-center justify-center transition cursor-pointer shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </button>
                    </div>
                    <VoiceSignatureWave seed={v.id} accentFrom={pal.from} accentTo={pal.to} height={24} />
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-400 truncate">{v.category}</span>
                    <button
                      onClick={() => onOpenStudio(v.id)}
                      className="text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
                    >
                      Use {v.name} →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3 FEATURE PILLARS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FeatureCard
            icon={Clapperboard}
            title="Director Mode — Hindi Robotic"
            desc="Direct every line with real emotion ([curious], [suspense], [amused], [amazed]), exact pauses ([pause 0.6]), and 2-host dialogues like Arturo × Jomar."
          />
          <FeatureCard
            icon={Sliders}
            title="Broadcast De-Esser & 0.5s Re-Master"
            desc="Built-in FFmpeg dynamic de-esser eliminates harsh 48 kHz 'S' sibilance. Tweak warmth, LUFS, and export WAV or 320k MP3 in half a second."
          />
          <FeatureCard
            icon={Bot}
            title="Native MCP + npx skills add"
            desc="Plug Tinig directly into Claude Code, OpenAI Codex, Antigravity, or Cursor so your coding agent writes and renders Tagalog Reels hands-free."
          />
        </section>

        {/* OPEN-SOURCE QUICK INSTALL STRIP */}
        <section className="rounded-2xl studio-surface border border-white/[0.09] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-zinc-100">
                Open-Source &amp; Install Anywhere (GitHub · npx · MCP · Agent Skills)
              </h2>
            </div>

            <div className="flex items-center bg-black/45 border border-white/[0.08] rounded-xl p-0.5">
              {(
                [
                  { id: "npx", label: "npx tinig" },
                  { id: "mcp", label: "MCP Server" },
                  { id: "skills", label: "npx skills add" },
                  { id: "github", label: "GitHub Clone" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setInstallTab(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition cursor-pointer ${
                    installTab === t.id
                      ? "bg-amber-500/20 text-amber-200"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-black/50 border border-white/[0.08] px-4 py-3">
            <code className="text-xs font-mono text-amber-100 overflow-x-auto whitespace-nowrap">
              {installCommand}
            </code>
            <button
              onClick={() => copyText("footer_cmd", installCommand)}
              className="px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-amber-500/20 text-xs font-medium text-zinc-200 hover:text-amber-200 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              {copiedCmd === "footer_cmd" ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedCmd === "footer_cmd" ? "Copied" : "Copy"}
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
  <div className="rounded-2xl studio-surface border border-white/[0.08] p-5 space-y-2.5">
    <div className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-500/25 flex items-center justify-center text-amber-400">
      <Icon className="w-4 h-4" />
    </div>
    <h3 className="text-sm font-bold text-zinc-100">{title}</h3>
    <p className="text-xs text-zinc-400 leading-relaxed">{desc}</p>
  </div>
);
