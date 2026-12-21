import React, { useState } from "react";
import {
  Bot,
  Check,
  Code2,
  Copy,
  Globe,
  HardDrive,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Terminal,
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
  group: "mcp" | "cli";
}> = [
  { id: "claude", name: "Claude Code", subtitle: "Copy & paste 1 prompt", shortGlyph: "CC", group: "mcp" },
  { id: "codex", name: "Codex", subtitle: "Copy & paste 1 prompt", shortGlyph: "CX", group: "mcp" },
  { id: "antigravity", name: "Antigravity", subtitle: "Copy & paste 1 prompt", shortGlyph: "AG", group: "mcp" },
  { id: "cursor", name: "Cursor / Windsurf", subtitle: "Copy & paste 1 prompt", shortGlyph: "CU", group: "mcp" },
  { id: "other", name: "Other MCP clients", subtitle: "Any stdio MCP client", shortGlyph: "MC", group: "mcp" },
  { id: "cli", name: "Tinig CLI & Skill", subtitle: "npx tinig · skills add", shortGlyph: ">_", group: "cli" },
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
}> = ({ text, label, sublabel }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl bg-[#0D0D10] border border-white/[0.1] overflow-hidden">
      {label && (
        <div className="px-3.5 py-2 border-b border-white/[0.06] bg-white/[0.02] flex items-center justify-between gap-2">
          <div className="min-w-0 truncate">
            <span className="text-xs font-medium text-zinc-200">{label}</span>
            {sublabel && <span className="text-[11px] text-zinc-500 ml-2">{sublabel}</span>}
          </div>
          <button
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      <div className="relative p-3.5 sm:p-4">
        <pre className="text-xs font-mono text-zinc-200 whitespace-pre-wrap break-words leading-relaxed pr-20">
          {text}
        </pre>
        {!label && (
          <button
            onClick={handleCopy}
            title="Copy prompt"
            className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.1] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 transition cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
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
  const [agentListOpen, setAgentListOpen] = useState(true);

  if (!integrations) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
        Loading agent setup guide...
      </div>
    );
  }

  const activeAgent = AGENTS.find((a) => a.id === selectedAgent) || AGENTS[1];
  const promptText =
    selectedAgent !== "cli"
      ? integrations.prompts[selectedAgent]?.[promptSource] || integrations.prompts.other[promptSource]
      : "";

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
      {/* Left Panel (Desktop/Tablet, collapsible) / Top Horizontal Agent Bar (Mobile) */}
      {agentListOpen && (
      <aside className="md:w-[260px] shrink-0 border-b md:border-b-0 md:border-r border-white/[0.07] bg-[#0E0E11] p-4 flex flex-col gap-3 md:overflow-y-auto">
        <div className="flex items-center justify-between md:block gap-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-sm font-semibold text-zinc-100">Connect an app or agent</h1>
              <p className="text-[11px] text-zinc-500 mt-0.5 hidden md:block">
                Paste 1 prompt into Claude Code, Codex, or Antigravity.
              </p>
            </div>
            <button
              onClick={() => setAgentListOpen(false)}
              className="hidden md:flex p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] transition cursor-pointer shrink-0"
              title="Hide agent list"
              aria-label="Hide agent list"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 bg-[#0B0B0D] border border-white/[0.08] rounded-lg p-0.5 gap-0.5 md:mt-3 shrink-0">
            <button
              onClick={() => {
                setSidebarMode("mcp");
                if (selectedAgent === "cli") setSelectedAgent("codex");
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                sidebarMode === "mcp" ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              MCP
            </button>
            <button
              onClick={() => {
                setSidebarMode("cli");
                setSelectedAgent("cli");
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                sidebarMode === "cli" ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              CLI &amp; Skill
            </button>
          </div>
        </div>

        {/* Agent List: horizontal pills on mobile, vertical cards on md+ */}
        <div className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-0.5 md:pb-0">
          {AGENTS.map((ag) => {
            const active = selectedAgent === ag.id;
            return (
              <button
                key={ag.id}
                onClick={() => {
                  setSelectedAgent(ag.id);
                  setSidebarMode(ag.group);
                }}
                className={`shrink-0 md:w-full text-left px-3 py-2 rounded-lg border flex items-center gap-2.5 transition cursor-pointer ${
                  active
                    ? "bg-white/[0.09] border-white/[0.18] text-zinc-100"
                    : "border-transparent hover:bg-white/[0.04] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <div className="w-7 h-7 rounded-md bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-[10px] font-mono font-semibold text-zinc-200 shrink-0">
                  {ag.shortGlyph}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium whitespace-nowrap md:truncate">{ag.name}</div>
                  <div className="text-[10px] text-zinc-500 hidden md:block truncate">{ag.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="hidden md:block mt-auto rounded-lg panel p-3 text-[11px] text-zinc-400 leading-relaxed">
          <div className="font-medium text-zinc-200 mb-0.5">Local · Zero API Key</div>
          Runs on your GPU or CPU over stdio MCP. No sign-in required.
        </div>
      </aside>
      )}

      {/* Right Guided 1-2-3 Stepper */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-6">
        <div className="max-w-2xl space-y-7">
          {!agentListOpen && (
            <button
              onClick={() => setAgentListOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg panel hover:border-white/[0.18] text-xs font-medium text-zinc-300 hover:text-zinc-100 transition cursor-pointer"
              aria-label="Show agent list"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
              <span>Agents ({activeAgent.name})</span>
            </button>
          )}
          {selectedAgent !== "cli" ? (
            <>
              {/* STEP 1 */}
              <div className="flex items-start gap-3.5">
                <StepBadge num={1} />
                <div className="flex-1 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-semibold text-zinc-100">
                      Add Tinig to {activeAgent.name}
                    </h2>

                    <div className="flex items-center bg-[#0F0F12] border border-white/[0.09] rounded-lg p-0.5">
                      <button
                        onClick={() => setSetupMode("prompt")}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                          setupMode === "prompt" ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        <MessageSquareText className="w-3 h-3" />
                        Prompt
                      </button>
                      <button
                        onClick={() => setSetupMode("manual")}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                          setupMode === "manual" ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        <Code2 className="w-3 h-3" />
                        Manual
                      </button>
                    </div>
                  </div>

                  {setupMode === "prompt" ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-zinc-400">
                          Paste this into <strong className="text-zinc-200">{activeAgent.name}</strong> to install the Tinig MCP server and skill:
                        </p>

                        <div className="flex items-center bg-[#0F0F12] border border-white/[0.08] rounded-md p-0.5 text-[11px]">
                          <button
                            onClick={() => setPromptSource("local")}
                            className={`px-2 py-0.5 rounded flex items-center gap-1 transition cursor-pointer ${
                              promptSource === "local" ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                            }`}
                          >
                            <HardDrive className="w-3 h-3" />
                            Local
                          </button>
                          <button
                            onClick={() => setPromptSource("github")}
                            className={`px-2 py-0.5 rounded flex items-center gap-1 transition cursor-pointer ${
                              promptSource === "github" ? "bg-white/[0.11] text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                            }`}
                          >
                            <Globe className="w-3 h-3" />
                            GitHub
                          </button>
                        </div>
                      </div>

                      <CopyBox text={promptText} />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedAgent === "claude" && (
                        <>
                          <CopyBox label="Claude Code CLI (Local)" text={integrations.claudeCodeCli} />
                          <CopyBox label="Claude Code CLI (npx)" text={integrations.claudeCodeNpx} />
                          <CopyBox label=".mcp.json / ~/.claude.json" text={integrations.claudeJson} />
                        </>
                      )}
                      {selectedAgent === "codex" && (
                        <>
                          <CopyBox label="Codex CLI" text={integrations.codexCli} />
                          <CopyBox label="~/.codex/config.toml" text={integrations.codexToml} />
                        </>
                      )}
                      {selectedAgent === "antigravity" && (
                        <CopyBox label="Antigravity mcp_config.json" text={integrations.antigravityJson} />
                      )}
                      {selectedAgent === "cursor" && (
                        <CopyBox label=".cursor/mcp.json" text={integrations.cursorJson} />
                      )}
                      {selectedAgent === "other" && (
                        <CopyBox label="Generic Stdio MCP Config" text={integrations.antigravityJson} />
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2 */}
              <div className="flex items-start gap-3.5">
                <StepBadge num={2} />
                <div className="flex-1 space-y-2.5 min-w-0">
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-zinc-100">
                      Local access — no sign-in required
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Unlocks all 8 local Tinig MCP tools directly on your hardware:
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CAPABILITIES.map((cap) => (
                      <span
                        key={cap}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg panel text-xs text-zinc-300"
                      >
                        <Check className="w-3 h-3 text-emerald-500" />
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* STEP 3 */}
              <div className="flex items-start gap-3.5">
                <StepBadge num={3} />
                <div className="flex-1 space-y-2.5 min-w-0">
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-zinc-100">Check it works</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Ask {activeAgent.name} to list your Filipino voices or render a sample:
                    </p>
                  </div>

                  <CopyBox text={integrations.testPrompt} />

                  <div className="rounded-lg panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {integrations.lastMcpActivity ? (
                        <span className="text-zinc-300">
                          Last MCP request {timeAgo(integrations.lastMcpActivity.timestamp)}{" "}
                          <code className="text-[11px] font-mono text-zinc-500">
                            ({integrations.lastMcpActivity.lastTool})
                          </code>
                        </span>
                      ) : (
                        <span className="text-zinc-400">Stdio MCP ready · 8 tools</span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500">INSTALL.md</span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-zinc-400" />
                  Tinig CLI &amp; Agent Skill
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Install the open Agent Skill into Claude Code, Codex, Antigravity, or Cursor, or render from the terminal.
                </p>
              </div>

              <CopyBox label="Install Agent Skill Locally" sublabel="skills/tinig/SKILL.md" text={integrations.skillsAddLocal} />
              <CopyBox label="Install from GitHub" sublabel="npx skills add" text={integrations.skillsAddGithub} />
              <CopyBox
                label="Render from CLI"
                text={`node "${integrations.localBinPath}" render --style jomar -o reel.wav "[curious] Isipin mo ito... [pause 0.6] [amused] Parang teleserye lang diba?"`}
              />
            </div>
          )}

          {/* Exposed Tools */}
          <div className="pt-6 border-t border-white/[0.07] space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Exposed MCP Tools ({integrations.tools.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {integrations.tools.map((tool) => (
                <div key={tool.name} className="rounded-lg panel p-3 flex items-start gap-2.5">
                  <Bot className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-medium text-zinc-200 truncate">{tool.name}</div>
                    <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">{tool.desc}</p>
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
  <div className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center text-[11px] font-mono font-semibold text-zinc-300 shrink-0 mt-0.5">
    {num}
  </div>
);
