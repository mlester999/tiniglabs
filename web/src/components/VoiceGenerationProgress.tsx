import React, { useEffect, useState } from "react";
import { Check, Cpu, Sparkles, Timer } from "lucide-react";
import { formatEtaDuration } from "./HardwareMeter";
import { LiveEqBars } from "./StudioVisualizer";
import type { RenderProgressEvent } from "../types";

interface Props {
  progress: RenderProgressEvent | null;
  voiceName?: string;
  estTotalSec?: number;
  accelerator?: "gpu" | "igpu" | "cpu";
  compact?: boolean;
}

const WARMUP_ROTATING_LINES = [
  "Loading Filipino AI voice model...",
  "Matching actor tone & natural rhythm...",
  "Preparing Studio HD audio synthesis...",
];

const SPEAKING_ROTATING_LINES = [
  "Speaking your Tagalog & Taglish lines...",
  "Adding natural breathing & expression...",
  "Shaping crisp Filipino pronunciation...",
];

const POLISH_ROTATING_LINES = [
  'Smoothing sharp "S" sounds automatically...',
  "Balancing warm studio resonance...",
  "Finalizing Studio HD audio export...",
];

export const VoiceGenerationProgress: React.FC<Props> = ({
  progress,
  voiceName,
  estTotalSec = 35,
  accelerator = "gpu",
  compact = false,
}) => {
  const [localElapsed, setLocalElapsed] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);

  // Smooth 1-second local elapsed & rotating friendly message loop so UI always feels alive
  useEffect(() => {
    setLocalElapsed(0);
    setLineIdx(0);
    const secTimer = window.setInterval(() => {
      setLocalElapsed((s) => s + 1);
    }, 1000);
    const msgTimer = window.setInterval(() => {
      setLineIdx((n) => n + 1);
    }, 2800);
    return () => {
      window.clearInterval(secTimer);
      window.clearInterval(msgTimer);
    };
  }, [progress?.jobId]);

  const status = progress?.status || "queued";
  const serverPct = progress?.percent ?? 0;
  const elapsedSec = Math.max(localElapsed, progress?.elapsedSec ?? 0);

  // Gentle floor progress so the user NEVER sees a frozen 0% while GPU initializes
  const smoothFloorPct =
    status === "mastering"
      ? 95
      : status === "completed"
        ? 100
        : Math.min(18, Math.max(5, 5 + Math.round(elapsedSec * 1.1)));

  const displayPct = Math.min(99, Math.max(serverPct, smoothFloorPct));
  const finalPct = status === "completed" ? 100 : displayPct;

  // Stage detection: 0 = Load Voice, 1 = Create Speech, 2 = Sound Polish
  const stageIdx = status === "mastering" || finalPct >= 93 ? 2 : finalPct >= 19 ? 1 : 0;

  // Live countdown estimate
  const estRemaining =
    status === "mastering"
      ? 1
      : progress?.etaRemainingSec !== undefined && progress.etaRemainingSec > 0
        ? Math.max(1, progress.etaRemainingSec)
        : Math.max(2, estTotalSec - elapsedSec);

  const rotatingPool =
    stageIdx === 0
      ? WARMUP_ROTATING_LINES
      : stageIdx === 1
        ? SPEAKING_ROTATING_LINES
        : POLISH_ROTATING_LINES;

  const activeHeadline =
    stageIdx === 0
      ? "Warming Up Voice"
      : stageIdx === 1
        ? voiceName
          ? `Recording ${voiceName}`
          : "Creating Voiceover"
        : "Sound Polish";

  const activeLine = rotatingPool[lineIdx % rotatingPool.length];
  const deviceBadge = accelerator === "cpu" ? "CPU Mode" : "Local GPU";

  const stages = [
    { id: "load", label: "Load Voice" },
    { id: "speak", label: "Speak Script" },
    { id: "polish", label: "Sound Polish" },
  ];

  const multiLine = (progress?.beatTotal ?? 1) > 1;

  return (
    <div
      className={`tab-enter rounded-xl bg-white border border-[#DFD8CA] shadow-2xs space-y-2.5 ${
        compact ? "p-3.5" : "p-4"
      }`}
    >
      {/* Top Status & Badges Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[10.5px] font-semibold text-[#C84B31] whitespace-nowrap shrink-0">
            <LiveEqBars colorClass="bg-[#C84B31]" />
            <span>{activeHeadline}</span>
          </span>
          {multiLine && (
            <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10.5px] font-mono font-semibold text-[#171614] whitespace-nowrap shrink-0">
              Line {Math.max(1, progress?.beatIndex || 1)} of {progress?.beatTotal}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] text-[10.5px] font-mono font-medium text-stone-700 whitespace-nowrap">
            <Timer className="w-3 h-3 text-[#C84B31] shrink-0" />
            <span>{formatEtaDuration(estRemaining)} left</span>
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#171614] text-[#FAF8F4] text-[10.5px] font-mono font-bold whitespace-nowrap">
            {finalPct}%
          </span>
        </div>
      </div>

      {/* Rotating Human-Friendly Live Status Caption */}
      <div className="flex items-center justify-between gap-2">
        <span
          key={`${stageIdx}-${lineIdx % rotatingPool.length}`}
          className="tab-enter text-xs font-medium text-[#171614] truncate"
        >
          {activeLine}
        </span>
        <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] font-mono text-stone-500 shrink-0 whitespace-nowrap">
          <Cpu className="w-3 h-3 text-stone-400 shrink-0" />
          <span>{deviceBadge}</span>
        </span>
      </div>

      {/* Animated Progress Track with Moving Shimmer */}
      <div className="relative h-2 w-full rounded-full bg-[#EFEAE0] overflow-hidden">
        <div
          className="relative h-full rounded-full bg-gradient-to-r from-[#C84B31] to-[#E06447] transition-[width] duration-700 ease-out overflow-hidden"
          style={{ width: `${Math.max(6, finalPct)}%` }}
        >
          <span className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent scan-beam" />
        </div>
      </div>

      {/* 3-Step Visual Stage Pills */}
      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
        {stages.map((st, idx) => {
          const done = idx < stageIdx || status === "completed";
          const active = idx === stageIdx && status !== "completed";
          return (
            <div
              key={st.id}
              className={`min-w-0 px-1.5 sm:px-2 py-1 rounded-lg border text-[10px] font-medium flex items-center justify-center gap-1 whitespace-nowrap transition-all ${
                done
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold"
                  : active
                    ? "bg-[#FAF8F4] border-[#C84B31]/50 text-[#171614] font-semibold"
                    : "bg-[#FAF8F4]/60 border-[#ECE7DD] text-stone-400"
              }`}
            >
              {done ? (
                <Check className="w-3 h-3 text-emerald-700 shrink-0" />
              ) : active ? (
                <Sparkles className="w-3 h-3 text-[#C84B31] shrink-0 tally-live" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-stone-300 shrink-0" />
              )}
              <span className="truncate">{st.label}</span>
            </div>
          );
        })}
      </div>

      {/* Optional Multi-Line Progress Pills in Director Studio */}
      {!compact && multiLine && (
        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[#F1ECE2]">
          {Array.from({ length: progress?.beatTotal || 0 }, (_, i) => {
            const num = i + 1;
            const done = num < (progress?.beatIndex || 1) || status === "mastering";
            const active = num === (progress?.beatIndex || 1) && status === "running";
            return (
              <span
                key={num}
                className={`text-[10px] font-mono px-2 py-0.5 rounded-md border inline-flex items-center gap-1 whitespace-nowrap ${
                  done
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold"
                    : active
                      ? "bg-[#C84B31] border-[#C84B31] text-white font-semibold"
                      : "bg-[#F3EFE7] border-[#E3DDD2] text-stone-500"
                }`}
              >
                {done && <Check className="w-2.5 h-2.5 shrink-0" />}
                <span>Line {num}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
