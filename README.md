# Tinig — Filipino & Taglish AI Voice Studio

**Boses na may damdamin.**  
**Tinig** is an open-source, 100% local **Filipino, Tagalog & Taglish AI Voice Studio** powered by **VoxCPM2 (48 kHz, Apache-2.0)** + **llama.cpp Vulkan/Metal/CUDA/CPU** + **FFmpeg Broadcast De-Esser**, featuring an interactive **Web Studio**, **`npx` CLI**, **Native MCP Server**, and **Agent Skills (`npx skills add`)** for **Claude Code, OpenAI Codex, Antigravity, and Cursor**.

- **13 Named Filipino Voice Talents (100% Commercial-Safe Apache-2.0)** — Meet **Arturo Reyes, Jomar Villanueva, Marco Soriano, Ramon dela Cruz, Ernesto Velasco, Miggy Santos, Paolo Mendoza, Bong Navarro, Dante Alcaraz, Benjie Castillo, Lito Mercado, Clarisse Dizon, and Trixie Bautista** — all 100% synthetic pure-VoxCPM2 voices safe for monetized Facebook Reels, YouTube, TikTok, podcasts, and client work.
- **Director Mode (Hindi Robotic)** — Direct each beat with genuine human emotion (`[curious]`, `[suspense]`, `[whisper]`, `[amused]`, `[kwela]`, `[amazed]`, `[serious]`, `[sad]`, `[warm]`, or `[act: ...]`), exact silence beats (`[pause 0.6]`), and 2-host multi-voice dialogues (`[voice: arturo]` × `[voice: jomar]`).
- **GPU & CPU Compatibility Benchmark + Live ETA** — Automatically detects your GPU VRAM, CPU threads, and RAM, scores performance (`0–100` Fast / Decent / Slow), supports explicit **CPU Fallback Mode**, and shows real-time self-calibrated render ETA countdowns.
- **Broadcast De-Esser & Instant 0.5s Re-Master** — Eliminates harsh 48 kHz `"S"` sibilance via FFmpeg's dynamic `deesser` + `6.8 kHz` cut + chest warmth EQ. Keeps a clean raw backup per take so you can adjust sliders and export WAV/MP3 in `<0.5s` without touching the GPU.
- **Agent-First (`npx` + MCP + `npx skills add`)** — Built for seamless voiceover generation inside **Claude Code, OpenAI Codex, Antigravity, and Cursor**.

---

## Quick Start

### Via `npx` (Once Published to npm)
```bash
npx tinig setup       # Downloads official llama.cpp + VoxCPM2-GGUF (Apache-2.0)
npx tinig --open      # Launches Tinig Web Studio at http://127.0.0.1:4800
```

### From GitHub Clone
```bash
git clone https://github.com/<your-username>/tinig.git
cd tinig
npm install
npm run build

# Auto-detect existing local VoxCPM2 models OR download official Apache-2.0 runtime
node bin/tinig.js setup

# Launch Tinig Web Studio at http://127.0.0.1:4800
node bin/tinig.js serve --open
```

---

## Connect to Claude Code, OpenAI Codex, Antigravity & Cursor

### 1. Native Stdio MCP Server (8 Tools)
Print exact copy-paste configs anytime:
```bash
node bin/tinig.js install-mcp
```

- **Claude Code:**
  ```bash
  claude mcp add tinig -- node "/path/to/tinig/bin/tinig.js" mcp
  # Or after publishing to npm:
  claude mcp add tinig -- npx -y tinig mcp
  ```
- **OpenAI Codex (`~/.codex/config.toml`):**
  ```toml
  [mcp_servers.tinig]
  command = "node"
  args = ["/path/to/tinig/bin/tinig.js", "mcp"]
  ```
- **Antigravity IDE / Cursor:**
  ```json
  {
    "mcpServers": {
      "tinig": {
        "command": "node",
        "args": ["/path/to/tinig/bin/tinig.js", "mcp"]
      }
    }
  }
  ```

### 2. Agent Skill (`npx skills add`)
```bash
# From GitHub:
npx skills add <your-username>/tinig --skill tinig

# Or locally:
npx skills add . --skill tinig
```

---

## Filipino Voice Cast (100% Synthetic Apache-2.0 · 48 kHz)

| Name | ID | Style / Best For | Category |
| --- | --- | --- | --- |
| **Arturo Reyes** ★ | `arturo` | Senior News Anchor · Commentary | News & Commentary |
| **Jomar Villanueva** ★ | `jomar` | Witty Storyteller · History Reels | Storytelling & Comedy |
| **Marco Soriano** | `marco` | Cool History Prof · Dry Humor | Storytelling & Comedy |
| **Ramon dela Cruz** | `ramon` | Veteran TV Reporter · News Desk | News & Commentary |
| **Ernesto Velasco** | `ernesto` | Investigative Bass · Deep Docs | News & Commentary |
| **Miggy Santos** | `miggy` | Upbeat Comedy YouTuber | Storytelling & Comedy |
| **Paolo Mendoza** | `paolo` | High-Energy Trivia Host | Storytelling & Comedy |
| **Bong Navarro** | `bong` | Hype Comedy FM DJ · Shorts | Storytelling & Comedy |
| **Dante Alcaraz** | `dante` | Cinema Documentary Narrator | Documentary & Mystery |
| **Benjie Castillo** | `benjie` | Warm Folklore & Audiobooks | Storytelling & Comedy |
| **Lito Mercado** | `lito` | Late-Night Mystery & True Crime | Documentary & Mystery |
| **Clarisse Dizon** | `clarisse` | Warm Filipina Podcast Host | Female Hosts |
| **Trixie Bautista** | `trixie` | Upbeat Filipina Reels Vlogger | Female Hosts |

---

## Director Mode CLI Example

```bash
node bin/tinig.js render --style jomar -o outputs/reel.wav "[curious] Isipin mo ito... [pause 0.6] [suspense] Hatinggabi na noong 1521."
node bin/tinig.js render --style arturo --text-file script.txt --format mp3 -o outputs/politika.mp3
```

---

## License & Commercial Use
- **Tinig**: [Apache-2.0](LICENSE)
- **VoxCPM2 & VoxCPM2-GGUF**: Apache-2.0 (`openbmb/VoxCPM2`, `ggml-org/VoxCPM2-GGUF`)
- **llama.cpp (`llama-tts`)**: MIT (`ggml-org/llama.cpp`)

All bundled voices are 100% original synthetic AI personas — no cloned real creators, no CC-BY-NC weights, and no unofficial cloud wrappers. Safe for monetized FB Reels, YouTube, TikTok, and commercial projects. Always obtain explicit permission before cloning any real speaker.
