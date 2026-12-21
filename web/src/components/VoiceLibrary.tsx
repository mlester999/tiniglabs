import React, { useMemo, useRef, useState } from "react";
import { Check, Mic, Play, Plus, Trash2, Upload, Wand2 } from "lucide-react";
import { api } from "../api";
import { VoiceSignatureWave } from "./HardwareMeter";
import { TalentAvatar } from "./StudioVisualizer";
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
  const [saveSubtitle, setSaveSubtitle] = useState("Taglish Storyteller");
  const [saveCat, setSaveCat] = useState("Custom Voices");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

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
              subtitle: `${ev.record.durationSec}s · 48 kHz`,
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
        subtitle: saveSubtitle.trim() || "Custom Filipino Voice",
        category: saveCat,
        description: designPrompt,
      });
      setSavedMsg(`Saved "${saved.name}" (${saved.id}) to Voice Cast.`);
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
      setSavedMsg(`Saved "${saved.name}" (${saved.id}) as 48 kHz WAV.`);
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

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header + Subtabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-100">Filipino Voice Cast</h1>
            <p className="text-xs text-zinc-400 mt-1">
              13 named commercial-safe Apache-2.0 voices at 48 kHz — ready for Reels, YouTube, and podcasts.
            </p>
          </div>

          <div className="flex items-center bg-[#0F0F12] border border-white/[0.08] rounded-lg p-0.5 self-start sm:self-auto overflow-x-auto max-w-full">
            {[
              { id: "browse", label: `Cast (${voices.length})`, icon: Mic },
              { id: "design", label: "Voice Design", icon: Wand2 },
              { id: "upload", label: "Clone Own", icon: Upload },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
                    tab === t.id ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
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
          <div className="px-4 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {err}
          </div>
        )}
        {savedMsg && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {savedMsg}
          </div>
        )}

        {tab === "browse" && (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCat(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
                    filterCat === cat
                      ? "bg-white/[0.1] border-white/[0.2] text-zinc-100"
                      : "panel text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filtered.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl panel hover:border-white/[0.16] p-4 flex flex-col justify-between gap-3.5 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <TalentAvatar name={v.name} category={v.category} size="md" active={v.pinned} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-semibold text-zinc-100">{v.name}</h3>
                            {v.pinned && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" title="Featured" />
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 mt-0.5 truncate">{v.subtitle}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 shrink-0">{v.id}</span>
                    </div>

                    <VoiceSignatureWave seed={v.id} active={v.pinned} height={22} />

                    <p className="text-xs text-zinc-400 leading-relaxed">{v.description}</p>

                    <div className="text-[11px] font-mono text-zinc-500">
                      {v.category} · {v.ageGroup} · {v.gender}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-white/[0.06]">
                    <button
                      onClick={() =>
                        onPlayTrack(
                          {
                            id: `ref_${v.id}`,
                            title: v.name,
                            subtitle: v.subtitle,
                            audioUrl: v.audioUrl,
                            filePath: v.audioPath,
                            badge: "REF",
                          },
                          true,
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Preview
                    </button>
                    <button
                      onClick={() => onUseVoice(v.id)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-white/[0.1] hover:border-white/[0.22] hover:bg-white/[0.05] text-xs font-medium text-zinc-100 transition cursor-pointer"
                    >
                      Use in Studio
                    </button>
                    {!v.builtin && (
                      <button
                        onClick={async () => {
                          await api.deleteVoice(v.id);
                          onVoicesChanged();
                        }}
                        title="Delete custom voice"
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-zinc-500 hover:text-rose-300 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "design" && (
          <div className="max-w-2xl rounded-xl panel p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Create a Synthetic Filipino Voice</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Describe the voice in English, audition it on your GPU/CPU, then save it with a Filipino person name (e.g. Carlo, Bea, Kuya Jun).
              </p>
            </div>

            <div>
              <label className="text-xs text-zinc-300 block mb-1.5">Voice Description (English)</label>
              <textarea
                rows={3}
                value={designPrompt}
                onChange={(e) => setDesignPrompt(e.target.value)}
                className="w-full rounded-lg bg-[#0B0B0D] border border-white/[0.1] p-3 text-xs text-zinc-100 outline-none focus:border-white/[0.25]"
              />
            </div>

            <div>
              <label className="text-xs text-zinc-300 block mb-1.5">Audition Script (Tagalog / Taglish)</label>
              <textarea
                rows={2}
                value={designSample}
                onChange={(e) => setDesignSample(e.target.value)}
                className="w-full rounded-lg bg-[#0B0B0D] border border-white/[0.1] p-3 text-xs text-zinc-100 outline-none focus:border-white/[0.25]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Mastering Preset</label>
                <select
                  value={designMastering}
                  onChange={(e) => setDesignMastering(e.target.value as MasteringPresetId)}
                  className="w-full rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                >
                  <option value="story_warm">Story Warm (De-Essed)</option>
                  <option value="broadcast_warm">Broadcast Warm (News)</option>
                  <option value="kwela_crisp">Kwela Crisp</option>
                  <option value="deep_bass">Deep Bass</option>
                  <option value="female_smooth">Female Smooth</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Seed</label>
                <input
                  type="number"
                  value={designSeed}
                  onChange={(e) => setDesignSeed(Number(e.target.value) || 1)}
                  className="w-full rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs font-mono text-zinc-100 outline-none"
                />
              </div>
            </div>

            <button
              onClick={runDesignAudition}
              disabled={designing}
              className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer"
            >
              {designing ? designProgress?.message || "Designing voice..." : "Generate Audition"}
            </button>

            {designedRender && (
              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <div className="text-xs text-emerald-400">
                  Audition ready ({designedRender.durationSec}s). Give this voice a Filipino name to save it:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Filipino Name (e.g. Carlo, Bea)"
                    className="rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                  />
                  <input
                    type="text"
                    value={saveSubtitle}
                    onChange={(e) => setSaveSubtitle(e.target.value)}
                    placeholder="Role / Style"
                    className="rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                  />
                  <input
                    type="text"
                    value={saveCat}
                    onChange={(e) => setSaveCat(e.target.value)}
                    placeholder="Category"
                    className="rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                  />
                </div>
                <button
                  onClick={handleSaveDesigned}
                  disabled={!saveName.trim()}
                  className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save to Voice Cast
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "upload" && (
          <form onSubmit={handleUpload} className="max-w-2xl rounded-xl panel p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Clone Your Own Voice (5–30s WAV / MP3)</h2>
              <p className="text-xs text-zinc-400 mt-1">
                No transcript required. Converted automatically to clean 48 kHz mono WAV.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-300 block mb-1">Filipino Name *</label>
                <input
                  type="text"
                  required
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder="e.g. Carlo, Bea"
                  className="w-full rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-300 block mb-1">Role / Subtitle</label>
                <input
                  type="text"
                  value={uploadSubtitle}
                  onChange={(e) => setUploadSubtitle(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0B0D] border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-300 block mb-1">Audio Recording</label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-zinc-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/[0.08] file:text-zinc-200 hover:file:bg-white/[0.14] cursor-pointer"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-zinc-300 bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={uploadConsent}
                onChange={(e) => setUploadConsent(e.target.checked)}
                className="mt-0.5 accent-[#F97316]"
              />
              <span>
                I confirm this is my own voice or I have explicit permission from the speaker.
              </span>
            </label>

            <button
              type="submit"
              disabled={!uploadFile || !uploadName.trim() || !uploadConsent || uploading}
              className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-40 text-zinc-950 text-xs font-semibold cursor-pointer"
            >
              {uploading ? "Saving..." : "Save Custom Voice"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
