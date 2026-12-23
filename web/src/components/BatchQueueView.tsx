import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FolderOpen,
  Layers,
  ListChecks,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { VoicePlate } from "./StudioVisualizer";
import type {
  BatchQueueSnapshot,
  OutputFormat,
  VoiceProfile,
} from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

interface Props {
  snapshot: BatchQueueSnapshot;
  voices: VoiceProfile[];
  playback: ActivePlayback;
  onSnapshotChange: (snap: BatchQueueSnapshot) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
}

const SAMPLE_BULK_REELS = `# Reel 01: Ginto ng 1521
[curious] Alam mo ba, noong 1521, bago pa dumating ang mga Kastila, may mga datu na sa Pilipinas na literal na balot sa ginto mula ulo hanggang paa?
[pause 0.6]
[amused] Parang teleserye lang diba?

---

# Reel 02: Budget Watch (DOTr & DPWH)
[serious] Sa pinakahuling ulat ngayong 2026, nakatutok ang publiko sa bagong proyekto ng DOTr at DPWH na nagkakahalaga ng ₱1.5B.
[pause 0.6]
Ano nga ba ang makukuha ng bawat commuter dito?

---

# Reel 03: Late Night Trivia
[suspense] Hatinggabi na nang mapansin ng mga manlalayag ang kakaibang liwanag sa baybayin ng Manila Bay.
[pause 0.7]
[warm] Ito ang kwentong bihira mong marinig sa eskwelahan.`;

export const BatchQueueView: React.FC<Props> = ({
  snapshot,
  voices,
  playback,
  onSnapshotChange,
  onPlayTrack,
}) => {
  const [composerTab, setComposerTab] = useState<"bulk" | "single">("bulk");
  const [voiceId, setVoiceId] = useState<string>("jomar");
  const [format, setFormat] = useState<OutputFormat>("wav");
  const [smartIntonation, setSmartIntonation] = useState(true);
  const [singleTitle, setSingleTitle] = useState("");
  const [singleScript, setSingleScript] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [folderOpened, setFolderOpened] = useState(false);

  const voiceMap = useMemo(() => new Map(voices.map((v) => [v.id, v])), [voices]);

  const detectedBulkCount = useMemo(() => {
    if (!bulkText.trim()) return 0;
    return bulkText
      .split(/\r?\n\s*---+\s*\r?\n/)
      .map((b) => b.trim())
      .filter(Boolean).length;
  }, [bulkText]);

  const handleEnqueueSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleScript.trim() || submitting) return;
    setErr(null);
    setSubmitting(true);
    try {
      const res = await api.enqueueBatch({
        items: [
          {
            title: singleTitle.trim() || undefined,
            script: singleScript.trim(),
            voiceId,
            format,
            smartIntonation,
          },
        ],
      });
      onSnapshotChange(res.snapshot);
      setSingleTitle("");
      setSingleScript("");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to queue clip.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnqueueBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkText.trim() || submitting) return;
    setErr(null);
    setSubmitting(true);
    try {
      const res = await api.enqueueBatch({
        bulkText,
        voiceId,
        format,
        smartIntonation,
      });
      onSnapshotChange(res.snapshot);
      setBulkText("");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to queue scripts.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePause = async () => {
    const snap = snapshot.paused ? await api.startBatch() : await api.pauseBatch();
    onSnapshotChange(snap);
  };

  const handleClearCompleted = async () => {
    const res = await api.clearCompletedBatch();
    onSnapshotChange(res.snapshot);
  };

  const handleOpenFolder = async () => {
    try {
      await api.openOutputFolder();
      setFolderOpened(true);
      window.setTimeout(() => setFolderOpened(false), 1800);
    } catch {
      // ignore
    }
  };

  const finishedCount =
    snapshot.counts.completed + snapshot.counts.failed + snapshot.counts.cancelled;

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-7 bg-[#FAF8F4]">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DDD2] pb-5">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C84B31] font-semibold">
              Overnight Multi-Clip Factory · Audio + CapCut .SRT
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614]">
              Batch Script Queue
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 max-w-2xl">
              Queue 5 to 10 Filipino Reels, Shorts, or TikTok scripts at once. TinigLabs renders
              them one by one safely on your local GPU/CPU and saves both Studio HD audio and
              matching <code className="font-mono text-[#171614]">.srt</code> captions automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTogglePause}
              className={`btn-press h-9 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                snapshot.paused
                  ? "bg-emerald-600 hover:bg-emerald-700 border-emerald-700 text-white"
                  : "bg-white hover:bg-[#F3EFE7] border-[#DCD5C8] text-[#171614]"
              }`}
            >
              {snapshot.paused ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume Queue</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Queue</span>
                </>
              )}
            </button>

            {finishedCount > 0 && (
              <button
                type="button"
                onClick={handleClearCompleted}
                className="btn-press h-9 px-3 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#DCD5C8] text-xs font-medium text-stone-700 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-stone-500" />
                <span>Clear Done ({finishedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenFolder}
              className="btn-press h-9 px-3.5 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{folderOpened ? "Opened!" : "Output Folder"}</span>
            </button>
          </div>
        </div>

        {/* Status Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "Waiting", value: snapshot.counts.queued, tone: "text-[#171614]" },
            { label: "Rendering", value: snapshot.counts.running, tone: "text-[#C84B31]" },
            { label: "Completed", value: snapshot.counts.completed, tone: "text-emerald-700" },
            {
              label: "Queue State",
              value: snapshot.paused ? "Paused" : snapshot.running ? "Active" : "Idle",
              tone: snapshot.paused ? "text-amber-700" : snapshot.running ? "text-[#C84B31]" : "text-stone-500",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-white border border-[#E3DDD2] px-3 sm:px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0"
            >
              <span className="text-[10.5px] sm:text-[11px] font-mono uppercase tracking-wider text-stone-500 truncate">
                {stat.label}
              </span>
              <span className={`font-mono text-sm font-bold shrink-0 ${stat.tone}`}>{stat.value}</span>
            </div>
          ))}
        </div>

        {/* Composer Card */}
        <div className="rounded-2xl surface-card overflow-hidden">
          <div className="px-3.5 sm:px-5 py-3 border-b border-[#E3DDD2] bg-[#F7F4ED] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="grid grid-cols-2 sm:flex items-center bg-white border border-[#DFD8CA] rounded-lg p-0.5 w-full sm:w-auto max-w-full">
              <button
                type="button"
                onClick={() => setComposerTab("bulk")}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap min-w-0 ${
                  composerTab === "bulk"
                    ? "bg-[#171614] text-white"
                    : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Paste Multiple Scripts (---)</span>
                <span className="sm:hidden truncate">Bulk Scripts</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerTab("single")}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap min-w-0 ${
                  composerTab === "single"
                    ? "bg-[#171614] text-white"
                    : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Add 1 Clip</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="h-8 w-full sm:w-auto sm:max-w-[260px] min-w-0 rounded-lg bg-white border border-[#DCD5C8] px-2.5 text-xs font-medium text-[#171614] outline-none cursor-pointer truncate"
                aria-label="Default voice for batch clips"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.subtitle})
                  </option>
                ))}
              </select>

              <div className="flex items-center bg-white border border-[#DCD5C8] rounded-lg p-0.5">
                {(["wav", "mp3"] as OutputFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`px-2 py-1 rounded text-[10.5px] font-mono font-semibold uppercase cursor-pointer transition ${
                      format === f ? "bg-[#171614] text-white" : "text-stone-500 hover:text-[#171614]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#DCD5C8] text-[11px] font-medium text-[#171614] cursor-pointer">
                <input
                  type="checkbox"
                  checked={smartIntonation}
                  onChange={(e) => setSmartIntonation(e.target.checked)}
                  className="accent-[#C84B31]"
                />
                <span>Smart Pauses</span>
              </label>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {err && (
              <div className="mb-3 px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {err}
              </div>
            )}

            {composerTab === "bulk" ? (
              <form onSubmit={handleEnqueueBulk} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-stone-600">
                    Separate each script with <code className="font-mono px-1.5 py-0.5 rounded bg-[#F3EFE7] text-[#171614]">---</code> on its own line. Optional: start any block with <code className="font-mono px-1.5 py-0.5 rounded bg-[#F3EFE7] text-[#171614]"># Clip Title</code>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBulkText(SAMPLE_BULK_REELS)}
                    className="text-xs font-semibold text-[#C84B31] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Load 3 Sample Reels</span>
                  </button>
                </div>

                <textarea
                  rows={7}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"# Reel 01: History Hook\n[curious] Alam mo ba noong 1521?\n\n---\n\n# Reel 02: Next Topic\n[serious] Sa balitang ito ngayong 2026..."}
                  className="w-full rounded-xl bg-[#FAF8F4] border border-[#DCD5C8] focus:border-[#171614] p-3.5 text-xs sm:text-[13px] font-mono leading-relaxed text-[#171614] placeholder:text-stone-400 outline-none resize-y"
                />

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <span className="px-2.5 py-1 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[11px] font-mono text-stone-700">
                    {detectedBulkCount} {detectedBulkCount === 1 ? "clip" : "clips"} ready to queue
                  </span>
                  <button
                    type="submit"
                    disabled={submitting || detectedBulkCount === 0}
                    className="btn-press w-full sm:w-auto h-9 px-4 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-2xs transition cursor-pointer whitespace-nowrap"
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    <span>
                      Queue {detectedBulkCount || ""} {detectedBulkCount === 1 ? "Clip" : "Clips"} ({format.toUpperCase()} + SRT)
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleEnqueueSingle} className="space-y-3">
                <input
                  type="text"
                  value={singleTitle}
                  onChange={(e) => setSingleTitle(e.target.value)}
                  placeholder="Clip title (optional, e.g. Reel #15: Magellan)"
                  className="w-full h-9 rounded-lg bg-[#FAF8F4] border border-[#DCD5C8] focus:border-[#171614] px-3 text-xs text-[#171614] outline-none"
                />
                <textarea
                  rows={4}
                  value={singleScript}
                  onChange={(e) => setSingleScript(e.target.value)}
                  placeholder="Type or paste a Tagalog / Taglish script (supports [curious], [suspense], [pause 0.6], [voice: arturo])..."
                  className="w-full rounded-xl bg-[#FAF8F4] border border-[#DCD5C8] focus:border-[#171614] p-3.5 text-xs sm:text-sm leading-relaxed text-[#171614] placeholder:text-stone-400 outline-none resize-y"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting || !singleScript.trim()}
                    className="btn-press h-9 px-4 rounded-lg bg-[#C84B31] hover:bg-[#B23F27] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-2xs transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Queue ({format.toUpperCase()} + SRT)</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Live Queue List */}
        {snapshot.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5CDC0] bg-white p-10 text-center space-y-2">
            <ListChecks className="w-8 h-8 text-stone-300 mx-auto" />
            <div className="text-sm font-semibold text-[#171614]">Your Batch Queue is empty</div>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Paste multiple scripts above (or click <strong>+ Queue</strong> in Director Studio) to
              render a stack of voiceovers and CapCut <code className="font-mono">.srt</code>{" "}
              subtitles automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {snapshot.items.map((item) => {
              const voice = voiceMap.get(item.voiceId);
              const isPlayingThis = Boolean(
                item.audioUrl && playback.playing && playback.audioUrl === item.audioUrl,
              );
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl surface-card p-4 space-y-3 transition ${
                    item.status === "running"
                      ? "border-[#C84B31] ring-1 ring-[#C84B31]/20"
                      : ""
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <VoicePlate
                        id={item.voiceId}
                        avatarUrl={voice?.avatarUrl}
                        size="sm"
                        playing={isPlayingThis}
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#171614] truncate">
                            {item.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10px] font-mono font-semibold text-[#171614] uppercase">
                            {item.format} + SRT
                          </span>
                          {item.status === "running" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[10.5px] font-mono font-semibold text-[#C84B31]">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>{item.percent}%</span>
                            </span>
                          )}
                          {item.status === "queued" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E3DDD2] text-[10.5px] font-mono text-stone-600">
                              <Clock className="w-3 h-3" />
                              <span>Queued</span>
                            </span>
                          )}
                          {item.status === "completed" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10.5px] font-mono font-semibold text-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Done {item.durationSec ? `· ${item.durationSec}s` : ""}</span>
                            </span>
                          )}
                          {(item.status === "failed" || item.status === "cancelled") && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[10.5px] font-mono font-semibold text-rose-700">
                              <XCircle className="w-3 h-3" />
                              <span>{item.status === "cancelled" ? "Cancelled" : "Failed"}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-500 truncate">
                          {voice?.name || item.voiceId} · {item.message}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {item.status === "running" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.cancelBatchCurrent();
                            onSnapshotChange(res.snapshot);
                          }}
                          className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-current" />
                          <span>Stop</span>
                        </button>
                      )}

                      {item.status === "completed" && item.audioUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onPlayTrack(
                                {
                                  id: item.renderId || item.id,
                                  title: item.title,
                                  subtitle: `${voice?.name || item.voiceId} · ${item.durationSec ?? ""}s`,
                                  audioUrl: item.audioUrl!,
                                  srtUrl: item.srtUrl,
                                  filePath: item.filePath,
                                  fileName: item.fileName,
                                  srtFileName: item.srtFileName,
                                  durationSec: item.durationSec,
                                  badge: item.format.toUpperCase(),
                                },
                                true,
                              )
                            }
                            className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                              isPlayingThis
                                ? "bg-[#C84B31] text-white"
                                : "bg-[#171614] hover:bg-[#C84B31] text-white"
                            }`}
                          >
                            {isPlayingThis ? (
                              <Pause className="w-3 h-3 fill-current" />
                            ) : (
                              <Play className="w-3 h-3 fill-current" />
                            )}
                            <span>{isPlayingThis ? "Pause" : "Play"}</span>
                          </button>

                          <a
                            href={`${item.audioUrl}${item.audioUrl.includes("?") ? "&" : "?"}download=1`}
                            download={item.fileName || `${item.id}.${item.format}`}
                            className="h-8 px-2.5 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{item.format.toUpperCase()}</span>
                          </a>

                          {item.srtUrl && (
                            <a
                              href={`${item.srtUrl}?download=1`}
                              download={item.srtFileName || `${item.id}.srt`}
                              className="h-8 px-2.5 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1"
                              title="Download CapCut / Premiere .srt captions"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#C84B31]" />
                              <span>SRT</span>
                            </a>
                          )}
                        </>
                      )}

                      {(item.status === "failed" || item.status === "cancelled") && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.retryBatchItem(item.id);
                            onSnapshotChange(res.snapshot);
                          }}
                          className="h-8 px-3 rounded-lg bg-[#F3EFE7] hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}

                      {item.status !== "running" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.removeBatchItem(item.id);
                            onSnapshotChange(res.snapshot);
                          }}
                          className="h-8 w-8 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 inline-flex items-center justify-center cursor-pointer"
                          title="Remove from queue"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {item.status === "running" && (
                    <div className="h-1.5 w-full rounded-full bg-[#EFEAE0] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C84B31] transition-[width] duration-300"
                        style={{ width: `${Math.max(4, item.percent)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
