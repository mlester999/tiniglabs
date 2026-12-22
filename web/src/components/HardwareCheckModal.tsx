import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  HardDrive,
  Lock,
  MemoryStick,
  Monitor,
  RefreshCw,
  Settings,
  Timer,
  XCircle,
  Zap,
} from "lucide-react";
import { api } from "../api";
import { formatEtaDuration, tierStyle } from "./HardwareMeter";
import type { HardwareHealth } from "../types";

interface Props {
  open: boolean;
  health: HardwareHealth | null;
  dontShowAgain: boolean;
  onToggleDontShowAgain: (next: boolean) => void;
  onScanStateChange?: (scanning: boolean) => void;
  onRefreshHealth: (h: HardwareHealth) => void;
  onClose: () => void;
  onOpenStudio: () => void;
  onOpenSettings: () => void;
}

type ProbePhase = "scanning" | "complete";

const PROBE_STEPS = [
  {
    id: "gpu",
    label: "Detecting Graphics Card (GPU)",
    detail: "Checking Vulkan, CUDA, and integrated adapters",
    icon: Monitor,
  },
  {
    id: "vram",
    label: "Measuring Video Memory (VRAM)",
    detail: "Checking total and available video memory",
    icon: Zap,
  },
  {
    id: "ram",
    label: "Checking System RAM & CPU",
    detail: "Measuring memory capacity and CPU threads",
    icon: MemoryStick,
  },
  {
    id: "engine",
    label: "Verifying Open-Source VoxCPM2 Engine",
    detail: "Checking local voice weights and Sound Polish",
    icon: HardDrive,
  },
];

export const HardwareCheckModal: React.FC<Props> = ({
  open,
  health,
  dontShowAgain,
  onToggleDontShowAgain,
  onScanStateChange,
  onRefreshHealth,
  onClose,
  onOpenStudio,
  onOpenSettings,
}) => {
  const [phase, setPhase] = useState<ProbePhase>("scanning");
  const [activeProbe, setActiveProbe] = useState(0);
  const [scanPercent, setScanPercent] = useState(0);
  const [displayScore, setDisplayScore] = useState(0);
  const [scanId, setScanId] = useState(0);
  const [localHealth, setLocalHealth] = useState<HardwareHealth | null>(health);

  useEffect(() => {
    if (health) setLocalHealth(health);
  }, [health]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let rafId = 0;

    setPhase("scanning");
    setActiveProbe(0);
    setScanPercent(0);
    setDisplayScore(0);
    onScanStateChange?.(true);

    // Fetch real local hardware health from backend immediately
    api
      .getHealth()
      .then((res) => {
        if (!cancelled) {
          setLocalHealth(res.health);
          onRefreshHealth(res.health);
        }
      })
      .catch(() => {});

    // Randomize live hardware check duration between 5.2s and 9.5s (5-10s range)
    const totalMs = 5200 + Math.floor(Math.random() * 4300);
    const w1 = 0.22 + Math.random() * 0.08; // ~22-30%
    const w2 = w1 + 0.22 + Math.random() * 0.08; // ~46-60%
    const w3 = w2 + 0.2 + Math.random() * 0.08; // ~70-84%
    const startTime = performance.now();
    let lastPct = -1;
    let lastProbe = -1;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / totalMs);

      // Gentle smooth progression so it feels like a real multi-stage hardware probe
      const smooth = ratio < 1 ? Math.min(99, Math.round(ratio * 100)) : 100;
      if (smooth !== lastPct) {
        lastPct = smooth;
        setScanPercent(smooth);
      }

      const nextProbe =
        ratio < w1 ? 0 : ratio < w2 ? 1 : ratio < w3 ? 2 : ratio < 1 ? 3 : 4;
      if (nextProbe !== lastProbe) {
        lastProbe = nextProbe;
        setActiveProbe(nextProbe);
      }

      if (ratio >= 1) {
        setPhase("complete");
        onScanStateChange?.(false);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [open, scanId]);

  // Smoothly animate numeric score readout once scan completes
  const targetScore = localHealth?.performance?.score ?? 0;
  useEffect(() => {
    if (!open || phase !== "complete") return;
    let raf = 0;
    const start = performance.now();
    const duration = 620;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(eased * targetScore));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, phase, targetScore]);

  if (!open) return null;

  const perf = localHealth?.performance;
  const ready = localHealth?.ready ?? false;
  const st = tierStyle(perf?.tier ?? "fast");

  const vramGb = perf?.vramTotalMb ? Number((perf.vramTotalMb / 1024).toFixed(1)) : null;
  const vramFreeGb = perf?.vramFreeMb ? Number((perf.vramFreeMb / 1024).toFixed(1)) : null;

  const verdictTitle = !perf
    ? "Analyzing your computer"
    : !perf.compatible
      ? "Below minimum requirements"
      : perf.tier === "fast"
        ? "Great news: your PC is "
        : perf.tier === "decent"
          ? "Your PC is "
          : "Compatible in ";

  const verdictAccent = !perf
    ? ""
    : !perf.compatible
      ? ""
      : perf.tier === "fast"
        ? "Studio-Fast"
        : perf.tier === "decent"
          ? "Ready to Create"
          : "CPU Mode";

  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    phase === "complete" && perf
      ? ringCircumference * (1 - Math.max(0.06, displayScore / 100))
      : ringCircumference * 0.72;

  const ringStroke =
    !perf || phase === "scanning"
      ? "#C84B31"
      : perf.tier === "fast"
        ? "#047857"
        : perf.tier === "decent"
          ? "#A87C2D"
          : "#C84B31";

  const requirementCards = perf
    ? [
        {
          id: "gpu",
          icon: Monitor,
          title: "Graphics Card (GPU)",
          yours:
            perf.accelerator === "cpu"
              ? "Using CPU Mode"
              : perf.acceleratorName,
          minReq: "Optional (CPU works too)",
          recReq: "Dedicated GPU (Vulkan / CUDA / Apple)",
          status:
            perf.accelerator === "gpu"
              ? ("great" as const)
              : perf.accelerator === "igpu"
                ? ("ok" as const)
                : ("warn" as const),
          badge:
            perf.accelerator === "gpu"
              ? "Fast GPU"
              : perf.accelerator === "igpu"
                ? "iGPU OK"
                : "CPU Mode",
        },
        {
          id: "vram",
          icon: Zap,
          title: "Video Memory (VRAM)",
          yours: vramGb
            ? `${vramGb} GB total (${vramFreeGb ?? vramGb} GB free)`
            : `Uses System RAM (${perf.ramTotalGb} GB)`,
          minReq: "Min 4 GB VRAM",
          recReq: "Best 6 to 8 GB+ VRAM",
          status: vramGb
            ? vramGb >= 6
              ? ("great" as const)
              : vramGb >= 4
                ? ("ok" as const)
                : ("warn" as const)
            : perf.ramTotalGb >= 16
              ? ("ok" as const)
              : ("warn" as const),
          badge: vramGb ? (vramGb >= 6 ? "Passes" : vramGb >= 4 ? "Minimum" : "Low") : "Shared",
        },
        {
          id: "ram",
          icon: MemoryStick,
          title: "System RAM & CPU",
          yours: `${perf.ramTotalGb} GB RAM · ${perf.cpuCores} threads`,
          minReq: "Min 8 GB RAM",
          recReq: "Best 16 GB+ RAM",
          status:
            perf.ramTotalGb >= 16
              ? ("great" as const)
              : perf.ramTotalGb >= 8
                ? ("ok" as const)
                : ("fail" as const),
          badge: perf.ramTotalGb >= 16 ? "Passes" : perf.ramTotalGb >= 8 ? "Minimum" : "Low",
        },
        {
          id: "engine",
          icon: HardDrive,
          title: "Open-Source VoxCPM2",
          yours: ready ? "Installed & ready locally" : "Needs one-time setup",
          minReq: "2.5 GB free disk space",
          recReq: "VoxCPM2 + Sound Polish",
          status: ready ? ("great" as const) : ("warn" as const),
          badge: ready ? "Ready" : "Setup",
        },
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#171614]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hw-check-title"
      onClick={onClose}
    >
      <div
        className="modal-enter w-full max-w-2xl max-h-[92dvh] flex flex-col surface-console rounded-2xl overflow-hidden bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Smoked-Espresso Hardware Top Bezel */}
        <div className="console-bezel px-4 sm:px-5 py-3 flex items-center justify-between gap-3 border-b border-[#2c2925] shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span
              className={`w-2 h-2 rounded-full ${
                phase === "scanning" ? "bg-[#C84B31] tally-live" : "bg-emerald-400"
              }`}
            />
            <span className="uppercase tracking-[0.12em] text-[#FAF8F4] font-semibold">
              Local PC Compatibility Check
            </span>
          </div>

          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            Skip
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto bg-[#FAF8F4] p-4 sm:p-6 space-y-5">
          {phase === "scanning" ? (
            /* ANIMATED LIVE SCAN VIEW */
            <div className="py-3 space-y-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <span className="absolute inset-0 rounded-2xl border-2 border-[#C84B31]/40 radar-ring" />
                  <div className="relative w-16 h-16 rounded-2xl bg-[#171614] text-[#FAF8F4] flex items-center justify-center shadow-md">
                    <Cpu className="w-7 h-7 text-[#C84B31]" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h2 id="hw-check-title" className="font-editorial text-3xl text-[#171614]">
                    Checking your GPU &amp; system speed
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto">
                    TinigLabs runs 100% locally on your own hardware. Inspecting your graphics
                    card, video memory, and RAM now...
                  </p>
                </div>
              </div>

              {/* Animated Probe Checklist */}
              <div className="space-y-2 max-w-lg mx-auto">
                {PROBE_STEPS.map((p, idx) => {
                  const Icon = p.icon;
                  const done = idx < activeProbe;
                  const current = idx === activeProbe;
                  return (
                    <div
                      key={p.id}
                      className={`relative overflow-hidden rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all ${
                        done
                          ? "bg-white border-emerald-200"
                          : current
                            ? "bg-white border-[#C84B31] shadow-2xs"
                            : "bg-white/60 border-[#E3DDD2] opacity-60"
                      }`}
                    >
                      {current && (
                        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#C84B31]/12 to-transparent scan-beam" />
                      )}
                      <div className="flex items-center gap-2.5 min-w-0 relative z-10">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            done
                              ? "text-emerald-700"
                              : current
                                ? "text-[#C84B31]"
                                : "text-stone-400"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#171614] truncate">
                            {p.label}
                          </div>
                          {current && (
                            <div className="text-[10.5px] text-stone-500 truncate mt-0.5">
                              {p.detail}...
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="relative z-10 shrink-0">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 check-pop" />
                        ) : current ? (
                          <span className="text-[10px] font-mono font-semibold text-[#C84B31]">
                            Scanning...
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-stone-400">Queued</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Overall Progress Bar */}
              <div className="max-w-lg mx-auto space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-stone-500">
                  <span>Analyzing local hardware...</span>
                  <span className="font-semibold text-[#171614]">{scanPercent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#E5DEC9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#C84B31] transition-[width] duration-150"
                    style={{ width: `${Math.max(3, scanPercent)}%` }}
                  />
                </div>
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500 pt-0.5">
                  <Lock className="w-3 h-3 text-stone-400" />
                  <span>100% private local check. No permissions or cloud upload needed.</span>
                </div>
              </div>
            </div>
          ) : (
            /* COMPLETED VERDICT + REQUIREMENTS COMPARISON VIEW */
            <div className="space-y-4">
              {/* Hero Verdict Banner with Animated SVG Score Gauge */}
              <div className="rounded-2xl bg-white border border-[#E3DDD2] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
                    <circle
                      cx="42"
                      cy="42"
                      r={ringRadius}
                      fill="none"
                      stroke="#EFEAE0"
                      strokeWidth="6"
                    />
                    <circle
                      cx="42"
                      cy="42"
                      r={ringRadius}
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1)" }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-xl font-bold text-[#171614] leading-none">
                      {displayScore}
                    </span>
                    <span className="font-mono text-[9.5px] text-stone-400 mt-0.5">/ 100</span>
                  </div>
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                    {perf && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold uppercase tracking-wide ${st.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        {perf.tier === "fast"
                          ? "Fast GPU"
                          : perf.tier === "decent"
                            ? "Decent Speed"
                            : "CPU Fallback"}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] font-mono text-stone-700 font-medium">
                      VoxCPM2 · 100% Free
                    </span>
                  </div>

                  <h2 id="hw-check-title" className="font-editorial text-3xl text-[#171614] leading-tight">
                    {verdictTitle}
                    {verdictAccent && (
                      <span className="italic text-[#C84B31]">{verdictAccent}</span>
                    )}
                    .
                  </h2>

                  <p className="text-xs text-stone-600 leading-relaxed">
                    {perf
                      ? perf.headline
                      : "Hardware scan complete. Check your system specs below."}
                  </p>
                </div>
              </div>

              {/* Your PC vs. Minimum & Recommended Requirements */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] font-semibold text-stone-600">
                    Your PC vs. System Requirements
                  </span>
                  <span className="text-[11px] text-stone-500">
                    Minimum vs. Recommended
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {requirementCards.map((item) => {
                    const Icon = item.icon;
                    const badgeClass =
                      item.status === "great"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : item.status === "ok"
                          ? "bg-amber-50 border-amber-200 text-[#8A6320]"
                          : item.status === "warn"
                            ? "bg-orange-50 border-orange-200 text-[#C84B31]"
                            : "bg-rose-50 border-rose-200 text-rose-700";

                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-white border border-[#E3DDD2] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#171614]">
                            <Icon className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                            <span>{item.title}</span>
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 ${badgeClass}`}
                          >
                            {item.status === "great" || item.status === "ok" ? (
                              <Check className="w-2.5 h-2.5" />
                            ) : item.status === "warn" ? (
                              <AlertTriangle className="w-2.5 h-2.5" />
                            ) : (
                              <XCircle className="w-2.5 h-2.5" />
                            )}
                            {item.badge}
                          </span>
                        </div>

                        <div className="text-xs font-medium text-[#171614] leading-snug">
                          {item.yours}
                        </div>

                        <div className="pt-1.5 border-t border-[#F0EBE1] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-stone-500">
                          <span>{item.minReq}</span>
                          <span className="text-stone-300">·</span>
                          <span>{item.recReq}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Plain-English Speed Preview Strip */}
              {perf && (
                <div className="rounded-xl bg-[#F3EFE7] border border-[#E3DDD2] p-3.5 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-[10px] text-stone-500 flex items-center justify-center gap-1">
                      <Timer className="w-3 h-3 text-[#C84B31]" />
                      <span>15s Reel</span>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#171614] mt-0.5">
                      {formatEtaDuration(perf.estimates.reel15sSec)}
                    </div>
                  </div>
                  <div className="border-x border-[#E3DDD2]">
                    <div className="text-[10px] text-stone-500">45s Story</div>
                    <div className="font-mono text-sm font-bold text-[#171614] mt-0.5">
                      {formatEtaDuration(perf.estimates.reel45sSec)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-stone-500">Sound Polish</div>
                    <div className="font-mono text-sm font-bold text-emerald-800 mt-0.5">
                      Under 0.5s
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
                <Lock className="w-3 h-3 text-stone-400" />
                <span>
                  100% private. Everything runs on your own machine with zero subscriptions.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="border-t border-[#E3DDD2] bg-white shrink-0">
          <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setScanId((n) => n + 1)}
                disabled={phase === "scanning"}
                className="h-9 px-3 rounded-lg border border-[#DCD5C8] hover:bg-[#F3EFE7] disabled:opacity-40 text-xs font-medium text-stone-700 inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${phase === "scanning" ? "animate-spin" : ""}`}
                />
                <span>Re-scan</span>
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="h-9 px-3 rounded-lg border border-[#DCD5C8] hover:bg-[#F3EFE7] text-xs font-medium text-stone-700 inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 shrink-0 text-stone-500" />
                <span className="hidden sm:inline">Switch GPU / CPU</span>
                <span className="sm:hidden">Settings</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="h-9 px-3.5 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#DCD5C8] text-xs font-semibold text-[#171614] whitespace-nowrap transition cursor-pointer"
              >
                Try a Voice
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenStudio();
                }}
                className="h-9 px-4 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs transition cursor-pointer"
              >
                <span>Open Studio</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Startup Preference Strip */}
          <div className="px-4 sm:px-5 py-2.5 border-t border-[#F0EBE1] bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="hw-dont-show-again"
              className="inline-flex items-center gap-2.5 cursor-pointer select-none group"
            >
              <span className="relative inline-flex items-center justify-center shrink-0">
                <input
                  id="hw-dont-show-again"
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => onToggleDontShowAgain(e.target.checked)}
                  className="peer sr-only"
                />
                <span className="w-4 h-4 rounded-[5px] border border-[#CBC2B2] bg-white peer-checked:bg-[#C84B31] peer-checked:border-[#C84B31] peer-focus-visible:ring-2 peer-focus-visible:ring-[#C84B31]/40 group-hover:border-[#171614] peer-checked:group-hover:border-[#B23F27] transition flex items-center justify-center">
                  {dontShowAgain && <Check className="w-3 h-3 text-white stroke-[3]" />}
                </span>
              </span>
              <span className="text-xs font-medium text-stone-700 group-hover:text-[#171614] transition">
                Don&apos;t show this again on startup
              </span>
            </label>

            <span className="text-[11px] text-stone-500">
              Re-open anytime via <strong className="font-medium text-stone-700">Check My PC</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
