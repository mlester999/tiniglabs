import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Cpu,
  FolderOpen,
  FolderSearch,
  HardDrive,
  RefreshCw,
  Save,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { HardwareBenchmarkDeck } from "./HardwareMeter";
import { GitHubStarPill } from "./GitHubStarWidget";
import { SetupDownloaderCard } from "./SetupDownloaderCard";
import { PronunciationGlossaryCard } from "./PronunciationGlossaryCard";
import type { AppConfig, GitHubRepoStats, HardwareHealth } from "../types";

interface Props {
  health: HardwareHealth | null;
  config: AppConfig | null;
  githubStats?: GitHubRepoStats | null;
  onRunHardwareCheck?: () => void;
  onUpdated: (next: { health: HardwareHealth; config: AppConfig }) => void;
}

export const SettingsView: React.FC<Props> = ({
  health,
  config,
  githubStats = null,
  onRunHardwareCheck,
  onUpdated,
}) => {
  const [form, setForm] = useState<Partial<AppConfig>>({});
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [folderOpened, setFolderOpened] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (config) setForm(config);
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api.saveConfig(form);
      onUpdated(res);
      setMsg("Settings saved and applied.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleAutodetect = async () => {
    setDetecting(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api.autodetectConfig();
      onUpdated(res);
      setForm(res.config);
      setMsg("Auto-detected local llama-tts, VoxCPM2 weights, and best GPU.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Auto-detection failed.");
    } finally {
      setDetecting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-7 bg-[#FAF8F4]">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E3DDD2] pb-5">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C84B31] font-semibold">
              System Diagnostics &amp; Runtime
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] mt-1">
              Hardware &amp; Engine Settings
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Check GPU/CPU compatibility, switch accelerators, and configure local runtime paths.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {onRunHardwareCheck && (
              <button
                onClick={onRunHardwareCheck}
                className="px-4 py-2 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-xs font-medium text-white flex items-center gap-2 transition cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
                Run PC Check
              </button>
            )}
            <button
              onClick={handleAutodetect}
              disabled={detecting}
              className="px-4 py-2 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#DCD5C8] text-xs font-medium text-[#171614] flex items-center gap-2 transition cursor-pointer"
            >
              <FolderSearch className="w-3.5 h-3.5 text-[#C84B31]" />
              {detecting ? "Scanning..." : "Auto-Detect Models"}
            </button>
          </div>
        </div>

        {msg && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {err}
          </div>
        )}

        {health?.performance && (
          <HardwareBenchmarkDeck perf={health.performance} ready={health.ready} />
        )}

        {health && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <StatusCard
              title="Voice Engine"
              ok={health.llamaTts.found}
              detail={health.llamaTts.found ? "llama.cpp · Ready" : "Missing (click Download)"}
            />
            <StatusCard
              title="VoxCPM2 Model"
              ok={health.model.found}
              detail={health.model.found ? `${health.model.sizeMb} MB · Ready` : "Missing"}
            />
            <StatusCard
              title="Audio Codec"
              ok={health.mmproj.found}
              detail={health.mmproj.found ? `${health.mmproj.sizeMb} MB HD` : "Missing"}
            />
            <StatusCard
              title="Sound Polish"
              ok={health.ffmpeg.found && health.ffmpeg.hasDeesser}
              detail={health.ffmpeg.hasDeesser ? "FFmpeg · Smooth S" : "FFmpeg missing"}
            />
          </div>
        )}

        <SetupDownloaderCard
          health={health}
          variant="panel"
          onSetupComplete={(next) => {
            onUpdated(next);
            setForm(next.config);
            setMsg("Voice engine and VoxCPM2 models are ready on your PC!");
          }}
        />

        <PronunciationGlossaryCard />

        <div className="rounded-2xl surface-card p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#C84B31]" />
              <h2 className="text-sm font-semibold text-[#171614]">Compute Accelerator (GPU vs. CPU)</h2>
            </div>
            <span className="text-[11px] font-mono text-stone-400">Click Save below after switching</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {(health?.devices || []).map((dev) => {
              const selected = String(form.vkDevice ?? health?.activeVkDevice) === dev.index;
              return (
                <button
                  key={dev.index}
                  onClick={() => setForm({ ...form, vkDevice: dev.index })}
                  className={`relative text-left p-3.5 rounded-xl border transition cursor-pointer overflow-hidden ${
                    selected
                      ? "bg-[#FAF8F4] border-[#171614] shadow-2xs"
                      : "bg-white border-[#E3DDD2] hover:border-[#C7BEB0]"
                  }`}
                >
                  {selected && (
                    <span className="absolute top-0 inset-x-0 h-[2.5px] bg-[#C84B31]" />
                  )}
                  <div className="flex items-center justify-between gap-1.5 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[#171614] font-semibold">
                      Vulkan {dev.index}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                        dev.isDiscrete
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-[#FAF8F4] border-[#E3DDD2] text-stone-600"
                      }`}
                    >
                      {dev.isDiscrete ? "Discrete GPU" : "iGPU"}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#171614] mt-2">{dev.name}</div>
                  {dev.vramTotalMb && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] text-[10.5px] font-mono text-stone-700">
                        {(dev.vramTotalMb / 1024).toFixed(1)} GB VRAM
                      </span>
                      {dev.vramFreeMb !== undefined && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50/70 border border-emerald-200/80 text-[10.5px] font-mono text-emerald-800">
                          {(dev.vramFreeMb / 1024).toFixed(1)} GB free
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}

            <button
              onClick={() => setForm({ ...form, vkDevice: "cpu" })}
              className={`relative text-left p-3.5 rounded-xl border transition cursor-pointer overflow-hidden ${
                String(form.vkDevice ?? health?.activeVkDevice) === "cpu"
                  ? "bg-[#FAF8F4] border-[#171614] shadow-2xs"
                  : "bg-white border-[#E3DDD2] hover:border-[#C7BEB0]"
              }`}
            >
              {String(form.vkDevice ?? health?.activeVkDevice) === "cpu" && (
                <span className="absolute top-0 inset-x-0 h-[2.5px] bg-[#C84B31]" />
              )}
              <div className="flex items-center justify-between gap-1.5 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[#171614] font-semibold">
                  CPU Mode
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[#8A6320] text-[10px] font-semibold">
                  Fallback
                </span>
              </div>
              <div className="text-xs font-semibold text-[#171614] mt-2 leading-snug">
                {health?.performance?.cpuModel || "System CPU"}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] text-[10.5px] font-mono text-stone-700">
                  {health?.performance?.cpuCores || "?"} threads
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] text-[10.5px] font-mono text-stone-700">
                  {health?.performance?.ramTotalGb || "?"} GB RAM
                </span>
              </div>
            </button>
          </div>
        </div>

        <div className="rounded-2xl surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#C84B31]" />
              <h2 className="text-sm font-semibold text-[#171614]">Local Machine Runtime Paths</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10.5px] font-mono font-semibold text-emerald-800 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Auto-detected on your PC</span>
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.openOutputFolder();
                    setFolderOpened(true);
                    window.setTimeout(() => setFolderOpened(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="btn-press px-2.5 py-1 rounded-md bg-[#FAF8F4] hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-[11px] font-semibold text-[#171614] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {folderOpened ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>Opened!</span>
                  </>
                ) : (
                  <>
                    <FolderOpen className="w-3 h-3 text-[#C84B31]" />
                    <span>Open Output Folder</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="text-xs text-stone-500 leading-relaxed">
            These folders are detected automatically from each user&apos;s own computer (nothing is
            hardcoded). Change them anytime if you move your AI models or audio output folder.
          </p>

          <PathInput
            label="llama-tts Executable"
            value={form.llamaTtsPath || ""}
            onChange={(v) => setForm({ ...form, llamaTtsPath: v })}
          />
          <PathInput
            label="AI Voice Model File (VoxCPM2)"
            value={form.modelPath || ""}
            onChange={(v) => setForm({ ...form, modelPath: v })}
          />
          <PathInput
            label="Audio Quality Codec File"
            value={form.mmprojPath || ""}
            onChange={(v) => setForm({ ...form, mmprojPath: v })}
          />
          <PathInput
            label="Audio Output Directory"
            value={form.outputDir || ""}
            onChange={(v) => setForm({ ...form, outputDir: v })}
          />

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-white text-xs font-medium flex items-center gap-2 cursor-pointer transition"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Configuration
          </button>
        </div>

        <div className="rounded-2xl surface-linen p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-xs text-stone-700 leading-relaxed">
              <strong className="text-[#171614]">Commercial-Safe Apache-2.0 Stack:</strong> TinigLabs bundles only synthetic pure-VoxCPM2 voices running on official ggml-org/VoxCPM2-GGUF (Apache-2.0) and llama.cpp (MIT). Safe for monetized Facebook Reels, YouTube, TikTok, and client work.
            </p>
          </div>
          <GitHubStarPill stats={githubStats} className="self-start sm:self-center" />
        </div>
      </div>
    </div>
  );
};

const StatusCard: React.FC<{ title: string; ok: boolean; detail: string }> = ({
  title,
  ok,
  detail,
}) => (
  <div className="rounded-xl surface-card p-3.5 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-[#171614] truncate">{title}</span>
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold shrink-0 whitespace-nowrap ${
          ok
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : "bg-rose-50 border-rose-200 text-rose-700"
        }`}
      >
        {ok ? (
          <CheckCircle2 className="w-3 h-3 shrink-0" />
        ) : (
          <XCircle className="w-3 h-3 shrink-0" />
        )}
        {ok ? "Ready" : "Missing"}
      </span>
    </div>
    <span className="inline-block px-2 py-0.5 rounded-md bg-[#F7F4ED] border border-[#E7E1D6] text-[10.5px] font-mono text-stone-600 max-w-full truncate">
      {detail}
    </span>
  </div>
);

const PathInput: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, value, onChange }) => (
  <div>
    <label className="text-xs font-medium text-stone-600 block mb-1">{label}</label>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs font-mono text-[#171614] outline-none focus:border-[#171614]"
    />
  </div>
);
