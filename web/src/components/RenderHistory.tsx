import React, { useState } from "react";
import { Clock, Download, FolderOpen, Play, RotateCw, Search, Trash2 } from "lucide-react";
import { api } from "../api";
import type { RenderRecord } from "../types";
import type { PlayerTrack } from "./WaveformPlayer";

interface Props {
  renders: RenderRecord[];
  onRefresh: () => void;
  onReloadToStudio: (record: RenderRecord) => void;
  onPlayTrack: (track: PlayerTrack, autoPlay?: boolean) => void;
}

export const RenderHistory: React.FC<Props> = ({
  renders,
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
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 bg-[#FAF9F6]">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-medium tracking-[-0.03em] text-[#111113]">Render History</h1>
            <p className="text-xs text-zinc-500 mt-1">
              Every take keeps a clean raw backup for 0.5s EQ/de-esser re-mastering.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scripts or voices..."
              className="w-full rounded-full bg-white border border-[#E2E0D9] pl-8 pr-3 py-2 text-xs text-[#111113] outline-none focus:border-[#111113]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DAD8D0] bg-white p-12 text-center">
            <FolderOpen className="w-7 h-7 text-zinc-300 mx-auto mb-2.5" />
            <div className="text-sm font-medium text-zinc-700">No renders yet</div>
            <p className="text-xs text-zinc-500 mt-1">
              Generate a take in Director Studio or via MCP from Claude Code / Codex to see it here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl surface-card hover:border-zinc-300 p-4 flex flex-col md:flex-row md:items-center gap-4 transition"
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
                    className="w-9 h-9 shrink-0 rounded-full bg-[#111113] hover:bg-zinc-800 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#111113] truncate">{r.title}</span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#F5F4F0] text-zinc-600">
                        {r.format}
                      </span>
                      <span className="text-[11px] text-zinc-600">{r.voiceName}</span>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {r.durationSec}s · {r.beatCount} {r.beatCount === 1 ? "beat" : "beats"}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 line-clamp-2 mt-1 font-mono">{r.script}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-zinc-400 mt-1.5 font-mono">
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
                    className="px-3 py-1.5 rounded-full bg-[#F5F4F0] hover:bg-[#EAE8E1] text-xs font-medium text-[#111113] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Load
                  </button>
                  <a
                    href={`${r.audioUrl}&download=1`}
                    download={r.fileName}
                    className="p-2 rounded-full bg-[#F5F4F0] hover:bg-[#EAE8E1] text-zinc-700 transition"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={async () => {
                      await api.deleteRender(r.id);
                      onRefresh();
                    }}
                    className="p-2 rounded-full hover:bg-rose-50 text-zinc-400 hover:text-rose-600 transition cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
