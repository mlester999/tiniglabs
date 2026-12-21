import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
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
  dot: string;
  text: string;
} {
  switch (tier) {
    case "fast":
      return { bar: "bg-emerald-500", dot: "bg-emerald-500", text: "text-emerald-400" };
    case "decent":
      return { bar: "bg-orange-500", dot: "bg-orange-500", text: "text-orange-400" };
    case "slow":
      return { bar: "bg-amber-500", dot: "bg-amber-500", text: "text-amber-400" };
    default:
      return { bar: "bg-rose-500", dot: "bg-rose-500", text: "text-rose-400" };
  }
}

function checkBarClass(status: "great" | "ok" | "warn" | "fail"): string {
  if (status === "great") return "bg-emerald-500";
  if (status === "ok") return "bg-orange-400";
  if (status === "warn") return "bg-amber-500";
  return "bg-rose-500";
}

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
      className={`rounded-xl panel p-3 space-y-2.5 ${
        onClick ? "hover:border-white/[0.16] transition cursor-pointer" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ready ? st.dot : "bg-amber-400"}`} />
          <span className="text-[11px] font-semibold text-zinc-200 truncate">
            {ready ? perf.tierLabel : "Setup Required"}
          </span>
        </div>
        <span className="text-[11px] font-mono text-zinc-400 shrink-0">{perf.score}/100</span>
      </div>

      <div className="space-y-1.5">
        <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className={`h-full rounded-full ${st.bar} transition-all duration-500`}
            style={{ width: `${Math.max(8, perf.score)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 gap-2">
          <span className="truncate flex items-center gap-1">
            <Cpu className="w-3 h-3 shrink-0" />
            {perf.accelerator === "cpu" ? `CPU (${perf.cpuCores}T)` : perf.acceleratorName}
          </span>
          <span className="shrink-0">~{perf.estRtf}×</span>
        </div>
      </div>

      {estRenderSec !== null && (
        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
          <span className="text-zinc-500 flex items-center gap-1">
            <Timer className="w-3 h-3" />
            Script ETA
          </span>
          <span className="font-mono font-medium text-zinc-200">
            {formatEtaDuration(estRenderSec)}
          </span>
        </div>
      )}
    </div>
  );
};

export const HardwareBenchmarkDeck: React.FC<{
  perf: SystemPerformanceProfile;
  ready: boolean;
}> = ({ perf, ready }) => {
  const st = tierStyle(perf.tier);

  return (
    <div className="rounded-xl panel overflow-hidden">
      <div className="p-5 border-b border-white/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${st.text}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                {perf.tierLabel}
              </span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400">
                {perf.accelerator === "gpu"
                  ? "Discrete GPU"
                  : perf.accelerator === "igpu"
                    ? "Integrated GPU"
                    : "CPU Fallback"}
              </span>
              {perf.calibrated && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="text-zinc-300">Calibrated {perf.estFps} f/s</span>
                </>
              )}
            </div>
            <h2 className="text-base font-semibold text-zinc-100">
              {perf.compatible && ready
                ? "Your PC is compatible and ready for 48 kHz synthesis"
                : perf.compatible
                  ? "Hardware compatible — complete runtime setup below"
                  : "Hardware below recommended specification"}
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">{perf.headline}</p>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-3xl font-bold font-mono tracking-tight text-zinc-100">
              {perf.score}
              <span className="text-sm text-zinc-500 font-normal">/100</span>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mt-0.5">
              Readiness Score
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className={`h-full rounded-full ${st.bar} transition-all duration-700`}
              style={{ width: `${Math.max(6, perf.score)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
            <span>Limited</span>
            <span className="hidden sm:inline">CPU Only</span>
            <span>Decent</span>
            <span className="text-zinc-300">Fast GPU</span>
          </div>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Compatibility Breakdown
          </div>
          {perf.checks.map((c) => (
            <div key={c.id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                  {c.status === "great" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : c.status === "ok" ? (
                    <Zap className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  ) : c.status === "warn" ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                  {c.label}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 truncate max-w-full sm:max-w-[260px]">
                  {c.detail}
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className={`h-full rounded-full ${checkBarClass(c.status)}`}
                  style={{ width: `${Math.max(8, c.percent)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between rounded-lg bg-[#0D0D10] border border-white/[0.06] p-4 space-y-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Estimated Render Times
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              On <span className="text-zinc-300">{perf.acceleratorName}</span> (~{perf.estRtf}× audio length)
            </p>
          </div>

          <div className="divide-y divide-white/[0.06]">
            <EtaRow label="15s Short Hook / Reel" time={formatEtaDuration(perf.estimates.reel15sSec)} />
            <EtaRow label="45s Full Story Reel" time={formatEtaDuration(perf.estimates.reel45sSec)} />
            <EtaRow label="3-min YouTube Video" time={formatEtaDuration(perf.estimates.video3mSec)} />
            <EtaRow label="EQ / De-Esser Re-Master" time="< 0.5s" accent />
          </div>

          <div className="text-[10px] font-mono text-zinc-500 pt-1">
            RAM {perf.ramFreeGb}/{perf.ramTotalGb} GB free · {perf.cpuCores} CPU threads
          </div>
        </div>
      </div>
    </div>
  );
};

const EtaRow: React.FC<{ label: string; time: string; accent?: boolean }> = ({
  label,
  time,
  accent,
}) => (
  <div className="flex items-center justify-between py-2 text-xs">
    <span className="text-zinc-400">{label}</span>
    <span className={`font-mono font-medium ${accent ? "text-emerald-400" : "text-zinc-100"}`}>
      {time}
    </span>
  </div>
);

/**
 * Quiet, refined monochrome acoustic waveform bar signature (no neon rainbow slop)
 */
export const VoiceSignatureWave: React.FC<{
  seed: string;
  active?: boolean;
  height?: number;
}> = ({ seed, active = false, height = 24 }) => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  const bars = Array.from({ length: 36 }, (_, i) => {
    const v =
      Math.abs(Math.sin((i + 1) * 0.43 + (hash % 17))) *
      Math.abs(Math.cos(i * 0.21 + (hash % 7)));
    return Math.max(0.14, Math.min(1, 0.2 + v * 0.85));
  });

  return (
    <svg
      viewBox={`0 0 180 ${height}`}
      preserveAspectRatio="none"
      className="w-full block"
      style={{ height }}
      aria-hidden="true"
    >
      {bars.map((amp, i) => {
        const bh = Math.max(2.5, amp * (height - 4));
        const y = (height - bh) / 2;
        const fill = active
          ? i < 14
            ? "#F97316"
            : "rgba(255,255,255,0.28)"
          : "rgba(255,255,255,0.20)";
        return <rect key={i} x={i * 5} y={y} width={2.2} height={bh} rx={1.1} fill={fill} />;
      })}
    </svg>
  );
};
