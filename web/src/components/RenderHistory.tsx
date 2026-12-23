import React, { useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Clapperboard,
  Copy,
  Download,
  FileAudio,
  FileText,
  FolderOpen,
  Mic,
  Pause,
  Play,
  Search,
  Timer,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import { LiveEqBars, VoicePlate } from "./StudioVisualizer";
import type { RenderRecord, VoiceProfile } from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

interface Props {
  renders: RenderRecord[];
  voices?: VoiceProfile[];
  playback: ActivePlayback;
  onRefresh: () => void;
  onReloadToStudio: (record: RenderRecord) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
}

function formatReadableDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  return days === 1 ? "Yesterday" : `${days}d ago`;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const RenderHistory: React.FC<Props> = ({
  renders,
  voices = [],
  playback,
  onRefresh,
  onReloadToStudio,
  onPlayTrack,
}) => {
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [folderOpened, setFolderOpened] = useState(false);

  const voiceAvatarMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of voices) {
      if (v.avatarUrl) map.set(v.id, v.avatarUrl);
    }
    return map;
  }, [voices]);

  const filtered = renders.filter((r) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      r.script.toLowerCase().includes(q) ||
      r.voiceName.toLowerCase().includes(q) ||
      r.fileName.toLowerCase().includes(q)
    );
  });

  const handleCopyPath = (id: string, filePath: string) => {
    navigator.clipboard.writeText(filePath).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  };

  const handleRevealFile = async (id: string) => {
    try {
      await api.revealRender(id);
      setOpenedId(id);
      window.setTimeout(() => setOpenedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      // ignore if headless or unavailable
    }
  };

  const handleOpenOutputFolder = async () => {
    try {
      await api.openOutputFolder();
      setFolderOpened(true);
      window.setTimeout(() => setFolderOpened(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-7 bg-[#FAF8F4]">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DDD2] pb-5">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C84B31] font-semibold">
              Saved Voiceovers · 100% Local on Your PC
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614]">
              Render History
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 max-w-xl">
              Every voiceover is saved locally on your computer in Studio HD quality, ready to
              replay, re-polish in 0.5s, or open directly in your folder.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto shrink-0">
            <div className="relative flex-1 min-w-[160px] sm:w-60">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search scripts or voices..."
                className="w-full h-9 rounded-lg bg-white border border-[#DCD5C8] pl-8 pr-3 text-xs text-[#171614] outline-none focus:border-[#171614] transition"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenOutputFolder}
              className="btn-press h-9 px-3.5 rounded-lg bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
              title="Open your local TinigLabs saved audio folder"
            >
              {folderOpened ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Opened!</span>
                </>
              ) : (
                <>
                  <FolderOpen className="w-3.5 h-3.5 text-[#C84B31]" />
                  <span>Open Folder</span>
                </>
              )}
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5CDC0] bg-white p-12 text-center space-y-2">
            <FolderOpen className="w-8 h-8 text-stone-300 mx-auto" />
            <div className="text-sm font-semibold text-[#171614]">
              {query.trim() ? "No matching voiceovers found" : "No saved voiceovers yet"}
            </div>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              {query.trim()
                ? "Try a different voice name or script keyword."
                : "Generate a voiceover on Home, in Director Studio, or via Claude Code / Codex to see it archived here."}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filtered.map((r, idx) => {
              const isThisPlaying = playback.playing && playback.audioUrl === r.audioUrl;
              const avatarUrl = voiceAvatarMap.get(r.voiceId);
              const sizeStr = formatFileSize(r.sizeBytes);
              const durStr = `${Number(r.durationSec.toFixed(1))}s`;
              const lineCountLabel = r.beatCount === 1 ? "Single Take" : `${r.beatCount} lines`;

              return (
                <div
                  key={r.id}
                  style={{ animationDelay: `${Math.min(idx, 6) * 35}ms` }}
                  className={`card-rise card-lift relative rounded-2xl surface-card p-4 sm:p-5 space-y-3.5 overflow-hidden ${
                    isThisPlaying
                      ? "border-[#C84B31] ring-1 ring-[#C84B31]/25"
                      : "hover:border-[#C7BEB0]"
                  }`}
                >
                  {isThisPlaying && (
                    <span className="absolute top-0 inset-x-0 h-[2.5px] bg-[#C84B31]" />
                  )}

                  {/* Top Row: Play + Avatar + Title + Structured Spec Badges + Primary Actions */}
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3.5">
                    <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          onPlayTrack(
                            {
                              id: r.id,
                              title: r.title,
                              subtitle: `${r.voiceName} · ${durStr}`,
                              audioUrl: r.audioUrl,
                              srtUrl: r.srtUrl || `/api/renders/${encodeURIComponent(r.id)}/srt`,
                              filePath: r.filePath,
                              fileName: r.fileName,
                              srtFileName: r.srtFileName,
                              durationSec: r.durationSec,
                              peaks: r.peaks,
                              badge: `Studio HD · ${r.format.toUpperCase()}`,
                            },
                            true,
                          )
                        }
                        aria-label={isThisPlaying ? `Pause ${r.title}` : `Play ${r.title}`}
                        aria-pressed={isThisPlaying}
                        className={`btn-press w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl text-white flex items-center justify-center cursor-pointer shadow-2xs mt-0.5 ${
                          isThisPlaying
                            ? "bg-[#C84B31] hover:bg-[#B23F27]"
                            : "bg-[#171614] hover:bg-[#C84B31]"
                        }`}
                      >
                        {isThisPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>

                      <span className="hidden min-[380px]:inline-flex shrink-0">
                        <VoicePlate
                          id={r.voiceId || r.voiceName}
                          avatarUrl={avatarUrl}
                          size="md"
                          playing={isThisPlaying}
                        />
                      </span>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[14px] sm:text-[15px] font-semibold text-[#171614] leading-snug break-words">
                            {r.title}
                          </h2>
                          {isThisPlaying && (
                            <span className="h-6 px-2 rounded-md bg-[#C84B31]/10 border border-[#C84B31]/25 text-[#C84B31] text-[10.5px] font-mono font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                              <LiveEqBars colorClass="bg-[#C84B31]" />
                              <span>Playing</span>
                            </span>
                          )}
                        </div>

                        {/* Crisp Structured Metadata Badges (Zero Plain Text Clutter!) */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[11px] font-semibold text-[#171614] whitespace-nowrap">
                            <Mic className="w-3 h-3 text-[#C84B31] shrink-0" />
                            <span>{r.voiceName}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10.5px] font-mono font-semibold text-emerald-800 whitespace-nowrap">
                            <span>Studio HD · {r.format.toUpperCase()}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#E3DDD2] text-[10.5px] font-mono font-semibold text-[#171614] whitespace-nowrap">
                            <Timer className="w-3 h-3 text-stone-500 shrink-0" />
                            <span>{durStr}</span>
                          </span>

                          <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] text-[10.5px] font-medium text-stone-600 whitespace-nowrap">
                            {lineCountLabel}
                          </span>

                          {sizeStr && (
                            <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E1D6] text-[10.5px] font-mono text-stone-500 whitespace-nowrap">
                              {sizeStr}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Primary Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReloadToStudio(r)}
                        className="btn-press h-8 px-2.5 sm:px-3 rounded-lg bg-[#171614] hover:bg-[#C84B31] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-2xs"
                        title="Open in Director Studio to edit or apply 0.5s Sound Polish"
                      >
                        <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit in Studio</span>
                      </button>

                      <a
                        href={`${r.audioUrl}&download=1`}
                        download={r.fileName}
                        className="btn-press h-8 px-2.5 sm:px-3 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 whitespace-nowrap"
                        title={`Download ${r.fileName}`}
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>Download</span>
                      </a>

                      <a
                        href={`${r.srtUrl || `/api/renders/${encodeURIComponent(r.id)}/srt`}?download=1`}
                        download={r.srtFileName || r.fileName.replace(/\.(wav|mp3)$/i, ".srt")}
                        className="btn-press h-8 px-2 sm:px-2.5 rounded-lg bg-white hover:bg-[#F3EFE7] border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1 whitespace-nowrap"
                        title="Download CapCut / Premiere .srt captions"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                        <span>SRT</span>
                      </a>

                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteRender(r.id);
                          onRefresh();
                        }}
                        className="btn-press h-8 w-8 rounded-lg border border-transparent hover:border-rose-200 hover:bg-rose-50 text-stone-400 hover:text-rose-600 inline-flex items-center justify-center cursor-pointer"
                        title="Delete saved take"
                        aria-label={`Delete ${r.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clean Script Quote Box */}
                  <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-3.5 py-2.5 text-xs sm:text-[13px] text-stone-700 leading-relaxed">
                    <p className="line-clamp-2 break-words">{r.script}</p>
                  </div>

                  {/* Bottom Local File & Date Strip (Interactive Buttons Instead of Raw Long Path!) */}
                  <div className="pt-2.5 border-t border-[#F1ECE2] flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
                      <span className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F4] border border-[#E7E1D6] text-[11px] font-medium text-stone-700 max-w-full">
                        <Calendar className="w-3 h-3 text-[#C84B31] shrink-0" />
                        <span>{formatReadableDate(r.createdAt)}</span>
                        <span className="text-stone-300">·</span>
                        <span className="text-stone-500 font-normal">
                          {formatRelativeTime(r.createdAt)}
                        </span>
                      </span>

                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7F4ED] border border-[#E7E1D6] text-[11px] font-mono text-stone-600 max-w-full sm:max-w-[320px] min-w-0"
                        title={r.filePath}
                      >
                        <FileAudio className="w-3 h-3 text-stone-400 shrink-0" />
                        <span className="truncate">{r.fileName}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRevealFile(r.id)}
                        className="btn-press h-7 px-2.5 rounded-lg bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-[11px] font-semibold text-[#171614] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-2xs"
                        title={`Show ${r.fileName} in your local file explorer`}
                      >
                        {openedId === r.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>Opened!</span>
                          </>
                        ) : (
                          <>
                            <FolderOpen className="w-3 h-3 text-[#C84B31] shrink-0" />
                            <span>Open in Folder</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyPath(r.id, r.filePath)}
                        className="btn-press h-7 px-2.5 rounded-lg bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E3DDD2] text-[11px] font-medium text-stone-700 hover:text-[#171614] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        title={`Copy full local path: ${r.filePath}`}
                      >
                        {copiedId === r.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-700 shrink-0" />
                            <span className="text-emerald-800 font-semibold">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-stone-500 shrink-0" />
                            <span>Copy Path</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
