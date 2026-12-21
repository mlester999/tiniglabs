import React, { useState } from "react";
import {
  Bot,
  Check,
  Code2,
  Copy,
  Cpu,
  Globe,
  HardDrive,
  Sparkles,
  Terminal,
  Wrench,
} from "lucide-react";
import type { IntegrationSnippets } from "../types";

interface Props {
  integrations: IntegrationSnippets | null;
}

type AgentId = "claude" | "codex" | "antigravity" | "cursor" | "other" | "cli";

function timeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

const AGENTS: Array<{
  id: AgentId;
  name: string;
  subtitle: string;
  shortGlyph: string;
  glyphColor: string;
  group: "mcp" | "cli";
}> = [
  {
    id: "claude",
    name: "Claude Code",
    subtitle: "Paste 1 prompt to install",
    shortGlyph: "CC",
    glyphColor: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    group: "mcp",
  },
  {
    id: "codex",
    name: "Codex",
    subtitle: "Paste 1 prompt to install",
    shortGlyph: "CX",
    glyphColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    group: "mcp",
  },
  {
    id: "antigravity",
    name: "Antigravity",
    subtitle: "Paste 1 prompt to install",
    shortGlyph: "AG",
    glyphColor: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    group: "mcp",
  },
  {
    id: "cursor",
    name: "Cursor / Windsurf",
    subtitle: "Paste 1 prompt to install",
    shortGlyph: "CU",
    glyphColor: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    group: "mcp",
  },
  {
    id: "other",
    name: "Other MCP clients",
    subtitle: "Any stdio MCP client",
    shortGlyph: "MC",
    glyphColor: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
    group: "mcp",
  },
  {
    id: "cli",
    name: "Tinig CLI & Skill",
    subtitle: "npx tinig · npx skills add",
    shortGlyph: ">_",
    glyphColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    group: "cli",
  },
];

const CAPABILITIES = [
  "13 Filipino Voices",
  "Director Mode",
  "Tagalog & Taglish",
  "Voice Design",
  "Broadcast De-Esser",
  "0.5s Re-Master",
  "Render History",
  "GPU / CPU Check",
];

const CopyBox: React.FC<{
  text: string;
  label?: string;
  sublabel?: string;
  highlight?: boolean;
}> = ({ text, label, sublabel, highlight }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${
        highlight
          ? "bg-black/55 border-amber-500/30 shadow-lg shadow-amber-500/[0.04]"
          : "bg-black/45 border-white/[0.09]"
      }`}
    >
      {label && (
        <div className="px-4 py-2 border-b border-white/[0.06] bg-white/[0.02] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-zinc-200">{label}</span>
            {sublabel && <span className="text-[11px] text-zinc-500 ml-2">{sublabel}</span>}
          </div>
          <button
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-amber-500/20 text-[11px] font-medium text-zinc-300 hover:text-amber-200 flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      )}
      <div className="relative p-4">
        <pre className="text-xs font-mono text-zinc-100 whitespace-pre-wrap break-words leading-relaxed pr-12">
          {text}
        </pre>
        {!label && (
          <button
            onClick={handleCopy}
            title="Copy prompt"
            className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-amber-500/25 border border-white/[0.1] text-[11px] font-medium text-zinc-200 hover:text-amber-200 flex items-center gap-1.5 transition cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const McpHub: React.FC<Props> = ({ integrations }) => {
  const [selectedAgent, setSelectedAgent] = useState<AgentId>("codex");
  const [setupMode, setSetupMode] = useState<"prompt" | "manual">("prompt");
  const [promptSource, setPromptSource] = useState<"local" | "github">("local");
  const [sidebarMode, setSidebarMode] = useState<"mcp" | "cli">("mcp");

  if (!integrations) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
        Loading Tinig MCP &amp; Agent integration wizard...
      </div>
    );
  }

  const activeAgent = AGENTS.find((a) => a.id === selectedAgent) || AGENTS[1];
  const promptText =
    selectedAgent !== "cli"
      ? integrations.prompts[selectedAgent]?.[promptSource] || integrations.prompts.other[promptSource]
      : "";

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Agent Selector Panel (ElevenLabs-style Connect Sidebar) */}
      <aside className="w-[290px] shrink-0 border-r border-white/[0.07] bg-[#0B0D13]/90 p-5 flex flex-col gap-4 overflow-y-auto">
        <div>
          <h1 className="text-base font-bold tracking-tight text-zinc-100">
            Connect an app or agent
          </h1>
          <p className="text-[11px] text-zinc-400 mt-1">
            Just copy &amp; paste 1 prompt into Claude Code, Codex, or Antigravity.
          </p>
        </div>

        {/* MCP | CLI & Skill Segmented Switch */}
        <div className="grid grid-cols-2 bg-black/45 border border-white/[0.08] rounded-xl p-1 gap-1">
          <button
            onClick={() => {
              setSidebarMode("mcp");
              if (selectedAgent === "cli") setSelectedAgent("codex");
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              sidebarMode === "mcp"
                ? "bg-white/[0.10] text-zinc-100"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            MCP
          </button>
          <button
            onClick={() => {
              setSidebarMode("cli");
              setSelectedAgent("cli");
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              sidebarMode === "cli"
                ? "bg-white/[0.10] text-zinc-100"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            CLI &amp; Skill
          </button>
        </div>

        {/* Agent List */}
        <div className="space-y-1.5">
          {AGENTS.map((ag) => {
            const active = selectedAgent === ag.id;
            return (
              <button
                key={ag.id}
                onClick={() => {
                  setSelectedAgent(ag.id);
                  setSidebarMode(ag.group);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center gap-3 transition cursor-pointer ${
                  active
                    ? "bg-amber-500/12 border-amber-500/40 shadow-sm shadow-amber-500/10"
                    : "bg-transparent border-transparent hover:bg-white/[0.04] hover:border-white/[0.07]"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center text-xs font-mono font-bold shrink-0 ${ag.glyphColor}`}
                >
                  {ag.shortGlyph}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-100 truncate">{ag.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate mt-0.5">{ag.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Local Zero-Fee Callout */}
        <div className="mt-auto rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 p-3 text-[11px] text-zinc-300 leading-relaxed">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-300 mb-1">
            <Cpu className="w-3.5 h-3.5" />
            100% Local · No API Key
          </div>
          Runs directly on your GPU/CPU via <code className="text-amber-300">stdio</code> MCP. No cloud sign-in or token billing required.
        </div>
      </aside>

      {/* Right Guided 1-2-3 Setup Canvas */}
      <div className="flex-1 overflow-y-auto px-8 py-7">
        <div className="max-w-3xl space-y-8">
          {selectedAgent !== "cli" ? (
            <>
              {/* STEP 1: Add Tinig to [Agent] */}
              <div className="flex items-start gap-4">
                <StepBadge num={1} />
                <div className="flex-1 space-y-3.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-zinc-100">
                      Add Tinig to {activeAgent.name}
                    </h2>

                    <div className="flex items-center gap-2">
                      {/* Prompt | Manual Toggle */}
                      <div className="flex items-center bg-black/45 border border-white/[0.09] rounded-xl p-0.5">
                        <button
                          onClick={() => setSetupMode("prompt")}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                            setupMode === "prompt"
                              ? "bg-amber-500/20 text-amber-200"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          Prompt
                        </button>
                        <button
                          onClick={() => setSetupMode("manual")}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                            setupMode === "manual"
                              ? "bg-amber-500/20 text-amber-200"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <Code2 className="w-3 h-3" />
                          Manual
                        </button>
                      </div>
                    </div>
                  </div>

                  {setupMode === "prompt" ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-zinc-400">
                          Copy &amp; paste this single prompt into{" "}
                          <strong className="text-zinc-200">{activeAgent.name}</strong> to install the Tinig MCP server &amp; Filipino voice skill automatically:
                        </p>

                        {/* Local Path vs GitHub URL toggle */}
                        <div className="flex items-center bg-black/40 border border-white/[0.08] rounded-lg p-0.5 text-[11px]">
                          <button
                            onClick={() => setPromptSource("local")}
                            className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                              promptSource === "local"
                                ? "bg-white/[0.11] text-zinc-100"
                                : "text-zinc-500 hover:text-zinc-300"
                            }`}
                            title="Uses your local Tinig folder — works right now without pushing to GitHub"
                          >
                            <HardDrive className="w-3 h-3" />
                            Local (Now)
                          </button>
                          <button
                            onClick={() => setPromptSource("github")}
                            className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                              promptSource === "github"
                                ? "bg-white/[0.11] text-zinc-100"
                                : "text-zinc-500 hover:text-zinc-300"
                            }`}
                            title="Uses public GitHub INSTALL.md URL once published"
                          >
                            <Globe className="w-3 h-3" />
                            GitHub URL
                          </button>
                        </div>
                      </div>

                      <CopyBox text={promptText} highlight />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedAgent === "claude" && (
                        <>
                          <CopyBox
                            label="Claude Code CLI (Local Build)"
                            code-like="true"
                            text={integrations.claudeCodeCli}
                          />
                          <CopyBox
                            label="Claude Code CLI (After npm publish)"
                            text={integrations.claudeCodeNpx}
                          />
                          <CopyBox
                            label="Or paste into .mcp.json / ~/.claude.json"
                            text={integrations.claudeJson}
                          />
                        </>
                      )}
                      {selectedAgent === "codex" && (
                        <>
                          <CopyBox label="Codex CLI" text={integrations.codexCli} />
                          <CopyBox
                            label="Or paste into ~/.codex/config.toml"
                            text={integrations.codexToml}
                          />
                        </>
                      )}
                      {selectedAgent === "antigravity" && (
                        <CopyBox
                          label="Antigravity mcp_config.json"
                          text={integrations.antigravityJson}
                        />
                      )}
                      {selectedAgent === "cursor" && (
                        <CopyBox
                          label="Cursor / Windsurf (.cursor/mcp.json)"
                          text={integrations.cursorJson}
                        />
                      )}
                      {selectedAgent === "other" && (
                        <CopyBox
                          label="Generic Stdio MCP Config"
                          text={integrations.antigravityJson}
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2: Included Local Capabilities */}
              <div className="flex items-start gap-4">
                <StepBadge num={2} />
                <div className="flex-1 space-y-3">
                  <div>
                    <h2 className="text-base font-bold text-zinc-100">
                      Instant local access — no sign-in required
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Once registered, {activeAgent.name} immediately unlocks all 8 local Tinig tools on your GPU/CPU:
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {CAPABILITIES.map((cap) => (
                      <span
                        key={cap}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-zinc-200"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* STEP 3: Check it works */}
              <div className="flex items-start gap-4">
                <StepBadge num={3} />
                <div className="flex-1 space-y-3">
                  <div>
                    <h2 className="text-base font-bold text-zinc-100">Check it works</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Paste this test prompt into {activeAgent.name} to list your Filipino voice cast and render a sample:
                    </p>
                  </div>

                  <CopyBox text={integrations.testPrompt} />

                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/70" />
                      {integrations.lastMcpActivity ? (
                        <span className="text-zinc-200">
                          Last MCP tool call{" "}
                          <strong className="text-emerald-300">
                            {timeAgo(integrations.lastMcpActivity.timestamp)}
                          </strong>{" "}
                          <code className="text-[11px] font-mono text-zinc-400 ml-1">
                            ({integrations.lastMcpActivity.lastTool})
                          </code>
                        </span>
                      ) : (
                        <span className="text-zinc-300">
                          Tinig stdio MCP server ready · 8 tools exposed
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500">INSTALL.md ready</span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* CLI & npx skills add View */
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-amber-400" />
                  Tinig CLI &amp; Agent Skill (`npx skills add`)
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Run Tinig directly from any terminal or install the open Agent Skill into Claude Code, Codex, Antigravity, or Cursor.
                </p>
              </div>

              <CopyBox
                label="Install Agent Skill Locally (Works Right Now)"
                sublabel="skills/tinig/SKILL.md"
                text={integrations.skillsAddLocal}
                highlight
              />
              <CopyBox
                label="Install Agent Skill from GitHub (Once Published)"
                sublabel="npx skills add"
                text={integrations.skillsAddGithub}
              />
              <CopyBox
                label="Direct CLI Rendering (No Web UI Needed)"
                text={`node "${integrations.localBinPath}" render --style jomar -o reel.wav "[curious] Isipin mo ito... [pause 0.6] [amused] Parang teleserye lang diba?"`}
              />
            </div>
          )}

          {/* Exposed 8 MCP Tools Reference */}
          <div className="pt-6 border-t border-white/[0.07] space-y-3">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                All {integrations.tools.length} Exposed MCP Tools
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {integrations.tools.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-xl bg-[#101219] border border-white/[0.07] p-3 flex items-start gap-2.5"
                >
                  <Bot className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-zinc-100 truncate">
                      {tool.name}
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">{tool.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const StepBadge: React.FC<{ num: number }> = ({ num }) => (
  <div className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center text-xs font-mono font-bold text-zinc-200 shrink-0 mt-0.5">
    {num}
  </div>
);
