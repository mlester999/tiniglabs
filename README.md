# VoxDirector

**Open-source local AI Voiceover & Director Studio** powered by **VoxCPM2 (48 kHz, Apache-2.0)** + **llama.cpp Vulkan/Metal/CUDA** + **FFmpeg Broadcast De-Esser**, with a **Premium Web Studio UI**, **CLI (`npx`)**, **Native MCP Server**, and **Agent Skills (`npx skills add`)** for **Claude Code, OpenAI Codex, Antigravity, and Cursor**.

- **100% Local & Private** — Runs on your AMD Vulkan, NVIDIA CUDA, Apple Metal, or CPU. Zero cloud fees, zero rate limits.
- **100% Commercial-Safe (Apache-2.0 / MIT)** — Ships exclusively with synthetic pure-VoxCPM2 Voice Design voices. Safe for monetized Facebook Reels, YouTube, TikTok, and client productions.
- **Director Mode (Controllable Cloning)** — Direct each beat with genuine human emotion (`[curious]`, `[suspense]`, `[whisper]`, `[amused]`, `[kwela]`, `[amazed]`, `[serious]`, `[warm]`, or `[act: ...]`), exact silence beats (`[pause 0.7]`), and multi-voice dialogue switching (`[voice: reporter]`).
- **Broadcast De-Esser & Instant 0.5s Re-Master** — Eliminates harsh 48 kHz `"S"` sibilance using FFmpeg's dynamic `deesser` + `6.8 kHz` cut + chest warmth EQ. Keeps a clean raw backup per take so you can tweak EQ sliders and re-master in `<0.5s` without re-running the GPU.
- **Agent-First Ecosystem** — Native `stdio` **MCP Server** (8 tools + 2 resources), **`npx skills add`** skill (`skills/voxdirector/SKILL.md`), plus root `CLAUDE.md` and `AGENTS.md`.

---

## Quick Start

### 1. Run via `npx` or Local Clone
```bash
git clone https://github.com/<your-username>/voxdirector.git
cd voxdirector
npm install
npm run build

# Auto-detect existing local VoxCPM2 models OR download official llama.cpp + VoxCPM2-GGUF (Apache-2.0)
node bin/voxdirector.js setup

# Launch the Premium Web Studio at http://127.0.0.1:4800
node bin/voxdirector.js serve --open
```

*(Once published to npm, anyone can simply run `npx voxdirector setup` and `npx voxdirector --open`!)*

---

## Connect to Claude Code, Codex, Antigravity & Cursor

### Option 1: Install the MCP Server
Print machine-exact copy-paste configs anytime:
```bash
node bin/voxdirector.js install-mcp
```

- **Claude Code:**
  ```bash
  claude mcp add voxdirector -- node "/path/to/voxdirector/bin/voxdirector.js" mcp
  # Or once published to npm:
  claude mcp add voxdirector -- npx -y voxdirector mcp
  ```
- **OpenAI Codex (`~/.codex/config.toml`):**
  ```toml
  [mcp_servers.voxdirector]
  command = "node"
  args = ["/path/to/voxdirector/bin/voxdirector.js", "mcp"]
  ```
- **Antigravity IDE / Cursor (`mcp_config.json` / `.cursor/mcp.json`):**
  ```json
  {
    "mcpServers": {
      "voxdirector": {
        "command": "node",
        "args": ["/path/to/voxdirector/bin/voxdirector.js", "mcp"]
      }
    }
  }
  ```

### Option 2: Install the Agent Skill (`npx skills add`)
```bash
# From GitHub:
npx skills add <your-username>/voxdirector --skill voxdirector

# Or from local clone:
npx skills add . --skill voxdirector
```

### Exposed MCP Tools
| Tool | Description |
| --- | --- |
| `voxdirector_generate_speech` | Render 48 kHz WAV/MP3 with Director Mode beats, emotions, pauses & de-essing |
| `voxdirector_list_voices` | List all commercial-safe built-in & custom voices |
| `voxdirector_list_emotions` | List Director Mode acting cues & syntax rules |
| `voxdirector_preview_script` | Dry-run parse beats, pauses, and estimated duration |
| `voxdirector_design_voice` | Synthesize & save a brand-new Apache-2.0 voice from text |
| `voxdirector_remaster_audio` | Instant `<0.5s` EQ, de-esser & LUFS remaster without GPU |
| `voxdirector_list_renders` | Browse recent rendered voiceovers and file paths |
| `voxdirector_health` | Check Vulkan GPU, `llama-tts`, VoxCPM2 weights & FFmpeg |

---

## Director Mode Script Syntax

```text
[curious] Isipin mo ito...
[pause 0.6]
[suspense] Hatinggabi na noong 1521. Tahimik ang dalampasigan... habang unti-unting lumalapit ang mga barko ng mga Kastila.
[pause 0.7]
[amused] Akala nila, simpleng isla lang ang madadatnan nila.
[pause 0.6]
[amazed] Pero nang humarap ang mga datu... literal na kumikinang sa ginto, mula ulo hanggang paa!
[pause 0.5]
[warm] Grabe, di ba? Parang eksena sa pelikula, pero totoong nangyari yan sa kasaysayan natin.
```

Render from CLI:
```bash
node bin/voxdirector.js render --style historyahe_story --text-file script.txt -o outputs/reel.wav
node bin/voxdirector.js render --style reporter --text-file news.txt --format mp3 -o outputs/politika.mp3
```

---

## Built-In Commercial-Safe Voice Library (48 kHz Pure VoxCPM2)

| Voice ID | Name | Best For | Default Mastering |
| --- | --- | --- | --- |
| `reporter` ★ | Senior News Anchor | News commentary / *Politika Check* style | `broadcast_warm` |
| `historyahe_story` ★ | Barkada Witty Storyteller | Human storytelling / *Historyahe* style | `story_warm` |
| `historyahe_prof` | Cool Funny History Prof | Dry-humor edutainment & trivia | `story_warm` |
| `reporter_veteran` | Veteran TV Reporter | Punchy breaking news-desk cadence | `broadcast_warm` |
| `reporter_bass` | Investigative Bass | Heavy documentary & exposé intros | `deep_bass` |
| `historyahe_kwela` | Kwela YouTuber | Upbeat friendly Filipino comedy | `kwela_crisp` |
| `historyahe_bida` | Bida High-Energy Comedian | Energetic Reels hooks | `kwela_crisp` |
| `historyahe_dj` | Hype Comedy FM DJ | Max-hype Shorts & transitions | `kwela_crisp` |
| `docu` | Documentary Narrator | Calm cinema narration | `broadcast_warm` |
| `storyteller` | Warm Folklore Storyteller | Legends, myths & audiobooks | `story_warm` |
| `mystery` | Noir Mystery & True Crime | Horror & late-night suspense | `deep_bass` |
| `pinay_warm` | Warm Pinay Podcast Host | Friendly female narration | `female_smooth` |
| `pinay_vlogger` | Upbeat Pinay Vlogger | Lifestyle & upbeat Reels | `female_smooth` |

---

## License & Commercial Use

- **VoxDirector**: [Apache-2.0](LICENSE)
- **VoxCPM2 & VoxCPM2-GGUF**: Apache-2.0 (`openbmb/VoxCPM2`, `ggml-org/VoxCPM2-GGUF`)
- **llama.cpp (`llama-tts`)**: MIT (`ggml-org/llama.cpp`)

All bundled starter voices are 100% synthetic AI voices created via VoxCPM2 Voice Design (no cloned real creators, no CC-BY-NC weights, no unofficial cloud endpoints). Always obtain explicit permission before cloning any real person's voice.
