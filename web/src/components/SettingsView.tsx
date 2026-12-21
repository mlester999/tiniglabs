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
      setMsg("Auto-detected local llama-tts, VoxCPM2 weights, and best GPU.");
    } finally {
      setDetecting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-100">Hardware &amp; Engine Settings</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Check GPU/CPU compatibility, switch accelerators, and configure local runtime paths.
            </p>
          </div>
          <button
            onClick={handleAutodetect}
            disabled={detecting}
            className="self-start sm:self-auto px-3.5 py-2 rounded-lg panel hover:border-white/[0.18] text-xs font-medium text-zinc-200 flex items-center gap-2 transition cursor-pointer"
          >
            <FolderSearch className="w-3.5 h-3.5 text-zinc-400" />
            {detecting ? "Scanning..." : "Auto-Detect Models"}
          </button>
        </div>

        {msg && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        {health?.performance && (
          <HardwareBenchmarkDeck perf={health.performance} ready={health.ready} />
        )}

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

        {/* Accelerator Picker (GPU vs CPU) */}
        <div className="rounded-xl panel p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-zinc-400" />
              <h2 className="text-sm font-semibold text-zinc-100">Compute Accelerator (GPU vs. CPU)</h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-500">Click Save below after switching</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(health?.devices || []).map((dev) => {
              const selected = String(form.vkDevice ?? health?.activeVkDevice) === dev.index;
              return (
                <button
                  key={dev.index}
                  onClick={() => setForm({ ...form, vkDevice: dev.index })}
                  className={`text-left p-3.5 rounded-lg border transition cursor-pointer ${
                    selected
                      ? "bg-white/[0.08] border-[#F97316]/60"
                      : "bg-[#0D0D10] border-white/[0.08] hover:border-white/[0.18]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                    <span className="text-zinc-200 font-semibold">Vulkan {dev.index}</span>
                    <span className={dev.isDiscrete ? "text-emerald-400" : "text-zinc-500"}>
                      {dev.isDiscrete ? "Discrete GPU" : "iGPU"}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-zinc-100 mt-1.5">{dev.name}</div>
                  {dev.vramTotalMb && (
                    <div className="text-[11px] font-mono text-zinc-500 mt-1">
                      VRAM {dev.vramFreeMb ?? "?"} / {dev.vramTotalMb} MiB
                    </div>
                  )}
                </button>
              );
            })}

            <button
              onClick={() => setForm({ ...form, vkDevice: "cpu" })}
              className={`text-left p-3.5 rounded-lg border transition cursor-pointer ${
                String(form.vkDevice ?? health?.activeVkDevice) === "cpu"
                  ? "bg-white/[0.08] border-[#F97316]/60"
                  : "bg-[#0D0D10] border-white/[0.08] hover:border-white/[0.18]"
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                <span className="text-zinc-200 font-semibold">CPU Mode</span>
                <span className="text-zinc-500">Fallback</span>
              </div>
              <div className="text-xs font-medium text-zinc-100 mt-1.5 truncate">
                {health?.performance?.cpuModel || "System CPU"}
              </div>
              <div className="text-[11px] font-mono text-zinc-500 mt-1">
                {health?.performance?.cpuCores || "?"} threads · {health?.performance?.ramTotalGb || "?"} GB RAM
              </div>
            </button>
          </div>
        </div>

        {/* Paths */}
        <div className="rounded-xl panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-zinc-400" />
            <h2 className="text-sm font-semibold text-zinc-100">Runtime Paths</h2>
          </div>

          <PathInput
            label="llama-tts Executable"
            value={form.llamaTtsPath || ""}
            onChange={(v) => setForm({ ...form, llamaTtsPath: v })}
          />
          <PathInput
            label="VoxCPM2 Backbone GGUF"
            value={form.modelPath || ""}
            onChange={(v) => setForm({ ...form, modelPath: v })}
          />
          <PathInput
            label="VoxCPM2 mmproj GGUF"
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
            className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-zinc-950 text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Configuration
          </button>
        </div>

        <div className="rounded-xl panel p-4 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-400 leading-relaxed">
            <strong className="text-zinc-200">Commercial-Safe Apache-2.0 Stack:</strong> Tinig bundles only synthetic pure-VoxCPM2 voices running on official ggml-org/VoxCPM2-GGUF (Apache-2.0) and llama.cpp (MIT). Safe for monetized Facebook Reels, YouTube, TikTok, and client work.
          </p>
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
  <div className="rounded-xl panel p-3.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-zinc-200">{title}</span>
      {ok ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
      ) : (
        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
      )}
    </div>
    <div className="text-[11px] font-mono text-zinc-500 mt-1.5 truncate">{detail}</div>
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
      className="w-full rounded-lg bg-[#0D0D10] border border-white/[0.1] px-3 py-2 text-xs font-mono text-zinc-200 outline-none focus:border-white/[0.25]"
    />
  </div>
);
