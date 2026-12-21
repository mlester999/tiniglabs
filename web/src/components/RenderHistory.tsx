import React, { useState } from "react";
import { Clock, Download, FolderOpen, Pause, Play, RotateCw, Search, Trash2 } from "lucide-react";
import { api } from "../api";
import { VoicePlate } from "./StudioVisualizer";
import type { RenderRecord } from "../types";
import type { ActivePlayback, PlayerTrack } from "./WaveformPlayer";

interface Props {
  renders: RenderRecord[];
  playback: ActivePlayback;
  onRefresh: () => void;
  onReloadToStudio: (record: RenderRecord) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean, forceRestart?: boolean) => void;
}

export const RenderHistory: React.FC<Props> = ({
  renders,
  playback,
  onRefresh,
  onReloadToStudio,
  onPlayTrack,
}) => {
  const [query, setQuery] = useState("");

  const filtered = renders.filter((r) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      r.script.toLowerCase().includes(q) ||
      r.voiceName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-7 bg-[#FAF8F4]">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E3DDD2] pb-5">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C84B31] font-semibold">
              Archive &amp; Raw Takes
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] mt-1">
              Render History
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Every render preserves a clean raw backup for 0.5s EQ &amp; de-esser re-mastering.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scripts or voices..."
              className="w-full rounded-lg bg-white border border-[#DCD5C8] pl-8 pr-3 py-2 text-xs text-[#171614] outline-none focus:border-[#171614]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5CDC0] bg-white p-12 text-center">
            <FolderOpen className="w-7 h-7 text-stone-300 mx-auto mb-2.5" />
            <div className="text-sm font-semibold text-[#171614]">No renders yet</div>
            <p className="text-xs text-stone-500 mt-1">
              Generate a take in Director Studio or via MCP from Claude Code / Codex to see it here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((r) => {
              const isThisPlaying = playback.playing && playback.audioUrl === r.audioUrl;
              return (
              <div
                key={r.id}
                className={`rounded-2xl surface-card hover:border-[#171614] p-4 flex flex-col md:flex-row md:items-center gap-4 transition ${
                  isThisPlaying ? "border-[#C84B31]" : ""
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    onClick={() =>
                      onPlayTrack(
                        {
                          id: r.id,
                          title: r.title,
                          subtitle: `${r.voiceName} · ${r.durationSec}s`,
                          audioUrl: r.audioUrl,
                          filePath: r.filePath,
                          fileName: r.fileName,
                          durationSec: r.durationSec,
                          peaks: r.peaks,
                          badge: r.format.toUpperCase(),
                        },
                        true,
                      )
                    }
                    aria-label={isThisPlaying ? `Pause ${r.title}` : `Play ${r.title}`}
                    aria-pressed={isThisPlaying}
                    className={`w-9 h-9 shrink-0 rounded-lg text-white flex items-center justify-center transition cursor-pointer ${
                      isThisPlaying
                        ? "bg-[#C84B31] hover:bg-[#B23F27]"
                        : "bg-[#171614] hover:bg-[#C84B31]"
                    }`}
                  >
                    {isThisPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>

                  <VoicePlate id={r.voiceId || r.voiceName} size="sm" playing={isThisPlaying} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#171614] truncate">{r.title}</span>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F3EFE7] text-[#C84B31] font-semibold">
                        {r.format}
                      </span>
                      <span className="text-[11px] text-stone-600">{r.voiceName}</span>
                      <span className="text-[11px] font-mono text-stone-400">
                        {r.durationSec}s · {r.beatCount} {r.beatCount === 1 ? "beat" : "beats"}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 line-clamp-2 mt-1 font-mono">{r.script}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-stone-400 mt-1.5 font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(r.createdAt).toLocaleString()}
                      </span>
                      <span className="truncate max-w-full">{r.filePath}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onReloadToStudio(r)}
                    className="px-3 py-1.5 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#E3DDD2] text-xs font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Load
                  </button>
                  <a
                    href={`${r.audioUrl}&download=1`}
                    download={r.fileName}
                    className="p-2 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#E3DDD2] text-[#171614] transition"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={async () => {
                      await api.deleteRender(r.id);
                      onRefresh();
                    }}
                    className="p-2 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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
