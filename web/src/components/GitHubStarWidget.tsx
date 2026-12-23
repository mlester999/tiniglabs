import React, { useState } from "react";
import { Check, ExternalLink, GitFork, Heart, MessageSquarePlus, Share2, Star } from "lucide-react";
import { GitHubLogo } from "./StudioVisualizer";
import type { GitHubRepoStats } from "../types";

export const GITHUB_REPO_URL = "https://github.com/mlester999/tiniglabs";
export const GITHUB_ISSUES_URL =
  "https://github.com/mlester999/tiniglabs/issues/new?template=voice-request.yml";

export function formatRepoCount(count: number | null | undefined): string | null {
  if (typeof count !== "number" || count <= 0) return null;
  if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  return String(count);
}

/**
 * Compact split-pill "Star on GitHub" button for the Homepage top strip,
 * mobile header, collapsed desktop topbar, and settings footer.
 */
export const GitHubStarPill: React.FC<{
  stats: GitHubRepoStats | null;
  compact?: boolean;
  className?: string;
}> = ({ stats, compact = false, className = "" }) => {
  const starText = formatRepoCount(stats?.stars);
  const href = stats?.url || GITHUB_REPO_URL;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="Star TinigLabs on GitHub to support free open-source Filipino voices"
      className={`group btn-press inline-flex items-center rounded-lg bg-white hover:bg-[#171614] border border-[#DCD5C8] hover:border-[#171614] text-[#171614] hover:text-[#FAF8F4] shadow-2xs overflow-hidden transition whitespace-nowrap shrink-0 ${
        compact ? "h-7 text-[10.5px]" : "h-7 text-[11px]"
      } ${className}`}
    >
      <span className="inline-flex items-center gap-1.5 px-2.5 font-semibold">
        <GitHubLogo className="w-3.5 h-3.5 shrink-0" />
        <Star className="w-3 h-3 text-[#C98E23] fill-[#F2C57C] group-hover:fill-[#F6C85F] group-hover:text-[#F6C85F] group-hover:scale-110 transition-transform shrink-0" />
        <span>{compact ? "Star" : "Star on GitHub"}</span>
      </span>
      {starText ? (
        <span className="h-full px-2 border-l border-[#E6DFD3] group-hover:border-white/15 bg-[#FAF8F4] group-hover:bg-white/10 font-mono text-[10.5px] font-semibold inline-flex items-center">
          {starText}
        </span>
      ) : (
        <span className="pr-2 -ml-0.5 text-stone-400 group-hover:text-stone-300 inline-flex items-center">
          <ExternalLink className="w-2.5 h-2.5" />
        </span>
      )}
    </a>
  );
};

/**
 * Tactile Manila-monograph support card pinned in the Left Sidebar footer
 * so visitors can star TinigLabs from any page without cluttering the studio.
 */
export const SidebarGitHubCard: React.FC<{
  stats: GitHubRepoStats | null;
}> = ({ stats }) => {
  const starText = formatRepoCount(stats?.stars);
  const href = stats?.url || GITHUB_REPO_URL;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="Show support by starring TinigLabs on GitHub"
      className="group card-lift block rounded-xl bg-white hover:bg-[#FAF8F4] border border-[#DFD8CA] hover:border-[#171614]/75 p-2.5 shadow-2xs transition overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-lg bg-[#171614] text-[#FAF8F4] inline-flex items-center justify-center shrink-0 group-hover:bg-[#C84B31] transition-colors">
            <GitHubLogo className="w-3.5 h-3.5" />
          </span>
          <span className="text-[11.5px] font-semibold text-[#171614] truncate">
            Star on GitHub
          </span>
        </div>

        {starText ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/90 text-[10px] font-mono font-semibold text-[#8A6016] shrink-0">
            <Star className="w-2.5 h-2.5 fill-[#D99B26] text-[#C98E23]" />
            <span>{starText}</span>
          </span>
        ) : (
          <span
            className="inline-flex items-center justify-center w-6 h-5 rounded-md bg-amber-50 border border-amber-200/90 text-[#8A6016] shrink-0"
            aria-hidden="true"
          >
            <Star className="w-2.5 h-2.5 fill-[#D99B26] text-[#C98E23] group-hover:scale-110 transition-transform" />
          </span>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-stone-500 leading-snug">
        <span className="truncate">Free &amp; open-source Filipino AI</span>
        <ExternalLink className="w-3 h-3 text-stone-400 group-hover:text-[#171614] shrink-0 transition" />
      </div>
    </a>
  );
};

/**
 * Full-width Homepage Community Support Banner (Smoked-Espresso Studio Monograph)
 * inviting creators to star TinigLabs on GitHub, suggest new Filipino voices, or share the repo.
 */
export const HomeGitHubSupportBanner: React.FC<{
  stats: GitHubRepoStats | null;
}> = ({ stats }) => {
  const [shared, setShared] = useState(false);
  const starText = formatRepoCount(stats?.stars);
  const forkText = formatRepoCount(stats?.forks);
  const href = stats?.url || GITHUB_REPO_URL;

  const handleCopyRepo = () => {
    navigator.clipboard.writeText(href).catch(() => {});
    setShared(true);
    window.setTimeout(() => setShared(false), 1800);
  };

  return (
    <section className="stage-dark rounded-2xl p-4 sm:p-6 lg:p-7 text-[#FAF8F4] relative overflow-hidden">
      {/* Subtle warm radial studio glow clipped cleanly inside card bounds */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl" aria-hidden="true">
        <div
          className="absolute -top-20 -right-16 w-72 h-72 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #D99B26 0%, #C84B31 45%, transparent 72%)" }}
        />
      </div>

      <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-5 xl:gap-6">
        <div className="space-y-2.5 max-w-xl min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-[10px] sm:text-[10.5px] font-mono font-semibold uppercase tracking-wide text-[#F5D08A]">
              <Heart className="w-3 h-3 fill-[#E87A5D] text-[#E87A5D] shrink-0" />
              <span>Support Open-Source Filipino AI</span>
            </span>

            {starText && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-mono font-semibold text-[#FAF8F4]">
                <Star className="w-3 h-3 fill-[#F2C57C] text-[#F2C57C]" />
                <span>{starText} stars</span>
              </span>
            )}

            {forkText && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-mono text-stone-200">
                <GitFork className="w-3 h-3 text-stone-300" />
                <span>{forkText} forks</span>
              </span>
            )}
          </div>

          <h2 className="font-editorial text-[26px] sm:text-[34px] leading-tight text-white">
            Love TinigLabs? Leave a{" "}
            <span className="italic text-[#F2C57C]">star</span> on GitHub.
          </h2>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            TinigLabs is 100% free with zero paywalls. Giving the repository a star takes two
            seconds, helps more Filipino creators discover free local Tagalog voices, and encourages
            new built-in voice actors and updates.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2.5 w-full xl:w-auto xl:shrink-0 xl:min-w-[260px]">
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="group btn-press h-11 px-4 sm:px-5 rounded-xl bg-[#FAF8F4] hover:bg-white text-[#171614] text-sm font-semibold inline-flex items-center justify-center gap-2 sm:gap-2.5 shadow-sm transition whitespace-nowrap"
          >
            <GitHubLogo className="w-4 h-4 shrink-0" />
            <Star className="w-4 h-4 text-[#C98E23] fill-[#F2C57C] group-hover:scale-115 transition-transform shrink-0" />
            <span>Star on GitHub</span>
            {starText ? (
              <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#DFD8CA] font-mono text-[11px] font-semibold text-[#171614]">
                {starText}
              </span>
            ) : (
              <ExternalLink className="w-3.5 h-3.5 text-stone-500 group-hover:text-[#C84B31] transition" />
            )}
          </a>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-press h-9 px-2.5 sm:px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-medium text-[#FAF8F4] inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap min-w-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[#F2C57C] shrink-0" />
              <span className="truncate">Request Voice</span>
            </a>

            <button
              type="button"
              onClick={handleCopyRepo}
              className="btn-press h-9 px-2.5 sm:px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-medium text-[#FAF8F4] inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer min-w-0"
            >
              {shared ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300 font-semibold truncate">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-stone-300 shrink-0" />
                  <span className="truncate">Share Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
