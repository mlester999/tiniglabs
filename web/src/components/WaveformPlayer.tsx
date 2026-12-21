import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from "lucide-react";

export interface PlayerTrack {
  id: string;
  title: string;
  subtitle: string;
  audioUrl: string;
  filePath?: string;
  fileName?: string;
  durationSec?: number;
  peaks?: number[];
  badge?: string;
}

interface Props {
  track: PlayerTrack | null;
  autoPlay?: boolean;
}

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const WaveformPlayer: React.FC<Props> = ({ track, autoPlay }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(track?.durationSec || 0);
    const audio = audioRef.current;
    if (!audio || !track) return;
    audio.src = track.audioUrl;
    audio.playbackRate = rate;
    audio.load();
    if (autoPlay) {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => {});
    }
  }, [track?.audioUrl, track?.id]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width || 0;
      setCanvasWidth(Math.floor(w));
    });
    ro.observe(el);
    setCanvasWidth(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const bars =
      track?.peaks && track.peaks.length > 0
        ? track.peaks
        : Array.from({ length: 96 }, (_, i) =>
            0.14 + 0.35 * Math.abs(Math.sin(i * 0.33)) * Math.abs(Math.cos(i * 0.14)),
          );
    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barCount = Math.min(bars.length, Math.max(24, Math.floor(w / 5)));
    const gap = 2;
    const barW = Math.max(1.5, (w - gap * (barCount - 1)) / barCount);

    for (let i = 0; i < barCount; i++) {
      const srcIdx = Math.min(bars.length - 1, Math.floor((i / barCount) * bars.length));
      const x = i * (barW + gap);
      const amp = Math.max(0.08, bars[srcIdx]);
      const barH = Math.max(4, amp * (h - 6));
      const y = (h - barH) / 2;
      const frac = i / barCount;
      ctx.fillStyle = frac <= progress ? "#F59E0B" : "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 2);
      ctx.fill();
    }
  }, [track, currentTime, duration, canvasWidth]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => {});
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || !duration) return;
    const rect = canvas.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = frac * duration;
    setCurrentTime(audio.currentTime);
  };

  const copyPath = () => {
    if (!track?.filePath) return;
    navigator.clipboard.writeText(track.filePath).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="h-[78px] shrink-0 border-t border-white/[0.08] bg-[#0D0F14]/95 backdrop-blur-xl px-5 flex items-center gap-4">
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => setPlaying(false)}
      />

      {/* Transport Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={togglePlay}
          disabled={!track}
          title={playing ? "Pause" : "Play"}
          className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-600 text-zinc-950 flex items-center justify-center transition shadow-lg shadow-amber-500/20 cursor-pointer disabled:cursor-not-allowed"
        >
          {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>
        <button
          onClick={() => {
            if (audioRef.current) {
              audioRef.current.currentTime = 0;
              setCurrentTime(0);
            }
          }}
          disabled={!track}
          title="Restart"
          className="w-8 h-8 rounded-lg border border-white/[0.08] hover:bg-white/[0.06] disabled:opacity-30 flex items-center justify-center text-zinc-400 hover:text-zinc-100 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Track Metadata */}
      <div className="w-52 shrink-0 min-w-0">
        {track ? (
          <>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-100 truncate">{track.title}</span>
              {track.badge && (
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 shrink-0">
                  {track.badge}
                </span>
              )}
            </div>
            <div className="text-xs text-zinc-400 truncate mt-0.5">{track.subtitle}</div>
          </>
        ) : (
          <div className="flex items-center gap-2 text-zinc-500 text-xs">
            <Volume2 className="w-4 h-4" />
            <span>No audio loaded yet — preview a voice or render a scene</span>
          </div>
        )}
      </div>

      {/* Interactive Canvas Waveform */}
      <div className="flex-1 flex items-center gap-3 min-w-0 overflow-hidden">
        <span className="text-[11px] font-mono text-zinc-400 w-9 text-right shrink-0">
          {fmtTime(currentTime)}
        </span>
        <div ref={wrapRef} className="flex-1 min-w-0 h-11 overflow-hidden">
          <canvas
            ref={canvasRef}
            onClick={handleSeek}
            className="w-full h-full block cursor-pointer rounded-md"
          />
        </div>
        <span className="text-[11px] font-mono text-zinc-500 w-9 shrink-0">
          {fmtTime(duration)}
        </span>
      </div>

      {/* Speed & Export Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => setRate((r) => (r === 1 ? 1.15 : r === 1.15 ? 0.85 : 1))}
          className="px-2 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-[11px] font-mono text-zinc-300 transition cursor-pointer"
          title="Playback speed"
        >
          {rate}x
        </button>

        {track?.filePath && (
          <button
            onClick={copyPath}
            className="px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-xs text-zinc-300 flex items-center gap-1.5 transition cursor-pointer"
            title="Copy absolute file path"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Path"}</span>
          </button>
        )}

        {track && (
          <a
            href={`${track.audioUrl}${track.audioUrl.includes("?") ? "&" : "?"}download=1`}
            download={track.fileName || "voxdirector.wav"}
            className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </a>
        )}
      </div>
    </div>
  );
};
