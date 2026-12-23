import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { LiveEqBars } from "./StudioVisualizer";

export interface PlayerTrack {
  id: string;
  title: string;
  subtitle: string;
  audioUrl: string;
  srtUrl?: string;
  filePath?: string;
  fileName?: string;
  srtFileName?: string;
  durationSec?: number;
  peaks?: number[];
  badge?: string;
}

export interface ActivePlayback {
  trackId: string | null;
  audioUrl: string | null;
  playing: boolean;
}

export interface WaveformPlayerHandle {
  togglePlay: () => void;
  pause: () => void;
  playFromStart: () => void;
}

interface Props {
  track: PlayerTrack | null;
  autoPlay?: boolean;
  playNonce?: number;
  onPlayingChange?: (playing: boolean) => void;
}

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const WaveformPlayer = forwardRef<WaveformPlayerHandle, Props>(
  ({ track, autoPlay, playNonce = 0, onPlayingChange }, ref) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const onPlayingChangeRef = useRef(onPlayingChange);
    onPlayingChangeRef.current = onPlayingChange;

    const [canvasWidth, setCanvasWidth] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [rate, setRate] = useState(1);
    const [copied, setCopied] = useState(false);

    const setPlayState = (next: boolean) => {
      setPlaying(next);
      onPlayingChangeRef.current?.(next);
    };

    const togglePlay = () => {
      const audio = audioRef.current;
      if (!audio || !track) return;
      if (!audio.paused && !audio.ended) {
        audio.pause();
      } else {
        if (audio.ended || (Number.isFinite(audio.duration) && audio.duration > 0 && audio.currentTime >= audio.duration - 0.08)) {
          audio.currentTime = 0;
          setCurrentTime(0);
        }
        audio.play().catch(() => setPlayState(false));
      }
    };

    const playFromStart = () => {
      const audio = audioRef.current;
      if (!audio || !track) return;
      audio.currentTime = 0;
      setCurrentTime(0);
      audio.play().catch(() => setPlayState(false));
    };

    useImperativeHandle(
      ref,
      () => ({
        togglePlay,
        pause: () => audioRef.current?.pause(),
        playFromStart,
      }),
      [track],
    );

    useEffect(() => {
      setPlayState(false);
      setCurrentTime(0);
      setDuration(track?.durationSec || 0);
      const audio = audioRef.current;
      if (!audio || !track) return;
      audio.src = track.audioUrl;
      audio.playbackRate = rate;
      audio.load();
      if (autoPlay) {
        audio.play().catch(() => setPlayState(false));
      }
    }, [track?.audioUrl, track?.id, playNonce]);

    useEffect(() => {
      if (audioRef.current) audioRef.current.playbackRate = rate;
    }, [rate]);

    useEffect(() => {
      const el = wrapRef.current;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        setCanvasWidth(Math.floor(entries[0]?.contentRect.width || 0));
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
              0.16 + 0.36 * Math.abs(Math.sin(i * 0.33)) * Math.abs(Math.cos(i * 0.14)),
            );
      const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
      const barCount = Math.min(bars.length, Math.max(24, Math.floor(w / 5)));
      const gap = 2;
      const barW = Math.max(1.6, (w - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        const srcIdx = Math.min(bars.length - 1, Math.floor((i / barCount) * bars.length));
        const x = i * (barW + gap);
        const amp = Math.max(0.08, bars[srcIdx]);
        const barH = Math.max(3, amp * (h - 6));
        const y = (h - barH) / 2;
        const frac = i / barCount;
        ctx.fillStyle = frac <= progress ? "#C84B31" : "rgba(23,22,20,0.18)";
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 1.2);
        ctx.fill();
      }
    }, [track, currentTime, duration, canvasWidth]);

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
      <div className="shrink-0 border-t border-[#DFD8CA] bg-white px-3 sm:px-5 py-2.5 md:py-0 md:h-[68px] flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
        <audio
          ref={audioRef}
          onPlay={() => setPlayState(true)}
          onPause={() => setPlayState(false)}
          onEnded={() => setPlayState(false)}
          onError={() => setPlayState(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration)) {
              setDuration(e.currentTarget.duration);
            }
          }}
        />

        <div className="flex items-center justify-between gap-2 sm:gap-3 md:w-[215px] lg:w-[260px] xl:w-[280px] shrink-0 min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <button
              onClick={togglePlay}
              disabled={!track}
              title={playing ? "Pause" : "Play"}
              aria-label={playing ? "Pause audio" : "Play audio"}
              className={`btn-press w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer shrink-0 disabled:cursor-not-allowed shadow-2xs ${
                playing
                  ? "bg-[#C84B31] text-white"
                  : "bg-[#171614] hover:bg-[#C84B31] disabled:bg-stone-200 disabled:text-stone-400 text-white"
              }`}
            >
              {playing ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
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
              aria-label="Restart audio"
              className="hidden sm:flex w-7 h-7 rounded-md border border-[#E3DDD2] hover:bg-[#F3EFE7] disabled:opacity-30 items-center justify-center text-stone-500 hover:text-[#171614] transition cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
            </button>

            <div className="min-w-0 flex-1">
              {track ? (
                <>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-[#171614] truncate">
                      {track.title}
                    </span>
                    {track.badge && (
                      <span
                        className={`hidden min-[360px]:inline-flex text-[9.5px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 items-center gap-1 whitespace-nowrap max-w-[96px] sm:max-w-none truncate ${
                          playing
                            ? "bg-[#C84B31]/10 text-[#C84B31] border-[#C84B31]/25"
                            : "bg-emerald-50 text-emerald-800 border-emerald-200"
                        }`}
                      >
                        {playing && <LiveEqBars colorClass="bg-[#C84B31]" />}
                        <span className="truncate">{track.badge}</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate">{track.subtitle}</div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-stone-400 text-xs truncate">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Select a voice or render a scene</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <button
              onClick={() => setRate((r) => (r === 1 ? 1.15 : r === 1.15 ? 0.85 : 1))}
              className="h-8 px-2 rounded-md border border-[#E3DDD2] text-[10.5px] font-mono text-stone-700 cursor-pointer"
              title="Playback speed"
            >
              {rate}x
            </button>
            {track?.srtUrl && (
              <a
                href={`${track.srtUrl}${track.srtUrl.includes("?") ? "&" : "?"}download=1`}
                download={
                  track.srtFileName ||
                  (track.fileName ? track.fileName.replace(/\.(wav|mp3)$/i, ".srt") : "tiniglabs.srt")
                }
                className="h-8 px-2 rounded-md bg-white text-[#171614] border border-[#E3DDD2] inline-flex items-center gap-1 text-[10px] font-semibold"
                title="Download .srt captions"
              >
                <FileText className="w-3.5 h-3.5 text-[#C84B31]" />
                <span className="hidden min-[380px]:inline">SRT</span>
              </a>
            )}
            {track && (
              <a
                href={`${track.audioUrl}${track.audioUrl.includes("?") ? "&" : "?"}download=1`}
                download={track.fileName || "tiniglabs.wav"}
                className="h-8 w-8 rounded-md bg-[#F3EFE7] text-[#171614] border border-[#E3DDD2] inline-flex items-center justify-center"
                title="Download audio"
                aria-label="Download audio"
              >
                <Download className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 flex items-center gap-2.5 min-w-0 overflow-hidden">
          <span className="text-[11px] font-mono text-stone-600 w-9 text-right shrink-0">
            {fmtTime(currentTime)}
          </span>
          <div ref={wrapRef} className="flex-1 min-w-0 h-8 md:h-9 overflow-hidden">
            <canvas
              ref={canvasRef}
              onClick={handleSeek}
              className="w-full h-full block cursor-pointer rounded"
            />
          </div>
          <span className="text-[11px] font-mono text-stone-400 w-9 shrink-0">
            {fmtTime(duration)}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
          <button
            onClick={() => setRate((r) => (r === 1 ? 1.15 : r === 1.15 ? 0.85 : 1))}
            className="px-2 lg:px-2.5 py-1.5 rounded-md border border-[#E3DDD2] hover:bg-[#F3EFE7] text-[11px] font-mono text-stone-700 transition cursor-pointer whitespace-nowrap"
            title="Playback speed"
          >
            {rate}x
          </button>

          {track?.filePath && (
            <button
              onClick={copyPath}
              className="px-2.5 lg:px-3 py-1.5 rounded-md border border-[#E3DDD2] hover:bg-[#F3EFE7] text-xs font-medium text-stone-700 flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              title="Copy absolute file path"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">{copied ? "Copied" : "Path"}</span>
            </button>
          )}

          {track?.srtUrl && (
            <a
              href={`${track.srtUrl}${track.srtUrl.includes("?") ? "&" : "?"}download=1`}
              download={
                track.srtFileName ||
                (track.fileName ? track.fileName.replace(/\.(wav|mp3)$/i, ".srt") : "tiniglabs.srt")
              }
              className="px-2.5 py-1.5 rounded-md border border-[#E3DDD2] hover:bg-[#F3EFE7] text-xs font-semibold text-[#171614] flex items-center gap-1 transition whitespace-nowrap"
              title="Download CapCut / Premiere .srt subtitles"
            >
              <FileText className="w-3.5 h-3.5 text-[#C84B31]" />
              <span>SRT</span>
            </a>
          )}

          {track && (
            <a
              href={`${track.audioUrl}${track.audioUrl.includes("?") ? "&" : "?"}download=1`}
              download={track.fileName || "tiniglabs.wav"}
              className="px-3 lg:px-3.5 py-1.5 rounded-md bg-[#171614] hover:bg-[#C84B31] text-xs font-medium text-white flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </a>
          )}
        </div>
      </div>
    );
  },
);

WaveformPlayer.displayName = "WaveformPlayer";
