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
    avatarUrl || (meta.hasBuiltinAvatar ? `/api/voices/${encodeURIComponent(key)}/avatar?v=2` : undefined);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedAvatar]);

  const px = size === "xs" ? 26 : size === "sm" ? 44 : size === "lg" ? 68 : 56;
  const radius = size === "xs" ? 7 : size === "sm" ? 11 : size === "lg" ? 16 : 13;
  const fontSize = size === "xs" ? 9 : size === "sm" ? 13 : size === "lg" ? 19 : 16;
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
            className="w-full h-full object-cover object-bottom block select-none"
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
    <text x="34" y="93" fill="#78716C" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="9" fontWeight="600">Warm Voice</text>
    <text x="172" y="93" fill="#C84B31" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="9" fontWeight="700">Softens harsh &ldquo;S&rdquo;</text>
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

export type PlatformKind = "fb" | "yt" | "tiktok" | "podcast" | "client" | "watermark";

/**
 * Crisp bespoke studio-grade squircle emblems for creator platforms & commercial guarantees
 */
export const PlatformEmblem: React.FC<{ kind: PlatformKind; size?: "sm" | "md" }> = ({
  kind,
  size = "sm",
}) => {
  const dim = size === "md" ? "w-6 h-6 rounded-[7px]" : "w-5 h-5 rounded-[6px]";
  const svgDim = size === "md" ? "w-3.5 h-3.5" : "w-3 h-3";

  if (kind === "fb") {
    const iconBox = size === "md" ? "w-6 h-6" : "w-5 h-5";
    return (
      <span
        className={`${iconBox} inline-flex items-center justify-center shrink-0 rounded-full shadow-[0_1px_2px_rgba(24,119,242,0.35)] overflow-hidden`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="12" r="12" fill="#1877F2" />
          <path
            d="M16.671 15.469l.533-3.471h-3.33V9.745c0-.95.465-1.876 1.957-1.876h1.515V4.914s-1.374-.235-2.688-.235c-2.743 0-4.536 1.663-4.536 4.673v2.646H7.074v3.471h3.048V23.86a12.1 12.1 0 0 0 3.752 0v-8.391h2.797z"
            fill="#FFFFFF"
          />
        </svg>
      </span>
    );
  }

  if (kind === "yt") {
    const ytBox = size === "md" ? "w-[26px] h-[20px]" : "w-[22px] h-[16px]";
    return (
      <span
        className={`${ytBox} inline-flex items-center justify-center shrink-0 drop-shadow-[0_1px_1.5px_rgba(255,0,0,0.28)]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 20" className="w-full h-full">
          <path
            d="M27.42 3.12a3.52 3.52 0 0 0-2.48-2.49C22.75 0 14 0 14 0S5.25 0 3.06.63A3.52 3.52 0 0 0 .58 3.12C0 5.33 0 10 0 10s0 4.67.58 6.88a3.52 3.52 0 0 0 2.48 2.49C5.25 20 14 20 14 20s8.75 0 10.94-.63a3.52 3.52 0 0 0 2.48-2.49C28 14.67 28 10 28 10s0-4.67-.58-6.88z"
            fill="#FF0000"
          />
          <path d="M11.2 14.28L18.48 10 11.2 5.72v8.56z" fill="#FFFFFF" />
        </svg>
      </span>
    );
  }

  if (kind === "tiktok") {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center shrink-0 bg-[#010101] shadow-[0_1px_2px_rgba(0,0,0,0.35)]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={size === "md" ? "w-4 h-4" : "w-3.5 h-3.5"}>
          {/* Cyan top-left stereoscopic layer */}
          <path
            d="M16.6 5.82a4.28 4.28 0 0 1-1.08-2.82h-2.9v11.65a2.47 2.47 0 1 1-1.78-2.37V9.34a5.36 5.36 0 1 0 4.68 5.31V8.8a7.12 7.12 0 0 0 4.18 1.35V7.28a4.32 4.32 0 0 1-3.1-1.46z"
            fill="#25F4EE"
            transform="translate(-0.75 -0.65)"
          />
          {/* Magenta-red bottom-right stereoscopic layer */}
          <path
            d="M16.6 5.82a4.28 4.28 0 0 1-1.08-2.82h-2.9v11.65a2.47 2.47 0 1 1-1.78-2.37V9.34a5.36 5.36 0 1 0 4.68 5.31V8.8a7.12 7.12 0 0 0 4.18 1.35V7.28a4.32 4.32 0 0 1-3.1-1.46z"
            fill="#FE2C55"
            transform="translate(0.75 0.65)"
          />
          {/* Crisp white front TikTok note */}
          <path
            d="M16.6 5.82a4.28 4.28 0 0 1-1.08-2.82h-2.9v11.65a2.47 2.47 0 1 1-1.78-2.37V9.34a5.36 5.36 0 1 0 4.68 5.31V8.8a7.12 7.12 0 0 0 4.18 1.35V7.28a4.32 4.32 0 0 1-3.1-1.46z"
            fill="#FFFFFF"
          />
        </svg>
      </span>
    );
  }

  if (kind === "podcast") {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(200,75,49,0.32),0_1px_0_rgba(255,255,255,0.22)_inset]`}
        style={{ background: "linear-gradient(135deg, #DB5D42 0%, #B23F27 100%)" }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className={`${svgDim} text-white`} fill="none">
          <rect x="5.8" y="2.2" width="4.4" height="6.8" rx="2.2" fill="currentColor" />
          <path
            d="M3.8 7.5a4.2 4.2 0 0 0 8.4 0M8 11.7v2.1M5.8 13.8h4.4"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  if (kind === "client") {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(168,124,45,0.32),0_1px_0_rgba(255,255,255,0.25)_inset]`}
        style={{ background: "linear-gradient(135deg, #C39640 0%, #966D24 100%)" }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className={`${svgDim} text-white`} fill="none">
          <rect x="2.2" y="4.8" width="11.6" height="8.4" rx="2" stroke="currentColor" strokeWidth="1.45" />
          <path
            d="M5.6 4.8V3.7c0-.7.55-1.2 1.2-1.2h2.4c.65 0 1.2.5 1.2 1.2v1.1M2.4 8.3h11.2"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={`${dim} inline-flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(4,120,87,0.32),0_1px_0_rgba(255,255,255,0.22)_inset]`}
      style={{ background: "linear-gradient(135deg, #10B981 0%, #047857 100%)" }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 16 16" className={`${svgDim} text-white`} fill="none">
        <path
          d="M8 1.8l5 2v3.9c0 3.2-2.15 5.65-5 6.6-2.85-.95-5-3.4-5-6.6V3.8l5-2z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M5.7 8.1l1.55 1.55 3.1-3.2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
