import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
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
import { formatEtaDuration } from "./HardwareMeter";
import { PhFlagBadge, VoiceOrb } from "./StudioVisualizer";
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

const PAGE_SIZE = 5;

const MOODS = [
  { id: "curious", label: "[curious]" },
  { id: "suspense", label: "[suspense]" },
  { id: "amused", label: "[amused]" },
  { id: "serious", label: "[serious]" },
  { id: "warm", label: "[warm]" },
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
  const [showcaseTab, setShowcaseTab] = useState<"studio" | "director" | "mcp">("studio");
  const [voicePage, setVoicePage] = useState(0);
  const [selectedId, setSelectedId] = useState<string>("jomar");
  const [selectedMood, setSelectedMood] = useState<string>("amused");
  const [tryText, setTryText] = useState<string>(
    "Alam mo ba, noong 1521, bago pa dumating ang mga Kastila, may mga datu na sa Pilipinas na literal na balot sa ginto mula ulo hanggang paa? Parang teleserye lang diba?",
  );
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState<RenderProgressEvent | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [installTab, setInstallTab] = useState<"npx" | "mcp" | "skills" | "github">("npx");
  const activeJobRef = useRef<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);

  const orderedVoices = useMemo(() => {
    const priority = ["jomar", "arturo", "marco", "clarisse", "lito", "trixie"];
    const rank = (id: string) => {
      const idx = priority.indexOf(id);
      return idx === -1 ? 99 : idx;
    };
    return [...voices].sort((a, b) => rank(a.id) - rank(b.id));
  }, [voices]);

  const totalPages = Math.max(1, Math.ceil(orderedVoices.length / PAGE_SIZE));
  const visibleVoices = useMemo(
    () => orderedVoices.slice(voicePage * PAGE_SIZE, (voicePage + 1) * PAGE_SIZE),
    [orderedVoices, voicePage],
  );

  const selectedVoice = useMemo(
    () => orderedVoices.find((v) => v.id === selectedId) || orderedVoices[0],
    [orderedVoices, selectedId],
  );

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
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const previewVoice = (v: VoiceProfile) => {
    onPlayTrack(
      {
        id: `ref_${v.id}`,
        title: v.name,
        subtitle: v.subtitle,
        audioUrl: v.audioUrl,
        filePath: v.audioPath,
        badge: "48kHz",
      },
      true,
    );
  };

  const handleGenerate = async () => {
    if (!selectedVoice || !tryText.trim()) return;
    setErr(null);
    setRendering(true);
    setProgress({
      jobId: "",
      status: "queued",
      beatIndex: 0,
      beatTotal: 1,
      percent: 4,
      message: `Synthesizing ${selectedVoice.name}...`,
    });
    try {
      const { jobId } = await api.startRender({
        script: tryText.trim(),
        voiceId: selectedVoice.id,
        emotion: selectedMood,
        mastering: { preset: selectedVoice.defaultMastering },
        format: "wav",
        title: `${selectedVoice.name} · Preview`,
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
    <div className="flex-1 overflow-y-auto bg-white">
      {/* Subtle ElevenLabs-style Top Promo / Hardware Status Wash */}
      <div className="promo-wash border-b border-[#ECE9E1] px-4 py-2 flex flex-wrap items-center justify-center gap-2.5 text-xs">
        <span className="text-zinc-700 font-medium text-center">
          {perf
            ? `100% Local · Apache-2.0 Commercial-Safe · ${perf.tierLabel} (${perf.score}/100) on ${perf.acceleratorName}`
            : "100% Local · Apache-2.0 Commercial-Safe Filipino & Taglish Voice Engine"}
        </span>
        <button
          onClick={() => onOpenPage("settings")}
          className="px-3 py-0.5 rounded-full bg-white hover:bg-zinc-50 border border-[#E2DFD7] text-[11px] font-medium text-[#111113] shadow-2xs transition cursor-pointer"
        >
          Hardware Check
        </button>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-14 space-y-12 sm:space-y-16">
        {/* ASYMMETRIC SWISS EDITORIAL HERO */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-medium tracking-[-0.035em] text-[#111113] leading-[1.06]">
              Bringing Filipino
              <br />
              voices to life
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => onOpenStudio(selectedVoice?.id)}
                className="h-10 px-5 rounded-full bg-[#111113] hover:bg-zinc-800 text-white text-sm font-medium transition cursor-pointer"
              >
                Open Studio
              </button>

              <button
                onClick={() => copyText("hero_npx", "npx tinig")}
                className="h-10 px-4 rounded-full bg-white hover:bg-[#F5F4F0] border border-[#DFDDD6] text-sm font-mono text-[#111113] flex items-center gap-2 shadow-2xs transition cursor-pointer"
                title="Copy npx install command"
              >
                <span className="text-zinc-400">$</span>
                <span>npx tinig</span>
                {copiedKey === "hero_npx" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pt-2 space-y-4">
            <p className="text-[15px] sm:text-base text-zinc-600 leading-relaxed">
              Powering Filipino creators, Reels storytellers, and coding agents. From{" "}
              <strong className="text-[#111113] font-medium">Director Mode</strong> beat-by-beat acting and broadcast de-essing, to native{" "}
              <strong className="text-[#111113] font-medium">MCP integration</strong> for Claude Code and Codex — running 100% locally at 48 kHz with zero monthly fees.
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500 font-mono">
              <span>48 kHz WAV &amp; MP3</span>
              <span>·</span>
              <span>13 Named Voices</span>
              <span>·</span>
              <span>₱0 / mo Local</span>
              <span>·</span>
              <span>Apache-2.0</span>
            </div>
          </div>
        </section>

        {/* SIGNATURE WARM-STONE SHOWCASE WIDGET (ELEVENLABS-CALIBER SPLIT PLAYGROUND) */}
        <section className="rounded-[24px] surface-stone overflow-hidden">
          {/* 3 Floating Top Product Tabs */}
          <div className="p-2.5 sm:p-3 border-b border-[#E6E4DD] grid grid-cols-3 gap-1.5 sm:gap-2">
            {(
              [
                { id: "studio", label: "Tinig Studio", shortLabel: "Studio", orbId: "arturo" },
                { id: "director", label: "Tinig Director", shortLabel: "Director", orbId: "jomar" },
                { id: "mcp", label: "Tinig MCP", shortLabel: "MCP", orbId: "marco" },
              ] as const
            ).map((tab) => {
              const active = showcaseTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setShowcaseTab(tab.id)}
                  className={`h-11 sm:h-12 px-2 sm:px-3 rounded-2xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 sm:gap-2 transition cursor-pointer ${
                    active
                      ? "bg-white text-[#111113] shadow-sm ring-1 ring-black/[0.06]"
                      : "text-zinc-500 hover:text-[#111113] hover:bg-black/[0.025]"
                  }`}
                >
                  <VoiceOrb id={tab.orbId} size="xs" />
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                  <span className="sm:hidden truncate">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Showcase Inner Canvas */}
          <div className="p-4 sm:p-8 lg:p-10">
            {showcaseTab === "studio" && (
              <div className="max-w-[52rem] mx-auto rounded-[20px] surface-elevated overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#ECEAE4]">
                {/* LEFT 50%: Paginated Named Filipino Voice Talent List */}
                <div className="p-3 sm:p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1" role="radiogroup" aria-label="Filipino Voice Cast">
                    {visibleVoices.map((v) => {
                      const active = v.id === selectedVoice?.id;
                      return (
                        <div
                          key={v.id}
                          role="radio"
                          aria-checked={active}
                          tabIndex={0}
                          onClick={() => setSelectedId(v.id)}
                          onKeyDown={(e) => e.key === "Enter" && setSelectedId(v.id)}
                          className={`h-12 px-2.5 rounded-xl flex items-center justify-between gap-2 transition cursor-pointer ${
                            active ? "bg-[#F5F4F0]" : "hover:bg-[#FAF9F6]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <VoiceOrb
                              id={v.id}
                              size="sm"
                              selected={active}
                              ringBg={active ? "#F5F4F0" : "#FFFFFF"}
                            />
                            <span className="text-sm font-medium text-[#111113] truncate">
                              {v.name}
                            </span>
                          </div>

                          {active ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                previewVoice(v);
                              }}
                              title={`Preview ${v.name}`}
                              className="w-9 h-9 rounded-full bg-white hover:bg-zinc-50 border border-[#E2E0D9] shadow-xs flex items-center justify-center text-[#111113] shrink-0 transition cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </button>
                          ) : (
                            <span className="text-xs text-zinc-400 truncate max-w-[140px] text-right">
                              {v.subtitle}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explore + Pagination Footer */}
                  <div className="pt-2 border-t border-[#F0EFEA] flex items-center justify-between gap-2">
                    <button
                      onClick={() => onOpenPage("voices")}
                      className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#F5F4F0] border border-[#E2E0D9] text-xs font-medium text-[#111113] transition cursor-pointer"
                    >
                      {voices.length > 0 ? `Explore all ${voices.length} voices` : "Explore voices"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setVoicePage((p) => (p - 1 + totalPages) % totalPages)}
                        aria-label="Previous voices"
                        className="w-8 h-8 rounded-full border border-[#E2E0D9] hover:bg-[#F5F4F0] flex items-center justify-center text-zinc-600 transition cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setVoicePage((p) => (p + 1) % totalPages)}
                        aria-label="Next voices"
                        className="w-8 h-8 rounded-full border border-[#E2E0D9] hover:bg-[#F5F4F0] flex items-center justify-center text-zinc-600 transition cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT 50%: Editable Tagalog/Taglish Script & Generate Bar */}
                <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-400">
                        Enter your own text
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400">
                        ~{estAudioSec}s · Est. {formatEtaDuration(estRenderSec)}
                      </span>
                    </div>

                    <textarea
                      rows={5}
                      value={tryText}
                      onChange={(e) => setTryText(e.target.value)}
                      placeholder="Write any Tagalog, Taglish, or English line..."
                      className="w-full bg-transparent text-[15px] leading-relaxed text-[#111113] placeholder:text-zinc-400 outline-none resize-none"
                    />

                    {/* Subtle Inline Director Mood Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {MOODS.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => setSelectedMood(m.id)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition cursor-pointer ${
                            selectedMood === m.id
                              ? "bg-[#111113] text-white"
                              : "bg-[#F5F4F0] text-zinc-500 hover:text-[#111113]"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {progress && rendering && (
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-[11px] font-mono text-zinc-600">
                          <span className="truncate">{progress.message}</span>
                          <span>{progress.percent}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#ECEAE4] overflow-hidden">
                          <div
                            className="h-full bg-[#111113] transition-all duration-300"
                            style={{ width: `${Math.max(6, progress.percent)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {err && (
                      <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                        {err}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#F0EFEA] flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E2E0D9] text-xs font-medium text-[#111113]">
                      <PhFlagBadge size={16} />
                      <span>Tagalog / Taglish</span>
                    </div>

                    {rendering ? (
                      <button
                        onClick={() => activeJobRef.current && api.cancelJob(activeJobRef.current)}
                        className="h-9 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        Stop
                      </button>
                    ) : (
                      <button
                        onClick={handleGenerate}
                        disabled={!tryText.trim()}
                        className="h-9 px-4 rounded-full bg-[#111113] hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Generate
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {showcaseTab === "director" && (
              <div className="max-w-[52rem] mx-auto rounded-[20px] surface-elevated p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#111113]">
                      Beat-by-beat Director Mode
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Control emotion, pauses, and 2-host voice switches on every single line — zero flat robotic reading.
                    </p>
                  </div>
                  <button
                    onClick={() => onOpenStudio("jomar")}
                    className="h-9 px-4 rounded-full bg-[#111113] hover:bg-zinc-800 text-white text-xs font-medium transition cursor-pointer"
                  >
                    Open Beat Editor
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {templates.map((tpl) => {
                    const v = voices.find((x) => x.id === tpl.defaultVoice);
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => onLoadTemplate(tpl)}
                        className="text-left rounded-2xl bg-[#FAF9F6] hover:bg-[#F5F4F0] border border-[#E8E6DF] p-4 space-y-2.5 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <VoiceOrb id={tpl.defaultVoice} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#111113] truncate">
                              {tpl.name}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {v?.name || tpl.defaultVoice} · {tpl.channel}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs font-mono text-zinc-500 line-clamp-2 leading-relaxed">
                          {tpl.script.replace(/\n/g, "  ")}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {showcaseTab === "mcp" && (
              <div className="max-w-[52rem] mx-auto rounded-[20px] surface-elevated p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#111113]">
                      Paste 1 prompt into Claude Code or Codex
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Your coding agent reads INSTALL.md, installs all 8 local Tinig MCP tools, and generates voiceovers directly from chat.
                    </p>
                  </div>
                  <button
                    onClick={() => onOpenPage("mcp")}
                    className="h-9 px-4 rounded-full bg-[#111113] hover:bg-zinc-800 text-white text-xs font-medium transition cursor-pointer"
                  >
                    Full Agent Wizard
                  </button>
                </div>

                {integrations && (
                  <div className="rounded-2xl bg-[#F5F4F0] border border-[#E5E3DC] p-4 relative">
                    <pre className="text-xs font-mono text-[#111113] whitespace-pre-wrap break-words leading-relaxed pr-20">
                      {integrations.prompts.codex.local}
                    </pre>
                    <button
                      onClick={() => copyText("mcp_hero", integrations.prompts.codex.local)}
                      className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-white hover:bg-zinc-50 border border-[#E2E0D9] text-xs font-medium text-[#111113] flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      {copiedKey === "mcp_hero" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === "mcp_hero" ? "Copied" : "Copy"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Modality Switch Strip */}
          <div className="px-4 sm:px-6 py-3.5 border-t border-[#E6E4DD] bg-[#F5F4F0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: "Text to Speech", action: () => setShowcaseTab("studio"), active: showcaseTab === "studio" },
                { label: "Director Mode", action: () => setShowcaseTab("director"), active: showcaseTab === "director" },
                { label: "Voice Design", action: () => onOpenPage("voices"), active: false },
                { label: "Broadcast De-Esser", action: () => onOpenStudio("arturo"), active: false },
                { label: "MCP Agents", action: () => setShowcaseTab("mcp"), active: showcaseTab === "mcp" },
              ].map((pill) => (
                <button
                  key={pill.label}
                  onClick={pill.action}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                    pill.active
                      ? "bg-white text-[#111113] shadow-2xs ring-1 ring-black/[0.06]"
                      : "text-zinc-500 hover:text-[#111113]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => onOpenStudio(selectedVoice?.id, `[${selectedMood}] ${tryText}`)}
              className="h-9 px-4 rounded-full bg-[#111113] hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
            >
              Direct in Studio
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* ELEVENCREATIVE-STYLE 2-COLUMN FEATURED BENTO */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[#111113]">
                Built for creators &amp; developers
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                One open-source 48 kHz studio powering Facebook Reels, YouTube explainers, podcasts, and AI agents.
              </p>
            </div>
            <button
              onClick={() => onOpenPage("voices")}
              className="self-start sm:self-auto px-4 py-2 rounded-full bg-white hover:bg-[#F5F4F0] border border-[#E2E0D9] text-xs font-medium text-[#111113] transition cursor-pointer"
            >
              Browse Voice Cast
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Rich Artwork Bento Card */}
            <div className="rounded-[24px] bento-art-warm p-6 sm:p-7 text-white flex flex-col justify-between gap-6 min-h-[300px] overflow-hidden relative">
              <div className="space-y-2 max-w-md">
                <span className="text-[11px] font-mono uppercase tracking-wider text-white/70">
                  Director Mode Engine
                </span>
                <h3 className="text-xl sm:text-2xl font-medium tracking-tight">
                  All-in-one Filipino voice director
                </h3>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  Stack emotion beats, custom pauses, and 2-host dialogues in a single timeline.
                </p>
              </div>

              {/* Embedded Crisp Floating White Editor Card */}
              <div className="rounded-2xl bg-white text-[#111113] p-4 shadow-xl space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <VoiceOrb id="jomar" size="xs" selected ringBg="#FFFFFF" />
                    <span className="font-semibold">Jomar Villanueva</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F5F4F0] text-zinc-600">
                      [suspense]
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400">pause 0.7s</span>
                </div>
                <p className="text-xs text-zinc-700 leading-relaxed">
                  &ldquo;Hatinggabi na noong 1521. Tahimik ang dalampasigan... habang lumalapit ang mga barko.&rdquo;
                </p>
                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => templates[0] && onLoadTemplate(templates[0])}
                    className="px-3 py-1 rounded-full bg-[#111113] hover:bg-zinc-800 text-white text-[11px] font-medium cursor-pointer"
                  >
                    Try Template →
                  </button>
                </div>
              </div>
            </div>

            {/* Right Warm-Stone Bento Card */}
            <div className="rounded-[24px] surface-stone p-6 sm:p-7 flex flex-col justify-between gap-6 min-h-[300px]">
              <div className="space-y-2 max-w-md">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Broadcast De-Esser · 48 kHz
                </span>
                <h3 className="text-xl sm:text-2xl font-medium tracking-tight text-[#111113]">
                  Ultra-natural Tagalog &amp; Taglish
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Zero ear-piercing &ldquo;S&rdquo; sibilance. Tweak chest warmth, de-esser, and LUFS and re-master in 0.5 seconds.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E5E3DC] p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <VoiceOrb id="arturo" size="sm" selected ringBg="#FFFFFF" />
                    <div>
                      <div className="text-xs font-semibold text-[#111113]">Arturo Reyes</div>
                      <div className="text-[11px] text-zinc-500">Senior News Anchor</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const arturo = voices.find((v) => v.id === "arturo");
                      if (arturo) previewVoice(arturo);
                    }}
                    className="h-8 px-3.5 rounded-full bg-[#111113] hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-zinc-500">
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F4F0]">De-Esser 55%</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F4F0]">6.8kHz -4.5dB</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F4F0]">-16 LUFS</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Feature Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FeatureTile
              icon={Clapperboard}
              title="Director Mode"
              desc="10 acting moods, custom [act:] cues, and exact silence beats."
            />
            <FeatureTile
              icon={SlidersHorizontal}
              title="0.5s Re-Master"
              desc="Adjust EQ, de-esser, and export WAV or 320k MP3 instantly."
            />
            <FeatureTile
              icon={Cpu}
              title="GPU & CPU Ready"
              desc="Live 0–100 hardware score, VRAM check, and real-time ETA."
            />
            <FeatureTile
              icon={Bot}
              title="MCP & Skills"
              desc="1-prompt setup for Claude Code, Codex, Antigravity, and Cursor."
            />
          </div>
        </section>

        {/* OPEN-SOURCE INSTALL BAR */}
        <section className="rounded-[20px] surface-stone p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#111113]" />
              <h2 className="text-sm font-semibold text-[#111113]">
                Open-Source · Apache-2.0 · Install via npx, MCP, or GitHub
              </h2>
            </div>

            <div className="flex items-center bg-white border border-[#E5E3DC] rounded-full p-0.5 overflow-x-auto">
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
                  className={`px-3 py-1 rounded-full text-[11px] font-mono whitespace-nowrap transition cursor-pointer ${
                    installTab === t.id
                      ? "bg-[#111113] text-white"
                      : "text-zinc-500 hover:text-[#111113]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#E5E3DC] px-4 py-3 min-w-0">
            <code className="text-xs font-mono text-[#111113] overflow-x-auto whitespace-nowrap min-w-0">
              {installCommand}
            </code>
            <button
              onClick={() => copyText("footer_cmd", installCommand)}
              className="px-3 py-1.5 rounded-full bg-[#F5F4F0] hover:bg-[#EAE8E1] text-xs font-medium text-[#111113] flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              {copiedKey === "footer_cmd" ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copiedKey === "footer_cmd" ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

const FeatureTile: React.FC<{
  icon: React.ElementType;
  title: string;
  desc: string;
}> = ({ icon: Icon, title, desc }) => (
  <div className="rounded-2xl surface-card p-5 space-y-3">
    <div className="w-9 h-9 rounded-xl bg-[#F5F4F0] border border-[#E6E4DD] flex items-center justify-center text-[#111113]">
      <Icon className="w-4 h-4" />
    </div>
    <div>
      <h3 className="text-sm font-semibold text-[#111113]">{title}</h3>
      <p className="text-xs text-zinc-500 leading-relaxed mt-1">{desc}</p>
    </div>
  </div>
);
