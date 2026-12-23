import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  Square,
  Terminal,
} from "lucide-react";
import { api } from "../api";
import type { AppConfig, HardwareHealth, SetupProgressEvent } from "../types";

interface Props {
  health: HardwareHealth | null;
  variant?: "banner" | "panel";
  onSetupComplete?: (next: { health: HardwareHealth; config: AppConfig }) => void;
  onOpenSettings?: () => void;
}

const STAGES = [
  { step: 1, label: "Voice Engine" },
  { step: 2, label: "VoxCPM2 Model" },
  { step: 3, label: "Audio Codec" },
  { step: 4, label: "GPU Setup" },
];

export const SetupDownloaderCard: React.FC<Props> = ({
  health,
  variant = "banner",
  onSetupComplete,
  onOpenSettings,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [event, setEvent] = useState<SetupProgressEvent | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);
  const jobIdRef = useRef<string | null>(null);

  const attachStream = (jobId: string) => {
    jobIdRef.current = jobId;
    unsubRef.current?.();
    unsubRef.current = api.subscribeSetup(jobId, (ev) => {
      setEvent(ev);
      if (ev.stage === "completed") {
        setDownloading(false);
        jobIdRef.current = null;
        if (ev.health && ev.config) {
          onSetupComplete?.({ health: ev.health, config: ev.config });
        } else {
          api
            .getHealth()
            .then((hc) => onSetupComplete?.(hc))
            .catch(() => {});
        }
      } else if (ev.stage === "failed" || ev.stage === "cancelled") {
        setDownloading(false);
        jobIdRef.current = null;
        if (ev.stage === "failed" && ev.error) setErr(ev.error);
      }
    });
  };

  useEffect(() => {
    let active = true;
    api
      .getSetupStatus()
      .then((st) => {
        if (!active) return;
        if (st.active && st.jobId) {
          setDownloading(true);
          if (st.event) setEvent(st.event);
          attachStream(st.jobId);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      unsubRef.current?.();
    };
  }, []);

  const handleStart = async (force = false) => {
    setErr(null);
    setDownloading(true);
    try {
      const res = await api.startSetup(force);
      setEvent(res.event);
      attachStream(res.jobId);
    } catch (e: unknown) {
      setDownloading(false);
      setErr(e instanceof Error ? e.message : "Failed to start download.");
    }
  };

  const handleCancel = async () => {
    if (!jobIdRef.current) return;
    try {
      await api.cancelSetup(jobIdRef.current);
    } catch {
      // ignore
    }
  };

  const copyCli = () => {
    navigator.clipboard.writeText("node bin/tiniglabs.js setup").catch(() => {});
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 1800);
  };

  const missingEngine = Boolean(health && !health.llamaTts.found);
  const missingModels = Boolean(health && (!health.model.found || !health.mmproj.found));
  const missingFfmpeg = Boolean(health && !health.ffmpeg.found);
  const allInstalled = Boolean(health && health.llamaTts.found && health.model.found && health.mmproj.found);

  if (variant === "banner" && health?.ready && !downloading) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${
        variant === "panel"
          ? "surface-card"
          : "bg-amber-50/95 border-amber-300/90 shadow-2xs"
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {allInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono text-[10.5px] font-semibold text-emerald-800">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>Engine &amp; Models Installed (3.6 GB)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#171614] text-[#FAF8F4] font-mono text-[10px] font-semibold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>One-Time Local Setup</span>
              </span>
            )}

            {missingEngine && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10.5px] font-mono font-medium text-[#8A6320]">
                Missing: Voice Engine
              </span>
            )}
            {missingModels && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10.5px] font-mono font-medium text-[#8A6320]">
                Missing: VoxCPM2 Model (3.6 GB)
              </span>
            )}
            {missingFfmpeg && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10.5px] font-mono font-medium text-[#8A6320]">
                Missing: FFmpeg
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {variant === "panel" && <HardDrive className="w-4 h-4 text-[#C84B31] shrink-0" />}
            <h2 className="text-sm font-semibold text-[#171614]">
              {allInstalled
                ? "1-Click Engine & Model Installer"
                : "Download Free Filipino Voice Engine & Model (3.6 GB)"}
            </h2>
          </div>

          <p className="text-xs text-stone-600 leading-relaxed max-w-2xl">
            {allInstalled
              ? "Official Apache-2.0 llama.cpp + VoxCPM2-GGUF weights are installed locally on your PC. You can verify or repair missing files anytime in one click."
              : "No terminal needed. Click below to download official Apache-2.0 llama.cpp and VoxCPM2 weights straight into your local TinigLabs folder (one-time 3.6 GB download)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {downloading ? (
            <button
              type="button"
              onClick={handleCancel}
              className="btn-press h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Cancel Download</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleStart(false)}
                className={`btn-press min-h-[36px] px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-2xs max-w-full ${
                  allInstalled
                    ? "bg-[#F3EFE7] hover:bg-[#171614] text-[#171614] hover:text-white border border-[#DCD5C8]"
                    : "bg-[#C84B31] hover:bg-[#B23F27] text-white"
                }`}
              >
                {allInstalled ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>Verify / Repair Files</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden min-[360px]:inline">Download Engine &amp; Model (3.6 GB)</span>
                    <span className="min-[360px]:hidden">Download Engine (3.6 GB)</span>
                  </>
                )}
              </button>

              {variant === "banner" && (
                <button
                  type="button"
                  onClick={copyCli}
                  className="btn-press h-9 px-3 rounded-lg bg-white hover:bg-[#F3EFE7] border border-amber-300 text-xs font-mono text-[#171614] inline-flex items-center gap-1.5 transition cursor-pointer"
                  title="Copy terminal setup command"
                >
                  <Terminal className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                  <span className="hidden sm:inline">CLI</span>
                  {copiedCmd ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  )}
                </button>
              )}

              {variant === "banner" && onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="btn-press h-9 px-3 rounded-lg bg-white hover:bg-[#F3EFE7] border border-amber-300 text-xs font-semibold text-[#171614] inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <span>Settings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Live SSE Download Progress Panel */}
      {(downloading || (event && event.stage === "completed")) && event && (
        <div className="rounded-xl bg-white border border-[#E3DDD2] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {downloading ? (
                <Loader2 className="w-4 h-4 text-[#C84B31] animate-spin shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              )}
              <span className="text-xs font-semibold text-[#171614] truncate">
                {event.message}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {event.downloadedMb !== undefined && (
                <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] text-[10.5px] font-mono text-stone-700">
                  {event.downloadedMb.toFixed(1)}
                  {event.totalMb ? ` / ${event.totalMb.toFixed(0)} MB` : " MB"}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-[#171614] text-[#FAF8F4] text-[10.5px] font-mono font-bold">
                {event.percent}%
              </span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-[#EFEAE0] overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                event.stage === "completed" ? "bg-emerald-600" : "bg-[#C84B31]"
              }`}
              style={{ width: `${Math.max(3, event.percent)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {STAGES.map((st) => {
              const done = event.stage === "completed" || event.stepIndex > st.step;
              const current = downloading && event.stepIndex === st.step;
              return (
                <div
                  key={st.step}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 ${
                    done
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold"
                      : current
                        ? "bg-[#C84B31]/10 border-[#C84B31]/30 text-[#C84B31] font-semibold"
                        : "bg-[#FAF8F4] border-[#E7E1D6] text-stone-400"
                  }`}
                >
                  <span className="font-mono text-[10px]">0{st.step}</span>
                  <span className="truncate">{st.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {err && (
        <div className="px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {err}
        </div>
      )}
    </div>
  );
};
