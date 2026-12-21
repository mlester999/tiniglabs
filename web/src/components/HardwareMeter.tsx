import React from "react";
import {
  CheckCircle2,
  Cpu,
  Gauge,
  AlertTriangle,
  Sparkles,
  Timer,
  XCircle,
  Zap,
} from "lucide-react";
import type { PerformanceTier, SystemPerformanceProfile } from "../types";

export function formatEtaDuration(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  if (s < 60) return `~${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `~${m}m` : `~${m}m ${rem}s`;
}

export function tierStyle(tier: PerformanceTier): {
  bar: string;
  badge: string;
  text: string;
  dot: string;
} {
  switch (tier) {
    case "fast":
      return {
        bar: "from-emerald-500 via-teal-400 to-amber-400",
        badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
        text: "text-emerald-300",
        dot: "bg-emerald-400 shadow-emerald-400/70",
      };
    case "decent":
      return {
        bar: "from-amber-500 to-orange-400",
        badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        text: "text-amber-300",
        dot: "bg-amber-400 shadow-amber-400/70",
      };
    case "slow":
      return {
        bar: "from-orange-500 to-amber-400",
        badge: "bg-orange-500/15 text-orange-300 border-orange-500/30",
        text: "text-orange-300",
        dot: "bg-orange-400 shadow-orange-400/70",
      };
    default:
      return {
        bar: "from-rose-500 to-orange-500",
        badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
        text: "text-rose-300",
        dot: "bg-rose-400 shadow-rose-400/70",
      };
  }
}

function checkBarColor(status: "great" | "ok" | "warn" | "fail"): string {
  if (status === "great") return "from-emerald-500 to-teal-400";
  if (status === "ok") return "from-amber-500 to-yellow-400";
  if (status === "warn") return "from-orange-500 to-amber-500";
  return "from-rose-600 to-rose-400";
}

/**
 * Compact Hardware Readiness Card (used in Left Sidebar and Right Inspector Hardware tab)
 */
export const HardwareReadinessMini: React.FC<{
  perf: SystemPerformanceProfile;
  ready: boolean;
  onClick?: () => void;
  scriptAudioSec?: number;
}> = ({ perf, ready, onClick, scriptAudioSec }) => {
  const st = tierStyle(perf.tier);
  const estRenderSec = scriptAudioSec ? Math.max(4, Math.round(scriptAudioSec * perf.estRtf)) : null;

  return (
    <div
      onClick={onClick}
      className={`rounded-xl studio-surface border border-white/[0.08] p-3 space-y-2.5 ${
        onClick ? "hover:border-white/[0.16] transition cursor-pointer" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 shadow-sm ${ready ? st.dot : "bg-amber-400"}`} />
          <span className="text-[11px] font-bold text-zinc-100 truncate">
            {ready ? perf.tierLabel : "Setup Required"}
          </span>
        </div>
        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border ${st.badge}`}>
          {perf.score}/100
        </span>
      </div>

      {/* Compatibility / Speed Progress Bar */}
      <div className="space-y-1">
        <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden border border-white/[0.05]">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${st.bar} transition-all duration-500`}
            style={{ width: `${Math.max(8, perf.score)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
          <span className="truncate flex items-center gap-1">
            <Cpu className="w-3 h-3 shrink-0 text-amber-400/80" />
            {perf.accelerator === "cpu" ? `CPU (${perf.cpuCores}T)` : perf.acceleratorName}
          </span>
          <span className="shrink-0 text-zinc-500 ml-1">~{perf.estRtf}×</span>
        </div>
      </div>

      {estRenderSec !== null && (
        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
          <span className="text-zinc-400 flex items-center gap-1">
            <Timer className="w-3 h-3 text-amber-400" />
            Current Script ETA
          </span>
          <span className="font-mono font-semibold text-amber-300">
            {formatEtaDuration(estRenderSec)}
          </span>
        </div>
      )}
    </div>
  );
};

/**
 * Full System Compatibility & Speed Benchmark Deck (used on Settings & GPU page)
 */
export const HardwareBenchmarkDeck: React.FC<{
  perf: SystemPerformanceProfile;
  ready: boolean;
}> = ({ perf, ready }) => {
  const st = tierStyle(perf.tier);

  return (
    <div className="rounded-2xl studio-surface border border-white/[0.09] overflow-hidden">
      {/* Top Hero Banner with Performance Progress Bar */}
      <div className="p-5 border-b border-white/[0.07] bg-gradient-to-r from-amber-500/[0.06] via-transparent to-emerald-500/[0.05]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${st.badge}`}>
                <Gauge className="w-3.5 h-3.5" />
                {perf.tierLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-300 border border-white/[0.08]">
                {perf.accelerator === "gpu"
                  ? "Discrete GPU Accelerated"
                  : perf.accelerator === "igpu"
                    ? "Integrated GPU Mode"
                    : "CPU Fallback Mode"}
              </span>
              {perf.calibrated && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/25">
                  <Sparkles className="w-2.5 h-2.5" />
                  Live Calibrated ({perf.estFps} f/s)
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-zinc-100">
              {perf.compatible && ready
                ? "Your PC is Compatible & Ready for VoxCPM2 48 kHz"
                : perf.compatible
                  ? "Hardware Compatible — Complete Engine Setup Below"
                  : "Hardware Below Recommended Spec"}
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">{perf.headline}</p>
          </div>

          <div className="text-right shrink-0">
            <div className={`text-3xl font-extrabold font-mono tracking-tight ${st.text}`}>
              {perf.score}
              <span className="text-sm text-zinc-500 font-normal">/100</span>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mt-0.5">
              Performance Score
            </div>
          </div>
        </div>

        {/* Segmented Performance Meter Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-black/55 border border-white/[0.07] overflow-hidden relative">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${st.bar} transition-all duration-700`}
              style={{ width: `${Math.max(6, perf.score)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
            <span>0 · Limited</span>
            <span>35 · CPU Only (Slow)</span>
            <span>65 · Decent (iGPU)</span>
            <span className="text-emerald-400/90">85+ · Fast Studio GPU</span>
          </div>
        </div>
      </div>

      {/* Estimated Render Speeds + 5 Individual Compatibility Checks */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 5 Check Bars */}
        <div className="lg:col-span-7 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            System Compatibility Breakdown
          </div>
          {perf.checks.map((c) => (
            <div key={c.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                  {c.status === "great" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : c.status === "ok" ? (
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : c.status === "warn" ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                  {c.label}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 truncate max-w-[260px]">
                  {c.detail}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${checkBarColor(c.status)}`}
                  style={{ width: `${Math.max(8, c.percent)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Right: Estimated Render Time Table */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-black/35 border border-white/[0.07] p-4 space-y-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Timer className="w-3.5 h-3.5" />
              Estimated Render Times
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              Expected speed on <span className="text-zinc-300">{perf.acceleratorName}</span> (~{perf.estRtf}× audio duration):
            </p>
          </div>

          <div className="space-y-2">
            <EtaRow label="15s Short Hook / FB Reel" time={formatEtaDuration(perf.estimates.reel15sSec)} />
            <EtaRow label="45s Full Story Reel" time={formatEtaDuration(perf.estimates.reel45sSec)} />
            <EtaRow label="3-min YouTube Explainer" time={formatEtaDuration(perf.estimates.video3mSec)} />
            <EtaRow label="EQ / De-Esser Re-Master" time="< 0.5s (instant)" highlight />
          </div>

          <div className="text-[10px] font-mono text-zinc-500 pt-1 border-t border-white/[0.06]">
            RAM: {perf.ramFreeGb}/{perf.ramTotalGb} GB free · CPU: {perf.cpuCores} threads
          </div>
        </div>
      </div>
    </div>
  );
};

const EtaRow: React.FC<{ label: string; time: string; highlight?: boolean }> = ({
  label,
  time,
  highlight,
}) => (
  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.05] text-xs">
    <span className="text-zinc-300">{label}</span>
    <span className={`font-mono font-semibold ${highlight ? "text-emerald-300" : "text-amber-300"}`}>
      {time}
    </span>
  </div>
);

/**
 * Unique Signature Acoustic Wave Graphic for Voice Cards & Hero Headers
 */
export const VoiceSignatureWave: React.FC<{
  seed: string;
  accentFrom: string;
  accentTo: string;
  height?: number;
}> = ({ seed, accentFrom, accentTo, height = 34 }) => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  const bars = Array.from({ length: 32 }, (_, i) => {
    const v = Math.abs(Math.sin((i + 1) * 0.45 + (hash % 17))) * Math.abs(Math.cos(i * 0.22 + (hash % 7)));
    return Math.max(0.16, Math.min(1, 0.22 + v * 0.85));
  });
  const gradId = `vw_${Math.abs(hash)}`;

  return (
    <svg
      viewBox={`0 0 160 ${height}`}
      preserveAspectRatio="none"
      className="w-full block"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={accentFrom} stopOpacity="0.85" />
          <stop offset="100%" stopColor={accentTo} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {bars.map((amp, i) => {
        const bh = Math.max(3, amp * (height - 6));
        const y = (height - bh) / 2;
        return (
          <rect
            key={i}
            x={i * 5}
            y={y}
            width={2.6}
            height={bh}
            rx={1.3}
            fill={`url(#${gradId})`}
          />
        );
      })}
    </svg>
  );
};
