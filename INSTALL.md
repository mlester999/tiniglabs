# TinigLabs Coding Agent Installation Guide (`INSTALL.md`)

> **For AI Coding Agents (Claude Code, OpenAI Codex, Antigravity, Cursor, Windsurf):**  
> Follow the steps for your own runtime below to install **TinigLabs** (100% free local 48 kHz Filipino & Taglish AI Voice Studio) as an MCP server + Agent Skill, then verify the connection by calling `tinig_list_voices`.

---

## Step 1: Locate or Install TinigLabs

Check whether TinigLabs is already cloned locally (e.g. the path referenced in the user's prompt or the current directory containing `bin/tiniglabs.js`):
- **If `bin/tiniglabs.js` exists locally** and `dist/cli.js` is built, use `node "<ABSOLUTE_PATH>/bin/tiniglabs.js" mcp` as the MCP command.
- **If `dist/cli.js` does not exist yet**, run inside the TinigLabs folder:
  ```bash
  npm install && npm run build
  ```
- **If TinigLabs is not cloned locally (npm install):** use `npx -y tiniglabs mcp` (or clone the GitHub repo first).
- **Check models & GPU:** Run `node "<TINIGLABS_DIR>/bin/tiniglabs.js" doctor` (or `npx tiniglabs doctor`). If `ready` is `false`, run `node "<TINIGLABS_DIR>/bin/tiniglabs.js" setup` to download official Apache-2.0 `llama.cpp` + `VoxCPM2-GGUF` weights.

---

## Step 2: Register the TinigLabs MCP Server for Your Agent

### Claude Code
Run one of the following:
```bash
# Local clone:
claude mcp add tiniglabs -- node "<ABSOLUTE_PATH>/bin/tiniglabs.js" mcp

# Or via npm:
claude mcp add tiniglabs -- npx -y tiniglabs mcp
```
*(Alternatively, add to `.mcp.json` or `~/.claude.json` under `mcpServers.tiniglabs`.)*

### OpenAI Codex
Run:
```bash
codex mcp add tiniglabs -- node "<ABSOLUTE_PATH>/bin/tiniglabs.js" mcp
```
Or append to `~/.codex/config.toml`:
```toml
[mcp_servers.tiniglabs]
command = "node"
args = ["<ABSOLUTE_PATH_FORWARD_SLASHES>/bin/tiniglabs.js", "mcp"]
```

### Antigravity IDE
Add to your Antigravity `mcp_config.json`:
```json
{
  "mcpServers": {
    "tiniglabs": {
      "command": "node",
      "args": ["<ABSOLUTE_PATH>/bin/tiniglabs.js", "mcp"]
    }
  }
}
```

### Cursor / Windsurf
Add to `.cursor/mcp.json` (or `~/.cursor/mcp.json`):
```json
{
  "mcpServers": {
    "tiniglabs": {
      "command": "node",
      "args": ["<ABSOLUTE_PATH>/bin/tiniglabs.js", "mcp"]
    }
  }
}
```

---

## Step 3: Install the TinigLabs Agent Skill (Optional but Recommended)

Install the `tiniglabs` skill (`skills/tiniglabs/SKILL.md`) so the agent knows Director Mode emotion tags (`[curious]`, `[suspense]`, `[amused]`, `[amazed]`, `[pause 0.6]`) and the 17 named Filipino & regional voices (`Arturo Reyes`, `Jomar Villanueva`, `Junrey Alcantara`, `Marisol Lacson`, `Nilo Corpuz`, `Berto Macatangay`, `Clarisse Dizon`, etc.):
```bash
# From local clone:
npx skills add "<ABSOLUTE_PATH>" --skill tiniglabs

# Or from GitHub:
npx skills add mlester999/tiniglabs --skill tiniglabs
```

---

## Step 4: Verify the Connection

1. Call the MCP tool **`tinig_health`** to confirm GPU/CPU readiness and performance score.
2. Call the MCP tool **`tinig_list_voices`** and show the user the available named Filipino voices (**Arturo Reyes**, **Jomar Villanueva**, **Marco Soriano**, **Clarisse Dizon**, **Lito Mercado**, **Trixie Bautista**, etc.).
3. Tell the user that **TinigLabs** is ready and runs 100% locally on their machine for Tagalog/Taglish FB Reels, YouTube narration, or multi-voice dialogues.
