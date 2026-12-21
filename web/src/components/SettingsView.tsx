import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  FolderSearch,
  HardDrive,
  RefreshCw,
  Save,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { HardwareBenchmarkDeck } from "./HardwareMeter";
import type { AppConfig, HardwareHealth } from "../types";

interface Props {
  health: HardwareHealth | null;
  config: AppConfig | null;
  onUpdated: (next: { health: HardwareHealth; config: AppConfig }) => void;
}

export const SettingsView: React.FC<Props> = ({ health, config, onUpdated }) => {
  const [form, setForm] = useState<Partial<AppConfig>>({});
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (config) setForm(config);
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.saveConfig(form);
      onUpdated(res);
      setMsg("Settings saved and applied.");
    } finally {
      setSaving(false);
    }
  };

  const handleAutodetect = async () => {
    setDetecting(true);
    setMsg(null);
    try {
      const res = await api.autodetectConfig();
      onUpdated(res);
      setForm(res.config);
      setMsg("Auto-detected local llama-tts, VoxCPM2 GGUF weights, and discrete Vulkan GPU.");
    } finally {
      setDetecting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-100">Settings & Hardware Diagnostics</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Configure your local Vulkan/CUDA/Metal GPU, llama-tts runtime, VoxCPM2 GGUF weights, and output folder.
          </p>
        </div>
        <button
          onClick={handleAutodetect}
          disabled={detecting}
          className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-xs font-semibold text-zinc-100 flex items-center gap-2 transition cursor-pointer"
        >
          <FolderSearch className="w-3.5 h-3.5 text-amber-400" />
          {detecting ? "Scanning..." : "Auto-Detect Local Models"}
        </button>
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      {/* Flagship GPU/CPU Compatibility & Speed Benchmark Deck */}
      {health?.performance && (
        <HardwareBenchmarkDeck perf={health.performance} ready={health.ready} />
      )}

      {/* Diagnostics Cards */}
      {health && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatusCard
            title="llama-tts Binary"
            ok={health.llamaTts.found}
            detail={health.llamaTts.found ? "ggml-org/llama.cpp" : "Missing — run setup"}
          />
          <StatusCard
            title="VoxCPM2 Backbone"
            ok={health.model.found}
            detail={health.model.found ? `${health.model.sizeMb} MB GGUF` : "Missing"}
          />
          <StatusCard
            title="Audio Codec mmproj"
            ok={health.mmproj.found}
            detail={health.mmproj.found ? `${health.mmproj.sizeMb} MB BF16` : "Missing"}
          />
          <StatusCard
            title="FFmpeg + De-Esser"
            ok={health.ffmpeg.found && health.ffmpeg.hasDeesser}
            detail={health.ffmpeg.hasDeesser ? "Native deesser OK" : "FFmpeg missing"}
          />
        </div>
      )}

      {/* Detected GPU / CPU Accelerator Selector */}
      <div className="rounded-2xl studio-surface border border-white/[0.08] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-zinc-100">Compute Accelerator (GPU vs. CPU Mode)</h2>
          </div>
          <span className="text-[10px] font-mono text-zinc-500">Click Save below after switching</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(health?.devices || []).map((dev) => {
            const selected = String(form.vkDevice ?? health?.activeVkDevice) === dev.index;
            return (
              <button
                key={dev.index}
                onClick={() => setForm({ ...form, vkDevice: dev.index })}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  selected
                    ? "bg-amber-500/12 border-amber-500/45 shadow-sm shadow-amber-500/10"
                    : "bg-black/30 border-white/[0.08] hover:border-white/[0.18]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-mono font-bold text-amber-300">
                    Vulkan {dev.index}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                      dev.isDiscrete
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {dev.isDiscrete ? "Fast GPU ★" : "Decent iGPU"}
                  </span>
                </div>
                <div className="text-xs font-semibold text-zinc-100 mt-1.5">{dev.name}</div>
                {dev.vramTotalMb && (
                  <div className="text-[11px] font-mono text-zinc-400 mt-1">
                    VRAM: {dev.vramFreeMb ?? "?"} / {dev.vramTotalMb} MiB
                  </div>
                )}
              </button>
            );
          })}

          {/* Explicit CPU Fallback Option */}
          <button
            onClick={() => setForm({ ...form, vkDevice: "cpu" })}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              String(form.vkDevice ?? health?.activeVkDevice) === "cpu"
                ? "bg-orange-500/14 border-orange-500/45"
                : "bg-black/30 border-white/[0.08] hover:border-white/[0.18]"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-mono font-bold text-orange-300">CPU Mode</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-300">
                Universal Fallback
              </span>
            </div>
            <div className="text-xs font-semibold text-zinc-100 mt-1.5 truncate">
              {health?.performance?.cpuModel || "System CPU"}
            </div>
            <div className="text-[11px] font-mono text-zinc-400 mt-1">
              {health?.performance?.cpuCores || "?"} threads · {health?.performance?.ramTotalGb || "?"} GB RAM
            </div>
          </button>
        </div>
      </div>

      {/* Runtime & Storage Paths */}
      <div className="rounded-2xl bg-[#11131A] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-bold text-zinc-100">Paths & Runtime Configuration</h2>
        </div>

        <PathInput
          label="llama-tts Executable Path"
          value={form.llamaTtsPath || ""}
          onChange={(v) => setForm({ ...form, llamaTtsPath: v })}
        />
        <PathInput
          label="VoxCPM2 Backbone GGUF Path"
          value={form.modelPath || ""}
          onChange={(v) => setForm({ ...form, modelPath: v })}
        />
        <PathInput
          label="VoxCPM2 mmproj GGUF Path"
          value={form.mmprojPath || ""}
          onChange={(v) => setForm({ ...form, mmprojPath: v })}
        />
        <PathInput
          label="Rendered Audio Output Directory"
          value={form.outputDir || ""}
          onChange={(v) => setForm({ ...form, outputDir: v })}
        />

        <div className="pt-2 flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Configuration
          </button>
        </div>
      </div>

      {/* Commercial Use & License Card */}
      <div className="rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/25 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
          <ShieldCheck className="w-4 h-4" />
          100% Commercial-Safe Open-Source Stack
        </div>
        <p className="text-xs text-zinc-300 leading-relaxed">
          <strong>Tinig</strong> ships exclusively with <strong>Apache-2.0</strong> pure VoxCPM2 Voice Design synthetic Filipino voices, running on official <strong>ggml-org/VoxCPM2-GGUF (Apache-2.0)</strong> + <strong>llama.cpp (MIT)</strong>. No non-commercial CC-BY-NC weights and no unofficial cloud TTS wrappers are bundled — safe for monetized Facebook Reels, YouTube, TikTok, and commercial client work. Always obtain consent before cloning any real human speaker.
        </p>
      </div>
    </div>
  );
};

const StatusCard: React.FC<{ title: string; ok: boolean; detail: string }> = ({
  title,
  ok,
  detail,
}) => (
  <div className="rounded-xl bg-[#11131A] border border-white/[0.08] p-3.5">
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold text-zinc-200">{title}</span>
      {ok ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
      ) : (
        <XCircle className="w-4 h-4 text-rose-400" />
      )}
    </div>
    <div className="text-[11px] font-mono text-zinc-400 mt-1.5 truncate">{detail}</div>
  </div>
);

const PathInput: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, value, onChange }) => (
  <div>
    <label className="text-xs text-zinc-400 block mb-1">{label}</label>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs font-mono text-zinc-200 outline-none focus:border-amber-500/40"
    />
  </div>
);
