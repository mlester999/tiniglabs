import React, { useMemo, useRef, useState } from "react";
import { Check, Mic, Pause, Play, Plus, ShieldCheck, Trash2, Upload, Wand2 } from "lucide-react";
import { api } from "../api";
import { VoiceSignatureWave } from "./HardwareMeter";
import { LiveEqBars, VoicePlate } from "./StudioVisualizer";
import { VoiceGenerationProgress } from "./VoiceGenerationProgress";
import type {
  MasteringPresetId,
  RenderProgressEvent,
  RenderRecord,
  VoiceProfile,
} from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

interface Props {
  voices: VoiceProfile[];
  playback: ActivePlayback;
  onVoicesChanged: () => void;
  onUseVoice: (voiceId: string) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
}

type LanguageTabId = "all" | "filipino" | "bisaya" | "ilonggo" | "ilocano" | "batangueno";

const LANGUAGE_TABS: Array<{
  id: LanguageTabId;
  label: string;
  match: (v: VoiceProfile) => boolean;
}> = [
  { id: "all", label: "All Languages", match: () => true },
  {
    id: "filipino",
    label: "Filipino / Tagalog",
    match: (v) =>
      /tagalog|taglish|filipino/i.test(v.language) && !/batangue/i.test(v.language),
  },
  { id: "bisaya", label: "Bisaya", match: (v) => /bisaya|cebuano/i.test(v.language) },
  { id: "ilonggo", label: "Ilonggo", match: (v) => /ilonggo|hiligaynon/i.test(v.language) },
  { id: "ilocano", label: "Ilocano", match: (v) => /ilocano/i.test(v.language) },
  { id: "batangueno", label: "Batangueño", match: (v) => /batangue/i.test(v.language) },
];

export const VoiceLibrary: React.FC<Props> = ({
  voices,
  playback,
  onVoicesChanged,
  onUseVoice,
  onPlayTrack,
}) => {
  const [tab, setTab] = useState<"browse" | "design" | "upload">("browse");
  const [filterLang, setFilterLang] = useState<LanguageTabId>("all");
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

  const langCounts = useMemo(() => {
    const counts: Record<LanguageTabId, number> = {
      all: voices.length,
      filipino: 0,
      bisaya: 0,
      ilonggo: 0,
      ilocano: 0,
      batangueno: 0,
    };
    for (const t of LANGUAGE_TABS) {
      if (t.id !== "all") {
        counts[t.id] = voices.filter(t.match).length;
      }
    }
    return counts;
  }, [voices]);

  const langFiltered = useMemo(() => {
    const active = LANGUAGE_TABS.find((t) => t.id === filterLang) || LANGUAGE_TABS[0];
    return voices.filter(active.match);
  }, [voices, filterLang]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(langFiltered.map((v) => v.category)))],
    [langFiltered],
  );

  const filtered = useMemo(
    () =>
      filterCat === "All"
        ? langFiltered
        : langFiltered.filter((v) => v.category === filterCat),
    [langFiltered, filterCat],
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
              subtitle: `${ev.record.durationSec}s · Studio HD`,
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
      setSavedMsg(`Saved "${saved.name}" (${saved.id}) in Studio HD quality.`);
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
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-7 bg-[#FAF8F4]">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="border-b border-[#E3DDD2] pb-5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.09em] sm:tracking-[0.14em] text-[#C84B31] font-semibold">
                100% Free · Commercial &amp; Monetization Safe · AI Voice Model: VoxCPM2
              </div>
              <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614]">
                Voice Cast
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 max-w-2xl">
                {voices.length} synthetic Filipino &amp; regional voice actors (Tagalog, Taglish,
                Bisaya, Ilonggo, Ilocano &amp; Batangueño) cleared for monetized Facebook Reels,
                YouTube Shorts, TikTok, podcasts, and client work, plus custom Voice Design and
                Cloning.
              </p>
            </div>

            <div className="flex items-center bg-[#EFEAE0] border border-[#E3DDD2] rounded-lg p-1 self-start md:self-auto shrink-0 overflow-x-auto no-scrollbar max-w-full">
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
                    className={`px-2.5 sm:px-3.5 py-1.5 rounded-md text-[11.5px] sm:text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
                      tab === t.id
                        ? "bg-white text-[#171614] shadow-2xs"
                        : "text-stone-600 hover:text-[#171614]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Free for Commercial Use &amp; Monetization</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-white border border-[#E3DDD2] text-[11px] font-medium text-stone-700">
              FB Reels · YT Shorts · TikTok · Client Work
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[11px] font-semibold text-[#C84B31]">
              Zero Subscriptions or Watermarks
            </span>
          </div>
        </div>

        {err && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {err}
          </div>
        )}
        {savedMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {savedMsg}
          </div>
        )}

        {tab === "browse" && (
          <>
            <div className="space-y-2.5">
              {/* Primary Language / Dialect Tabs */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                role="tablist"
                aria-label="Filter Voice Cast by Philippine language or dialect"
              >
                {LANGUAGE_TABS.map((t) => {
                  const count = langCounts[t.id] || 0;
                  if (t.id !== "all" && count === 0) return null;
                  const isActive = filterLang === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setFilterLang(t.id);
                        setFilterCat("All");
                      }}
                      className={`btn-press px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer ${
                        isActive
                          ? "bg-[#171614] border-[#171614] text-white shadow-2xs"
                          : "bg-white border-[#E3DDD2] text-stone-600 hover:text-[#171614] hover:border-[#C9C0B0]"
                      }`}
                    >
                      <span>{t.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-mono leading-tight ${
                          isActive
                            ? "bg-white/15 text-stone-200"
                            : "bg-[#F3EFE7] text-stone-500"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Secondary Voice Role / Style Filter (shown when multiple categories exist) */}
              {categories.length > 2 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <span className="text-[10.5px] font-mono uppercase tracking-[0.08em] text-stone-400 mr-1 shrink-0">
                    Style
                  </span>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilterCat(cat)}
                      className={`px-3 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap border transition cursor-pointer ${
                        filterCat === cat
                          ? "bg-[#C84B31]/10 border-[#C84B31]/35 text-[#C84B31] font-semibold"
                          : "bg-[#F7F4ED] border-[#E7E1D6] text-stone-600 hover:text-[#171614] hover:border-[#CFC7B8]"
                      }`}
                    >
                      {cat === "All" ? "All Styles" : cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div
              key={`cast-${filterLang}-${filterCat}`}
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4"
            >
              {filtered.map((v, idx) => {
                const isThisPlaying = playback.playing && playback.audioUrl === v.audioUrl;
                return (
                  <div
                    key={v.id}
                    style={{ animationDelay: `${Math.min(idx, 6) * 35}ms` }}
                    className={`card-rise card-lift relative rounded-2xl surface-card hover:border-[#171614] p-4 sm:p-5 flex flex-col justify-between gap-4 overflow-hidden min-w-0 ${
                      isThisPlaying
                        ? "border-[#C84B31] ring-1 ring-[#C84B31]/30"
                        : v.pinned
                          ? "ring-1 ring-[#D9C8A6]"
                          : ""
                    }`}
                  >
                    {(v.pinned || isThisPlaying) && (
                      <span className="absolute top-0 inset-x-0 h-[2.5px] bg-[#C84B31]" />
                    )}

                    <div className="space-y-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <VoicePlate
                          id={v.id}
                          avatarUrl={v.avatarUrl}
                          size="lg"
                          selected={v.pinned}
                          playing={isThisPlaying}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isThisPlaying ? (
                              <span className="px-2 py-0.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[10px] font-mono text-[#C84B31] font-semibold inline-flex items-center gap-1.5">
                                <LiveEqBars colorClass="bg-[#C84B31]" />
                                <span>Playing</span>
                              </span>
                            ) : v.pinned ? (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-semibold text-[#8A6320]">
                                ★ Top Pick
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-[#F7F4ED] border border-[#E3DDD2] text-[10px] font-medium text-stone-600">
                                {v.category}
                              </span>
                            )}
                          </div>
                          <h3 className="text-[15px] font-semibold text-[#171614] leading-snug">
                            {v.name}
                          </h3>
                          <div className="text-xs text-stone-500 leading-snug">{v.subtitle}</div>
                        </div>
                      </div>

                      <VoiceSignatureWave seed={v.id} active={v.pinned || isThisPlaying} height={20} />

                      <p className="text-xs text-stone-600 leading-relaxed">{v.description}</p>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#DFD8CA] text-[10.5px] font-semibold text-[#171614]">
                          {v.language}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] text-[10.5px] text-stone-500">
                          {v.ageGroup}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10.5px] text-emerald-800">
                          Studio HD
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#EFEAE0]">
                      <button
                        onClick={() =>
                          onPlayTrack(
                            {
                              id: `ref_${v.id}`,
                              title: v.name,
                              subtitle: v.subtitle,
                              audioUrl: v.audioUrl,
                              filePath: v.audioPath,
                              badge: "Studio HD",
                            },
                            true,
                          )
                        }
                        aria-pressed={isThisPlaying}
                        className={`px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                          isThisPlaying
                            ? "bg-[#C84B31] border-[#C84B31] text-white hover:bg-[#B23F27]"
                            : "bg-[#F3EFE7] hover:bg-[#EAE4D8] border-[#E3DDD2] text-[#171614]"
                        }`}
                      >
                        {isThisPlaying ? (
                          <>
                            <Pause className="w-3 h-3 fill-current" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            Preview
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => onUseVoice(v.id)}
                        className="flex-1 min-w-0 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-xs font-medium text-white transition cursor-pointer whitespace-nowrap truncate"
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
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === "design" && (
          <div className="max-w-2xl rounded-2xl surface-console p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="font-editorial text-2xl text-[#171614]">Create a Synthetic Filipino Voice</h2>
              <p className="text-xs text-stone-600 mt-1">
                Describe the voice in English, audition it locally, then save it with a full Filipino name (e.g. Carlo Mendoza, Bea Navarro).
              </p>
            </div>

            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1.5">Voice Description (English)</label>
              <textarea
                rows={3}
                value={designPrompt}
                onChange={(e) => setDesignPrompt(e.target.value)}
                className="w-full rounded-xl bg-[#FAF8F4] border border-[#DFD8CA] p-3 text-xs text-[#171614] outline-none focus:border-[#171614]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1.5">Audition Script (Tagalog / Taglish)</label>
              <textarea
                rows={2}
                value={designSample}
                onChange={(e) => setDesignSample(e.target.value)}
                className="w-full rounded-xl bg-[#FAF8F4] border border-[#DFD8CA] p-3 text-xs text-[#171614] outline-none focus:border-[#171614]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-stone-500 block mb-1">Mastering Preset</label>
                <select
                  value={designMastering}
                  onChange={(e) => setDesignMastering(e.target.value as MasteringPresetId)}
                  className="w-full rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs text-[#171614] outline-none"
                >
                  <option value="story_warm">Storyteller (Warm &amp; Smooth)</option>
                  <option value="broadcast_warm">News Anchor (Clear &amp; Deep)</option>
                  <option value="kwela_crisp">Upbeat Reels (Bright)</option>
                  <option value="deep_bass">Deep Cinema (Low Bass)</option>
                  <option value="female_smooth">Smooth Podcast</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-stone-500 block mb-1">Seed</label>
                <input
                  type="number"
                  value={designSeed}
                  onChange={(e) => setDesignSeed(Number(e.target.value) || 1)}
                  className="w-full rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs font-mono text-[#171614] outline-none"
                />
              </div>
            </div>

            {designing && (
              <VoiceGenerationProgress
                progress={designProgress}
                voiceName="Custom Voice"
                estTotalSec={30}
                compact
              />
            )}

            <button
              onClick={runDesignAudition}
              disabled={designing}
              className="btn-press px-5 py-2.5 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {designing ? "Designing Voice..." : "Generate Audition"}
            </button>

            {designedRender && (
              <div className="pt-4 border-t border-[#E3DDD2] space-y-3">
                <div className="text-xs text-emerald-800 font-medium">
                  Audition ready ({designedRender.durationSec}s). Give this voice a full Filipino name to save it:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Full Name (e.g. Carlo Mendoza)"
                    className="rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs text-[#171614] outline-none"
                  />
                  <input
                    type="text"
                    value={saveSubtitle}
                    onChange={(e) => setSaveSubtitle(e.target.value)}
                    placeholder="Role / Style"
                    className="rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs text-[#171614] outline-none"
                  />
                  <input
                    type="text"
                    value={saveCat}
                    onChange={(e) => setSaveCat(e.target.value)}
                    placeholder="Category"
                    className="rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs text-[#171614] outline-none"
                  />
                </div>
                <button
                  onClick={handleSaveDesigned}
                  disabled={!saveName.trim()}
                  className="px-4 py-2 rounded-lg bg-[#171614] hover:bg-[#C84B31] disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save to Voice Cast
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "upload" && (
          <form onSubmit={handleUpload} className="max-w-2xl rounded-2xl surface-console p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="font-editorial text-2xl text-[#171614]">Clone Your Own Voice (5–30s WAV / MP3)</h2>
              <p className="text-xs text-stone-600 mt-1">
                No transcript required. Converted automatically to clean Studio HD voice audio.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder="e.g. Carlo Mendoza"
                  className="w-full rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs text-[#171614] outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">Role / Subtitle</label>
                <input
                  type="text"
                  value={uploadSubtitle}
                  onChange={(e) => setUploadSubtitle(e.target.value)}
                  className="w-full rounded-lg bg-[#FAF8F4] border border-[#DFD8CA] px-3 py-2 text-xs text-[#171614] outline-none"
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className="text-xs font-medium text-stone-700 block mb-1">Audio Recording</label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full max-w-full overflow-hidden text-xs text-stone-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-[#DFD8CA] file:bg-[#F3EFE7] file:text-[#171614] hover:file:bg-[#EAE4D8] cursor-pointer"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-stone-600 bg-[#F3EFE7] border border-[#E3DDD2] rounded-xl p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={uploadConsent}
                onChange={(e) => setUploadConsent(e.target.checked)}
                className="mt-0.5 accent-[#C84B31]"
              />
              <span>
                I confirm this is my own voice or I have explicit written permission from the speaker.
              </span>
            </label>

            <button
              type="submit"
              disabled={!uploadFile || !uploadName.trim() || !uploadConsent || uploading}
              className="px-5 py-2.5 rounded-lg bg-[#171614] hover:bg-[#C84B31] disabled:opacity-40 text-white text-xs font-medium cursor-pointer transition"
            >
              {uploading ? "Saving..." : "Save Custom Voice"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
