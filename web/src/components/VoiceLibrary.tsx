import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Mic,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api";
import { VoiceSignatureWave } from "./HardwareMeter";
import type {
  MasteringPresetId,
  RenderProgressEvent,
  RenderRecord,
  VoiceProfile,
} from "../types";
import type { PlayerTrack } from "./WaveformPlayer";

interface Props {
  voices: VoiceProfile[];
  onVoicesChanged: () => void;
  onUseVoice: (voiceId: string) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean) => void;
}

export const VoiceLibrary: React.FC<Props> = ({
  voices,
  onVoicesChanged,
  onUseVoice,
  onPlayTrack,
}) => {
  const [tab, setTab] = useState<"browse" | "design" | "upload">("browse");
  const [filterCat, setFilterCat] = useState<string>("All");

  // Voice Design state
  const [designPrompt, setDesignPrompt] = useState(
    "A warm charismatic 32-year-old Filipino male podcast storyteller, natural indoor speaking volume, friendly smiling tenor, clear studio condenser mic, never shouting",
  );
  const [designSample, setDesignSample] = useState(
    "Alam mo ba, may isang nakakatuwang kwento sa kasaysayan ng Pilipinas na halos walang nakakaalam. Samahan mo akong silipin ito.",
  );
  const [designMastering, setDesignMastering] = useState<MasteringPresetId>("story_warm");
  const [designSeed, setDesignSeed] = useState(707);
  const [designProgress, setDesignProgress] = useState<RenderProgressEvent | null>(null);
  const [designing, setDesigning] = useState(false);
  const [designedRender, setDesignedRender] = useState<RenderRecord | null>(null);
  const [saveName, setSaveName] = useState("");
  const [saveCat, setSaveCat] = useState("Custom Voices");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Upload Clone state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploadSubtitle, setUploadSubtitle] = useState("My Studio Voice");
  const [uploadConsent, setUploadConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(voices.map((v) => v.category)))],
    [voices],
  );

  const filtered = useMemo(
    () => (filterCat === "All" ? voices : voices.filter((v) => v.category === filterCat)),
    [voices, filterCat],
  );

  const runDesignAudition = async () => {
    setErr(null);
    setSavedMsg(null);
    setDesigning(true);
    setDesignedRender(null);
    try {
      const { jobId } = await api.startRender({
        script: designSample,
        voiceDesign: designPrompt,
        mastering: { preset: designMastering },
        format: "wav",
        seed: designSeed,
        title: "Voice Design Audition",
      });
      unsubRef.current?.();
      unsubRef.current = api.subscribeJob(jobId, (ev) => {
        setDesignProgress(ev);
        if (ev.status === "completed" && ev.record) {
          setDesigning(false);
          setDesignedRender(ev.record);
          onPlayTrack(
            {
              id: ev.record.id,
              title: "Voice Design Audition",
              subtitle: `${ev.record.durationSec}s · 48 kHz Pure VoxCPM2`,
              audioUrl: ev.record.audioUrl,
              filePath: ev.record.filePath,
              peaks: ev.record.peaks,
              badge: "NEW",
            },
            true,
          );
        } else if (ev.status === "failed" || ev.status === "cancelled") {
          setDesigning(false);
          if (ev.error) setErr(ev.error);
        }
      });
    } catch (e: unknown) {
      setDesigning(false);
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const handleSaveDesigned = async () => {
    if (!designedRender || !saveName.trim()) return;
    setErr(null);
    try {
      const saved = await api.saveVoiceFromRender({
        renderId: designedRender.id,
        name: saveName.trim(),
        category: saveCat,
        description: designPrompt,
      });
      setSavedMsg(`Saved "${saved.name}" (${saved.id}) into your Voice Library!`);
      setSaveName("");
      onVoicesChanged();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadName.trim() || !uploadConsent) return;
    setErr(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("audio", uploadFile);
      fd.append("name", uploadName.trim());
      fd.append("subtitle", uploadSubtitle.trim());
      fd.append("consent", "true");
      const saved = await api.uploadVoice(fd);
      setSavedMsg(`Uploaded & converted "${saved.name}" (${saved.id}) to 48 kHz WAV!`);
      setUploadFile(null);
      setUploadName("");
      setUploadConsent(false);
      onVoicesChanged();
      setTab("browse");
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : String(ex));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteVoice(id);
    onVoicesChanged();
  };

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6">
      {/* Header + Subtabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-100">Filipino Voice Cast &amp; Designer</h1>
          <p className="text-xs text-zinc-400 mt-1">
            100% pure VoxCPM2 48 kHz Apache-2.0 named Filipino talents — commercial-safe for FB Reels, YouTube &amp; client work.
          </p>
        </div>

        <div className="flex items-center bg-black/40 border border-white/[0.08] rounded-xl p-1">
          {[
            { id: "browse", label: `Library (${voices.length})`, icon: Mic },
            { id: "design", label: "Voice Design Lab", icon: Sparkles },
            { id: "upload", label: "Clone Own Voice", icon: Upload },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  tab === t.id
                    ? "bg-amber-500/20 text-amber-200 border border-amber-500/30"
                    : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {err && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {err}
        </div>
      )}
      {savedMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4" />
          {savedMsg}
        </div>
      )}

      {tab === "browse" && (
        <>
          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCat(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                  filterCat === cat
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-200"
                    : "bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Voice Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((v) => {
              const palette =
                v.category.includes("Balita")
                  ? { from: "#F59E0B", to: "#EA580C", glow: "from-amber-500/[0.09]" }
                  : v.category.includes("Kuwento")
                    ? { from: "#FB923C", to: "#FACC15", glow: "from-orange-500/[0.09]" }
                    : v.category.includes("Dokyu")
                      ? { from: "#818CF8", to: "#A855F7", glow: "from-indigo-500/[0.10]" }
                      : { from: "#14B8A6", to: "#38BDF8", glow: "from-teal-500/[0.10]" };
              return (
                <div
                  key={v.id}
                  className={`rounded-2xl studio-surface border flex flex-col justify-between overflow-hidden transition hover:border-white/[0.18] ${
                    v.pinned ? "border-amber-500/40" : "border-white/[0.07]"
                  }`}
                >
                  {/* Signature Acoustic Wave Strip */}
                  <div className={`px-4 pt-3.5 pb-2 bg-gradient-to-br ${palette.glow} to-transparent border-b border-white/[0.05]`}>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-zinc-100">{v.name}</h3>
                          {v.pinned && (
                            <span className="text-[10px] font-mono whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              LOCKED PICK
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-amber-300/80 mt-0.5">{v.subtitle}</div>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400 bg-black/45 border border-white/[0.08] rounded px-1.5 py-0.5 shrink-0">
                        {v.id}
                      </span>
                    </div>
                    <VoiceSignatureWave seed={v.id} accentFrom={palette.from} accentTo={palette.to} height={26} />
                  </div>

                  <div className="p-4 flex flex-col justify-between flex-1 gap-3">
                    <div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{v.description}</p>

                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] text-zinc-400">
                          {v.category}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] text-zinc-400">
                          {v.ageGroup} · {v.gender}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300">
                          <ShieldCheck className="w-2.5 h-2.5" /> Commercial OK
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2.5 border-t border-white/[0.06]">
                      <button
                        onClick={() =>
                          onPlayTrack(
                            {
                              id: `ref_${v.id}`,
                              title: v.name,
                              subtitle: `${v.subtitle} · 48 kHz Reference`,
                              audioUrl: v.audioUrl,
                              filePath: v.audioPath,
                              badge: "REF",
                            },
                            true,
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Preview
                      </button>
                      <button
                        onClick={() => onUseVoice(v.id)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-200 transition cursor-pointer"
                      >
                        Use in Studio
                      </button>
                      {!v.builtin && (
                        <button
                          onClick={() => handleDelete(v.id)}
                          title="Delete custom voice"
                          className="p-1.5 rounded-lg hover:bg-rose-500/15 text-zinc-500 hover:text-rose-300 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === "design" && (
        <div className="max-w-3xl rounded-2xl bg-[#11131A] border border-white/[0.08] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Create Brand-New Synthetic Voice (100% Apache-2.0)
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Describe the speaker in English — age, tone, warmth, pacing, and microphone feel. Audition it, then save it permanently into your library.
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-300 block mb-1.5">Voice Description (English)</label>
            <textarea
              rows={3}
              value={designPrompt}
              onChange={(e) => setDesignPrompt(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/[0.1] p-3 text-xs text-zinc-100 outline-none focus:border-amber-500/40"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-300 block mb-1.5">Audition Script (Tagalog / English)</label>
            <textarea
              rows={2}
              value={designSample}
              onChange={(e) => setDesignSample(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/[0.1] p-3 text-xs text-zinc-100 outline-none focus:border-amber-500/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Mastering Preset</label>
              <select
                value={designMastering}
                onChange={(e) => setDesignMastering(e.target.value as MasteringPresetId)}
                className="w-full rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
              >
                <option value="story_warm" className="bg-[#12141B]">Story Warm (De-Essed)</option>
                <option value="broadcast_warm" className="bg-[#12141B]">Broadcast Warm (News)</option>
                <option value="kwela_crisp" className="bg-[#12141B]">Kwela Crisp</option>
                <option value="deep_bass" className="bg-[#12141B]">Deep Bass</option>
                <option value="female_smooth" className="bg-[#12141B]">Female Smooth</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Seed</label>
              <input
                type="number"
                value={designSeed}
                onChange={(e) => setDesignSeed(Number(e.target.value) || 1)}
                className="w-full rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs font-mono text-zinc-100 outline-none"
              />
            </div>
          </div>

          <button
            onClick={runDesignAudition}
            disabled={designing}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-zinc-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {designing
              ? designProgress?.message || "Designing voice on GPU..."
              : "Generate Audition on Vulkan GPU"}
          </button>

          {designedRender && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-3">
              <div className="text-xs text-emerald-300 font-medium">
                Audition ready ({designedRender.durationSec}s)! Listen in the bottom player, then save it below:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Filipino Name (e.g. Carlo, Bea, Kuya Jun)"
                  className="sm:col-span-2 rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                />
                <input
                  type="text"
                  value={saveCat}
                  onChange={(e) => setSaveCat(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                />
              </div>
              <button
                onClick={handleSaveDesigned}
                disabled={!saveName.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Save to Voice Library
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "upload" && (
        <form
          onSubmit={handleUpload}
          className="max-w-2xl rounded-2xl bg-[#11131A] border border-white/[0.08] p-6 space-y-4"
        >
          <div>
            <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <Upload className="w-4 h-4 text-amber-400" />
              Clone Your Own Voice (5–30s WAV / MP3)
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              VoxCPM2 clones timbre with zero transcript needed. Converted automatically to clean 48 kHz mono WAV.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-300 block mb-1">Voice Name *</label>
              <input
                type="text"
                required
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="Filipino Name (e.g. Carlo, Bea)"
                className="w-full rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-300 block mb-1">Subtitle</label>
              <input
                type="text"
                value={uploadSubtitle}
                onChange={(e) => setUploadSubtitle(e.target.value)}
                className="w-full rounded-xl bg-black/40 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-zinc-300 block mb-1">Audio Recording (.wav, .mp3, .m4a, .flac)</label>
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-zinc-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/[0.08] file:text-zinc-200 hover:file:bg-white/[0.14] cursor-pointer"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-zinc-300 bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={uploadConsent}
              onChange={(e) => setUploadConsent(e.target.checked)}
              className="mt-0.5 accent-amber-500"
            />
            <span>
              I confirm this is my own voice or I have explicit written permission from the speaker. I will not impersonate real creators, journalists, or public figures without consent.
            </span>
          </label>

          <button
            type="submit"
            disabled={!uploadFile || !uploadName.trim() || !uploadConsent || uploading}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer"
          >
            {uploading ? "Converting & Saving..." : "Save Custom Voice"}
          </button>
        </form>
      )}
    </div>
  );
};
