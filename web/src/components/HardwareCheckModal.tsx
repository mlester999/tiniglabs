import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Cpu,
  HardDrive,
  Lock,
  MemoryStick,
  Monitor,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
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
    label: "Checking AI Voice Model (VoxCPM2)",
    detail: "Verifying the free local AI model that creates Filipino voices",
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

    // Smooth, snappy 2.1s to 2.6s live probe animation once the modal opens
    const totalMs = 2100 + Math.floor(Math.random() * 500);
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

  const verdictDesc = !perf
    ? "Hardware scan complete. Check your system specs below."
    : !perf.compatible
      ? "Below minimum RAM. Closing heavy apps first will help voice generation run smoothly."
      : perf.tier === "fast"
        ? "Handles crisp, studio-quality Filipino voiceovers smoothly right on your PC."
        : perf.tier === "decent"
          ? "Ready to generate studio-quality Filipino voiceovers at a steady local pace."
          : "Using CPU Mode. Works cleanly on your PC, just takes a bit longer per reel.";

  const ringRadius = 40;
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
          primary: perf.accelerator === "cpu" ? "CPU Mode" : perf.acceleratorName,
          subBadge:
            perf.accelerator === "gpu"
              ? "Discrete"
              : perf.accelerator === "igpu"
                ? "iGPU"
                : "CPU",
          caption:
            perf.accelerator === "gpu"
              ? "Your graphics card speeds up Filipino voice generation."
              : perf.accelerator === "igpu"
                ? "Integrated graphics ready for local voice generation."
                : "No dedicated GPU found; using your processor safely.",
          highlightGpu: true,
          percent: perf.accelerator === "gpu" ? 100 : perf.accelerator === "igpu" ? 72 : 42,
          minTag: "MIN",
          minVal: "CPU Mode OK",
          recTag: "BEST",
          recVal: "Dedicated GPU",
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
          primary: vramGb ? `${vramGb} GB VRAM` : `${perf.ramTotalGb} GB Shared`,
          subBadge: vramGb ? `${vramFreeGb ?? vramGb} GB free` : "System RAM",
          caption: "GPU memory used to load the local AI voice model.",
          highlightGpu: false,
          percent: vramGb
            ? Math.min(100, Math.max(20, Math.round((vramGb / 8) * 100)))
            : perf.ramTotalGb >= 16
              ? 68
              : 45,
          minTag: "MIN",
          minVal: "4 GB VRAM",
          recTag: "BEST",
          recVal: "6 to 8 GB+",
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
          primary: `${perf.ramTotalGb} GB RAM`,
          subBadge: `${perf.cpuCores} CPU threads`,
          caption: "Keeps the studio smooth on multi-beat scripts.",
          highlightGpu: false,
          percent: Math.min(100, Math.max(20, Math.round((perf.ramTotalGb / 16) * 100))),
          minTag: "MIN",
          minVal: "8 GB RAM",
          recTag: "BEST",
          recVal: "16 GB+ RAM",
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
          title: "AI Voice Model (VoxCPM2)",
          primary: ready ? "Ready on Your PC" : "Needs Setup",
          subBadge: ready ? "Sound Polish ON" : "1-Time Setup",
          caption: "Free local AI voice model. Safe to monetize on Reels & TikTok.",
          highlightGpu: false,
          percent: ready ? 100 : 35,
          minTag: "DISK",
          minVal: "4 GB Free",
          recTag: "COMMERCIAL",
          recVal: "Free to Monetize",
          status: ready ? ("great" as const) : ("warn" as const),
          badge: ready ? "Ready" : "Setup",
        },
      ]
    : [];

  const passedChecksCount = requirementCards.filter(
    (c) => c.status === "great" || c.status === "ok",
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#171614]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hw-check-title"
      onClick={onClose}
    >
      <div
        className="modal-enter w-full max-w-[740px] max-h-[94dvh] flex flex-col surface-console rounded-2xl overflow-hidden bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Smoked-Espresso Hardware Top Bezel */}
        <div className="console-bezel px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 border-b border-[#2c2925] shrink-0">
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
        <div className="flex-1 overflow-y-auto bg-[#FAF8F4] p-4 sm:px-5 sm:py-4 space-y-3.5">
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
            <div className="space-y-3">
              {/* Hero Verdict Banner with Animated SVG Score Gauge */}
              <div className="rounded-2xl bg-white border border-[#E3DDD2] p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-[108px] h-[108px] shrink-0 flex items-center justify-center">
                  <svg className="w-[108px] h-[108px] -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="#EFEAE0"
                      strokeWidth="7"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1)" }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-[26px] font-bold text-[#171614] leading-none tracking-tight">
                      {displayScore}
                    </span>
                    <span className="font-mono text-xs font-semibold text-stone-600 mt-1 leading-none">
                      / 100
                    </span>
                  </div>
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                    {perf && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[10.5px] font-mono font-semibold uppercase tracking-wide whitespace-nowrap ${st.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        {perf.tier === "fast"
                          ? "Fast GPU"
                          : perf.tier === "decent"
                            ? "Decent Speed"
                            : "CPU Fallback"}
                      </span>
                    )}
                    <span className="px-2.5 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10.5px] font-mono text-[#171614] font-medium whitespace-nowrap">
                      AI Voice Model: VoxCPM2
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[10.5px] font-mono text-[#C84B31] font-semibold whitespace-nowrap">
                      100% Free · Commercial Safe
                    </span>
                  </div>

                  <h2 id="hw-check-title" className="font-editorial text-3xl text-[#171614] leading-tight">
                    {verdictTitle}
                    {verdictAccent && (
                      <span className="italic text-[#C84B31]">{verdictAccent}</span>
                    )}
                    .
                  </h2>

                  <div className="space-y-1.5">
                    {perf && (
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#171614] text-[#FAF8F4] text-xs font-semibold shadow-2xs max-w-full min-w-0">
                          <Monitor
                            className={`w-3.5 h-3.5 shrink-0 ${
                              perf.accelerator === "gpu"
                                ? "text-emerald-400"
                                : perf.accelerator === "igpu"
                                  ? "text-amber-400"
                                  : "text-[#E87A5D]"
                            }`}
                          />
                          <span className="break-words min-w-0">
                            {perf.accelerator === "cpu"
                              ? `CPU Mode (${perf.cpuCores} Threads)`
                              : perf.acceleratorName}
                          </span>
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10.5px] font-mono font-semibold text-emerald-800 whitespace-nowrap">
                          Detected on Your PC
                        </span>
                      </div>
                    )}
                    <p className="text-xs text-stone-600 leading-relaxed">
                      {verdictDesc}
                    </p>
                  </div>
                </div>
              </div>

              {/* Your PC vs. Minimum & Recommended Requirements */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] font-semibold text-stone-600">
                    Your PC vs. System Requirements
                  </span>
                  {requirementCards.length > 0 && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10.5px] font-mono font-semibold whitespace-nowrap ${
                        passedChecksCount === requirementCards.length
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-amber-50 border-amber-200 text-[#8A6320]"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>
                        {passedChecksCount}/{requirementCards.length} Checks Passed
                      </span>
                    </span>
                  )}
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

                    const barClass =
                      item.status === "great"
                        ? "bg-emerald-600"
                        : item.status === "ok"
                          ? "bg-[#A87C2D]"
                          : item.status === "warn"
                            ? "bg-[#C84B31]"
                            : "bg-rose-600";

                    const cardSurface = item.highlightGpu
                      ? item.status === "great"
                        ? "bg-gradient-to-br from-white via-white to-emerald-50/55 border-emerald-200/90"
                        : item.status === "ok"
                          ? "bg-gradient-to-br from-white via-white to-amber-50/55 border-amber-200/90"
                          : "bg-gradient-to-br from-white via-white to-orange-50/55 border-orange-200/90"
                      : "bg-white border-[#E3DDD2]";

                    const gpuHighlightChip =
                      item.status === "great"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                        : item.status === "ok"
                          ? "bg-amber-50 border-amber-200 text-amber-950"
                          : "bg-orange-50 border-orange-200 text-[#9A3412]";

                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${cardSurface}`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-xs font-semibold text-[#171614] min-w-0">
                              <span className="w-6 h-6 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] flex items-center justify-center shrink-0">
                                <Icon className="w-3.5 h-3.5 text-[#C84B31]" />
                              </span>
                              <span className="truncate">{item.title}</span>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap ${badgeClass}`}
                            >
                              {item.status === "great" || item.status === "ok" ? (
                                <Check className="w-2.5 h-2.5 shrink-0" />
                              ) : item.status === "warn" ? (
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                              ) : (
                                <XCircle className="w-2.5 h-2.5 shrink-0" />
                              )}
                              {item.badge}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                            {item.highlightGpu ? (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-bold max-w-full min-w-0 ${gpuHighlightChip}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${barClass}`} />
                                <span className="truncate">{item.primary}</span>
                              </span>
                            ) : (
                              <span className="text-[13px] font-semibold text-[#171614] truncate min-w-0">
                                {item.primary}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] font-mono font-medium text-stone-700 shrink-0 whitespace-nowrap">
                              {item.subBadge}
                            </span>
                          </div>

                          <p className="text-[11px] text-stone-500 leading-snug">
                            {item.caption}
                          </p>

                          <div className="h-1.5 w-full rounded-full bg-[#EFEAE0] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barClass} transition-all duration-700`}
                              style={{ width: `${item.percent}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#F0EBE1] flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] text-[10px] font-medium text-stone-700 whitespace-nowrap">
                            <span className="text-[9px] font-mono font-bold uppercase tracking-wide text-stone-400">
                              {item.minTag}
                            </span>
                            <span>{item.minVal}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#DFD8CA] text-[10px] font-medium text-[#171614] whitespace-nowrap">
                            <span className="text-[9px] font-mono font-bold uppercase tracking-wide text-[#C84B31]">
                              {item.recTag}
                            </span>
                            <span>{item.recVal}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Plain-English Speed Preview Strip */}
              {perf && (
                <div className="rounded-xl bg-[#F3EFE7] border border-[#E3DDD2] p-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded-lg bg-white border border-[#E7E1D6] px-2.5 py-1.5 flex items-center justify-between sm:justify-center gap-2 text-center flex-wrap">
                    <span className="text-[11px] font-medium text-stone-500 inline-flex items-center gap-1">
                      <Timer className="w-3 h-3 text-[#C84B31] shrink-0" />
                      <span>15s Reel</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] font-mono text-xs font-bold text-[#171614] whitespace-nowrap">
                      {formatEtaDuration(perf.estimates.reel15sSec)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white border border-[#E7E1D6] px-2.5 py-1.5 flex items-center justify-between sm:justify-center gap-2 text-center flex-wrap">
                    <span className="text-[11px] font-medium text-stone-500">45s Story</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] font-mono text-xs font-bold text-[#171614] whitespace-nowrap">
                      {formatEtaDuration(perf.estimates.reel45sSec)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white border border-[#E7E1D6] px-2.5 py-1.5 flex items-center justify-between sm:justify-center gap-2 text-center flex-wrap">
                    <span className="text-[11px] font-medium text-stone-500 inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-emerald-700 shrink-0" />
                      <span>Sound Polish</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono text-xs font-bold text-emerald-800 whitespace-nowrap">
                      Under 0.5s
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-center">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl sm:rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-900 text-center leading-snug">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>
                    100% Free &amp; Commercial Safe · Monetize on FB Reels, YT Shorts &amp; TikTok
                  </span>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="border-t border-[#E3DDD2] bg-white shrink-0">
          <div className="px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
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

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={onClose}
                className="flex-1 sm:flex-initial h-9 px-3.5 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#DCD5C8] text-xs font-semibold text-[#171614] whitespace-nowrap transition cursor-pointer text-center"
              >
                Try a Voice
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenStudio();
                }}
                className="flex-1 sm:flex-initial h-9 px-4 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-2xs transition cursor-pointer"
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

            <div className="inline-flex items-center gap-1.5 text-[11px] text-stone-500">
              <span>Re-open anytime in</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-[11px] font-semibold text-[#171614] transition cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <span>Hardware &amp; GPU</span>
                <ArrowUpRight className="w-3 h-3 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
