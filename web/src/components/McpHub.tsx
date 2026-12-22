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
  { id: "claude", name: "Claude Code", subtitle: "Add in one prompt", shortGlyph: "CC", group: "mcp" },
  { id: "codex", name: "Codex", subtitle: "Add in one prompt", shortGlyph: "CX", group: "mcp" },
  { id: "antigravity", name: "Antigravity", subtitle: "Add in one prompt", shortGlyph: "AG", group: "mcp" },
  { id: "cursor", name: "Cursor / Windsurf", subtitle: "Add in one prompt", shortGlyph: "CU", group: "mcp" },
  { id: "other", name: "Other MCP clients", subtitle: "Any stdio MCP client", shortGlyph: "MC", group: "mcp" },
  { id: "cli", name: "TinigLabs CLI & Skill", subtitle: "npx tiniglabs · skills add", shortGlyph: ">_", group: "cli" },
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
    <div className="rounded-xl bg-[#FAF8F4] border border-[#E3DDD2] overflow-hidden">
      {label && (
        <div className="px-4 py-2 border-b border-[#E3DDD2] bg-[#F3EFE7] flex items-center justify-between gap-2">
          <div className="min-w-0 truncate">
            <span className="text-xs font-semibold text-[#171614]">{label}</span>
            {sublabel && <span className="text-[11px] font-mono text-stone-500 ml-2">{sublabel}</span>}
          </div>
          <button
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-md bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-[11px] font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      <div className="relative p-4">
        <pre className="text-xs font-mono text-[#171614] whitespace-pre-wrap break-words leading-relaxed pr-20">
          {text}
        </pre>
        {!label && (
          <button
            onClick={handleCopy}
            title="Copy prompt"
            className="absolute top-3 right-3 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#171614] hover:text-white border border-[#DCD5C8] shadow-2xs text-[11px] font-medium text-[#171614] flex items-center gap-1.5 transition cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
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
  const [promptSource, setPromptSource] = useState<"local" | "github">("github");
  const [sidebarMode, setSidebarMode] = useState<"mcp" | "cli">("mcp");
  const [agentListOpen, setAgentListOpen] = useState(true);

  if (!integrations) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs font-mono text-stone-500">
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
    <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden bg-white">
      {/* Warm Abaca Linen Collapsible Agent Column */}
      {agentListOpen && (
        <aside className="md:w-[276px] shrink-0 border-b md:border-b-0 md:border-r border-[#E3DDD2] bg-[#F7F4ED] p-4 sm:p-5 flex flex-col gap-3.5 md:overflow-y-auto">
          <div className="flex items-center justify-between md:block gap-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#C84B31] font-semibold hidden md:block">
                  Stdio MCP &amp; Skills
                </div>
                <h1 className="font-editorial text-2xl leading-tight text-[#171614] mt-0.5">
                  Connect an agent
                </h1>
                <p className="text-[11px] text-stone-500 mt-0.5 hidden md:block">
                  Copy one prompt into Claude Code, Codex, or Antigravity.
                </p>
              </div>
              <button
                onClick={() => setAgentListOpen(false)}
                className="hidden md:flex p-1.5 rounded-lg text-stone-500 hover:text-[#171614] hover:bg-black/[0.05] transition cursor-pointer shrink-0"
                title="Hide agent list"
                aria-label="Hide agent list"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 bg-[#EAE4D8] rounded-lg p-0.5 gap-0.5 md:mt-3.5 shrink-0">
              <button
                onClick={() => {
                  setSidebarMode("mcp");
                  if (selectedAgent === "cli") setSelectedAgent("codex");
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  sidebarMode === "mcp" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                MCP
              </button>
              <button
                onClick={() => {
                  setSidebarMode("cli");
                  setSelectedAgent("cli");
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  sidebarMode === "cli" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                }`}
              >
                CLI &amp; Skill
              </button>
            </div>
          </div>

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
                  className={`relative shrink-0 md:w-full text-left px-3 py-2.5 rounded-xl border flex items-center gap-3 transition cursor-pointer overflow-hidden ${
                    active
                      ? "bg-white border-[#DCD5C8] shadow-2xs text-[#171614]"
                      : "border-transparent hover:bg-black/[0.035] text-stone-600 hover:text-[#171614]"
                  }`}
                >
                  {active && (
                    <span className="hidden md:block absolute left-0 inset-y-2 w-[2.5px] rounded-r bg-[#C84B31]" />
                  )}
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-mono font-semibold shrink-0 ${
                      active
                        ? "bg-[#171614] text-[#FAF8F4]"
                        : "bg-[#EAE4D8] text-stone-700"
                    }`}
                  >
                    {ag.shortGlyph}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold whitespace-nowrap md:truncate">{ag.name}</div>
                    <div className="text-[11px] text-stone-500 hidden md:block truncate">{ag.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Right Crisp Paper Guided 01-02-03 Stepper */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-7 bg-white">
        <div className="max-w-2xl space-y-8">
          {!agentListOpen && (
            <button
              onClick={() => setAgentListOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3EFE7] hover:bg-[#EAE4D8] border border-[#E3DDD2] text-xs font-medium text-[#171614] transition cursor-pointer"
              aria-label="Show agent list"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
              <span>Agents ({activeAgent.name})</span>
            </button>
          )}

          {selectedAgent !== "cli" ? (
            <>
              <div className="flex items-start gap-4">
                <StepBadge num="01" active />
                <div className="flex-1 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#171614]">
                      Add TinigLabs to {activeAgent.name}
                    </h2>

                    <div className="flex items-center bg-[#F3EFE7] border border-[#E3DDD2] rounded-lg p-0.5">
                      <button
                        onClick={() => setSetupMode("prompt")}
                        className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                          setupMode === "prompt" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                        }`}
                      >
                        <MessageSquareText className="w-3 h-3" />
                        Prompt
                      </button>
                      <button
                        onClick={() => setSetupMode("manual")}
                        className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                          setupMode === "manual" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-600 hover:text-[#171614]"
                        }`}
                      >
                        <Code2 className="w-3 h-3" />
                        Manual
                      </button>
                    </div>
                  </div>

                  {setupMode === "prompt" ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-stone-600">
                          Paste this into <strong className="text-[#171614]">{activeAgent.name}</strong> to install the TinigLabs MCP server and skill:
                        </p>

                        <div className="flex items-center bg-[#F3EFE7] border border-[#E3DDD2] rounded-lg p-0.5 text-[11px]">
                          <button
                            onClick={() => setPromptSource("github")}
                            className={`px-2.5 py-0.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                              promptSource === "github" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-500"
                            }`}
                          >
                            <Globe className="w-3 h-3" />
                            npx / GitHub
                          </button>
                          <button
                            onClick={() => setPromptSource("local")}
                            className={`px-2.5 py-0.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                              promptSource === "local" ? "bg-white text-[#171614] shadow-2xs" : "text-stone-500"
                            }`}
                          >
                            <HardDrive className="w-3 h-3" />
                            Local Clone
                          </button>
                        </div>
                      </div>

                      <CopyBox text={promptText} />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedAgent === "claude" && (
                        <>
                          <CopyBox label="Claude Code CLI (npx)" text={integrations.claudeCodeCli} />
                          <CopyBox label=".mcp.json / ~/.claude.json" text={integrations.claudeJson} />
                          <CopyBox label="From Local Cloned Repo" text={integrations.claudeCodeNpx} />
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

              <div className="flex items-start gap-4">
                <StepBadge num="02" />
                <div className="flex-1 space-y-3 min-w-0">
                  <div>
                    <h2 className="text-base font-semibold text-[#171614]">
                      100% free local access, no API keys or subscriptions
                    </h2>
                    <p className="text-xs text-stone-600 mt-0.5">
                      Unlocks all 8 local TinigLabs tools directly on your GPU or CPU:
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {CAPABILITIES.map((cap) => (
                      <span
                        key={cap}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#E3DDD2] text-xs font-medium text-[#171614]"
                      >
                        <Check className="w-3.5 h-3.5 text-[#C84B31]" />
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <StepBadge num="03" />
                <div className="flex-1 space-y-3 min-w-0">
                  <div>
                    <h2 className="text-base font-semibold text-[#171614]">Check it works</h2>
                    <p className="text-xs text-stone-600 mt-0.5">
                      Ask {activeAgent.name} to list your Filipino voices or render a sample:
                    </p>
                  </div>

                  <CopyBox text={integrations.testPrompt} />

                  <div className="rounded-xl bg-[#FAF8F4] border border-[#E3DDD2] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      {integrations.lastMcpActivity ? (
                        <span className="text-stone-700">
                          Last MCP request {timeAgo(integrations.lastMcpActivity.timestamp)}{" "}
                          <code className="text-[11px] font-mono text-stone-500">
                            ({integrations.lastMcpActivity.lastTool})
                          </code>
                        </span>
                      ) : (
                        <span className="text-stone-700">Stdio MCP ready · 8 tools</span>
                      )}
                    </div>
                    <a
                      href={integrations.installMdGithub}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] font-mono text-stone-500 hover:text-[#C84B31] underline underline-offset-2 transition"
                    >
                      INSTALL.md ↗
                    </a>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="font-editorial text-2xl text-[#171614] flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-[#C84B31]" />
                  TinigLabs CLI &amp; Agent Skill
                </h2>
                <p className="text-xs text-stone-600 mt-1">
                  Install the open Agent Skill into Claude Code, Codex, Antigravity, or Cursor, or render from any terminal.
                </p>
              </div>

              <CopyBox label="Install Agent Skill from GitHub" sublabel="npx skills add" text={integrations.skillsAddGithub} />
              <CopyBox label="Install from Cloned Repo" sublabel="skills/tiniglabs/SKILL.md" text={integrations.skillsAddLocal} />
              <CopyBox
                label="Render from CLI"
                text={`npx tiniglabs render --style jomar -o reel.wav "[curious] Isipin mo ito... [pause 0.6] [amused] Parang teleserye lang diba?"`}
              />
            </div>
          )}

          <div className="pt-6 border-t border-[#E3DDD2] space-y-3">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-400">
              Exposed MCP Tools ({integrations.tools.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {integrations.tools.map((tool) => (
                <div key={tool.name} className="rounded-xl bg-[#FAF8F4] border border-[#E3DDD2] p-3 flex items-start gap-2.5">
                  <Bot className="w-3.5 h-3.5 text-[#C84B31] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-[#171614] truncate">{tool.name}</div>
                    <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">{tool.desc}</p>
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

const StepBadge: React.FC<{ num: string; active?: boolean }> = ({ num, active }) => (
  <div
    className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[11px] font-mono font-semibold shrink-0 mt-0.5 ${
      active
        ? "bg-[#171614] border-[#171614] text-[#FAF8F4]"
        : "bg-[#F3EFE7] border-[#DFD8CA] text-[#171614]"
    }`}
  >
    {num}
  </div>
);
