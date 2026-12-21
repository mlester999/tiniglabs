import React, { useState } from "react";
import {
  Clock,
  Download,
  FolderOpen,
  Play,
  RotateCw,
  Search,
  Trash2,
} from "lucide-react";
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

  const handleDelete = async (id: string) => {
    await api.deleteRender(id);
    onRefresh();
  };

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-100">Render History & Exports</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Every take keeps a clean raw backup so you can re-master EQ/de-esser in 0.5s or reload into Director Studio.
          </p>
        </div>

        <div className="relative w-72">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scripts or voices..."
            className="w-full rounded-xl bg-[#11131A] border border-white/[0.09] pl-8 pr-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/40"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#101218] p-12 text-center">
          <FolderOpen className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
          <div className="text-sm font-semibold text-zinc-300">No renders yet</div>
          <p className="text-xs text-zinc-500 mt-1">
            Render a Director Mode scene in the Studio or via MCP from Claude Code / Codex — it will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl bg-[#11131A] border border-white/[0.07] hover:border-white/[0.14] p-4 flex flex-col lg:flex-row lg:items-center gap-4 transition"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <button
                  onClick={() =>
                    onPlayTrack(
                      {
                        id: r.id,
                        title: r.title,
                        subtitle: `${r.voiceName} · ${r.durationSec}s · ${r.mastering.preset}`,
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
                  className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-zinc-950 border border-amber-500/30 flex items-center justify-center transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100 truncate">{r.title}</span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                      {r.format}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-zinc-400">
                      {r.voiceName}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {r.durationSec}s · {r.beatCount} {r.beatCount === 1 ? "beat" : "beats"} · {r.mastering.preset}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 line-clamp-2 mt-1 font-mono">{r.script}</p>
                  <div className="flex items-center gap-3 text-[10px] text-zinc-500 mt-1.5 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(r.createdAt).toLocaleString()}
                    </span>
                    <span className="truncate">{r.filePath}</span>
                  </div>
                </div>
              </div>

              {/* Mini Sparkline Waveform + Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden sm:flex items-center gap-[2px] h-8 w-28 px-2 rounded-lg bg-black/30">
                  {(r.peaks?.slice(0, 32) || []).map((p, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-full bg-amber-400/60"
                      style={{ height: `${Math.max(15, Math.round(p * 100))}%` }}
                    />
                  ))}
                </div>

                <button
                  onClick={() => onReloadToStudio(r)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-xs text-zinc-200 flex items-center gap-1.5 transition cursor-pointer"
                  title="Load script, voice, and mastering into Director Studio"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Load
                </button>
                <a
                  href={`${r.audioUrl}&download=1`}
                  download={r.fileName}
                  className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-zinc-300 transition"
                  title="Download file"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={() => handleDelete(r.id)}
                  className="p-2 rounded-lg hover:bg-rose-500/15 text-zinc-500 hover:text-rose-300 transition cursor-pointer"
                  title="Delete render"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
