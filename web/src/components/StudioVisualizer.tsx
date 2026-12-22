import React, { useEffect, useRef, useState } from "react";

/**
 * TinigLabs Studio Vinyl / Portrait Medallion Pigments.
 * Editorial mineral & studio console colors: warm terracotta, Manila indigo,
 * antique brass, smoked espresso, sage pine, and velvet plum.
 */
interface PlateStyle {
  bg: string;
  accent: string;
  groove: string;
  monogram: string;
  channel: string;
  hasBuiltinAvatar?: boolean;
}

const PLATE_STYLES: Record<string, PlateStyle> = {
  arturo:   { bg: "#2B211B", accent: "#C84B31", groove: "#E8C5A0", monogram: "AR", channel: "01", hasBuiltinAvatar: true },
  jomar:    { bg: "#C84B31", accent: "#F8E5C8", groove: "#FDE7D4", monogram: "JV", channel: "02", hasBuiltinAvatar: true },
  marco:    { bg: "#1E3246", accent: "#D4A359", groove: "#B8D0E4", monogram: "MS", channel: "03", hasBuiltinAvatar: true },
  ramon:    { bg: "#6E261E", accent: "#E7B46E", groove: "#F2C4B4", monogram: "RD", channel: "04", hasBuiltinAvatar: true },
  ernesto:  { bg: "#1E2226", accent: "#B58A3A", groove: "#B8C0C8", monogram: "EV", channel: "05", hasBuiltinAvatar: true },
  miggy:    { bg: "#A85D22", accent: "#FCE4B8", groove: "#FBE0B5", monogram: "MG", channel: "06", hasBuiltinAvatar: true },
  paolo:    { bg: "#8F392A", accent: "#F2C57C", groove: "#F6CCB8", monogram: "PM", channel: "07", hasBuiltinAvatar: true },
  bong:     { bg: "#9B2C3B", accent: "#F4C27F", groove: "#F7C3CA", monogram: "BN", channel: "08", hasBuiltinAvatar: true },
  dante:    { bg: "#1E3D38", accent: "#D1A967", groove: "#AED8CE", monogram: "DA", channel: "09", hasBuiltinAvatar: true },
  benjie:   { bg: "#6F4E2E", accent: "#F2CFA0", groove: "#ECD5B4", monogram: "BC", channel: "10", hasBuiltinAvatar: true },
  lito:     { bg: "#262338", accent: "#D87A4A", groove: "#C4BFDC", monogram: "LM", channel: "11" },
  clarisse: { bg: "#7E3548", accent: "#F2CFA9", groove: "#F3C4CE", monogram: "CD", channel: "12", hasBuiltinAvatar: true },
  trixie:   { bg: "#2A5660", accent: "#E9B872", groove: "#B8DFE6", monogram: "TB", channel: "13" },
};

export function plateMetaFor(idOrName: string): PlateStyle {
  const key = idOrName.toLowerCase().split(" ")[0];
  if (PLATE_STYLES[key]) return PLATE_STYLES[key];
  let h = 0;
  for (let i = 0; i < idOrName.length; i++) h = (h * 31 + idOrName.charCodeAt(i)) | 0;
  const list = Object.values(PLATE_STYLES);
  const pick = list[Math.abs(h) % list.length];
  const letters =
    idOrName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "TL";
  return { ...pick, monogram: letters.slice(0, 2), channel: "CU", hasBuiltinAvatar: false };
}

/**
 * TinigLabs VoicePlate:
 * Displays a crisp 3D stylized Filipino voice actor portrait bust inside a
 * precision rounded-square studio frame, with automatic fallback to an engraved
 * pressed-vinyl monogram medallion for custom voices.
 */
export const VoicePlate: React.FC<{
  id: string;
  avatarUrl?: string;
  size?: "xs" | "sm" | "md" | "lg";
  selected?: boolean;
  playing?: boolean;
}> = ({ id, avatarUrl, size = "md", selected = false, playing = false }) => {
  const key = id.toLowerCase().split(" ")[0];
  const meta = plateMetaFor(id);
  const resolvedAvatar =
    avatarUrl || (meta.hasBuiltinAvatar ? `/api/voices/${encodeURIComponent(key)}/avatar` : undefined);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedAvatar]);

  const px = size === "xs" ? 24 : size === "sm" ? 38 : size === "lg" ? 56 : 48;
  const radius = size === "xs" ? 7 : size === "sm" ? 10 : size === "lg" ? 14 : 12;
  const fontSize = size === "xs" ? 9 : size === "sm" ? 12 : size === "lg" ? 17 : 15;
  const showImage = Boolean(resolvedAvatar) && !imgFailed;

  return (
    <span
      className={`relative inline-flex shrink-0 transition-transform ${
        playing
          ? "ring-2 ring-[#C84B31] ring-offset-2 ring-offset-white"
          : selected
            ? "ring-2 ring-[#C84B31]/85 ring-offset-2 ring-offset-white"
            : ""
      }`}
      style={{ width: px, height: px, borderRadius: radius }}
    >
      {showImage ? (
        <span
          className="block w-full h-full overflow-hidden shadow-xs relative border border-black/10"
          style={{ borderRadius: radius, backgroundColor: meta.bg }}
        >
          <img
            src={resolvedAvatar}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top block select-none"
          />
          <span
            className="pointer-events-none absolute inset-0"
            style={{
              borderRadius: radius,
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.14)",
            }}
          />
        </span>
      ) : (
        <svg
          width={px}
          height={px}
          viewBox="0 0 48 48"
          style={{ borderRadius: radius }}
          className="block overflow-hidden shadow-xs"
          aria-hidden="true"
        >
          <rect width="48" height="48" fill={meta.bg} />
          <circle cx="42" cy="42" r="34" fill="none" stroke={meta.groove} strokeOpacity="0.16" strokeWidth="1" />
          <circle cx="42" cy="42" r="27" fill="none" stroke={meta.groove} strokeOpacity="0.14" strokeWidth="1" />
          <circle cx="42" cy="42" r="20" fill="none" stroke={meta.groove} strokeOpacity="0.18" strokeWidth="1" />
          <circle cx="42" cy="42" r="12" fill="none" stroke={meta.accent} strokeOpacity="0.34" strokeWidth="1.2" />
          <rect x="6" y="7" width="12" height="2.4" rx="1.2" fill={meta.accent} />
          <text
            x="7"
            y="39"
            fill="#FAF8F4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
            fontSize={fontSize * (48 / px) * 0.92}
            letterSpacing="-0.03em"
          >
            {meta.monogram}
          </text>
          <rect
            x="0.75"
            y="0.75"
            width="46.5"
            height="46.5"
            rx={radius * (48 / px)}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.2"
          />
        </svg>
      )}

      {/* Studio ON-AIR Terracotta Tally Pin when active or playing */}
      {(selected || playing) && (
        <span
          className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#C84B31] border-2 border-white shadow-xs ${
            playing ? "tally-live" : ""
          }`}
        />
      )}
    </span>
  );
};

/**
 * Refined Philippine Flag badge (used discreetly on Tagalog/Taglish language spec pills)
 */
export const PhFlagBadge: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className="rounded-full shrink-0 border border-black/10"
    aria-hidden="true"
  >
    <clipPath id="ph_flag_clip_tinig">
      <circle cx="12" cy="12" r="12" />
    </clipPath>
    <g clipPath="url(#ph_flag_clip_tinig)">
      <rect width="24" height="12" y="0" fill="#0038A8" />
      <rect width="24" height="12" y="12" fill="#CE1126" />
      <polygon points="0,0 11,12 0,24" fill="#FFFFFF" />
      <circle cx="4.3" cy="12" r="2.3" fill="#FCD116" />
    </g>
  </svg>
);

/**
 * Precision Broadcast De-Esser EQ Curve Diagram (Original hardware-inspired SVG for Homepage)
 */
export const DeEsserCurveSvg: React.FC = () => (
  <svg viewBox="0 0 320 96" className="w-full h-24 block" aria-label="Broadcast De-Esser frequency curve">
    {[22, 48, 74].map((y) => (
      <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#E3DDD2" strokeWidth="1" strokeDasharray="3 3" />
    ))}
    {[56, 130, 214, 276].map((x) => (
      <line key={x} x1={x} y1="8" x2={x} y2="82" stroke="#EDE8DE" strokeWidth="1" />
    ))}
    <rect x="196" y="10" width="76" height="72" rx="4" fill="#C84B31" fillOpacity="0.08" />
    <line x1="0" y1="48" x2="320" y2="48" stroke="#D5cdc0" strokeWidth="1" />
    <path
      d="M 0 64 C 24 62, 36 37, 64 38 C 92 39, 118 52, 152 48 C 184 44, 200 49, 220 67 C 236 80, 250 69, 268 60 C 286 52, 304 54, 320 57"
      fill="none"
      stroke="#171614"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M 196 49 C 208 55, 214 63, 220 67 C 236 80, 250 69, 268 60"
      fill="none"
      stroke="#C84B31"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="64" cy="38" r="3.5" fill="#A87C2D" stroke="#FAF8F4" strokeWidth="1.5" />
    <circle cx="228" cy="72" r="4" fill="#C84B31" stroke="#FAF8F4" strokeWidth="1.5" />
    <text x="54" y="93" fill="#78716C" fontFamily="JetBrains Mono, monospace" fontSize="8.5">145Hz +2dB</text>
    <text x="200" y="93" fill="#C84B31" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fontWeight="600">6.8kHz -4.5dB</text>
    <text x="278" y="93" fill="#78716C" fontFamily="JetBrains Mono, monospace" fontSize="8.5">16kHz</text>
  </svg>
);

/**
 * Tactile Studio Acoustic VU Visualizer Canvas (Espresso + Terracotta)
 */
export const StudioVisualizer: React.FC<{
  seed: string;
  active?: boolean;
  height?: number;
}> = ({ seed, active = false, height = 52 }) => {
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

        const isPeak = active && amp > 0.62;
        ctx.fillStyle = isPeak
          ? `rgba(200, 75, 49, ${(0.65 + amp * 0.35).toFixed(2)})`
          : active
            ? `rgba(23, 22, 20, ${(0.3 + amp * 0.55).toFixed(2)})`
            : `rgba(23, 22, 20, ${(0.12 + amp * 0.22).toFixed(2)})`;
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
