import React, { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Cpu,
  Package,
  Terminal,
  Wrench,
} from "lucide-react";
import type { IntegrationSnippets } from "../types";

interface Props {
  integrations: IntegrationSnippets | null;
}

const CopyBlock: React.FC<{ title: string; subtitle?: string; code: string }> = ({
  title,
  subtitle,
  code,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="rounded-xl bg-black/45 border border-white/[0.08] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2 bg-white/[0.02]">
        <div>
          <span className="text-xs font-semibold text-zinc-200">{title}</span>
          {subtitle && <span className="text-[11px] text-zinc-500 ml-2">{subtitle}</span>}
        </div>
        <button
          onClick={copy}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-amber-500/20 text-[11px] font-medium text-zinc-300 hover:text-amber-200 flex items-center gap-1.5 transition cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <pre className="p-3.5 text-xs font-mono text-amber-100/90 overflow-x-auto leading-relaxed">
        {code}
      </pre>
    </div>
  );
};

export const McpHub: React.FC<Props> = ({ integrations }) => {
  const [agentTab, setAgentTab] = useState<"claude" | "codex" | "antigravity" | "cursor" | "skills">("claude");

  if (!integrations) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
        Loading MCP & Agent integration snippets...
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6 max-w-5xl">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-full px-2.5 py-0.5 mb-2">
          <Bot className="w-3.5 h-3.5" />
          Native Stdio MCP Server + Agent Skill
        </div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-100">
          Connect Claude Code, Codex, Antigravity & Cursor
        </h1>
        <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
          Attach <strong className="text-zinc-200">Tinig</strong> via MCP or <code className="text-amber-300">npx skills add</code> so any AI coding agent can write Tagalog/Taglish Director Mode scripts, generate 48 kHz voiceovers on your local GPU/CPU, design named Filipino voices, and remaster audio directly from your chat session.
        </p>
      </div>

      {/* Agent Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "claude", label: "Claude Code" },
          { id: "codex", label: "OpenAI Codex" },
          { id: "antigravity", label: "Antigravity IDE" },
          { id: "cursor", label: "Cursor / Windsurf" },
          { id: "skills", label: "npx skills add" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setAgentTab(t.id as typeof agentTab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              agentTab === t.id
                ? "bg-amber-500/15 border-amber-500/45 text-amber-200"
                : "bg-[#11131A] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Setup Snippets */}
      <div className="rounded-2xl bg-[#11131A] border border-white/[0.08] p-5 space-y-4">
        {agentTab === "claude" && (
          <>
            <CopyBlock
              title="1-Line Claude Code CLI (Local Project)"
              subtitle="Uses this local build immediately — zero npm publish needed"
              code={integrations.claudeCodeCli}
            />
            <CopyBlock
              title="1-Line Claude Code CLI (After Publishing to npm)"
              subtitle="npx install"
              code={integrations.claudeCodeNpx}
            />
            <CopyBlock
              title="Or add to .mcp.json / ~/.claude.json"
              code={integrations.claudeJson}
            />
          </>
        )}

        {agentTab === "codex" && (
          <>
            <CopyBlock
              title="1-Line Codex CLI"
              subtitle="Registers Tinig MCP server"
              code={integrations.codexCli}
            />
            <CopyBlock
              title="Or paste into ~/.codex/config.toml"
              subtitle="TOML MCP config"
              code={integrations.codexToml}
            />
          </>
        )}

        {agentTab === "antigravity" && (
          <CopyBlock
            title="Antigravity MCP Server Config (mcp_config.json)"
            subtitle="Stdio transport — all 8 voice tools exposed automatically"
            code={integrations.antigravityJson}
          />
        )}

        {agentTab === "cursor" && (
          <CopyBlock
            title="Cursor / Windsurf (.cursor/mcp.json)"
            code={integrations.cursorJson}
          />
        )}

        {agentTab === "skills" && (
          <>
            <CopyBlock
              title="Install Agent Skill Locally (Claude Code, Codex, Antigravity, Cursor)"
              subtitle="skills/tinig/SKILL.md"
              code={integrations.skillsAddLocal}
            />
            <CopyBlock
              title="Install from Your GitHub Repo (Once Pushed)"
              subtitle="Open Agent Skills ecosystem"
              code={integrations.skillsAddGithub}
            />
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3.5 text-xs text-zinc-400 leading-relaxed">
              <strong className="text-zinc-200">Zero-config workspace files included:</strong>{" "}
              <code className="text-amber-300">CLAUDE.md</code> and{" "}
              <code className="text-amber-300">AGENTS.md</code> are placed at the root of this repository, so opening this folder in Claude Code or Codex immediately teaches the agent your Filipino cast (<code className="text-zinc-200">arturo</code>, <code className="text-zinc-200">jomar</code>, <code className="text-zinc-200">clarisse</code>...) and Director Mode syntax.
            </div>
          </>
        )}
      </div>

      {/* Exposed MCP Tools Catalog */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-bold text-zinc-100">
            8 Exposed MCP Tools ({integrations.tools.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {integrations.tools.map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl bg-[#11131A] border border-white/[0.07] p-3.5 flex items-start gap-3"
            >
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 shrink-0">
                <Terminal className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-mono font-semibold text-zinc-100 truncate">
                  {tool.name}
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{tool.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Example Prompt for Codex / Claude */}
      <div className="rounded-2xl bg-gradient-to-br from-amber-500/[0.07] to-transparent border border-amber-500/25 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
          <Package className="w-4 h-4" />
          Example Prompt inside Claude Code / Codex / Antigravity
        </div>
        <p className="text-xs font-mono text-zinc-200 leading-relaxed">
          &ldquo;Write a 45-second Taglish FB Reel about the 1521 Battle of Mactan with [curious], [suspense], [amused], and [pause 0.6] beats, then render it in 48 kHz WAV using tinig_generate_speech with voice_id=jomar.&rdquo;
        </p>
        <div className="flex items-center gap-2 text-[11px] text-zinc-400 pt-1">
          <Cpu className="w-3.5 h-3.5 text-emerald-400" />
          Runs 100% locally on your GPU · Zero API fees · Commercial-safe Apache-2.0
        </div>
      </div>
    </div>
  );
};
