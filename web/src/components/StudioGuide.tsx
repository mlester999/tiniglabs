import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { VoicePlate } from "./StudioVisualizer";
import type { ScriptTemplate, VoiceProfile } from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

const STEPS_OVERVIEW = [
  {
    num: "01",
    title: "Pick a voice",
    desc: "Choose Arturo Reyes, Jomar Villanueva, Junrey Alcantara, or any of the 17 Filipino & regional voices on the right panel.",
  },
  {
    num: "02",
    title: "Write short beats",
    desc: "Type 1 to 2 sentences per card and pick a Mood so the voice acts instead of reading flat.",
  },
  {
    num: "03",
    title: "Set natural pauses",
    desc: "Click 0.5s or 0.7s between cards so the narrator breathes before punchlines or reveals.",
  },
  {
    num: "04",
    title: "Generate & export",
    desc: "Hit Generate, listen in the bottom player, fine-tune Sound Polish in 0.5s, and export WAV or MP3.",
  },
];

/* ============================================================================
 * 1. SKIPPABLE FIRST-VISIT INTERACTIVE ONBOARDING MODAL
 * ========================================================================== */
export const StudioOnboardingModal: React.FC<{
  open: boolean;
  voices: VoiceProfile[];
  templates: ScriptTemplate[];
  primaryVoiceId: string;
  playback: ActivePlayback;
  onSelectVoice: (id: string) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
  onLoadStarterTemplate: (tpl: ScriptTemplate) => void;
  onComplete: () => void;
}> = ({
  open,
  voices,
  templates,
  primaryVoiceId,
  playback,
  onSelectVoice,
  onPlayTrack,
  onLoadStarterTemplate,
  onComplete,
}) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onComplete]);

  if (!open) return null;

  const featured = [
    voices.find((v) => v.id === "jomar"),
    voices.find((v) => v.id === "arturo"),
    voices.find((v) => v.id === "clarisse"),
  ].filter(Boolean) as VoiceProfile[];

  const totalSteps = 4;
  const starterTpl = templates[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171614]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={onComplete}
    >
      <div
        className="w-full max-w-xl max-h-[92dvh] flex flex-col surface-console rounded-2xl overflow-hidden bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Smoked-Espresso Hardware Header */}
        <div className="console-bezel px-4 sm:px-5 py-3 flex items-center justify-between gap-2 border-b border-[#2c2925] shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-[11px] font-mono min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#C84B31] shrink-0" />
            <span className="uppercase tracking-[0.08em] sm:tracking-[0.12em] text-[#FAF8F4] font-semibold truncate">
              TinigLabs Quick Tour
            </span>
            <span className="text-stone-500 shrink-0">·</span>
            <span className="text-stone-400 whitespace-nowrap shrink-0">
              0{step + 1}/0{totalSteps}
            </span>
          </div>

          <button
            onClick={onComplete}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0 whitespace-nowrap"
          >
            Skip tour
          </button>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#FAF8F4]">
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#C84B31] font-semibold">
                  Step 01 · Choose Your Speaker
                </div>
                <h2 id="onboarding-title" className="font-editorial text-3xl text-[#171614] leading-tight">
                  Start by picking a Filipino voice
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Every voice runs 100% free on your own computer using open-source VoxCPM2. Tap a
                  voice actor below to pick them, or press Hear to listen.
                </p>
              </div>

              <div className="space-y-2">
                {featured.map((v) => {
                  const selected = primaryVoiceId === v.id;
                  const isThisPlaying = playback.playing && playback.audioUrl === v.audioUrl;
                  return (
                    <div
                      key={v.id}
                      onClick={() => onSelectVoice(v.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition cursor-pointer ${
                        isThisPlaying
                          ? "bg-white border-[#C84B31] shadow-2xs"
                          : selected
                            ? "bg-white border-[#171614] shadow-2xs"
                            : "bg-white/75 border-[#E3DDD2] hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <VoicePlate
                          id={v.id}
                          avatarUrl={v.avatarUrl}
                          size="sm"
                          selected={selected}
                          playing={isThisPlaying}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#171614] flex flex-wrap items-center gap-1.5 leading-snug">
                            <span className="truncate">{v.name}</span>
                            {selected && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F3EFE7] text-[#C84B31] shrink-0">
                                Selected
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500 truncate">{v.subtitle}</div>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectVoice(v.id);
                          onPlayTrack(
                            {
                              id: `ref_${v.id}`,
                              title: v.name,
                              subtitle: v.subtitle,
                              audioUrl: v.audioUrl,
                              filePath: v.audioPath,
                              badge: "Studio HD",
                            },
                            true,
                          );
                        }}
                        aria-pressed={isThisPlaying}
                        className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                          isThisPlaying
                            ? "bg-[#C84B31] border-[#C84B31] text-white hover:bg-[#B23F27]"
                            : "bg-[#F3EFE7] hover:bg-[#171614] hover:text-white border-[#DFD8CA] text-[#171614]"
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
                            <span>Hear</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#C84B31] font-semibold">
                  Step 02 · Write Line by Line
                </div>
                <h2 id="onboarding-title" className="font-editorial text-3xl text-[#171614] leading-tight">
                  Split your script into short &ldquo;Beats&rdquo;
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Instead of dumping one long paragraph that sounds robotic, each card holds 1 to 2
                  short sentences with its own <strong>Mood</strong> and a real silence{" "}
                  <strong>Pause</strong> right after it.
                </p>
              </div>

              {/* Clean Visual Anatomy Mock */}
              <div className="space-y-2">
                <div className="rounded-xl bg-white border border-[#DFD8CA] overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#F7F4ED] border-b border-[#EFEAE0] flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-mono font-semibold text-stone-500">01</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-[#DCD5C8] font-medium text-[#171614]">
                      MOOD: Curious
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-[#DCD5C8] text-stone-600">
                      SPEAKER: Jomar Villanueva
                    </span>
                  </div>
                  <div className="p-3.5 text-sm text-[#171614]">
                    Alam mo ba, noong 1521, bago pa dumating ang mga Kastila...
                  </div>
                </div>

                <div className="flex justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E3DDD2] text-[11px] font-mono text-[#171614]">
                    <Timer className="w-3 h-3 text-[#C84B31]" />
                    PAUSE: <strong className="text-[#C84B31]">0.6s</strong> silence before next line
                  </span>
                </div>

                <div className="rounded-xl bg-white border border-[#DFD8CA] overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#F7F4ED] border-b border-[#EFEAE0] flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-mono font-semibold text-stone-500">02</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-[#DCD5C8] font-medium text-[#171614]">
                      MOOD: Amazed
                    </span>
                  </div>
                  <div className="p-3.5 text-sm text-[#171614]">
                    Literal na balot daw sa ginto ang mga datu mula ulo hanggang paa!
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#C84B31] font-semibold">
                  Step 03 · Automatic Studio Polish
                </div>
                <h2 id="onboarding-title" className="font-editorial text-3xl text-[#171614] leading-tight">
                  Smooth &ldquo;S&rdquo; sounds &amp; 0.5s Re-Master
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Our Broadcast De-Esser is already turned ON automatically so harsh &ldquo;S&rdquo;
                  sibilance is tamed. Want warmer bass or MP3 format after rendering?
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-white border border-[#E3DDD2] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
                    <SlidersHorizontal className="w-4 h-4 text-[#C84B31]" />
                    <span>Sound Polish Panel</span>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Open the <strong>Polish</strong> tab on the right panel to switch presets like{" "}
                    <em>News Anchor</em>, <em>Storyteller</em>, or <em>Deep Cinema</em>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white border border-[#E3DDD2] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
                    <Zap className="w-4 h-4 text-[#C84B31]" />
                    <span>Instant 0.5s Sound Polish</span>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    TinigLabs keeps a clean copy of every take. Adjust warmth or smoothness and
                    click <strong>Apply Sound Polish</strong> with zero AI wait.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#C84B31] font-semibold">
                  Step 04 · Render, Listen &amp; Export
                </div>
                <h2 id="onboarding-title" className="font-editorial text-3xl text-[#171614] leading-tight">
                  You&apos;re ready to generate audio
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Click the terracotta <strong>Generate Voiceover</strong> button in the bottom
                  studio bar. When it finishes, your audio plays automatically in the bottom player
                  with one-click <strong>Export</strong> and <strong>Copy Path</strong>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#E3DDD2] space-y-2 text-xs text-stone-600">
                <div className="flex items-center gap-2 font-semibold text-[#171614]">
                  <HelpCircle className="w-4 h-4 text-[#C84B31]" />
                  <span>Need a refresher anytime?</span>
                </div>
                <p className="leading-relaxed">
                  You&apos;ll always see the quick 4-step strip at the top of Director Studio, plus
                  a <strong>How to use</strong> button in the toolbar with templates, timing tips,
                  and a button to replay this tour.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="px-4 sm:px-5 py-3 border-t border-[#E3DDD2] bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalSteps }, (_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                aria-label={`Go to step ${i + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  step === i ? "w-6 bg-[#C84B31]" : "w-2 bg-[#DFD8CA] hover:bg-stone-400"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="h-9 px-3.5 rounded-lg border border-[#DCD5C8] hover:bg-[#F3EFE7] text-xs font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {step < totalSteps - 1 ? (
              <button
                onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
                className="h-9 px-4 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {starterTpl && (
                  <button
                    onClick={() => {
                      onLoadStarterTemplate(starterTpl);
                      onComplete();
                    }}
                    className="h-9 px-3.5 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#DCD5C8] text-xs font-semibold text-[#171614] transition cursor-pointer"
                  >
                    Load Starter Scene
                  </button>
                )}
                <button
                  onClick={onComplete}
                  className="h-9 px-4 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Start Creating</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. PERSISTENT COLLAPSIBLE STEP-BY-STEP GUIDE STRIP (ALWAYS AVAILABLE)
 * ========================================================================== */
export const StudioQuickGuideBanner: React.FC<{
  expanded: boolean;
  onToggle: () => void;
  onOpenFullGuide: () => void;
  onReplayTour: () => void;
}> = ({ expanded, onToggle, onOpenFullGuide, onReplayTour }) => {
  if (!expanded) {
    return (
      <div className="mb-4 rounded-xl bg-[#F3EFE7] border border-[#E3DDD2] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
          <span className="font-medium text-[#171614] shrink-0">How to use:</span>
          <span className="text-stone-600 truncate">
            01 Pick voice · 02 Write beats &amp; mood · 03 Set pause · 04 Render
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onReplayTour}
            className="text-[11px] font-medium text-stone-600 hover:text-[#171614] cursor-pointer"
          >
            Tour
          </button>
          <button
            onClick={onToggle}
            className="px-2.5 py-1 rounded-md bg-white border border-[#DCD5C8] hover:border-[#171614] text-[11px] font-medium text-[#171614] flex items-center gap-1 cursor-pointer"
          >
            <span>Show steps</span>
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-5 rounded-2xl bg-[#F7F4ED] border border-[#E3DDD2] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#E3DDD2] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-[#C84B31]" />
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] font-semibold text-[#171614]">
            Step-by-Step Studio Guide
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onReplayTour}
            className="px-2.5 py-1 rounded-md bg-white hover:bg-[#FAF8F4] border border-[#DCD5C8] text-[11px] font-medium text-stone-700 hover:text-[#171614] flex items-center gap-1 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-[#C84B31]" />
            <span>Replay Tour</span>
          </button>
          <button
            onClick={onOpenFullGuide}
            className="px-2.5 py-1 rounded-md bg-white hover:bg-[#FAF8F4] border border-[#DCD5C8] text-[11px] font-medium text-stone-700 hover:text-[#171614] transition cursor-pointer"
          >
            Tips &amp; Recipes
          </button>
          <button
            onClick={onToggle}
            aria-label="Hide step-by-step guide"
            className="p-1 rounded-md text-stone-500 hover:text-[#171614] hover:bg-black/5 transition cursor-pointer"
            title="Minimize guide"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {STEPS_OVERVIEW.map((s) => (
          <div
            key={s.num}
            className="p-3 rounded-xl bg-white border border-[#E7E1D6] space-y-1"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#F3EFE7] text-[#C84B31]">
                {s.num}
              </span>
              <span className="text-xs font-semibold text-[#171614]">{s.title}</span>
            </div>
            <p className="text-[11px] text-stone-600 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. FULL INTERACTIVE "HOW TO USE" HELP DRAWER (ALWAYS 1 CLICK AWAY)
 * ========================================================================== */
export const StudioHelpDrawer: React.FC<{
  open: boolean;
  templates: ScriptTemplate[];
  onClose: () => void;
  onReplayTour: () => void;
  onLoadTemplate: (tpl: ScriptTemplate) => void;
}> = ({ open, templates, onClose, onReplayTour, onLoadTemplate }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#171614]/35 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside className="relative w-[390px] max-w-[92vw] bg-[#FAF8F4] border-l border-[#E3DDD2] h-full z-10 flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-[#E3DDD2] bg-white flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#C84B31] font-semibold">
              TinigLabs Manual
            </div>
            <h2 className="font-editorial text-2xl text-[#171614] leading-tight">
              How to Use Director Studio
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Studio guide"
            className="p-1.5 rounded-lg text-stone-500 hover:text-[#171614] hover:bg-[#F3EFE7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Replay Tour Card */}
          <div className="p-4 rounded-xl bg-[#171614] text-[#FAF8F4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold">Want the interactive walkthrough?</div>
              <div className="text-[11px] text-stone-400 mt-0.5">
                4 quick screens with live voice audition.
              </div>
            </div>
            <button
              onClick={() => {
                onClose();
                onReplayTour();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay Tour</span>
            </button>
          </div>

          {/* 4 Clear Steps */}
          <section className="space-y-2.5">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone-500 font-semibold">
              4-Step Workflow
            </div>
            <div className="space-y-2">
              {STEPS_OVERVIEW.map((s) => (
                <div
                  key={s.num}
                  className="p-3 rounded-xl bg-white border border-[#E3DDD2] flex items-start gap-3"
                >
                  <span className="w-6 h-6 rounded-md bg-[#F3EFE7] text-[#C84B31] font-mono text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    {s.num}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#171614]">{s.title}</div>
                    <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Natural Pacing Cheat Sheet */}
          <section className="space-y-2.5">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone-500 font-semibold">
              Secrets to Natural Filipino Delivery
            </div>
            <div className="rounded-xl bg-white border border-[#E3DDD2] divide-y divide-[#EFEAE0] text-xs">
              {[
                { key: "1 to 2 sentences", tip: "Keep each Beat short so the voice acts with real expression instead of flattening out." },
                { key: "... (ellipsis)", tip: "Adds a soft natural breath inside a sentence without cutting audio." },
                { key: "0.5s to 0.8s pause", tip: "Put a silence beat right before a joke, reveal, or plot twist." },
                { key: "SPEAKER dropdown", tip: "Switch any beat to another voice (e.g. Arturo Reyes + Jomar Villanueva) for 2-host reels." },
                { key: "0.5s Sound Polish", tip: "After generating, adjust Warmth or Smooth S on the Polish tab and re-apply in 0.5s with no AI wait." },
              ].map((row) => (
                <div key={row.key} className="p-3 space-y-0.5">
                  <div className="font-mono text-[11px] font-semibold text-[#C84B31]">
                    {row.key}
                  </div>
                  <p className="text-[11px] text-stone-600 leading-relaxed">{row.tip}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 1-Click Starter Templates */}
          {templates.length > 0 && (
            <section className="space-y-2.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone-500 font-semibold">
                Try a Ready-Made Starter Scene
              </div>
              <div className="space-y-2">
                {templates.slice(0, 3).map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => {
                      onLoadTemplate(tpl);
                      onClose();
                    }}
                    className="w-full p-3 rounded-xl bg-white hover:border-[#171614] border border-[#E3DDD2] text-left flex items-center justify-between gap-3 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#171614] truncate flex items-center gap-1.5">
                        <Clapperboard className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                        <span>{tpl.name}</span>
                      </div>
                      <div className="text-[11px] text-stone-500 truncate mt-0.5">
                        {tpl.description}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#C84B31] shrink-0">Load →</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
};
