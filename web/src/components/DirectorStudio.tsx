import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Cpu,
  Dices,
  Gauge,
  Layers,
  Mic,
  PanelRightClose,
  PanelRightOpen,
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
import { TalentAvatar } from "./StudioVisualizer";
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
  const [inspectorOpen, setInspectorOpen] = useState(false); // mobile/tablet drawer
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tinig.rightInspector") !== "hidden";
    } catch {
      return true;
    }
  });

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

  const InspectorBody = (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-white/[0.07] flex items-center gap-2">
        <div className="flex-1 grid grid-cols-3 bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-0.5 gap-0.5">
          {[
            { id: "voice", label: "Voice", icon: Mic },
            { id: "mastering", label: "De-Esser", icon: SlidersHorizontal },
            { id: "hardware", label: "Speed", icon: Gauge },
          ].map((t) => {
            const Icon = t.icon;
            const active = inspectorTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setInspectorTab(t.id as typeof inspectorTab)}
                className={`py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setInspectorOpen(false)}
          className="xl:hidden p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
        <button
          onClick={toggleDesktopInspector}
          className="hidden xl:flex p-1.5 rounded-lg text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] transition cursor-pointer"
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
              <div className="rounded-xl panel p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TalentAvatar
                      name={primaryVoice.name}
                      category={primaryVoice.category}
                      size="md"
                      active
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-100 truncate">
                        {primaryVoice.name}
                      </div>
                      <div className="text-xs text-zinc-400 truncate mt-0.5">
                        {primaryVoice.subtitle}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onPlayTrack(
                        {
                          id: `ref_${primaryVoice.id}`,
                          title: `${primaryVoice.name} · Reference`,
                          subtitle: primaryVoice.subtitle,
                          audioUrl: primaryVoice.audioUrl,
                          filePath: primaryVoice.audioPath,
                          badge: "48kHz",
                        },
                        true,
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-zinc-100 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Preview
                  </button>
                </div>
                <VoiceSignatureWave seed={primaryVoice.id} active height={26} />
                <div className="text-[11px] font-mono text-zinc-500">
                  48 kHz · {primaryVoice.ageGroup} · {primaryVoice.gender} · Apache-2.0
                </div>
              </div>
            )}

            {pinnedVoices.length > 0 && (
              <section className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Featured Picks
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {pinnedVoices.map((v) => {
                    const active = v.id === primaryVoiceId;
                    return (
                      <button
                        key={v.id}
                        onClick={() => handleVoicePick(v.id)}
                        className={`text-left p-2.5 rounded-lg border transition cursor-pointer ${
                          active
                            ? "bg-white/[0.08] border-[#F97316]/60"
                            : "panel hover:border-white/[0.16]"
                        }`}
                      >
                        <div className="text-xs font-semibold text-zinc-100 truncate">{v.name}</div>
                        <div className="text-[10px] text-zinc-400 truncate mt-0.5">{v.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="space-y-2">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 block">
                Filipino Voice Cast ({voices.length})
              </label>
              <select
                value={primaryVoiceId}
                onChange={(e) => handleVoicePick(e.target.value)}
                className="w-full bg-[#17171B] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-zinc-100 outline-none cursor-pointer"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#121215]">
                    {v.name} — {v.subtitle}
                  </option>
                ))}
              </select>
            </section>

            <div className="h-px bg-white/[0.07]" />

            <section className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Synthesis &amp; Export
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-zinc-500 block mb-1">Base Seed</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={seed}
                      onChange={(e) => setSeed(Number(e.target.value) || 0)}
                      className="w-full bg-[#17171B] border border-white/[0.09] rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-100 outline-none"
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
                  <label className="text-[11px] text-zinc-500 block mb-1">Format</label>
                  <div className="flex bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-0.5">
                    {(["wav", "mp3"] as OutputFormat[]).map((f) => (
                      <button
                        key={f}
                        onClick={() => setFormat(f)}
                        className={`flex-1 py-1.5 rounded-md text-[11px] font-mono uppercase cursor-pointer transition ${
                          format === f ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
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
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Broadcast De-Esser &amp; EQ
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mastering.enabled}
                  onChange={(e) => onChangeMastering({ ...mastering, enabled: e.target.checked })}
                  className="accent-[#F97316]"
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
                  { id: "raw", label: "Raw" },
                ] as Array<{ id: MasteringPresetId; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => masteringPresets[p.id] && onChangeMastering({ ...masteringPresets[p.id] })}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                    mastering.preset === p.id
                      ? "bg-white/[0.1] border-white/[0.25] text-zinc-100"
                      : "panel text-zinc-400 hover:text-zinc-200"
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
                <div className="text-[11px] text-zinc-500 mb-1">Target Loudness</div>
                <div className="flex bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-0.5">
                  {[-14, -16, -18].map((l) => (
                    <button
                      key={l}
                      onClick={() => onChangeMastering({ ...mastering, lufs: l })}
                      className={`flex-1 py-1.5 rounded-md text-[11px] font-mono cursor-pointer transition ${
                        mastering.lufs === l ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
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
              className="w-full py-2 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] disabled:opacity-35 text-xs font-medium text-zinc-100 flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Zap className="w-3.5 h-3.5 text-[#F97316]" />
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
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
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
                      <span className="text-zinc-300">{c.label}</span>
                      <span className="font-mono text-zinc-500">{c.percent}%</span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${Math.max(8, c.percent)}%` }} />
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">{c.detail}</div>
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
    <div className="flex-1 flex min-h-0 overflow-hidden relative">
      {/* Main Script / Beat Timeline Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Clean Responsive Studio Toolbar */}
        <div className="px-4 sm:px-6 py-3 border-b border-white/[0.07] bg-[#0F0F12] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              value=""
              onChange={(e) => {
                const tpl = templates.find((t) => t.id === e.target.value);
                if (tpl) applyTemplate(tpl);
              }}
              className="bg-[#17171B] hover:border-white/[0.16] border border-white/[0.09] rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 outline-none cursor-pointer max-w-[180px]"
            >
              <option value="" disabled className="bg-[#121215]">
                Load Template...
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#121215]">
                  {t.name}
                </option>
              ))}
            </select>

            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 px-2 py-1">
              <span>{stats.beatCount} beats</span>
              <span className="text-zinc-700">·</span>
              <span>~{stats.estSec}s</span>
              <span className="text-zinc-700">·</span>
              <span className="text-zinc-200 inline-flex items-center gap-1">
                <Timer className="w-3 h-3 text-zinc-500" />
                ETA {formatEtaDuration(stats.estRenderSec)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Visual | VDScript Switch */}
            <div className="flex items-center bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-0.5">
              <button
                onClick={() => switchMode("visual")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  editorMode === "visual" ? "bg-white/[0.1] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Beats</span>
              </button>
              <button
                onClick={() => switchMode("code")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  editorMode === "code" ? "bg-white/[0.1] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Script</span>
              </button>
            </div>

            {/* Mobile / Tablet Inspector Drawer Trigger (< xl) */}
            <button
              onClick={() => setInspectorOpen(true)}
              className="xl:hidden px-2.5 py-1.5 rounded-lg border border-white/[0.1] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{primaryVoice?.name || "Voice"} &amp; EQ</span>
            </button>

            {/* Desktop Right Inspector Toggle (xl+) */}
            <button
              onClick={toggleDesktopInspector}
              className="hidden xl:flex px-2.5 py-1.5 rounded-lg border border-white/[0.1] hover:bg-white/[0.06] text-xs font-medium text-zinc-300 hover:text-zinc-100 items-center gap-1.5 transition cursor-pointer"
              title={desktopInspectorOpen ? "Hide right inspector" : "Show right inspector"}
              aria-label={desktopInspectorOpen ? "Hide right inspector" : "Show right inspector"}
            >
              {desktopInspectorOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span>{desktopInspectorOpen ? "Hide Panel" : `${primaryVoice?.name || "Voice"} & EQ`}</span>
            </button>

            {rendering ? (
              <button
                onClick={handleCancel}
                className="px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Cancel
              </button>
            ) : (
              <button
                onClick={() => runRender()}
                className="px-3.5 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                Render ({format.toUpperCase()})
              </button>
            )}
          </div>
        </div>

        {/* Live Render Progress Strip */}
        {jobProgress && (rendering || jobProgress.status === "failed") && (
          <div
            className={`px-4 sm:px-6 py-3 border-b space-y-2 ${
              jobProgress.status === "failed"
                ? "bg-rose-500/10 border-rose-500/25 text-rose-200"
                : "bg-[#141418] border-white/[0.08] text-zinc-100"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium truncate">{jobProgress.message}</span>
              <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
                {jobProgress.etaRemainingSec !== undefined && rendering && (
                  <span className="text-zinc-300">
                    {formatEtaDuration(jobProgress.etaRemainingSec)} left
                  </span>
                )}
                <span className="text-[#F97316] font-semibold">{jobProgress.percent}%</span>
              </div>
            </div>
            <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-[#F97316] transition-all duration-300"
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
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                        done
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          : active
                            ? "bg-[#F97316]/15 border-[#F97316]/40 text-orange-200"
                            : "bg-white/[0.03] border-white/[0.07] text-zinc-500"
                      }`}
                    >
                      {done && <Check className="w-2.5 h-2.5" />}
                      {num}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Scrollable Beats / Script Editor */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scene title (optional, e.g. FB Reel #12 — 1521 Ginto ng mga Datu)"
              className="w-full bg-transparent border-b border-white/[0.08] focus:border-white/[0.25] pb-2 mb-5 text-sm font-semibold text-zinc-100 placeholder:text-zinc-600 outline-none transition"
            />

            {editorMode === "visual" ? (
              <div className="space-y-1">
                {beats.map((beat, idx) => {
                  const emo = emotionMap.get(beat.emotionId);
                  const accent = emo?.color || "#F97316";
                  return (
                    <React.Fragment key={beat.uid}>
                      <div className="group relative rounded-xl panel hover:border-white/[0.15] transition overflow-hidden">
                        <div className="absolute left-0 top-0 bottom-0 w-0.5" style={{ backgroundColor: accent }} />

                        {/* Beat Card Header (Responsive wrapping, zero overflow) */}
                        <div className="pl-3.5 pr-3 py-2 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 bg-[#0F0F12]/70">
                          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                            <span className="text-[11px] font-mono text-zinc-500 w-5 shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>

                            <select
                              value={beat.emotionId}
                              onChange={(e) => updateBeat(idx, { emotionId: e.target.value })}
                              className="bg-[#17171B] border border-white/[0.1] rounded-md px-2 py-1 text-xs text-zinc-100 outline-none cursor-pointer max-w-full sm:max-w-[230px] min-w-0"
                            >
                              {emotions.map((em) => (
                                <option key={em.id} value={em.id} className="bg-[#121215]">
                                  {em.label} — {em.shortDesc}
                                </option>
                              ))}
                              <option value="custom" className="bg-[#121215]">
                                Custom acting cue...
                              </option>
                            </select>

                            <select
                              value={beat.voiceId}
                              onChange={(e) => updateBeat(idx, { voiceId: e.target.value })}
                              className="bg-[#17171B] border border-white/[0.08] rounded-md px-2 py-1 text-[11px] text-zinc-300 outline-none cursor-pointer max-w-full sm:max-w-[165px] min-w-0"
                              title="Voice for this beat"
                            >
                              <option value="" className="bg-[#121215]">
                                {primaryVoice?.name || primaryVoiceId} (default)
                              </option>
                              {voices.map((v) => (
                                <option key={v.id} value={v.id} className="bg-[#121215]">
                                  {v.name} ({v.id})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={() => runRender(beatsToScript([beat], primaryVoiceId), `Beat ${idx + 1}`)}
                              disabled={rendering || !beat.text.trim()}
                              title="Audition beat"
                              className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveBeat(idx, -1)}
                              disabled={idx === 0}
                              title="Move up"
                              className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveBeat(idx, 1)}
                              disabled={idx === beats.length - 1}
                              title="Move down"
                              className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => duplicateBeat(idx)}
                              title="Duplicate"
                              className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteBeat(idx)}
                              disabled={beats.length <= 1}
                              title="Delete"
                              className="p-1.5 rounded-md hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 disabled:opacity-25 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {beat.emotionId === "custom" && (
                          <div className="px-3.5 pt-2.5">
                            <input
                              type="text"
                              value={beat.customCue}
                              onChange={(e) => updateBeat(idx, { customCue: e.target.value })}
                              placeholder="Custom English acting cue (e.g. chuckling softly while speaking)"
                              className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-md px-2.5 py-1.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 outline-none"
                            />
                          </div>
                        )}

                        <div className="px-3.5 py-2.5">
                          <textarea
                            rows={2}
                            value={beat.text}
                            onChange={(e) => updateBeat(idx, { text: e.target.value })}
                            placeholder="Write your Tagalog / Taglish beat here..."
                            className="w-full bg-transparent text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none resize-y min-h-[44px]"
                          />
                          <div className="flex items-center justify-between mt-1">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => updateBeat(idx, { text: `${beat.text.trimEnd()}... ` })}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-zinc-400 cursor-pointer"
                              >
                                + breath (...)
                              </button>
                              <button
                                onClick={() => updateBeat(idx, { text: `${beat.text.trimEnd()} — ` })}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-zinc-400 cursor-pointer"
                              >
                                + dash (—)
                              </button>
                            </div>
                            <span className={`text-[10px] font-mono ${beat.text.length > 300 ? "text-orange-400" : "text-zinc-600"}`}>
                              {beat.text.length}
                            </span>
                          </div>
                        </div>
                      </div>

                      {idx < beats.length - 1 && (
                        <div className="flex items-center justify-center py-1.5">
                          <div className="flex flex-wrap items-center justify-center gap-1 px-2.5 py-1 rounded-full bg-[#121215] border border-white/[0.08] text-[11px] font-mono text-zinc-500">
                            <Timer className="w-3 h-3" />
                            {[0.3, 0.5, 0.7, 1.0].map((sec) => (
                              <button
                                key={sec}
                                onClick={() => updateBeat(idx, { pauseAfter: sec })}
                                className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                                  Math.abs(beat.pauseAfter - sec) < 0.05
                                    ? "bg-white/[0.12] text-zinc-100"
                                    : "hover:text-zinc-200"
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
                              className="w-11 bg-[#0B0B0D] border border-white/[0.08] rounded px-1 py-0.5 text-center text-zinc-200 outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}

                <div className="pt-4 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => addBeat("kwela")}
                    className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-dashed border-white/[0.16] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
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
                      className="px-2.5 py-1.5 rounded-lg panel hover:border-white/[0.16] text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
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
                      className="px-2 py-1 rounded-md panel hover:border-white/[0.18] text-[11px] font-mono text-zinc-300 transition cursor-pointer"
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
                  className="w-full rounded-xl panel p-4 text-sm font-mono leading-7 text-zinc-100 outline-none resize-y focus:border-white/[0.2]"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Collapsible Right Inspector (xl+) */}
      {desktopInspectorOpen && (
        <aside className="hidden xl:flex w-[340px] shrink-0 border-l border-white/[0.07] bg-[#0E0E11] flex-col min-h-0 overflow-hidden">
          {InspectorBody}
        </aside>
      )}

      {/* Mobile / Tablet Slide-Over Inspector Drawer (< xl) */}
      {inspectorOpen && (
        <div className="xl:hidden fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setInspectorOpen(false)} />
          <aside className="relative w-[340px] max-w-[90vw] bg-[#0F0F12] border-l border-white/[0.1] h-full z-10 flex flex-col">
            {InspectorBody}
          </aside>
        </div>
      )}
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
