import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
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
import { StudioVisualizer, TalentAvatar } from "./StudioVisualizer";
import type {
  HardwareHealth,
  IntegrationSnippets,
  RenderProgressEvent,
  RenderRecord,
  ScriptTemplate,
  VoiceProfile,
} from "../types";
import type { PlayerTrack } from "./WaveformPlayer";

interface Props {
  voices: VoiceProfile[];
  templates: ScriptTemplate[];
  health: HardwareHealth | null;
  integrations: IntegrationSnippets | null;
  onOpenStudio: (voiceId?: string, initialScript?: string) => void;
  onLoadTemplate: (template: ScriptTemplate) => void;
  onOpenPage: (page: "studio" | "voices" | "history" | "mcp" | "settings") => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean) => void;
  onRenderComplete: (record: RenderRecord) => void;
}

const FEATURED_IDS = ["arturo", "jomar", "marco", "clarisse", "lito", "trixie"];

const QUICK_MOODS = [
  { id: "curious", label: "Curious" },
  { id: "suspense", label: "Suspense" },
  { id: "amused", label: "Amused" },
  { id: "serious", label: "Serious" },
  { id: "warm", label: "Warm" },
];

export const HomePage: React.FC<Props> = ({
  voices,
  templates,
  health,
  integrations,
  onOpenStudio,
  onLoadTemplate,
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
  const [selectedMood, setSelectedMood] = useState<string>("amused");
  const [isPreviewActive, setIsPreviewActive] = useState(false);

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
    if (selectedVoice) {
      if (selectedVoice.sampleText) setTryText(selectedVoice.sampleText);
      if (selectedVoice.defaultEmotion) setSelectedMood(selectedVoice.defaultEmotion);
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

  const triggerAudition = (v: VoiceProfile) => {
    setIsPreviewActive(true);
    setTimeout(() => setIsPreviewActive(false), 4000);
    onPlayTrack(
      {
        id: `ref_${v.id}`,
        title: `${v.name} · Voice Sample`,
        subtitle: v.subtitle,
        audioUrl: v.audioUrl,
        filePath: v.audioPath,
        badge: "48kHz",
      },
      true,
    );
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
      message: `Synthesizing ${selectedVoice.name} (${selectedMood})...`,
    });
    try {
      const { jobId } = await api.startRender({
        script: tryText.trim(),
        voiceId: selectedVoice.id,
        emotion: selectedMood,
        mastering: { preset: selectedVoice.defaultMastering },
        format: "wav",
        title: `${selectedVoice.name} · Studio Try`,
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
      {/* HERO HEADER WITH SUBTLE STUDIO DOT-GRID */}
      <div className="studio-grid-bg border-b border-white/[0.06]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-9 sm:pb-12 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
            <div className="lg:col-span-8 space-y-5">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400">
                <span className="w-2 h-2 rounded-full bg-[#F97316]" />
                <span>Tinig · Open-Source Filipino Voice Studio</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.035em] text-zinc-50 leading-[1.04]">
                Studio voices built for{" "}
                <span className="font-editorial italic font-normal text-[#F97316] tracking-normal text-[1.12em]">
                  Filipino
                </span>{" "}
                storytellers.
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-2xl">
                Direct expressive 48 kHz Tagalog and Taglish voiceovers locally on your GPU or CPU. Real pauses, beat-by-beat emotions, and broadcast de-essing — free, open-source, and commercial-safe for Reels, YouTube, Claude Code, and Codex.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  onClick={() => onOpenStudio(selectedVoice?.id)}
                  className="px-5 py-2.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-zinc-950 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                >
                  Open Director Studio
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => copyText("hero_npx", "npx tinig")}
                  className="px-4 py-2.5 rounded-lg panel hover:border-white/[0.2] text-xs font-mono text-zinc-100 flex items-center gap-2.5 transition cursor-pointer"
                  title="Copy npx install command"
                >
                  <span className="text-[#F97316]">$</span>
                  <span>npx tinig</span>
                  {copiedCmd === "hero_npx" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                </button>

                <button
                  onClick={() => onOpenPage("mcp")}
                  className="px-4 py-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-medium text-zinc-200 flex items-center gap-2 transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-zinc-400" />
                  Connect Claude / Codex
                </button>
              </div>
            </div>

            {/* Hardware Telemetry Card */}
            {perf && (
              <div
                onClick={() => onOpenPage("settings")}
                className="lg:col-span-4 rounded-xl panel-elevated hover:border-white/[0.2] p-4 space-y-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-200 flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${tierStyle(perf.tier).dot}`} />
                    {perf.tierLabel}
                  </span>
                  <span className="font-mono text-zinc-100 font-semibold">{perf.score}/100</span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${tierStyle(perf.tier).bar}`}
                    style={{ width: `${Math.max(8, perf.score)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 gap-2">
                  <span className="truncate flex items-center gap-1.5">
                    <Cpu className="w-3 h-3 shrink-0 text-zinc-500" />
                    {perf.acceleratorName}
                  </span>
                  <span className="text-zinc-200 shrink-0">
                    15s {formatEtaDuration(perf.estimates.reel15sSec)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 4-COLUMN CREDENTIAL METRIC BAR */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <MetricTile value="48 kHz" label="Broadcast WAV & 320k MP3" />
            <MetricTile value="13 Voices" label="Named Filipino voice talents" />
            <MetricTile value="₱0 / mo" label="100% local GPU & CPU engine" />
            <MetricTile value="Apache-2.0" label="Commercial-safe for Reels & YT" />
          </div>
        </div>
      </div>

      {/* MAIN BODY SECTIONS */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
        {/* INTERACTIVE LIVE STUDIO SHOWCASE DECK */}
        <section className="rounded-2xl panel-elevated overflow-hidden">
          {/* Live Studio Acoustic Spectrum Header */}
          <div className="bg-[#0D0D10] border-b border-white/[0.07] px-4 sm:px-5 pt-3.5 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-2">
              <div className="flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${rendering || isPreviewActive ? "bg-[#F97316]" : "bg-emerald-500"}`} />
                <span className="text-zinc-300">
                  CH 01 · {selectedVoice?.name || "Jomar"}
                </span>
                <span className="hidden sm:inline">· {selectedVoice?.subtitle || "Studio Voice"}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>48.0 KHZ</span>
                <span className="text-zinc-700">|</span>
                <span>DE-ESSER ON</span>
                <span className="text-zinc-700 hidden sm:inline">|</span>
                <span className="hidden sm:inline text-zinc-300">-16 LUFS</span>
              </div>
            </div>
            <StudioVisualizer
              seed={selectedVoice?.id || "jomar"}
              active={rendering || isPreviewActive}
              height={68}
            />
          </div>

          {/* Voice Cast Switcher Strip */}
          <div className="px-4 sm:px-5 py-3 border-b border-white/[0.07] bg-[#121216] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
              {featured.map((v) => {
                const active = v.id === selectedVoice?.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => setSelectedId(v.id)}
                    className={`pl-1.5 pr-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-2 border transition cursor-pointer ${
                      active
                        ? "bg-white/[0.10] border-white/[0.22] text-zinc-50"
                        : "border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
                    }`}
                  >
                    <TalentAvatar name={v.name} category={v.category} size="sm" active={active} />
                    <span>{v.name}</span>
                  </button>
                );
              })}
            </div>

            {selectedVoice && (
              <button
                onClick={() => triggerAudition(selectedVoice)}
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-zinc-100 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                Listen to {selectedVoice.name}
              </button>
            )}
          </div>

          {/* Interactive Tagalog/Taglish Prompt Box */}
          <div className="p-4 sm:p-6 space-y-4">
            <textarea
              rows={3}
              value={tryText}
              onChange={(e) => setTryText(e.target.value)}
              placeholder="Write any Tagalog, Taglish, or English line to test..."
              className="w-full bg-transparent text-base sm:text-[17px] leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none resize-none"
            />

            {/* Quick Acting Mood Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-zinc-500 mr-1">Acting mood:</span>
              {QUICK_MOODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedMood(m.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                    selectedMood === m.id
                      ? "bg-[#F97316]/15 border-[#F97316]/50 text-orange-200"
                      : "bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {progress && rendering && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-300 truncate">{progress.message}</span>
                  <span className="text-[#F97316] font-semibold ml-3">{progress.percent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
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

            <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-500">
                <span>{tryText.trim().length} chars</span>
                <span>·</span>
                <span>~{estAudioSec}s audio</span>
                <span>·</span>
                <span className="text-zinc-200 inline-flex items-center gap-1">
                  <Timer className="w-3 h-3 text-[#F97316]" />
                  Est. {formatEtaDuration(estRenderSec)} ({perf?.accelerator === "cpu" ? "CPU" : "GPU"})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onOpenStudio(selectedVoice?.id, `[${selectedMood}] ${tryText}`)}
                  className="px-3.5 py-2 rounded-lg border border-white/[0.1] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 transition cursor-pointer"
                >
                  Direct Full Scene →
                </button>

                {rendering ? (
                  <button
                    onClick={() => activeJobRef.current && api.cancelJob(activeJobRef.current)}
                    className="px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Cancel
                  </button>
                ) : (
                  <button
                    onClick={handleQuickGenerate}
                    disabled={!tryText.trim()}
                    className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-bold transition cursor-pointer"
                  >
                    Generate as {selectedVoice?.name || "Jomar"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* READY-TO-RUN CREATOR FORMATS BENTO */}
        {templates.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-zinc-100">
                  Built for Every Filipino Creator Format
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Start from pre-directed multi-beat scripts — load straight into Director Studio in one click.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {templates.map((tpl) => {
                const v = voices.find((x) => x.id === tpl.defaultVoice);
                return (
                  <button
                    key={tpl.id}
                    onClick={() => onLoadTemplate(tpl)}
                    className="group text-left rounded-xl panel hover:border-white/[0.2] p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {v && <TalentAvatar name={v.name} category={v.category} size="md" />}
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                            {tpl.channel}
                          </div>
                          <div className="text-sm font-semibold text-zinc-100 group-hover:text-white truncate mt-0.5">
                            {tpl.name}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-zinc-600 group-hover:text-[#F97316] shrink-0 transition" />
                    </div>
                    <p className="text-xs font-mono text-zinc-400 line-clamp-2 leading-relaxed">
                      {tpl.script.replace(/\n/g, "  ")}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* FEATURED FILIPINO VOICE CAST */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-zinc-100">
                Meet the Voice Cast
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                13 named synthetic Filipino talents tuned for news, storytelling, comedy, podcasts, and true crime.
              </p>
            </div>
            <button
              onClick={() => onOpenPage("voices")}
              className="text-xs font-semibold text-zinc-200 hover:text-[#F97316] flex items-center gap-1 transition cursor-pointer"
            >
              {voices.length > 0 ? `View all ${voices.length}` : "View all"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {featured.map((v) => (
              <div
                key={v.id}
                className="rounded-xl panel hover:border-white/[0.18] p-4 flex flex-col justify-between gap-3.5 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TalentAvatar name={v.name} category={v.category} size="md" active={v.pinned} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-zinc-100 truncate">{v.name}</span>
                          {v.pinned && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0" title="Featured pick" />
                          )}
                        </div>
                        <div className="text-xs text-zinc-400 truncate">{v.subtitle}</div>
                      </div>
                    </div>

                    <button
                      onClick={() => triggerAudition(v)}
                      title={`Listen to ${v.name}`}
                      className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-zinc-100 text-zinc-200 hover:text-zinc-950 flex items-center justify-center transition cursor-pointer shrink-0"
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
                    className="font-semibold text-zinc-200 hover:text-[#F97316] transition cursor-pointer shrink-0"
                  >
                    Cast {v.name} →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3 STUDIO ENGINE PILLARS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <FeatureCard
            icon={Clapperboard}
            title="Director Mode Acting"
            desc="Direct every beat with real emotions ([curious], [suspense], [amused]), exact silence pauses, and multi-voice dialogue switching."
          />
          <FeatureCard
            icon={SlidersHorizontal}
            title="Broadcast De-Esser & 0.5s Re-Master"
            desc="Eliminates piercing 48 kHz 'S' sibilance with FFmpeg's dynamic de-esser. Re-master EQ, LUFS, WAV or MP3 in half a second."
          />
          <FeatureCard
            icon={Bot}
            title="Claude Code, Codex & Antigravity"
            desc="Connect Tinig via 1-click copy-paste MCP prompt or npx skills add so your AI coding agent renders voiceovers hands-free."
          />
        </section>

        {/* OPEN-SOURCE QUICK INSTALL BAR */}
        <section className="rounded-xl panel p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#F97316]" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Open-Source · Run Locally via npx, MCP, or GitHub
              </h2>
            </div>

            <div className="flex items-center bg-[#0A0A0C] border border-white/[0.08] rounded-lg p-0.5 overflow-x-auto">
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

          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#0A0A0C] border border-white/[0.08] px-3.5 py-2.5 min-w-0">
            <code className="text-xs font-mono text-zinc-200 overflow-x-auto whitespace-nowrap min-w-0">
              {installCommand}
            </code>
            <button
              onClick={() => copyText("footer_cmd", installCommand)}
              className="px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-zinc-200 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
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

const MetricTile: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div className="rounded-xl panel px-4 py-3">
    <div className="text-base sm:text-lg font-bold font-mono tracking-tight text-zinc-100">
      {value}
    </div>
    <div className="text-[11px] text-zinc-500 mt-0.5">{label}</div>
  </div>
);

const FeatureCard: React.FC<{
  icon: React.ElementType;
  title: string;
  desc: string;
}> = ({ icon: Icon, title, desc }) => (
  <div className="rounded-xl panel p-4 sm:p-5 space-y-2.5">
    <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300">
      <Icon className="w-4 h-4" />
    </div>
    <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
    <p className="text-xs text-zinc-400 leading-relaxed">{desc}</p>
  </div>
);
