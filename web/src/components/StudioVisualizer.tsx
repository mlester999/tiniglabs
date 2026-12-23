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
  lito:     { bg: "#262338", accent: "#D87A4A", groove: "#C4BFDC", monogram: "LM", channel: "11", hasBuiltinAvatar: true },
  clarisse: { bg: "#7E3548", accent: "#F2CFA9", groove: "#F3C4CE", monogram: "CD", channel: "12", hasBuiltinAvatar: true },
  trixie:   { bg: "#2A5660", accent: "#E9B872", groove: "#B8DFE6", monogram: "TB", channel: "13", hasBuiltinAvatar: true },
  junrey:   { bg: "#1B4D5C", accent: "#F2C57C", groove: "#B4DCE6", monogram: "JA", channel: "14", hasBuiltinAvatar: true },
  marisol:  { bg: "#9B555B", accent: "#F5D5B2", groove: "#F0C5C8", monogram: "ML", channel: "15", hasBuiltinAvatar: true },
  nilo:     { bg: "#3F4B43", accent: "#E2C084", groove: "#C5D1C8", monogram: "NC", channel: "16", hasBuiltinAvatar: true },
  berto:    { bg: "#5A3825", accent: "#F3C784", groove: "#E3C5A8", monogram: "BM", channel: "17", hasBuiltinAvatar: true },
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

/**
 * Authentic GitHub Octocat Mark
 */
export const GitHubLogo: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="currentColor" aria-hidden="true">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

export type AgentBrandId = "claude" | "codex" | "antigravity" | "cursor" | "other" | "cli";

/**
 * Authentic Brand Logos for AI Coding Agents (Claude, OpenAI Codex, Google Antigravity, Cursor, MCP, CLI)
 */
export const AgentBrandLogo: React.FC<{
  id: AgentBrandId;
  size?: "sm" | "md";
  inverted?: boolean;
}> = ({ id, size = "md", inverted = false }) => {
  const box = size === "sm" ? "w-6 h-6 rounded-md" : "w-8 h-8 rounded-lg";
  const svg = size === "sm" ? "w-4 h-4" : "w-5 h-5";

  if (id === "claude") {
    return (
      <span
        className={`${box} inline-flex items-center justify-center shrink-0 ${
          inverted
            ? "bg-white/12 border border-white/15"
            : "bg-[#FDF6F2] border border-[#EED9CD] shadow-2xs"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={svg} fill="#D97757">
          <path d="M12 1.8l1.28 6.45 4.86-4.47-2.48 6.08 6.44-.74-5.43 3.74 5.95 2.68-6.48.27 3.4 5.58-5.44-3.68L12 22.2l-2.1-4.49-5.44 3.68 3.4-5.58-6.48-.27 5.95-2.68-5.43-3.74 6.44.74-2.48-6.08 4.86 4.47L12 1.8z" />
        </svg>
      </span>
    );
  }

  if (id === "codex") {
    return (
      <span
        className={`${box} inline-flex items-center justify-center shrink-0 ${
          inverted
            ? "bg-white text-[#171614]"
            : "bg-white border border-[#DFD8CA] text-[#171614] shadow-2xs"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={svg} fill="currentColor">
          <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
        </svg>
      </span>
    );
  }

  if (id === "antigravity") {
    return (
      <span
        className={`${box} inline-flex items-center justify-center shrink-0 ${
          inverted
            ? "bg-white border border-white/20"
            : "bg-white border border-[#DFD8CA] shadow-2xs"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={svg} fill="none">
          <defs>
            <linearGradient id="agyBrandGrad" x1="3" y1="20" x2="21" y2="4" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EA4335" />
              <stop offset="36%" stopColor="#FBBC05" />
              <stop offset="68%" stopColor="#34A853" />
              <stop offset="100%" stopColor="#4285F4" />
            </linearGradient>
          </defs>
          <path
            d="M4.2 19.6c1.5-4.9 4.5-15.4 7.8-15.4 3.3 0 6.3 10.5 7.8 15.4.35 1.15-.75 1.85-1.75 1.1-2.1-1.55-3.8-3.65-6.05-3.65s-3.95 2.1-6.05 3.65c-1 .75-2.1.05-1.75-1.1z"
            fill="url(#agyBrandGrad)"
          />
          <path
            d="M12 11.4c1.35 0 2.6.95 3.6 2.1-.8-2.85-1.95-6.1-3.6-6.1s-2.8 3.25-3.6 6.1c1-1.15 2.25-2.1 3.6-2.1z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
        </svg>
      </span>
    );
  }

  if (id === "cursor") {
    return (
      <span
        className={`${box} inline-flex items-center justify-center shrink-0 ${
          inverted
            ? "bg-white/12 border border-white/15"
            : "bg-[#171614] border border-[#2a2723] shadow-2xs"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={svg} fill="none">
          <path d="M12 2.2L20.5 7.1v9.8L12 21.8 3.5 16.9V7.1L12 2.2z" fill="#2A2A2E" />
          <path d="M12 2.2L20.5 7.1 12 12 3.5 7.1 12 2.2z" fill="#52525B" />
          <path d="M20.5 7.1v9.8L12 21.8V12l8.5-4.9z" fill="#F4F4F5" />
          <path d="M12 12L20.5 7.1 12 21.8V12z" fill="#FFFFFF" />
          <path d="M3.5 7.1L12 12v9.8L3.5 16.9V7.1z" fill="#18181B" />
        </svg>
      </span>
    );
  }

  if (id === "cli") {
    return (
      <span
        className={`${box} inline-flex items-center justify-center shrink-0 bg-[#171614] text-[#FAF8F4] font-mono text-[11px] font-bold shadow-2xs`}
        aria-hidden="true"
      >
        &gt;_
      </span>
    );
  }

  // Official-style Model Context Protocol (MCP) interlocking loops mark
  return (
    <span
      className={`${box} inline-flex items-center justify-center shrink-0 ${
        inverted
          ? "bg-white/12 border border-white/15 text-[#FAF8F4]"
          : "bg-white border border-[#DFD8CA] text-[#171614] shadow-2xs"
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className={svg} fill="none">
        <path
          d="M4.5 13.5l6.8-6.8a3.2 3.2 0 0 1 4.5 4.5l-4.6 4.6"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M8.7 17.7l6.8-6.8a3.2 3.2 0 1 1 4.5 4.5l-4.2 4.2a2.2 2.2 0 0 1-3.1 0l-1.3-1.3"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path d="M10.4 13.2l4.4-4.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </span>
  );
};

/**
 * Tiny live animated equalizer bars shown while a voice sample or render is playing
 */
export const LiveEqBars: React.FC<{ colorClass?: string }> = ({ colorClass = "bg-current" }) => (
  <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
    <span
      className={`w-[2px] h-full rounded-full eq-bar ${colorClass}`}
      style={{ animationDelay: "0ms" }}
    />
    <span
      className={`w-[2px] h-full rounded-full eq-bar ${colorClass}`}
      style={{ animationDelay: "180ms" }}
    />
    <span
      className={`w-[2px] h-full rounded-full eq-bar ${colorClass}`}
      style={{ animationDelay: "340ms" }}
    />
  </span>
);
