# Tinig — Coding Agent Installation Guide (`INSTALL.md`)

> **For AI Coding Agents (Claude Code, OpenAI Codex, Antigravity, Cursor, Windsurf):**  
> Follow the steps for your own runtime below to install **Tinig** (local 48 kHz Filipino & Taglish AI Voice Studio) as an MCP server + Agent Skill, then verify the connection by calling `tinig_list_voices`.

---

## Step 1: Locate or Install Tinig

Check whether Tinig is already cloned locally (e.g. the path referenced in the user's prompt or the current directory containing `bin/tinig.js`):
- **If `bin/tinig.js` exists locally** and `dist/cli.js` is built, use `node "<ABSOLUTE_PATH_TO_TINIG>/bin/tinig.js" mcp` as the MCP command.
- **If `dist/cli.js` does not exist yet**, run inside the Tinig folder:
  ```bash
  npm install && npm run build
  ```
- **If Tinig is not cloned locally (npm install):** use `npx -y tinig mcp` (or clone the GitHub repo first).
- **Check models & GPU:** Run `node "<TINIG_DIR>/bin/tinig.js" doctor` (or `npx tinig doctor`). If `ready` is `false`, run `node "<TINIG_DIR>/bin/tinig.js" setup` to download official Apache-2.0 `llama.cpp` + `VoxCPM2-GGUF` weights.

---

## Step 2: Register the Tinig MCP Server for Your Agent

### Claude Code
Run one of the following:
```bash
# Local clone:
claude mcp add tinig -- node "<ABSOLUTE_PATH_TO_TINIG>/bin/tinig.js" mcp

# Or via npm:
claude mcp add tinig -- npx -y tinig mcp
```
*(Alternatively, add to `.mcp.json` or `~/.claude.json` under `mcpServers.tinig`.)*

### OpenAI Codex
Run:
```bash
codex mcp add tinig -- node "<ABSOLUTE_PATH_TO_TINIG>/bin/tinig.js" mcp
```
Or append to `~/.codex/config.toml`:
```toml
[mcp_servers.tinig]
command = "node"
args = ["<ABSOLUTE_PATH_TO_TINIG_FORWARD_SLASHES>/bin/tinig.js", "mcp"]
```

### Antigravity IDE
Add to your Antigravity `mcp_config.json`:
```json
{
  "mcpServers": {
    "tinig": {
      "command": "node",
      "args": ["<ABSOLUTE_PATH_TO_TINIG>/bin/tinig.js", "mcp"]
    }
  }
}
```

### Cursor / Windsurf
Add to `.cursor/mcp.json` (or `~/.cursor/mcp.json`):
```json
{
  "mcpServers": {
    "tinig": {
      "command": "node",
      "args": ["<ABSOLUTE_PATH_TO_TINIG>/bin/tinig.js", "mcp"]
    }
  }
}
```

---

## Step 3: Install the Tinig Agent Skill (Optional but Recommended)

Install the `tinig` skill (`skills/tinig/SKILL.md`) so the agent knows Director Mode emotion tags (`[curious]`, `[suspense]`, `[amused]`, `[amazed]`, `[pause 0.6]`) and the 13 named Filipino voices (`Arturo`, `Jomar`, `Marco`, `Clarisse`, `Lito`, `Trixie`, etc.):
```bash
# From local clone:
npx skills add "<ABSOLUTE_PATH_TO_TINIG>" --skill tinig

# Or from GitHub:
npx skills add <your-github-username>/tinig --skill tinig
```

---

## Step 4: Verify the Connection

1. Call the MCP tool **`tinig_health`** to confirm GPU/CPU readiness and performance score.
2. Call the MCP tool **`tinig_list_voices`** and show the user the available named Filipino voices (**Arturo**, **Jomar**, **Marco**, **Clarisse**, **Lito**, **Trixie**, etc.).
3. Tell the user that **Tinig** is ready — they can ask you to write and render Tagalog/Taglish FB Reels, YouTube narration, or multi-voice dialogues anytime!
