import React, { useEffect, useRef } from "react";
import { Check } from "lucide-react";

/**
 * Curated organic multi-stop grainy gradient palettes per Filipino voice talent
 * (inspired by luxury acoustic spheres — every talent has a distinct collectible orb!)
 */
const ORB_PALETTES: Record<string, { c1: string; c2: string; c3: string; c4: string }> = {
  arturo:   { c1: "#F97316", c2: "#B45309", c3: "#292524", c4: "#FDBA74" },
  jomar:    { c1: "#6366F1", c2: "#F97316", c3: "#FDE047", c4: "#C084FC" },
  marco:    { c1: "#0EA5E9", c2: "#4F46E5", c3: "#1E1B4B", c4: "#7DD3FC" },
  ramon:    { c1: "#DC2626", c2: "#EA580C", c3: "#451A03", c4: "#FED7AA" },
  ernesto:  { c1: "#334155", c2: "#1E293B", c3: "#D97706", c4: "#94A3B8" },
  miggy:    { c1: "#F59E0B", c2: "#EC4899", c3: "#7C3AED", c4: "#FEF08A" },
  paolo:    { c1: "#FB7185", c2: "#F97316", c3: "#EAB308", c4: "#FDE68A" },
  bong:     { c1: "#E11D48", c2: "#F59E0B", c3: "#4338CA", c4: "#FDA4AF" },
  dante:    { c1: "#0F766E", c2: "#1D4ED8", c3: "#172554", c4: "#99F6E4" },
  benjie:   { c1: "#D97706", c2: "#78350F", c3: "#F59E0B", c4: "#FDE68A" },
  lito:     { c1: "#1E3A8A", c2: "#312E81", c3: "#F97316", c4: "#818CF8" },
  clarisse: { c1: "#EC4899", c2: "#F43F5E", c3: "#F59E0B", c4: "#FBCFE8" },
  trixie:   { c1: "#06B6D4", c2: "#3B82F6", c3: "#F472B6", c4: "#A5F3FC" },
};

function paletteFor(idOrName: string) {
  const key = idOrName.toLowerCase().split(" ")[0];
  if (ORB_PALETTES[key]) return ORB_PALETTES[key];
  let h = 0;
  for (let i = 0; i < idOrName.length; i++) h = (h * 31 + idOrName.charCodeAt(i)) | 0;
  const list = Object.values(ORB_PALETTES);
  return list[Math.abs(h) % list.length];
}

/**
 * Tactile Luminous Grainy Voice Orb with optional ElevenLabs-style cutout check badge!
 */
export const VoiceOrb: React.FC<{
  id: string;
  size?: "xs" | "sm" | "md" | "lg";
  selected?: boolean;
  ringBg?: string;
}> = ({ id, size = "md", selected = false, ringBg = "#F5F4F0" }) => {
  const p = paletteFor(id);
  const px = size === "xs" ? 18 : size === "sm" ? 24 : size === "lg" ? 44 : 32;
  const uid = `orb_${id.replace(/[^a-z0-9]/gi, "")}_${size}`;

  return (
    <span className="relative inline-flex shrink-0" style={{ width: px, height: px }}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        className="rounded-full block shadow-xs"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`${uid}_g1`} cx="30%" cy="28%" r="78%">
            <stop offset="0%" stopColor={p.c4} />
            <stop offset="42%" stopColor={p.c1} />
            <stop offset="78%" stopColor={p.c2} />
            <stop offset="100%" stopColor={p.c3} />
          </radialGradient>
          <radialGradient id={`${uid}_g2`} cx="75%" cy="76%" r="55%">
            <stop offset="0%" stopColor={p.c3} stopOpacity="0.85" />
            <stop offset="100%" stopColor={p.c3} stopOpacity="0" />
          </radialGradient>
          <filter id={`${uid}_grain`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.16" />
            </feComponentTransfer>
          </filter>
          <clipPath id={`${uid}_clip`}>
            <circle cx="24" cy="24" r="24" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${uid}_clip)`}>
          <rect width="48" height="48" fill={`url(#${uid}_g1)`} />
          <rect width="48" height="48" fill={`url(#${uid}_g2)`} />
          <circle cx="15" cy="14" r="10" fill="#ffffff" fillOpacity="0.22" />
          <rect width="48" height="48" filter={`url(#${uid}_grain)`} />
        </g>
        <circle cx="24" cy="24" r="23.4" fill="none" stroke="rgba(17,17,19,0.10)" strokeWidth="1.2" />
      </svg>

      {/* Crisp black cutout check badge on top-right when selected */}
      {selected && (
        <span
          className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#111113] text-white flex items-center justify-center"
          style={{ boxShadow: `0 0 0 2px ${ringBg}` }}
        >
          <Check className="w-2 h-2 stroke-[3]" />
        </span>
      )}
    </span>
  );
};

/**
 * Tiny crisp Philippine Flag circle badge (for Tagalog / Taglish language selector pill)
 */
export const PhFlagBadge: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className="rounded-full shrink-0 border border-black/10"
    aria-hidden="true"
  >
    <clipPath id="ph_flag_clip">
      <circle cx="12" cy="12" r="12" />
    </clipPath>
    <g clipPath="url(#ph_flag_clip)">
      <rect width="24" height="12" y="0" fill="#0038A8" />
      <rect width="24" height="12" y="12" fill="#CE1126" />
      <polygon points="0,0 11,12 0,24" fill="#FFFFFF" />
      <circle cx="4.3" cy="12" r="2.3" fill="#FCD116" />
    </g>
  </svg>
);

/**
 * Clean light-studio acoustic spectrum visualizer canvas
 */
export const StudioVisualizer: React.FC<{
  seed: string;
  active?: boolean;
  height?: number;
}> = ({ seed, active = false, height = 56 }) => {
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

      const barStep = 5;
      const count = Math.floor(w / barStep);
      const midY = h / 2;
      const energy = active ? 1.0 : 0.42;

      for (let i = 0; i < count; i++) {
        const nx = i / Math.max(1, count - 1);
        const envelope = Math.sin(nx * Math.PI);
        const harmonic =
          0.52 * Math.sin(nx * 14 + t * 1.4) +
          0.3 * Math.cos(nx * 29 - t * 2.0 + phaseOffset) +
          0.18 * Math.sin(nx * 49 + t * 0.9);
        const amp = Math.max(0.06, Math.abs(harmonic) * envelope * energy);
        const bh = Math.max(3, amp * (h - 10));
        const x = i * barStep + 1;

        ctx.fillStyle = active
          ? `rgba(17, 17, 19, ${(0.25 + amp * 0.65).toFixed(2)})`
          : `rgba(17, 17, 19, ${(0.10 + amp * 0.24).toFixed(2)})`;
        ctx.beginPath();
        ctx.roundRect(x, midY - bh / 2, 2.2, bh, 1.1);
        ctx.fill();
      }

      t += active ? 0.048 : 0.012;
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
