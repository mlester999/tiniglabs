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
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
}

export function tierStyle(tier: PerformanceTier): {
  bar: string;
  dot: string;
  text: string;
  badge: string;
} {
  switch (tier) {
    case "fast":
      return {
        bar: "bg-emerald-700",
        dot: "bg-emerald-600",
        text: "text-emerald-800",
        badge: "bg-emerald-50 border-emerald-200 text-emerald-800",
      };
    case "decent":
      return {
        bar: "bg-[#A87C2D]",
        dot: "bg-[#A87C2D]",
        text: "text-[#8A6320]",
        badge: "bg-amber-50 border-amber-200 text-[#8A6320]",
      };
    case "slow":
      return {
        bar: "bg-[#C84B31]",
        dot: "bg-[#C84B31]",
        text: "text-[#C84B31]",
        badge: "bg-orange-50 border-orange-200 text-[#C84B31]",
      };
    default:
      return {
        bar: "bg-rose-600",
        dot: "bg-rose-600",
        text: "text-rose-700",
        badge: "bg-rose-50 border-rose-200 text-rose-700",
      };
  }
}

function checkBarClass(status: "great" | "ok" | "warn" | "fail"): string {
  if (status === "great") return "bg-emerald-700";
  if (status === "ok") return "bg-[#A87C2D]";
  if (status === "warn") return "bg-[#C84B31]";
  return "bg-rose-600";
}

export const HardwareReadinessMini: React.FC<{
  perf?: SystemPerformanceProfile | null;
  ready?: boolean;
  scanning?: boolean;
  onClick?: () => void;
  scriptAudioSec?: number;
}> = ({ perf, ready = false, scanning = false, onClick, scriptAudioSec }) => {
  const isWaiting = scanning || !perf;
  const st = tierStyle(perf?.tier ?? "fast");
  const estRenderSec =
    !isWaiting && perf && scriptAudioSec ? Math.max(4, Math.round(scriptAudioSec * perf.estRtf)) : null;
  const shortTierBadge = isWaiting
    ? "Scanning..."
    : !ready
      ? "Setup"
      : perf.tier === "fast"
        ? "Fast GPU"
        : perf.tier === "decent"
          ? "Decent"
          : perf.tier === "slow"
            ? "CPU Mode"
            : "Limited";

  return (
    <div
      onClick={onClick}
      className={`rounded-xl surface-card p-3 space-y-2.5 ${
        onClick ? "hover:border-[#171614] transition cursor-pointer" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold uppercase tracking-wide shrink-0 ${
            isWaiting
              ? "bg-[#F3EFE7] border-[#DDD5C7] text-stone-600"
              : ready
                ? st.badge
                : "bg-orange-50 border-orange-200 text-[#C84B31]"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isWaiting
                ? "bg-[#C84B31] tally-live"
                : ready
                  ? st.dot
                  : "bg-[#C84B31]"
            }`}
          />
          {shortTierBadge}
        </span>
        <span className="text-xs font-mono font-bold text-[#171614] shrink-0">
          {isWaiting ? 0 : perf.score}
          <span className="text-[11px] text-stone-600 font-semibold">/100</span>
        </span>
      </div>

      <div className="space-y-2">
        <div className="relative h-1.5 w-full rounded-sm bg-[#EAE4D8] overflow-hidden">
          {isWaiting ? (
            <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#C84B31]/65 to-transparent scan-beam" />
          ) : (
            <div
              className={`h-full rounded-sm ${st.bar} transition-all duration-700`}
              style={{ width: `${Math.max(8, perf.score)}%` }}
            />
          )}
        </div>
        <div className="flex items-center text-[10.5px]">
          <span
            className={`w-full inline-flex items-center gap-1.5 px-2 py-1 rounded-md border font-semibold ${
              isWaiting
                ? "bg-[#FAF8F4] border-[#E7E1D6] text-stone-600"
                : perf.accelerator === "gpu"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                  : perf.accelerator === "igpu"
                    ? "bg-amber-50 border-amber-200 text-amber-950"
                    : "bg-[#FAF8F4] border-[#E3DDD2] text-[#171614]"
            }`}
          >
            <Cpu className="w-3 h-3 shrink-0 opacity-75" />
            <span className="truncate">
              {isWaiting
                ? "Analyzing GPU & RAM..."
                : perf.accelerator === "cpu"
                  ? `CPU (${perf.cpuCores} Threads)`
                  : perf.acceleratorName}
            </span>
          </span>
        </div>
      </div>

      {estRenderSec !== null ? (
        <div className="pt-2 border-t border-[#ECE7DD] flex items-center justify-between text-[11px]">
          <span className="text-stone-500 flex items-center gap-1">
            <Timer className="w-3 h-3 text-[#C84B31]" />
            Est. Render
          </span>
          <span className="px-2 py-0.5 rounded bg-[#F3EFE7] font-mono text-[11px] font-semibold text-[#171614]">
            {formatEtaDuration(estRenderSec)}
          </span>
        </div>
      ) : (
        <div className="pt-2 border-t border-[#ECE7DD] flex items-center justify-between text-[10px] text-stone-500">
          <span className="flex items-center gap-1">
            <Timer className="w-3 h-3 text-[#C84B31]" />
            15s Reel Render
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#F3EFE7] font-mono font-semibold text-[#171614]">
            {isWaiting ? "Waiting..." : formatEtaDuration(perf.estimates.reel15sSec)}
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
    <div className="rounded-2xl surface-console overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-[#E3DDD2] bg-[#F7F4ED]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-semibold uppercase tracking-wide ${st.badge}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                {perf.tierLabel}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white border border-[#DFD8CA] text-stone-700 font-medium">
                {perf.accelerator === "gpu"
                  ? "Discrete GPU"
                  : perf.accelerator === "igpu"
                    ? "Integrated GPU"
                    : "CPU Fallback"}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white border border-[#DFD8CA] text-stone-700 font-medium">
                AI Voice Model: VoxCPM2
              </span>
              {perf.calibrated && (
                <span className="px-2 py-0.5 rounded-md bg-[#171614] text-[#FAF8F4] font-medium">
                  Calibrated {perf.estFps} f/s
                </span>
              )}
            </div>
            <h2 className="font-editorial text-2xl sm:text-[28px] leading-tight text-[#171614]">
              {perf.compatible && ready
                ? "Your PC is ready to generate Studio HD voiceovers"
                : perf.compatible
                  ? "Hardware compatible. Complete runtime setup below."
                  : "Hardware below recommended specification"}
            </h2>
            <p className="text-xs text-stone-600 leading-relaxed">{perf.headline}</p>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-3xl font-bold font-mono tracking-tight text-[#171614]">
              {perf.score}
              <span className="text-base text-stone-600 font-semibold">/100</span>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-stone-500 mt-0.5">
              Readiness Score
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="h-2 w-full rounded-sm bg-[#E5DEC9] overflow-hidden">
            <div
              className={`h-full rounded-sm ${st.bar} transition-all duration-700`}
              style={{ width: `${Math.max(6, perf.score)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-stone-500">
            <span>Limited</span>
            <span className="hidden sm:inline">CPU Only</span>
            <span>Decent</span>
            <span className="text-[#171614] font-semibold">Fast Studio GPU</span>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white">
        <div className="lg:col-span-7 space-y-3.5">
          <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500">
            Compatibility Breakdown
          </div>
          {perf.checks.map((c) => (
            <div key={c.id} className="space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[#171614]">
                  {c.status === "great" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  ) : c.status === "ok" ? (
                    <Zap className="w-3.5 h-3.5 text-[#A87C2D] shrink-0" />
                  ) : c.status === "warn" ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  )}
                  {c.label}
                </span>
                <span className="text-[11px] font-mono text-stone-500 sm:text-right break-words">
                  {c.detail}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-sm bg-[#EFEAE0] overflow-hidden">
                <div
                  className={`h-full rounded-sm ${checkBarClass(c.status)}`}
                  style={{ width: `${Math.max(8, c.percent)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-[#F3EFE7] border border-[#E3DDD2] p-4 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-600">
                Estimated Render Times
              </div>
              <span className="px-2 py-0.5 rounded bg-white border border-[#DCD5C8] text-[10px] font-mono font-semibold text-[#171614]">
                Local
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-600 min-w-0">
              <span>Running on</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#171614] text-[#FAF8F4] font-semibold max-w-full min-w-0">
                <Cpu className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="break-words min-w-0">{perf.acceleratorName}</span>
              </span>
            </div>
          </div>

          <div className="divide-y divide-[#E3DDD2]">
            <EtaRow label="15s Short Hook / Reel" time={formatEtaDuration(perf.estimates.reel15sSec)} />
            <EtaRow label="45s Full Story Reel" time={formatEtaDuration(perf.estimates.reel45sSec)} />
            <EtaRow label="3-min YouTube Video" time={formatEtaDuration(perf.estimates.video3mSec)} />
            <EtaRow label="Sound Polish Re-Apply" time="Under 0.5s" accent />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="px-2 py-0.5 rounded bg-white border border-[#E3DDD2] text-[10px] font-mono text-stone-600">
              RAM {perf.ramFreeGb}/{perf.ramTotalGb} GB free
            </span>
            <span className="px-2 py-0.5 rounded bg-white border border-[#E3DDD2] text-[10px] font-mono text-stone-600">
              {perf.cpuCores} CPU threads
            </span>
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
  <div className="flex items-center justify-between gap-2 py-2 text-xs">
    <span className="text-stone-700 min-w-0">{label}</span>
    <span
      className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold shrink-0 whitespace-nowrap ${
        accent
          ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
          : "bg-white border border-[#E3DDD2] text-[#171614]"
      }`}
    >
      {time}
    </span>
  </div>
);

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
          ? i < 16
            ? "#C84B31"
            : "rgba(23,22,20,0.22)"
          : "rgba(23,22,20,0.16)";
        return <rect key={i} x={i * 5} y={y} width={2.2} height={bh} rx={1} fill={fill} />;
      })}
    </svg>
  );
};
