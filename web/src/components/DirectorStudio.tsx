import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Cpu,
  Dices,
  Gauge,
  HelpCircle,
  Layers,
  ListPlus,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Timer,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { api } from "../api";
import {
  formatEtaDuration,
  HardwareReadinessMini,
  tierStyle,
  VoiceSignatureWave,
} from "./HardwareMeter";
import {
  StudioHelpDrawer,
  StudioOnboardingModal,
  StudioQuickGuideBanner,
} from "./StudioGuide";
import { VoicePlate } from "./StudioVisualizer";
import { VoiceGenerationProgress } from "./VoiceGenerationProgress";
import type {
  BeatCardData,
  EmotionPreset,
  HardwareHealth,
  MasteringPresetId,
  MasteringSettings,
  OutputFormat,
  RenderProgressEvent,
  RenderRecord,
  ScriptTemplate,
  VoiceProfile,
} from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

interface Props {
  voices: VoiceProfile[];
  emotions: EmotionPreset[];
  masteringPresets: Record<MasteringPresetId, MasteringSettings>;
  templates: ScriptTemplate[];
  health: HardwareHealth | null;
  primaryVoiceId: string;
  onChangePrimaryVoice: (id: string) => void;
  beats: BeatCardData[];
  onChangeBeats: (beats: BeatCardData[]) => void;
  mastering: MasteringSettings;
  onChangeMastering: (m: MasteringSettings) => void;
  activeRender: RenderRecord | null;
  playback: ActivePlayback;
  onRenderComplete: (record: RenderRecord) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
  onQueueAdded?: () => void;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function scriptToBeats(script: string, defaultVoiceId: string): BeatCardData[] {
  const lines = script.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: BeatCardData[] = [];
  const pauseRe = /^\[pause\s+([0-9]+(?:\.[0-9]+)?)s?\]$/i;
  const voiceRe = /^(?:\[voice\s*:\s*([a-zA-Z0-9_-]+)\]|@([a-zA-Z0-9_-]+))\s*/i;
  const emoRe = /^\[(act\s*:\s*[^\]]+|[a-zA-Z_]+)\]\s*/i;
  const knownEmos = new Set([
    "curious", "suspense", "whisper", "amused", "kwela",
    "amazed", "serious", "sad", "excited", "warm", "neutral",
  ]);

  let currentVoice = "";

  for (const line of lines) {
    const pm = line.match(pauseRe);
    if (pm) {
      if (out.length > 0) out[out.length - 1].pauseAfter = Number(pm[1]);
      continue;
    }

    let rest = line;
    let beatVoice = currentVoice;
    let emotionId = "neutral";
    let customCue = "";

    for (let p = 0; p < 3; p++) {
      const vm = rest.match(voiceRe);
      if (vm) {
        const v = (vm[1] || vm[2]).trim();
        beatVoice = v === defaultVoiceId ? "" : v;
        currentVoice = beatVoice;
        rest = rest.slice(vm[0].length).trim();
        continue;
      }
      const em = rest.match(emoRe);
      if (em) {
        const raw = em[1].trim();
        if (raw.toLowerCase().startsWith("act:")) {
          emotionId = "custom";
          customCue = raw.slice(4).trim();
          rest = rest.slice(em[0].length).trim();
          continue;
        }
        if (knownEmos.has(raw.toLowerCase())) {
          emotionId = raw.toLowerCase();
          rest = rest.slice(em[0].length).trim();
          continue;
        }
      }
      break;
    }

    if (!rest) continue;
    out.push({ uid: uid(), voiceId: beatVoice, emotionId, customCue, text: rest, pauseAfter: 0.5 });
  }

  if (out.length === 0) {
    out.push({ uid: uid(), voiceId: "", emotionId: "curious", customCue: "", text: "", pauseAfter: 0.5 });
  } else {
    out[out.length - 1].pauseAfter = 0;
  }
  return out;
}

export function beatsToScript(beats: BeatCardData[], primaryVoiceId: string): string {
  const lines: string[] = [];
  let activeVoice = primaryVoiceId;
  beats.forEach((b, idx) => {
    const text = b.text.trim();
    if (!text) return;
    const prefix: string[] = [];
    const targetVoice = b.voiceId || primaryVoiceId;
    if (targetVoice !== activeVoice) {
      prefix.push(`[voice: ${targetVoice}]`);
      activeVoice = targetVoice;
    }
    if (b.emotionId === "custom" && b.customCue.trim()) {
      prefix.push(`[act: ${b.customCue.trim()}]`);
    } else if (b.emotionId && b.emotionId !== "neutral") {
      prefix.push(`[${b.emotionId}]`);
    }
    lines.push(prefix.length ? `${prefix.join(" ")} ${text}` : text);
    if (idx < beats.length - 1 && b.pauseAfter > 0) {
      lines.push(`[pause ${Number(b.pauseAfter.toFixed(2))}]`);
    }
  });
  return lines.join("\n");
}

export const DirectorStudio: React.FC<Props> = ({
  voices,
  emotions,
  masteringPresets,
  templates,
  health,
  primaryVoiceId,
  onChangePrimaryVoice,
  beats,
  onChangeBeats,
  mastering,
  onChangeMastering,
  activeRender,
  playback,
  onRenderComplete,
  onPlayTrack,
  onQueueAdded,
}) => {
  const [editorMode, setEditorMode] = useState<"visual" | "code">("visual");
  const [inspectorTab, setInspectorTab] = useState<"voice" | "mastering" | "hardware">("voice");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [helpDrawerOpen, setHelpDrawerOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tiniglabs.studioOnboardingDone") !== "1";
    } catch {
      return true;
    }
  });
  const [guideExpanded, setGuideExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("tiniglabs.studioQuickGuide");
      if (saved === "collapsed") return false;
      if (saved === "open") return true;
      return typeof window !== "undefined" ? window.innerWidth >= 768 : true;
    } catch {
      return true;
    }
  });
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tinig.rightInspector") !== "hidden";
    } catch {
      return true;
    }
  });
  const [rawCode, setRawCode] = useState<string>(() => beatsToScript(beats, primaryVoiceId));
  const [format, setFormat] = useState<OutputFormat>("wav");
  const [smartIntonation, setSmartIntonation] = useState(true);
  const [seed, setSeed] = useState(42);
  const [temp, setTemp] = useState(1.0);
  const [title, setTitle] = useState("");
  const [jobProgress, setJobProgress] = useState<RenderProgressEvent | null>(null);
  const [rendering, setRendering] = useState(false);
  const [remastering, setRemastering] = useState(false);
  const [queuedNotice, setQueuedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  const toggleDesktopInspector = () => {
    setDesktopInspectorOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tinig.rightInspector", next ? "open" : "hidden");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const completeOnboarding = () => {
    setShowOnboarding(false);
    try {
      localStorage.setItem("tiniglabs.studioOnboardingDone", "1");
    } catch {
      // ignore
    }
  };

  const toggleQuickGuide = () => {
    setGuideExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tiniglabs.studioQuickGuide", next ? "open" : "collapsed");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const primaryVoice = useMemo(
    () => voices.find((v) => v.id === primaryVoiceId) || voices[0],
    [voices, primaryVoiceId],
  );
  const pinnedVoices = useMemo(() => voices.filter((v) => v.pinned), [voices]);
  const emotionMap = useMemo(() => new Map(emotions.map((e) => [e.id, e])), [emotions]);

  const stats = useMemo(() => {
    const valid = beats.filter((b) => b.text.trim().length > 0);
    const chars = valid.reduce((a, b) => a + b.text.trim().length, 0);
    const pauses = valid.slice(0, -1).reduce((a, b) => a + (b.pauseAfter || 0), 0);
    const spokenSec = chars / 14.5;
    const estSec = Math.round((spokenSec + pauses) * 10) / 10;
    const rtf = health?.performance?.estRtf ?? 3.3;
    const estRenderSec = Math.max(4, Math.round(spokenSec * rtf));
    return { beatCount: valid.length, chars, pauses: Math.round(pauses * 10) / 10, estSec, estRenderSec };
  }, [beats, health?.performance?.estRtf]);

  const switchMode = (next: "visual" | "code") => {
    if (next === editorMode) return;
    if (next === "code") setRawCode(beatsToScript(beats, primaryVoiceId));
    else onChangeBeats(scriptToBeats(rawCode, primaryVoiceId));
    setEditorMode(next);
  };

  const applyTemplate = (tpl: ScriptTemplate) => {
    onChangePrimaryVoice(tpl.defaultVoice);
    onChangeBeats(scriptToBeats(tpl.script, tpl.defaultVoice));
    setRawCode(tpl.script);
    setTitle(tpl.name);
    if (masteringPresets[tpl.defaultMastering]) {
      onChangeMastering({ ...masteringPresets[tpl.defaultMastering] });
    }
  };

  const handleVoicePick = (id: string) => {
    onChangePrimaryVoice(id);
    const v = voices.find((x) => x.id === id);
    if (v && masteringPresets[v.defaultMastering]) {
      onChangeMastering({ ...masteringPresets[v.defaultMastering] });
    }
  };

  const updateBeat = (idx: number, patch: Partial<BeatCardData>) => {
    onChangeBeats(beats.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const addBeat = (emotionId = "kwela") => {
    const next = [...beats];
    if (next.length > 0 && next[next.length - 1].pauseAfter === 0) {
      next[next.length - 1] = { ...next[next.length - 1], pauseAfter: 0.55 };
    }
    next.push({ uid: uid(), voiceId: "", emotionId, customCue: "", text: "", pauseAfter: 0 });
    onChangeBeats(next);
  };

  const moveBeat = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= beats.length) return;
    const next = [...beats];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeBeats(next);
  };

  const duplicateBeat = (idx: number) => {
    const b = beats[idx];
    const next = [...beats];
    next.splice(idx + 1, 0, { ...b, uid: uid(), pauseAfter: 0.5 });
    onChangeBeats(next);
  };

  const deleteBeat = (idx: number) => {
    if (beats.length <= 1) return;
    onChangeBeats(beats.filter((_, i) => i !== idx));
  };

  const runRender = async (overrideScript?: string, overrideTitle?: string) => {
    setError(null);
    const scriptText =
      overrideScript ?? (editorMode === "code" ? rawCode : beatsToScript(beats, primaryVoiceId));
    if (!scriptText.trim()) {
      setError("Add at least one spoken line before rendering.");
      return;
    }

    setRendering(true);
    setJobProgress({
      jobId: "",
      status: "queued",
      beatIndex: 0,
      beatTotal: stats.beatCount || 1,
      percent: 2,
      message: "Starting synthesis...",
    });

    try {
      const { jobId } = await api.startRender({
        script: scriptText,
        voiceId: primaryVoiceId,
        mastering,
        format,
        smartIntonation,
        seed,
        temp,
        title: overrideTitle || title || undefined,
      });
      activeJobIdRef.current = jobId;
      unsubRef.current?.();
      unsubRef.current = api.subscribeJob(jobId, (ev) => {
        setJobProgress(ev);
        if (ev.status === "completed" && ev.record) {
          setRendering(false);
          activeJobIdRef.current = null;
          onRenderComplete(ev.record);
          onPlayTrack(
            {
              id: ev.record.id,
              title: ev.record.title,
              subtitle: `${ev.record.voiceName} · ${ev.record.durationSec}s`,
              audioUrl: ev.record.audioUrl,
              srtUrl: ev.record.srtUrl || `/api/renders/${encodeURIComponent(ev.record.id)}/srt`,
              filePath: ev.record.filePath,
              fileName: ev.record.fileName,
              srtFileName: ev.record.srtFileName,
              durationSec: ev.record.durationSec,
              peaks: ev.record.peaks,
              badge: ev.record.format.toUpperCase(),
            },
            true,
            true,
          );
        } else if (ev.status === "failed" || ev.status === "cancelled") {
          setRendering(false);
          activeJobIdRef.current = null;
          if (ev.status === "failed") setError(ev.error || ev.message);
        }
      });
    } catch (err: unknown) {
      setRendering(false);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCancel = async () => {
    if (activeJobIdRef.current) await api.cancelJob(activeJobIdRef.current);
  };

  const handleInstantRemaster = async () => {
    if (!activeRender) return;
    setError(null);
    setRemastering(true);
    try {
      const updated = await api.remasterRender(activeRender.id, mastering, format);
      onRenderComplete(updated);
      onPlayTrack(
        {
          id: updated.id,
          title: updated.title,
          subtitle: `${updated.voiceName} · Re-Mastered`,
          audioUrl: updated.audioUrl,
          srtUrl: updated.srtUrl || `/api/renders/${encodeURIComponent(updated.id)}/srt`,
          filePath: updated.filePath,
          fileName: updated.fileName,
          srtFileName: updated.srtFileName,
          durationSec: updated.durationSec,
          peaks: updated.peaks,
          badge: updated.format.toUpperCase(),
        },
        true,
        true,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRemastering(false);
    }
  };

  const handleSendToQueue = async () => {
    setError(null);
    const scriptText =
      editorMode === "code" ? rawCode : beatsToScript(beats, primaryVoiceId);
    if (!scriptText.trim()) {
      setError("Add at least one spoken line before queuing.");
      return;
    }
    try {
      await api.enqueueBatch({
        items: [
          {
            title: title.trim() || undefined,
            script: scriptText,
            voiceId: primaryVoiceId,
            format,
            masteringPreset: mastering.preset,
            smartIntonation,
          },
        ],
      });
      setQueuedNotice(true);
      onQueueAdded?.();
      window.setTimeout(() => setQueuedNotice(false), 2200);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to add script to queue.");
    }
  };

  const insertSnippetAtCode = (snippet: string) => {
    setRawCode((prev) => `${prev}${prev.endsWith("\n") || !prev ? "" : "\n"}${snippet}`);
  };

  const InspectorBody = (
    <div className="flex flex-col h-full min-h-0 bg-[#F7F4ED]">
      <div className="p-3 border-b border-[#E3DDD2] flex items-center gap-2 bg-white">
        <div className="flex-1 grid grid-cols-3 bg-[#F3EFE7] border border-[#E3DDD2] rounded-lg p-0.5 gap-0.5">
          {[
            { id: "voice", label: "Voice", shortLabel: "Voice", icon: Mic },
            { id: "mastering", label: "Polish", shortLabel: "Polish", icon: SlidersHorizontal },
            { id: "hardware", label: "PC Speed", shortLabel: "Speed", icon: Gauge },
          ].map((t) => {
            const Icon = t.icon;
            const active = inspectorTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setInspectorTab(t.id as typeof inspectorTab)}
                className={`py-1.5 px-1.5 rounded-md text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer whitespace-nowrap min-w-0 ${
                  active ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[380px]:inline truncate">{t.label}</span>
                <span className="min-[380px]:hidden truncate">{t.shortLabel}</span>
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setInspectorOpen(false)}
          className="xl:hidden p-1.5 rounded-lg text-stone-500 hover:text-[#171614] hover:bg-[#F3EFE7] cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
        <button
          onClick={toggleDesktopInspector}
          className="hidden xl:flex p-1.5 rounded-lg text-stone-500 hover:text-[#171614] hover:bg-[#F3EFE7] transition cursor-pointer"
          title="Hide right inspector"
          aria-label="Hide right inspector"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
        {inspectorTab === "voice" && (
          <>
            {primaryVoice && (
              <div className="rounded-2xl surface-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <VoicePlate
                      id={primaryVoice.id}
                      avatarUrl={primaryVoice.avatarUrl}
                      size="md"
                      selected
                      playing={playback.playing && playback.audioUrl === primaryVoice.audioUrl}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#171614] truncate">
                        {primaryVoice.name}
                      </div>
                      <div className="text-xs text-stone-500 truncate">
                        {primaryVoice.subtitle}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onPlayTrack(
                        {
                          id: `ref_${primaryVoice.id}`,
                          title: primaryVoice.name,
                          subtitle: primaryVoice.subtitle,
                          audioUrl: primaryVoice.audioUrl,
                          filePath: primaryVoice.audioPath,
                          badge: "Studio HD",
                        },
                        true,
                      )
                    }
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition cursor-pointer ${
                      playback.playing && playback.audioUrl === primaryVoice.audioUrl
                        ? "bg-[#C84B31] text-white hover:bg-[#B23F27]"
                        : "bg-[#F3EFE7] hover:bg-[#C84B31] text-[#171614] hover:text-white"
                    }`}
                    title={
                      playback.playing && playback.audioUrl === primaryVoice.audioUrl
                        ? "Pause voice preview"
                        : "Preview voice"
                    }
                    aria-pressed={playback.playing && playback.audioUrl === primaryVoice.audioUrl}
                  >
                    {playback.playing && playback.audioUrl === primaryVoice.audioUrl ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                </div>
                <VoiceSignatureWave seed={primaryVoice.id} active height={24} />
                <p className="text-xs text-stone-600 leading-relaxed">
                  {primaryVoice.description}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] font-semibold text-[#171614]">
                    Studio HD
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#E3DDD2] text-[10px] text-stone-600">
                    {primaryVoice.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-medium text-emerald-800">
                    Commercial-Safe
                  </span>
                </div>
              </div>
            )}

            {pinnedVoices.length > 0 && (
              <section className="space-y-2">
                <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500">
                  Flagship Cast
                </div>
                <div className="space-y-1.5">
                  {pinnedVoices.map((v) => {
                    const active = v.id === primaryVoiceId;
                    return (
                      <button
                        key={v.id}
                        onClick={() => handleVoicePick(v.id)}
                        className={`relative w-full text-left p-3 rounded-xl border flex items-center gap-3 transition cursor-pointer overflow-hidden ${
                          active
                            ? "bg-white border-[#171614] shadow-2xs"
                            : "bg-white/75 border-[#E3DDD2] hover:bg-white"
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 inset-y-2 w-[2.5px] rounded-r bg-[#C84B31]" />
                        )}
                        <VoicePlate id={v.id} avatarUrl={v.avatarUrl} size="sm" selected={active} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#171614] truncate">{v.name}</div>
                          <div className="text-[11px] text-stone-500 truncate">{v.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="space-y-2">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500 block">
                All Filipino Voices ({voices.length})
              </label>
              <select
                value={primaryVoiceId}
                onChange={(e) => handleVoicePick(e.target.value)}
                className="w-full bg-white border border-[#DCD5C8] rounded-lg px-3 py-2 text-xs text-[#171614] outline-none cursor-pointer"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.subtitle})
                  </option>
                ))}
              </select>
            </section>

            <div className="h-px bg-[#E3DDD2]" />

            <section className="space-y-3">
              <div className="rounded-xl bg-white border border-[#E3DDD2] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#171614]">
                    Smart Pauses &amp; Expression
                  </span>
                  <button
                    type="button"
                    onClick={() => setSmartIntonation((v) => !v)}
                    className={`h-6 px-2.5 rounded-md border text-[10.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${
                      smartIntonation
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-[#F3EFE7] border-[#DFD8CA] text-stone-600"
                    }`}
                  >
                    {smartIntonation && <Check className="w-3 h-3 shrink-0" />}
                    <span>{smartIntonation ? "ON" : "OFF"}</span>
                  </button>
                </div>
                <p className="text-[11px] text-stone-500 leading-relaxed">
                  Adds natural breathing pauses at commas (,) and periods (.), lively rising tone on (?), expressive punch on (!), and clean English years (1521, 1987).
                </p>
              </div>

              <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500">
                Export Format
              </div>
              <div className="flex bg-[#EAE4D8] rounded-lg p-0.5">
                {(["wav", "mp3"] as OutputFormat[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFormat(f)}
                    className={`flex-1 py-1.5 rounded-md text-[11px] font-medium cursor-pointer transition ${
                      format === f ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600"
                    }`}
                  >
                    {f === "wav" ? "WAV (Best)" : "MP3 (Small)"}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setAdvancedOpen((o) => !o)}
                className="w-full pt-1 flex items-center justify-between text-[11px] font-medium text-stone-600 hover:text-[#171614] transition cursor-pointer"
              >
                <span>Advanced synthesis settings</span>
                {advancedOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>

              {advancedOpen && (
                <div className="p-3 rounded-xl bg-white border border-[#E3DDD2] space-y-3">
                  <p className="text-[11px] text-stone-500 leading-relaxed">
                    Keep Seed the same to reproduce an exact take. Raise Expressiveness slightly for livelier delivery.
                  </p>
                  <div>
                    <label className="text-[11px] text-stone-600 block mb-1">Base Seed</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={seed}
                        onChange={(e) => setSeed(Number(e.target.value) || 0)}
                        className="w-full bg-[#FAF8F4] border border-[#DCD5C8] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#171614] outline-none"
                      />
                      <button
                        onClick={() => setSeed(Math.floor(Math.random() * 9999) + 1)}
                        title="Randomize seed"
                        className="p-1.5 rounded-lg bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#DCD5C8] text-stone-600 cursor-pointer"
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <SliderRow
                    label="Expressiveness (Temp)"
                    valueDisplay={temp.toFixed(2)}
                    min={0.5}
                    max={1.35}
                    step={0.05}
                    value={temp}
                    onChange={setTemp}
                  />
                </div>
              )}
            </section>
          </>
        )}

        {inspectorTab === "mastering" && (
          <section className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#171614]">
                  Sound Polish &amp; Clarity
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mastering.enabled}
                    onChange={(e) => onChangeMastering({ ...mastering, enabled: e.target.checked })}
                    className="accent-[#C84B31]"
                  />
                  On
                </label>
              </div>
              <p className="text-[11px] text-stone-500 leading-relaxed">
                Studio condenser booth chain: clears boxy kulob tone, lifts natural mic presence &amp; crisp air, and gently tames harsh &ldquo;S&rdquo; without lisping.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "broadcast_warm", label: "News Anchor" },
                  { id: "story_warm", label: "Storyteller" },
                  { id: "kwela_crisp", label: "Upbeat Reels" },
                  { id: "deep_bass", label: "Deep Cinema" },
                  { id: "female_smooth", label: "Smooth Podcast" },
                  { id: "raw", label: "Natural (Off)" },
                ] as Array<{ id: MasteringPresetId; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => masteringPresets[p.id] && onChangeMastering({ ...masteringPresets[p.id] })}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                    mastering.preset === p.id
                      ? "bg-[#171614] border-[#171614] text-white"
                      : "bg-white border-[#E3DDD2] text-stone-600 hover:text-[#171614]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className={`space-y-3.5 ${!mastering.enabled ? "opacity-40 pointer-events-none" : ""}`}>
              <SliderRow
                label="Studio Mic Clarity"
                valueDisplay={`${mastering.presenceDb >= 0 ? "+" : ""}${mastering.presenceDb.toFixed(1)} dB`}
                min={-2}
                max={6}
                step={0.2}
                value={mastering.presenceDb}
                onChange={(v) => onChangeMastering({ ...mastering, presenceDb: v })}
              />
              <SliderRow
                label="Studio Air & Openness"
                valueDisplay={`${mastering.airDb >= 0 ? "+" : ""}${mastering.airDb.toFixed(1)} dB`}
                min={-4}
                max={6}
                step={0.5}
                value={mastering.airDb}
                onChange={(v) => onChangeMastering({ ...mastering, airDb: v })}
              />
              <SliderRow
                label="Clear Boxy / Kulob Tone"
                valueDisplay={`${mastering.antiMudDb.toFixed(1)} dB`}
                min={-6}
                max={2}
                step={0.2}
                value={mastering.antiMudDb}
                onChange={(v) => onChangeMastering({ ...mastering, antiMudDb: v })}
              />
              <SliderRow
                label="Voice Warmth & Depth"
                valueDisplay={`${mastering.warmthDb >= 0 ? "+" : ""}${mastering.warmthDb.toFixed(1)} dB`}
                min={-4}
                max={4}
                step={0.2}
                value={mastering.warmthDb}
                onChange={(v) => onChangeMastering({ ...mastering, warmthDb: v })}
              />
              <SliderRow
                label='Gentle "S" De-Esser'
                valueDisplay={`${Math.round(mastering.deessIntensity * 100)}%`}
                min={0}
                max={0.6}
                step={0.02}
                value={mastering.deessIntensity}
                onChange={(v) => onChangeMastering({ ...mastering, deessIntensity: v })}
              />
              <SliderRow
                label='High "S" Polish'
                valueDisplay={`${mastering.sibilanceCutDb.toFixed(1)} dB`}
                min={-6}
                max={0}
                step={0.2}
                value={mastering.sibilanceCutDb}
                onChange={(v) => onChangeMastering({ ...mastering, sibilanceCutDb: v })}
              />

              <div>
                <div className="text-[11px] text-stone-600 mb-1">Volume Level</div>
                <div className="flex bg-[#EAE4D8] rounded-lg p-0.5">
                  {[
                    { val: -14, label: "Loud (Reels)" },
                    { val: -15, label: "Studio" },
                    { val: -16, label: "Podcast" },
                  ].map((l) => (
                    <button
                      key={l.val}
                      onClick={() => onChangeMastering({ ...mastering, lufs: l.val })}
                      className={`flex-1 py-1.5 rounded-md text-[10.5px] font-medium cursor-pointer transition ${
                        mastering.lufs === l.val ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleInstantRemaster}
              disabled={!activeRender || remastering}
              className="w-full px-4 py-2.5 rounded-lg bg-white hover:bg-[#171614] hover:text-white disabled:opacity-40 border border-[#DCD5C8] text-xs font-medium text-[#171614] flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Zap className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
              <span>{remastering ? "Applying polish..." : "Apply Sound Polish (0.5s)"}</span>
            </button>
          </section>
        )}

        {inspectorTab === "hardware" && health?.performance && (
          <section className="space-y-4">
            <HardwareReadinessMini
              perf={health.performance}
              ready={health.ready}
              scriptAudioSec={stats.estSec}
            />

            <div className="space-y-2.5">
              <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                System Checks
              </div>
              {health.performance.checks.map((c) => {
                const st = tierStyle(
                  c.status === "great" ? "fast" : c.status === "ok" ? "decent" : c.status === "warn" ? "slow" : "incompatible",
                );
                return (
                  <div key={c.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#171614] font-medium">{c.label}</span>
                      <span className="font-mono text-stone-500">{c.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-sm bg-[#EAE4D8] overflow-hidden">
                      <div className={`h-full rounded-sm ${st.bar}`} style={{ width: `${Math.max(8, c.percent)}%` }} />
                    </div>
                    <div className="text-[10px] font-mono text-stone-500 break-words">{c.detail}</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative bg-[#FAF8F4]">
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TinigLabs Studio Console Toolbar */}
        <div className="px-3 sm:px-6 py-2.5 sm:py-3 border-b border-[#E3DDD2] bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
            {primaryVoice && (
              <button
                onClick={() => {
                  setInspectorTab("voice");
                  if (window.innerWidth < 1280) setInspectorOpen(true);
                  else if (!desktopInspectorOpen) toggleDesktopInspector();
                }}
                title="Change main Filipino voice"
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E3DDD2] transition cursor-pointer shrink-0 max-w-[52%] sm:max-w-none"
              >
                <VoicePlate id={primaryVoice.id} avatarUrl={primaryVoice.avatarUrl} size="xs" />
                <span className="text-xs font-semibold text-[#171614] max-w-[115px] sm:max-w-[140px] truncate">
                  {primaryVoice.name}
                </span>
              </button>
            )}

            <select
              value=""
              onChange={(e) => {
                const tpl = templates.find((t) => t.id === e.target.value);
                if (tpl) applyTemplate(tpl);
              }}
              className="flex-1 sm:flex-none min-w-0 bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#E3DDD2] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#171614] outline-none cursor-pointer sm:max-w-[180px]"
            >
              <option value="" disabled>
                Starter Scripts...
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto">
            <button
              onClick={() => setHelpDrawerOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCD5C8] bg-[#FAF8F4] hover:bg-[#F3EFE7] text-xs font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              title="Open step-by-step Studio guide & tips"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
              <span>How to use</span>
            </button>

            <div className="flex items-center bg-[#F3EFE7] border border-[#E3DDD2] rounded-lg p-0.5">
              <button
                onClick={() => switchMode("visual")}
                title="Visual Cards mode"
                aria-label="Visual Cards mode"
                className={`px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  editorMode === "visual" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Visual Cards</span>
              </button>
              <button
                onClick={() => switchMode("code")}
                title="Text Script mode"
                aria-label="Text Script mode"
                className={`px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  editorMode === "code" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                <Code2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Text Script</span>
              </button>
            </div>

            <span className="hidden sm:block h-5 w-px bg-[#E3DDD2]" aria-hidden="true" />

            <button
              onClick={() => setInspectorOpen(true)}
              className="xl:hidden px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#DCD5C8] bg-white hover:bg-[#F3EFE7] text-xs font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              title="Show right panel"
              aria-label="Show right panel"
            >
              <PanelRightOpen className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
              <span className="hidden min-[360px]:inline">Panel</span>
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              onClick={toggleDesktopInspector}
              className="hidden xl:flex px-3 py-1.5 rounded-lg border border-[#DCD5C8] bg-white hover:bg-[#F3EFE7] text-xs font-medium text-stone-700 hover:text-[#171614] items-center gap-1.5 transition cursor-pointer"
              title={desktopInspectorOpen ? "Hide right panel" : "Show right panel"}
              aria-label={desktopInspectorOpen ? "Hide right panel" : "Show right panel"}
            >
              {desktopInspectorOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span>{desktopInspectorOpen ? "Hide Panel" : "Show Panel"}</span>
            </button>
          </div>
        </div>

        {/* Live Render Progress Strip */}
        {rendering && (
          <div className="px-4 sm:px-6 py-3 border-b border-[#E3DDD2] bg-[#FAF8F4]">
            <div className="max-w-3xl mx-auto">
              <VoiceGenerationProgress
                progress={jobProgress}
                voiceName={primaryVoice?.name}
                estTotalSec={stats.estRenderSec}
                accelerator={health?.performance?.accelerator}
              />
            </div>
          </div>
        )}

        {!rendering && jobProgress?.status === "failed" && (
          <div className="px-4 sm:px-6 py-3 border-b bg-rose-50 border-rose-200 text-rose-800 text-xs font-medium">
            {jobProgress.message}
          </div>
        )}

        {error && (
          <div className="mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Scrollable Beats / Script Editor */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto">
            {/* Persistent Step-by-Step Quick Guide (Always available on every visit) */}
            <StudioQuickGuideBanner
              expanded={guideExpanded}
              onToggle={toggleQuickGuide}
              onOpenFullGuide={() => setHelpDrawerOpen(true)}
              onReplayTour={() => setShowOnboarding(true)}
            />

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scene title (optional, e.g. Reel #12: 1521)"
              className="w-full bg-transparent border-b border-[#E3DDD2] focus:border-[#171614] pb-2 mb-5 font-editorial text-[20px] sm:text-[26px] text-[#171614] placeholder:text-stone-400 outline-none transition"
            />

            {editorMode === "visual" ? (
              <div className="space-y-1">
                {beats.map((beat, idx) => {
                  const emo = emotionMap.get(beat.emotionId);
                  const accent = emo?.color || "#C84B31";
                  return (
                    <React.Fragment key={beat.uid}>
                      <div className="group relative rounded-xl surface-card hover:border-[#C5BCAC] transition overflow-hidden">
                        <div className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: accent }} />

                        <div className="pl-3.5 sm:pl-4 pr-2.5 sm:pr-3 py-2 border-b border-[#EFEAE0] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 bg-[#F7F4ED]">
                          <div className="flex items-center justify-between sm:hidden">
                            <span className="text-[11px] font-mono font-semibold text-stone-500">
                              Beat {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                onClick={() => runRender(beatsToScript([beat], primaryVoiceId), `Beat ${idx + 1}`)}
                                disabled={rendering || !beat.text.trim()}
                                title="Audition beat"
                                className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#C84B31] disabled:opacity-30 cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveBeat(idx, -1)}
                                disabled={idx === 0}
                                title="Move up"
                                className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#171614] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveBeat(idx, 1)}
                                disabled={idx === beats.length - 1}
                                title="Move down"
                                className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#171614] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => duplicateBeat(idx)}
                                title="Duplicate"
                                className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#171614] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => deleteBeat(idx)}
                                disabled={beats.length <= 1}
                                title="Delete"
                                className="p-1.5 rounded-md hover:bg-rose-50 text-stone-400 hover:text-rose-600 disabled:opacity-25 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 min-w-0 flex-1">
                            <span className="hidden sm:inline text-[11px] font-mono font-semibold text-stone-500 w-6 shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>

                            <label className="flex items-center gap-1.5 min-w-0 max-w-full">
                              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 shrink-0">
                                Mood
                              </span>
                              <select
                                value={beat.emotionId}
                                onChange={(e) => updateBeat(idx, { emotionId: e.target.value })}
                                className="h-7 w-full sm:w-auto flex-1 sm:flex-initial bg-white border border-[#DCD5C8] rounded-md px-2 text-xs font-medium text-[#171614] outline-none cursor-pointer max-w-full sm:max-w-[205px] truncate min-w-0"
                              >
                                {emotions.map((em) => (
                                  <option key={em.id} value={em.id}>
                                    {em.label}: {em.shortDesc}
                                  </option>
                                ))}
                                <option value="custom">Custom acting cue...</option>
                              </select>
                            </label>

                            <label className="flex items-center gap-1.5 min-w-0 max-w-full">
                              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 shrink-0">
                                Voice
                              </span>
                              <select
                                value={beat.voiceId}
                                onChange={(e) => updateBeat(idx, { voiceId: e.target.value })}
                                className="h-7 w-full sm:w-auto flex-1 sm:flex-initial bg-white border border-[#DCD5C8] rounded-md px-2 text-[11px] text-stone-700 outline-none cursor-pointer max-w-full sm:max-w-[175px] truncate min-w-0"
                              >
                                <option value="">{primaryVoice?.name || primaryVoiceId} (default)</option>
                                {voices.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="hidden sm:flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={() => runRender(beatsToScript([beat], primaryVoiceId), `Beat ${idx + 1}`)}
                              disabled={rendering || !beat.text.trim()}
                              title="Audition beat"
                              className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#C84B31] disabled:opacity-30 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveBeat(idx, -1)}
                              disabled={idx === 0}
                              title="Move up"
                              className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#171614] disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveBeat(idx, 1)}
                              disabled={idx === beats.length - 1}
                              title="Move down"
                              className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#171614] disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => duplicateBeat(idx)}
                              title="Duplicate"
                              className="p-1.5 rounded-md hover:bg-[#EAE4D8] text-stone-500 hover:text-[#171614] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteBeat(idx)}
                              disabled={beats.length <= 1}
                              title="Delete"
                              className="p-1.5 rounded-md hover:bg-rose-50 text-stone-400 hover:text-rose-600 disabled:opacity-25 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {beat.emotionId === "custom" && (
                          <div className="px-4 pt-2.5">
                            <input
                              type="text"
                              value={beat.customCue}
                              onChange={(e) => updateBeat(idx, { customCue: e.target.value })}
                              placeholder="Custom English acting cue (e.g. chuckling softly while speaking)"
                              className="w-full bg-[#FAF8F4] border border-[#DCD5C8] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#171614] placeholder:text-stone-400 outline-none"
                            />
                          </div>
                        )}

                        <div className="px-4 py-3">
                          <textarea
                            rows={2}
                            value={beat.text}
                            onChange={(e) => updateBeat(idx, { text: e.target.value })}
                            placeholder="Type 1 to 2 short Tagalog or Taglish sentences here (short lines sound most natural)..."
                            className="w-full bg-transparent text-sm leading-relaxed text-[#171614] placeholder:text-stone-400 outline-none resize-y min-h-[44px]"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-1.5 mt-1">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <button
                                onClick={() => updateBeat(idx, { text: `${beat.text.trimEnd()}... ` })}
                                className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F3EFE7] hover:bg-[#EAE4D8] text-stone-600 cursor-pointer"
                              >
                                + breath (...)
                              </button>
                              <button
                                onClick={() => updateBeat(idx, { text: `${beat.text.trimEnd()}, ` })}
                                className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F3EFE7] hover:bg-[#EAE4D8] text-stone-600 cursor-pointer"
                              >
                                + comma (,)
                              </button>
                              {smartIntonation && /(?:\?!|!\?)+["')\]]*\s*$/.test(beat.text) && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[#8A6016]">
                                  ?! Surprised Question
                                </span>
                              )}
                              {smartIntonation &&
                                !/(?:\?!|!\?)+["')\]]*\s*$/.test(beat.text) &&
                                /\?+["')\]]*\s*$/.test(beat.text) && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800">
                                    ? Question Tone
                                  </span>
                                )}
                              {smartIntonation &&
                                !/(?:\?!|!\?)+["')\]]*\s*$/.test(beat.text) &&
                                /!+["')\]]*\s*$/.test(beat.text) && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#C84B31]/10 border border-[#C84B31]/25 text-[#C84B31]">
                                    ! Exclamation
                                  </span>
                                )}
                            </div>
                            <span className={`text-[10px] font-mono ${beat.text.length > 300 ? "text-[#C84B31]" : "text-stone-400"}`}>
                              {beat.text.length}
                            </span>
                          </div>
                        </div>
                      </div>

                      {idx < beats.length - 1 && (
                        <div className="flex items-center justify-center py-1.5">
                          <div className="flex flex-wrap items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E3DDD2] text-[11px] font-mono text-stone-500 shadow-2xs">
                            <Timer className="w-3 h-3 text-[#C84B31]" />
                            <span className="text-[10px] uppercase tracking-wider text-stone-400 mr-0.5">
                              Pause:
                            </span>
                            {[0.3, 0.5, 0.7, 1.0].map((sec) => (
                              <button
                                key={sec}
                                onClick={() => updateBeat(idx, { pauseAfter: sec })}
                                className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                                  Math.abs(beat.pauseAfter - sec) < 0.05
                                    ? "bg-[#171614] text-white"
                                    : "hover:text-[#171614]"
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                            <input
                              type="number"
                              min={0}
                              max={5}
                              step={0.1}
                              value={beat.pauseAfter}
                              onChange={(e) => updateBeat(idx, { pauseAfter: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-11 bg-[#F3EFE7] border border-[#E3DDD2] rounded px-1 py-0.5 text-center text-[#171614] outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}

                <div className="pt-5 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => addBeat("kwela")}
                    className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#F3EFE7] border border-dashed border-[#C7BEB0] text-xs font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C84B31]" />
                    Add Next Beat
                  </button>
                  {[
                    { id: "suspense", label: "+ Suspense" },
                    { id: "amused", label: "+ Amused" },
                    { id: "amazed", label: "+ Reveal" },
                    { id: "warm", label: "+ Warm Close" },
                  ].map((q) => (
                    <button
                      key={q.id}
                      onClick={() => addBeat(q.id)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#E3DDD2] hover:border-[#171614] text-[11px] text-stone-600 hover:text-[#171614] transition cursor-pointer"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    "[curious] ", "[suspense] ", "[whisper] ", "[amused] ", "[kwela] ",
                    "[amazed] ", "[serious] ", "[warm] ", "[pause 0.6]", "[voice: arturo] ", "[voice: jomar] ",
                  ].map((tag) => (
                    <button
                      key={tag}
                      onClick={() => insertSnippetAtCode(tag)}
                      className="px-2.5 py-1 rounded-md bg-white border border-[#E3DDD2] hover:border-[#171614] text-[11px] font-mono text-stone-700 transition cursor-pointer"
                    >
                      {tag.trim()}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={16}
                  value={rawCode}
                  onChange={(e) => setRawCode(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-xl surface-card p-4 text-sm font-mono leading-7 text-[#171614] outline-none resize-y focus:border-[#171614]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Docked Bottom Studio Action Bar (always visible in Visual Cards & Text Script modes) */}
        <div className="shrink-0 border-t border-[#E3DDD2] bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-2 sm:py-2.5">
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] sm:text-[10.5px] font-mono text-stone-700">
                {stats.beatCount} {stats.beatCount === 1 ? "line" : "lines"}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] sm:text-[10.5px] font-mono text-stone-700">
                {Math.round(stats.estSec)}s audio
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[10px] sm:text-[10.5px] font-mono font-semibold text-[#C84B31] inline-flex items-center gap-1">
                <Timer className="w-3 h-3 shrink-0" />
                Est. {formatEtaDuration(stats.estRenderSec)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto sm:ml-auto">
              <div
                className="flex items-center bg-[#F3EFE7] border border-[#E3DDD2] rounded-lg p-0.5 shrink-0"
                role="group"
                aria-label="Audio export format"
              >
                {(["wav", "mp3"] as OutputFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-[10.5px] sm:text-[11px] font-mono font-semibold uppercase transition cursor-pointer ${
                      format === f
                        ? "bg-white text-[#171614] shadow-2xs"
                        : "text-stone-500 hover:text-[#171614]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSendToQueue}
                className="btn-press h-9 px-2.5 sm:px-3 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#DCD5C8] text-xs font-semibold text-[#171614] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                title="Add this script to the overnight Batch Queue"
              >
                {queuedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="text-emerald-800">Queued!</span>
                  </>
                ) : (
                  <>
                    <ListPlus className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                    <span className="hidden sm:inline">Add to Queue</span>
                    <span className="sm:hidden">Queue</span>
                  </>
                )}
              </button>

              {rendering ? (
                <button
                  onClick={handleCancel}
                  className="btn-press flex-1 sm:flex-initial h-9 px-3.5 sm:px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current shrink-0" />
                  <span>Stop Generation</span>
                </button>
              ) : (
                <button
                  onClick={() => runRender()}
                  className="btn-press flex-1 sm:flex-initial h-9 px-3.5 sm:px-4 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] text-white text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 shadow-2xs transition cursor-pointer whitespace-nowrap"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                  <span className="hidden sm:inline">Generate Voiceover ({format.toUpperCase()})</span>
                  <span className="sm:hidden">Generate ({format.toUpperCase()})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {desktopInspectorOpen && (
        <aside className="hidden xl:flex w-[340px] shrink-0 border-l border-[#E3DDD2] flex-col min-h-0 overflow-hidden">
          {InspectorBody}
        </aside>
      )}

      {inspectorOpen && (
        <div className="xl:hidden fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[#171614]/35 backdrop-blur-xs" onClick={() => setInspectorOpen(false)} />
          <aside className="relative w-[340px] max-w-[90vw] bg-[#F7F4ED] border-l border-[#E3DDD2] h-full z-10 flex flex-col shadow-xl">
            {InspectorBody}
          </aside>
        </div>
      )}

      {/* First-Visit Skippable Studio Onboarding Walkthrough */}
      <StudioOnboardingModal
        open={showOnboarding}
        voices={voices}
        templates={templates}
        primaryVoiceId={primaryVoiceId}
        playback={playback}
        onSelectVoice={handleVoicePick}
        onPlayTrack={onPlayTrack}
        onLoadStarterTemplate={applyTemplate}
        onComplete={completeOnboarding}
      />

      {/* Full Always-Available "How to Use" Help & Recipes Drawer */}
      <StudioHelpDrawer
        open={helpDrawerOpen}
        templates={templates}
        onClose={() => setHelpDrawerOpen(false)}
        onReplayTour={() => setShowOnboarding(true)}
        onLoadTemplate={applyTemplate}
      />
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueDisplay, min, max, step, value, onChange }) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="text-stone-600">{label}</span>
      <span className="font-mono text-[#171614] font-semibold">{valueDisplay}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full studio-slider"
    />
  </div>
);
