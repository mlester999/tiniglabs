import React, { useEffect, useRef } from "react";

interface VisualizerProps {
  seed: string;
  active?: boolean;
  height?: number;
}

/**
 * Bespoke Tinig Broadcast Studio Harmonic Spectrum Canvas.
 * Subtle calibrated dB grid + silky multi-harmonic audio wave ribbon
 * that breathes gently at idle and energizes smoothly when active.
 */
export const StudioVisualizer: React.FC<VisualizerProps> = ({
  seed,
  active = false,
  height = 84,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 33 + seed.charCodeAt(i)) | 0;
    const phaseOffset = (Math.abs(hash) % 100) / 15;

    let rafId = 0;
    let t = phaseOffset;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle studio centerline & reference dB hairlines
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      for (const frac of [0.25, 0.5, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(0, Math.round(h * frac) + 0.5);
        ctx.lineTo(w, Math.round(h * frac) + 0.5);
        ctx.stroke();
      }

      // Precision studio vertical frequency bars
      const barStep = 6;
      const count = Math.floor(w / barStep);
      const midY = h / 2;
      const energy = active ? 1.0 : 0.45;

      for (let i = 0; i < count; i++) {
        const nx = i / Math.max(1, count - 1);
        const envelope = Math.sin(nx * Math.PI); // natural studio taper at edges
        const harmonic =
          0.5 * Math.sin(nx * 14 + t * 1.4) +
          0.32 * Math.cos(nx * 29 - t * 2.1 + phaseOffset) +
          0.18 * Math.sin(nx * 51 + t * 0.9);
        const amp = Math.max(0.06, Math.abs(harmonic) * envelope * energy);
        const bh = Math.max(3, amp * (h - 14));
        const x = i * barStep + 1;

        const isCenter = nx > 0.28 && nx < 0.72;
        ctx.fillStyle = isCenter
          ? `rgba(249, 115, 22, ${(0.35 + amp * 0.65).toFixed(2)})`
          : `rgba(245, 245, 247, ${(0.12 + amp * 0.28).toFixed(2)})`;
        ctx.beginPath();
        ctx.roundRect(x, midY - bh / 2, 2.4, bh, 1.2);
        ctx.fill();
      }

      t += active ? 0.045 : 0.014;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [seed, active]);

  return (
    <div ref={wrapRef} className="w-full relative overflow-hidden" style={{ height }}>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

/**
 * Art-directed Talent Avatar Medallion — gives every Filipino voice real studio presence.
 */
export const TalentAvatar: React.FC<{
  name: string;
  category: string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
}> = ({ name, category, size = "md", active = false }) => {
  const initials = name.slice(0, 2).toUpperCase();
  const tone = category.includes("News")
    ? { bg: "linear-gradient(135deg, #2B1D14 0%, #151210 100%)", ring: "#F97316", text: "#FDBA74" }
    : category.includes("Storytelling")
      ? { bg: "linear-gradient(135deg, #2A2314 0%, #141310 100%)", ring: "#EAB308", text: "#FDE047" }
      : category.includes("Documentary")
        ? { bg: "linear-gradient(135deg, #1A1D29 0%, #111216 100%)", ring: "#94A3B8", text: "#CBD5E1" }
        : { bg: "linear-gradient(135deg, #291A22 0%, #141113 100%)", ring: "#FB7185", text: "#FDA4AF" };

  const dims =
    size === "sm"
      ? "w-7 h-7 text-[10px]"
      : size === "lg"
        ? "w-11 h-11 text-sm"
        : "w-9 h-9 text-xs";

  return (
    <div
      className={`${dims} rounded-full shrink-0 flex items-center justify-center font-mono font-bold tracking-tight relative select-none`}
      style={{
        background: tone.bg,
        color: tone.text,
        boxShadow: active
          ? `0 0 0 1.5px ${tone.ring}, 0 0 0 4px rgba(249,115,22,0.14)`
          : `0 0 0 1px rgba(255,255,255,0.12)`,
      }}
    >
      {initials}
      {/* Subtle acoustic disc highlight */}
      <span
        className="absolute inset-0.5 rounded-full pointer-events-none"
        style={{ border: "1px solid rgba(255,255,255,0.06)" }}
      />
    </div>
  );
};
