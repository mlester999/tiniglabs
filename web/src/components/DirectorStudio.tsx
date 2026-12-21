import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clapperboard,
  Code2,
  Copy,
  Cpu,
  Dices,
  Gauge,
  Layers,
  Mic,
  Play,
  Plus,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Wand2,
  Zap,
} from "lucide-react";
import { api } from "../api";
import {
  formatEtaDuration,
  HardwareReadinessMini,
  tierStyle,
  VoiceSignatureWave,
} from "./HardwareMeter";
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
import type { PlayerTrack } from "./WaveformPlayer";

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
  onRenderComplete: (record: RenderRecord) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean) => void;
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
    out.push({
      uid: uid(),
      voiceId: beatVoice,
      emotionId,
      customCue,
      text: rest,
      pauseAfter: 0.5,
    });
  }

  if (out.length === 0) {
    out.push({
      uid: uid(),
      voiceId: "",
      emotionId: "curious",
      customCue: "",
      text: "",
      pauseAfter: 0.5,
    });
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
  onRenderComplete,
  onPlayTrack,
}) => {
  const [editorMode, setEditorMode] = useState<"visual" | "code">("visual");
  const [inspectorTab, setInspectorTab] = useState<"voice" | "mastering" | "hardware">("voice");
  const [rawCode, setRawCode] = useState<string>(() => beatsToScript(beats, primaryVoiceId));
  const [format, setFormat] = useState<OutputFormat>("wav");
  const [seed, setSeed] = useState(42);
  const [temp, setTemp] = useState(1.0);
  const [title, setTitle] = useState("");
  const [jobProgress, setJobProgress] = useState<RenderProgressEvent | null>(null);
  const [rendering, setRendering] = useState(false);
  const [remastering, setRemastering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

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
    if (next === "code") {
      setRawCode(beatsToScript(beats, primaryVoiceId));
    } else {
      onChangeBeats(scriptToBeats(rawCode, primaryVoiceId));
    }
    setEditorMode(next);
  };

  const applyTemplate = (tpl: ScriptTemplate) => {
    onChangePrimaryVoice(tpl.defaultVoice);
    const nextBeats = scriptToBeats(tpl.script, tpl.defaultVoice);
    onChangeBeats(nextBeats);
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
    const next = beats.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChangeBeats(next);
  };

  const addBeat = (emotionId = "kwela") => {
    const next = [...beats];
    if (next.length > 0 && next[next.length - 1].pauseAfter === 0) {
      next[next.length - 1] = { ...next[next.length - 1], pauseAfter: 0.55 };
    }
    next.push({
      uid: uid(),
      voiceId: "",
      emotionId,
      customCue: "",
      text: "",
      pauseAfter: 0,
    });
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
      message: "Starting Vulkan GPU synthesis...",
    });

    try {
      const { jobId } = await api.startRender({
        script: scriptText,
        voiceId: primaryVoiceId,
        mastering,
        format,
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
              subtitle: `${ev.record.voiceName} · ${ev.record.durationSec}s · ${ev.record.mastering.preset}`,
              audioUrl: ev.record.audioUrl,
              filePath: ev.record.filePath,
              fileName: ev.record.fileName,
              durationSec: ev.record.durationSec,
              peaks: ev.record.peaks,
              badge: ev.record.format.toUpperCase(),
            },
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
    if (activeJobIdRef.current) {
      await api.cancelJob(activeJobIdRef.current);
    }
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
          subtitle: `${updated.voiceName} · Re-Mastered (${updated.mastering.preset})`,
          audioUrl: updated.audioUrl,
          filePath: updated.filePath,
          fileName: updated.fileName,
          durationSec: updated.durationSec,
          peaks: updated.peaks,
          badge: updated.format.toUpperCase(),
        },
        true,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRemastering(false);
    }
  };

  const insertSnippetAtCode = (snippet: string) => {
    setRawCode((prev) => `${prev}${prev.endsWith("\n") || !prev ? "" : "\n"}${snippet}`);
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Main Timeline / Script Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Studio Header Toolbar */}
        <div className="px-5 py-3.5 border-b border-white/[0.07] bg-[#0C0E13]/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <Clapperboard className="w-4 h-4 text-amber-400" />
              <h1 className="text-sm font-bold tracking-tight text-zinc-100">Director Studio</h1>
            </div>
            <select
              value=""
              onChange={(e) => {
                const tpl = templates.find((t) => t.id === e.target.value);
                if (tpl) applyTemplate(tpl);
              }}
              className="bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.09] rounded-lg px-2 py-1.5 text-xs text-zinc-200 outline-none cursor-pointer max-w-[170px]"
            >
              <option value="" disabled className="bg-[#12141B]">
                Templates...
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#12141B]">
                  {t.name}
                </option>
              ))}
            </select>

            <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 bg-white/[0.03] border border-white/[0.06] rounded-lg px-2.5 py-1">
              <span>{stats.beatCount} beats</span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-200">~{stats.estSec}s audio</span>
              <span className="text-zinc-600">·</span>
              <span className="text-amber-300 flex items-center gap-1" title="Estimated render time on your detected GPU/CPU">
                <Timer className="w-3 h-3" />
                ETA {formatEtaDuration(stats.estRenderSec)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Mode Switch */}
            <div className="flex items-center bg-black/40 border border-white/[0.08] rounded-lg p-0.5">
              <button
                onClick={() => switchMode("visual")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  editorMode === "visual"
                    ? "bg-white/[0.10] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Visual Beats
              </button>
              <button
                onClick={() => switchMode("code")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  editorMode === "code"
                    ? "bg-white/[0.10] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                VDScript
              </button>
            </div>

            {rendering ? (
              <button
                onClick={handleCancel}
                className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Cancel Render
              </button>
            ) : (
              <button
                onClick={() => runRender()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Render Scene ({format.toUpperCase()})
              </button>
            )}
          </div>
        </div>

        {/* Live Cinematic Render Progress Deck */}
        {jobProgress && (rendering || jobProgress.status === "failed") && (
          <div
            className={`px-6 py-3.5 border-b space-y-2.5 ${
              jobProgress.status === "failed"
                ? "bg-rose-500/10 border-rose-500/25 text-rose-200"
                : "bg-gradient-to-r from-amber-500/[0.08] via-[#12151E] to-teal-500/[0.06] border-amber-500/20 text-amber-100"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold truncate">{jobProgress.message}</span>
                {jobProgress.beatCue && jobProgress.status === "running" && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                    {jobProgress.beatCue}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
                {jobProgress.etaRemainingSec !== undefined && rendering && (
                  <span className="text-teal-300 flex items-center gap-1">
                    <Timer className="w-3 h-3" />
                    {formatEtaDuration(jobProgress.etaRemainingSec)} left
                  </span>
                )}
                <span className="text-amber-300 font-bold">{jobProgress.percent}%</span>
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-black/50 overflow-hidden relative border border-white/[0.06]">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-orange-400 to-teal-400 transition-all duration-300 relative progress-shimmer"
                style={{ width: `${Math.max(4, jobProgress.percent)}%` }}
              />
            </div>

            {jobProgress.beatTotal > 1 && rendering && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {Array.from({ length: jobProgress.beatTotal }, (_, i) => {
                  const num = i + 1;
                  const done = num < jobProgress.beatIndex || jobProgress.status === "mastering";
                  const active = num === jobProgress.beatIndex && jobProgress.status === "running";
                  return (
                    <span
                      key={num}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        done
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                          : active
                            ? "bg-amber-500/20 border-amber-500/45 text-amber-200"
                            : "bg-white/[0.03] border-white/[0.07] text-zinc-500"
                      }`}
                    >
                      {done && <Check className="w-2.5 h-2.5" />}
                      Beat {num}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Scrollable Beat Timeline or Raw Code */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* Scene Title input */}
          <div className="mb-4">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scene / Reel Title (optional, e.g. FB Reel #12 — 1521 Gold Datu)"
              className="w-full bg-transparent border-b border-white/[0.07] focus:border-amber-500/50 pb-2 text-sm font-semibold text-zinc-100 placeholder:text-zinc-600 outline-none transition"
            />
          </div>

          {editorMode === "visual" ? (
            <div className="space-y-1 max-w-4xl">
              {beats.map((beat, idx) => {
                const emo = emotionMap.get(beat.emotionId);
                const accent = emo?.color || "#F59E0B";
                return (
                  <React.Fragment key={beat.uid}>
                    <div
                      className="group relative rounded-2xl bg-[#11131A] border border-white/[0.07] hover:border-white/[0.14] transition overflow-hidden"
                      style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.03) inset" }}
                    >
                      {/* Emotion Color Accent Bar */}
                      <div
                        className="absolute left-0 top-0 bottom-0 w-1"
                        style={{ backgroundColor: accent }}
                      />

                      {/* Beat Card Header */}
                      <div className="pl-4 pr-3 py-2.5 border-b border-white/[0.05] flex flex-wrap items-center justify-between gap-2 bg-white/[0.015]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-zinc-500 font-semibold w-5">
                            {String(idx + 1).padStart(2, "0")}
                          </span>

                          {/* Emotion Selector */}
                          <select
                            value={beat.emotionId}
                            onChange={(e) => updateBeat(idx, { emotionId: e.target.value })}
                            className="bg-black/40 border border-white/[0.1] rounded-lg px-2 py-1 text-xs font-medium text-zinc-100 outline-none cursor-pointer"
                            style={{ borderColor: `${accent}55` }}
                          >
                            {emotions.map((em) => (
                              <option key={em.id} value={em.id} className="bg-[#12141B]">
                                {em.label} — {em.shortDesc}
                              </option>
                            ))}
                            <option value="custom" className="bg-[#12141B]">
                              Custom Acting Cue...
                            </option>
                          </select>

                          {/* Per-Beat Voice Override */}
                          <select
                            value={beat.voiceId}
                            onChange={(e) => updateBeat(idx, { voiceId: e.target.value })}
                            className="bg-white/[0.03] border border-white/[0.08] rounded-lg px-2 py-1 text-[11px] text-zinc-300 outline-none cursor-pointer"
                            title="Override voice for this beat (great for 2-host reels)"
                          >
                            <option value="" className="bg-[#12141B]">
                              Voice: {primaryVoice?.name || primaryVoiceId} (default)
                            </option>
                            {voices.map((v) => (
                              <option key={v.id} value={v.id} className="bg-[#12141B]">
                                {v.name} ({v.id})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Beat Card Hover Actions */}
                        <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition">
                          <button
                            onClick={() => {
                              const single = beatsToScript([beat], primaryVoiceId);
                              runRender(single, `Beat ${idx + 1} Audition`);
                            }}
                            disabled={rendering || !beat.text.trim()}
                            title="Audition only this beat"
                            className="p-1.5 rounded-lg hover:bg-amber-500/15 text-zinc-400 hover:text-amber-300 disabled:opacity-30 transition cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => moveBeat(idx, -1)}
                            disabled={idx === 0}
                            title="Move up"
                            className="p-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-100 disabled:opacity-25 transition cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => moveBeat(idx, 1)}
                            disabled={idx === beats.length - 1}
                            title="Move down"
                            className="p-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-100 disabled:opacity-25 transition cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => duplicateBeat(idx)}
                            title="Duplicate beat"
                            className="p-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-100 transition cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => deleteBeat(idx)}
                            disabled={beats.length <= 1}
                            title="Delete beat"
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 disabled:opacity-25 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Custom Acting Prompt Input */}
                      {beat.emotionId === "custom" && (
                        <div className="pl-4 pr-3 pt-2.5">
                          <input
                            type="text"
                            value={beat.customCue}
                            onChange={(e) => updateBeat(idx, { customCue: e.target.value })}
                            placeholder="Custom English acting cue (e.g. chuckling softly while leaning into the mic)"
                            className="w-full bg-black/35 border border-amber-500/30 rounded-lg px-2.5 py-1.5 text-xs font-mono text-amber-200 placeholder:text-zinc-600 outline-none"
                          />
                        </div>
                      )}

                      {/* Spoken Script Area */}
                      <div className="pl-4 pr-3 py-2.5">
                        <textarea
                          rows={2}
                          value={beat.text}
                          onChange={(e) => updateBeat(idx, { text: e.target.value })}
                          placeholder="Type your Tagalog / English beat line here... Use '...' for natural breaths."
                          className="w-full bg-transparent text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none resize-y min-h-[48px]"
                        />
                        <div className="flex items-center justify-between mt-1">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateBeat(idx, { text: `${beat.text.trimEnd()}... ` })}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                            >
                              + breath (...)
                            </button>
                            <button
                              onClick={() => updateBeat(idx, { text: `${beat.text.trimEnd()} — ` })}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                            >
                              + dash (—)
                            </button>
                          </div>
                          <span
                            className={`text-[10px] font-mono ${
                              beat.text.length > 300 ? "text-amber-400" : "text-zinc-600"
                            }`}
                          >
                            {beat.text.length} chars
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Inter-beat Pause Connector */}
                    {idx < beats.length - 1 && (
                      <div className="flex items-center justify-center py-1.5">
                        <div className="h-px w-10 bg-white/[0.07]" />
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#12151E] border border-white/[0.08] text-[11px] font-mono text-zinc-400">
                          <Timer className="w-3 h-3 text-amber-400/80" />
                          <span>pause</span>
                          {[0.3, 0.5, 0.7, 1.0].map((sec) => (
                            <button
                              key={sec}
                              onClick={() => updateBeat(idx, { pauseAfter: sec })}
                              className={`px-1.5 py-0.5 rounded-full transition cursor-pointer ${
                                Math.abs(beat.pauseAfter - sec) < 0.05
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/35"
                                  : "hover:bg-white/[0.06] text-zinc-500"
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
                            onChange={(e) =>
                              updateBeat(idx, { pauseAfter: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-11 bg-black/40 border border-white/[0.08] rounded px-1 py-0.5 text-center text-zinc-200 outline-none"
                          />
                        </div>
                        <div className="h-px w-10 bg-white/[0.07]" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {/* Add Beat Bar */}
              <div className="pt-4 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => addBeat("kwela")}
                  className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-dashed border-white/[0.18] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  Add Beat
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
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Raw VDScript Code Editor */
            <div className="max-w-4xl space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-500 mr-1">Insert tag:</span>
                {["[curious] ", "[suspense] ", "[whisper] ", "[amused] ", "[kwela] ", "[amazed] ", "[serious] ", "[warm] ", "[pause 0.6]", "[voice: arturo] ", "[voice: jomar] "].map(
                  (tag) => (
                    <button
                      key={tag}
                      onClick={() => insertSnippetAtCode(tag)}
                      className="px-2 py-1 rounded-md bg-white/[0.04] hover:bg-amber-500/15 border border-white/[0.08] hover:border-amber-500/30 text-[11px] font-mono text-zinc-300 hover:text-amber-200 transition cursor-pointer"
                    >
                      {tag.trim()}
                    </button>
                  ),
                )}
              </div>
              <textarea
                rows={16}
                value={rawCode}
                onChange={(e) => setRawCode(e.target.value)}
                spellCheck={false}
                className="w-full rounded-2xl bg-[#101219] border border-white/[0.09] focus:border-amber-500/40 p-4 text-sm font-mono leading-7 text-zinc-100 outline-none resize-y"
              />
            </div>
          )}
        </div>
      </div>

      {/* Right Studio Rack Inspector (Clean Editorial Tabs) */}
      <aside className="w-[356px] shrink-0 border-l border-white/[0.07] bg-[#0B0D13]/95 flex flex-col min-h-0 overflow-hidden">
        {/* Inspector Segmented Tabs */}
        <div className="p-3.5 border-b border-white/[0.07]">
          <div className="grid grid-cols-3 bg-black/45 border border-white/[0.08] rounded-xl p-1 gap-1">
            {[
              { id: "voice", label: "Voice", icon: Mic },
              { id: "mastering", label: "De-Esser", icon: Sliders },
              { id: "hardware", label: "Speed", icon: Gauge },
            ].map((t) => {
              const Icon = t.icon;
              const active = inspectorTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setInspectorTab(t.id as typeof inspectorTab)}
                  className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    active
                      ? "bg-amber-500/18 text-amber-200 border border-amber-500/30 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {inspectorTab === "voice" && (
            <>
              {/* Signature Active Voice Hero Card */}
              {primaryVoice && (
                <div className="rounded-2xl studio-surface border border-white/[0.09] overflow-hidden">
                  <div className="px-4 pt-3.5 pb-2 bg-gradient-to-br from-amber-500/[0.10] via-transparent to-teal-500/[0.06]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-zinc-100 truncate">
                          {primaryVoice.name}
                        </div>
                        <div className="text-[11px] text-amber-300/85 truncate mt-0.5">
                          {primaryVoice.subtitle}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-2 py-0.5 shrink-0">
                        <ShieldCheck className="w-3 h-3" />
                        Apache-2.0
                      </span>
                    </div>
                    <div className="mt-3">
                      <VoiceSignatureWave
                        seed={primaryVoice.id}
                        accentFrom="#F59E0B"
                        accentTo="#14B8A6"
                        height={32}
                      />
                    </div>
                  </div>
                  <div className="px-4 py-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-zinc-500">
                      48 kHz · {primaryVoice.ageGroup} · {primaryVoice.gender}
                    </span>
                    <button
                      onClick={() =>
                        onPlayTrack(
                          {
                            id: `ref_${primaryVoice.id}`,
                            title: `${primaryVoice.name} (Reference)`,
                            subtitle: primaryVoice.subtitle,
                            audioUrl: primaryVoice.audioUrl,
                            filePath: primaryVoice.audioPath,
                            badge: "48kHz",
                          },
                          true,
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-amber-500/20 text-[11px] font-semibold text-zinc-100 hover:text-amber-200 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Audition Ref
                    </button>
                  </div>
                </div>
              )}

              {/* Pinned Locked-In Favorites */}
              {pinnedVoices.length > 0 && (
                <section className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Locked Channel Picks
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {pinnedVoices.map((v) => {
                      const active = v.id === primaryVoiceId;
                      return (
                        <button
                          key={v.id}
                          onClick={() => handleVoicePick(v.id)}
                          className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                            active
                              ? "bg-amber-500/14 border-amber-500/45 shadow-sm shadow-amber-500/10"
                              : "bg-white/[0.025] border-white/[0.07] hover:border-white/[0.15]"
                          }`}
                        >
                          <div className="text-xs font-semibold text-zinc-100 truncate">{v.name}</div>
                          <div className="text-[10px] text-amber-300/80 truncate mt-0.5">{v.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Full Voice Picker */}
              <section className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                  Filipino Voice Cast ({voices.length})
                </label>
                <select
                  value={primaryVoiceId}
                  onChange={(e) => handleVoicePick(e.target.value)}
                  className="w-full bg-[#141720] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs font-medium text-zinc-100 outline-none cursor-pointer"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id} className="bg-[#12141B]">
                      {v.name} — {v.subtitle}
                    </option>
                  ))}
                </select>
              </section>

              <div className="h-px bg-white/[0.07]" />

              {/* Synthesis Controls */}
              <section className="space-y-3">
                <div className="flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Synthesis & Format
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] text-zinc-500 block mb-1">Base Seed</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={seed}
                        onChange={(e) => setSeed(Number(e.target.value) || 0)}
                        className="w-full bg-[#141720] border border-white/[0.09] rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-100 outline-none"
                      />
                      <button
                        onClick={() => setSeed(Math.floor(Math.random() * 9999) + 1)}
                        title="Randomize seed"
                        className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 cursor-pointer"
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500 block mb-1">Export Format</label>
                    <div className="flex bg-black/40 border border-white/[0.08] rounded-lg p-0.5">
                      {(["wav", "mp3"] as OutputFormat[]).map((f) => (
                        <button
                          key={f}
                          onClick={() => setFormat(f)}
                          className={`flex-1 py-1.5 rounded text-[11px] font-mono uppercase cursor-pointer transition ${
                            format === f
                              ? "bg-amber-500/20 text-amber-300"
                              : "text-zinc-500 hover:text-zinc-200"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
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
              </section>
            </>
          )}

          {inspectorTab === "mastering" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Broadcast De-Esser & EQ
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mastering.enabled}
                    onChange={(e) => onChangeMastering({ ...mastering, enabled: e.target.checked })}
                    className="accent-amber-500"
                  />
                  Active
                </label>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "broadcast_warm", label: "Broadcast" },
                    { id: "story_warm", label: "Story Warm" },
                    { id: "kwela_crisp", label: "Kwela Crisp" },
                    { id: "deep_bass", label: "Deep Bass" },
                    { id: "female_smooth", label: "Smooth F" },
                    { id: "raw", label: "Raw Bypass" },
                  ] as Array<{ id: MasteringPresetId; label: string }>
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      if (masteringPresets[p.id]) {
                        onChangeMastering({ ...masteringPresets[p.id] });
                      }
                    }}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                      mastering.preset === p.id
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-200"
                        : "bg-white/[0.025] border-white/[0.07] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className={`space-y-3.5 ${!mastering.enabled ? "opacity-40 pointer-events-none" : ""}`}>
                <SliderRow
                  label="De-Esser Strength"
                  valueDisplay={`${Math.round(mastering.deessIntensity * 100)}%`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={mastering.deessIntensity}
                  onChange={(v) => onChangeMastering({ ...mastering, deessIntensity: v })}
                />
                <SliderRow
                  label="Sibilance Cut (6.8 kHz)"
                  valueDisplay={`${mastering.sibilanceCutDb.toFixed(1)} dB`}
                  min={-8}
                  max={0}
                  step={0.5}
                  value={mastering.sibilanceCutDb}
                  onChange={(v) => onChangeMastering({ ...mastering, sibilanceCutDb: v })}
                />
                <SliderRow
                  label={`Chest Warmth (${mastering.warmthHz} Hz)`}
                  valueDisplay={`${mastering.warmthDb >= 0 ? "+" : ""}${mastering.warmthDb.toFixed(1)} dB`}
                  min={-2}
                  max={6}
                  step={0.2}
                  value={mastering.warmthDb}
                  onChange={(v) => onChangeMastering({ ...mastering, warmthDb: v })}
                />
                <SliderRow
                  label="Anti-Mud (420 Hz)"
                  valueDisplay={`${mastering.antiMudDb.toFixed(1)} dB`}
                  min={-4}
                  max={2}
                  step={0.2}
                  value={mastering.antiMudDb}
                  onChange={(v) => onChangeMastering({ ...mastering, antiMudDb: v })}
                />
                <SliderRow
                  label="Air Roll-Off (9 kHz)"
                  valueDisplay={`${mastering.airDb >= 0 ? "+" : ""}${mastering.airDb.toFixed(1)} dB`}
                  min={-6}
                  max={3}
                  step={0.5}
                  value={mastering.airDb}
                  onChange={(v) => onChangeMastering({ ...mastering, airDb: v })}
                />

                <div>
                  <div className="text-[10px] text-zinc-500 mb-1">Target Loudness (LUFS)</div>
                  <div className="flex bg-black/40 border border-white/[0.08] rounded-lg p-0.5">
                    {[-14, -16, -18].map((l) => (
                      <button
                        key={l}
                        onClick={() => onChangeMastering({ ...mastering, lufs: l })}
                        className={`flex-1 py-1.5 rounded text-[11px] font-mono cursor-pointer transition ${
                          mastering.lufs === l
                            ? "bg-amber-500/20 text-amber-300"
                            : "text-zinc-500 hover:text-zinc-200"
                        }`}
                      >
                        {l} LUFS
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={handleInstantRemaster}
                disabled={!activeRender || remastering}
                className="w-full py-2.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-35 border border-white/[0.11] text-xs font-semibold text-zinc-100 flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                {remastering ? "Re-Mastering..." : "Instant Re-Master Last Take (0.5s)"}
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
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-amber-400" />
                  Hardware Compatibility
                </div>
                {health.performance.checks.map((c) => {
                  const st = tierStyle(
                    c.status === "great" ? "fast" : c.status === "ok" ? "decent" : c.status === "warn" ? "slow" : "incompatible",
                  );
                  return (
                    <div key={c.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-300 font-medium">{c.label}</span>
                        <span className={`font-mono text-[10px] ${st.text}`}>{c.percent}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${st.bar}`}
                          style={{ width: `${Math.max(8, c.percent)}%` }}
                        />
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 truncate">{c.detail}</div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl bg-black/35 border border-white/[0.07] p-3.5 space-y-2 text-xs">
                <div className="text-[11px] font-semibold text-zinc-200">Estimated Speed on This PC</div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Current Scene ({stats.estSec}s)</span>
                  <span className="font-mono text-amber-300 font-semibold">
                    {formatEtaDuration(stats.estRenderSec)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">15s FB Reel Hook</span>
                  <span className="font-mono text-zinc-200">
                    {formatEtaDuration(health.performance.estimates.reel15sSec)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">45s Full Reel</span>
                  <span className="font-mono text-zinc-200">
                    {formatEtaDuration(health.performance.estimates.reel45sSec)}
                  </span>
                </div>
              </div>
            </section>
          )}
        </div>
      </aside>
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
    <div className="flex items-center justify-between text-[11px] mb-1">
      <span className="text-zinc-400">{label}</span>
      <span className="font-mono text-zinc-200">{valueDisplay}</span>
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
