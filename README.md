<p align="center">
  <img src="docs/brand/tiniglabs-icon-transparent.png" alt="TinigLabs Logo" width="84" />
</p>

<h1 align="center">TinigLabs</h1>

<p align="center">
  <strong>100% free, open-source, commercial-safe Filipino &amp; Taglish Studio HD AI Voice Studio running locally on your own computer.</strong>
</p>

<p align="center">
  <a href="https://www.tiniglabs.com"><img src="https://img.shields.io/badge/Live_Demo-tiniglabs.com-C84B31.svg" alt="Live Voice Demo: tiniglabs.com" /></a>
  <a href="https://www.npmjs.com/package/tiniglabs"><img src="https://img.shields.io/npm/v/tiniglabs?color=171614&label=npm" alt="npm version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-171614.svg" alt="License: Apache-2.0" /></a>
  <a href="https://github.com/mlester999/tiniglabs"><img src="https://img.shields.io/badge/Commercial_Use-100%25_Free_%26_Monetizable-047857.svg" alt="100% Free and Monetizable" /></a>
  <a href="#meet-the-17-filipino--regional-voices"><img src="https://img.shields.io/badge/Audio-Studio_HD_WAV_%26_MP3-A87C2D.svg" alt="Studio HD Audio" /></a>
  <a href="#connect-to-ai-coding-agents-claude-code-codex-antigravity--cursor"><img src="https://img.shields.io/badge/MCP-Claude_%7C_Codex_%7C_Antigravity_%7C_Cursor-2B211B.svg" alt="MCP Ready" /></a>
  <a href="https://github.com/mlester999/tiniglabs/stargazers"><img src="https://img.shields.io/github/stars/mlester999/tiniglabs?style=social" alt="GitHub Stars" /></a>
</p>

<p align="center">
  <strong>🎧 Audition all 17 Filipino &amp; regional Studio HD voices live in your browser:</strong>
  <a href="https://www.tiniglabs.com"><strong>www.tiniglabs.com</strong></a>
</p>

No monthly subscriptions. No cloud API keys. No watermarks or royalties. **100% cleared to monetize commercially** on **Facebook Reels, YouTube Shorts, TikTok, podcasts, ads, and client work**, with native **MCP** support for **Claude Code, OpenAI Codex, Antigravity, and Cursor**.

![TinigLabs Full-Fold Editorial Homepage](docs/home.png)

---

## Why TinigLabs?

Most AI voice tools charge expensive monthly subscriptions, mispronounce Tagalog and Taglish, or rush through scripts in one flat, robotic breath. **TinigLabs** is built specifically for Filipino creators and runs privately right on your own machine:

- **100% Free & Local Privacy:** Powered by open-source **VoxCPM2 (Apache-2.0)** and **llama.cpp** running on your own GPU or CPU. Your scripts and voiceovers never leave your PC.
- **Smart Pauses & Tone (`,`, `.`, `?`, `!`, & Years):** Even without manual tags, TinigLabs automatically honors commas (`,`), periods (`.`), rising questions (`?`), surprised questions (`?!`), and punchy exclamations (`!`) with natural breathing pauses, and pronounces years like `1521`, `1987`, and `2026` in clean English.
- **Soundproof Studio Booth Mastering:** Every voice is anchored in close-mic studio condenser vocal-booth acoustics and mastered with dead-quiet noise-floor cleanup, warm proximity body, surgical non-lispy `"S"` polishing, and 2-pass linear loudness normalization. Re-polish any take in **0.5 seconds** with no GPU wait.
- **17 Named Filipino & Regional Voices with 3D Portraits:** Now covering **Tagalog / Taglish**, **Bisaya (Cebuano)**, **Ilonggo (Hiligaynon)**, **Ilocano**, and **Batangueño**! Meet **Jomar Villanueva**, **Arturo Reyes**, **Junrey Alcantara** *(Bisaya)*, **Marisol Lacson** *(Ilonggo)*, **Nilo Corpuz** *(Ilocano)*, **Berto Macatangay** *(Batangueño)*, **Clarisse Dizon**, and 10 more original commercial-safe voices with instant studio preview samples.
- **Director Studio with Beat-by-Beat Control:** Break scripts into visual cards with 11 moods (`Curious`, `Suspense`, `Amused`, `Kwela`, `Serious`, `Warm`, etc.), exact silence pauses, live `? Question Tone` / `! Exclamation` badges, and two-host Tagalog dialogues.
- **Built-In PC Compatibility Check & Clean Routes:** Animated GPU/VRAM/RAM checker with **CPU Fallback Mode**, live generation progress & ETA, clean bookmarkable URLs (`/director-studio`, `/voice-cast`, `/history`, `/connect-agents`, `/hardware-and-gpu`), and 1-click **Open in Folder** / **Copy Path** buttons in **Render History**.
- **1-Click In-App Setup Downloader:** First-time users can download the free Apache-2.0 voice engine and VoxCPM2 model (3.6 GB) directly inside the Web UI with a live progress bar, no terminal commands required.
- **Auto `.srt` Subtitles for CapCut & Premiere:** Every rendered `.wav` or `.mp3` automatically exports a timed `.srt` captions sidecar ready to drop straight into CapCut, Premiere Pro, or DaVinci Resolve.
- **Custom Filipino Pronunciation Glossary:** Define reusable spoken overrides in **Hardware & GPU** (such as `DOTr` -> `D O T R`, `DPWH` -> `D P W H`, `PAGASA`, or custom names) plus automatic `₱1.5B` / `PHP` shorthand expansion while keeping `.srt` captions clean.
- **Batch Script Queue (`/batch-queue`):** Paste 5 to 10 Reels scripts separated by `---` (or send scripts from Director Studio) to render clips sequentially on your local GPU/CPU with automatic audio + `.srt` export.
- **ElevenLabs-Style 1-Prompt Agent Setup:** Copy a single prompt to connect **Claude Code, OpenAI Codex, Antigravity, or Cursor** via native MCP (10 tools) or install the agent skill with `npx skills add`.

![TinigLabs 3D Filipino Voice Showcase and Quick Script Composer](docs/showcase.png)

---

## Director Studio & Render History

Write expressive multi-beat stories with a built-in step-by-step guide, live mood selection, and instant **0.5s Studio Booth Polish**:

![TinigLabs Director Studio](docs/studio.png)

Every generated voiceover is saved locally on your PC and organized in **Render History** with structured Studio HD badges, readable dates, short file pills, **Edit in Studio**, **Open Folder**, **Open in Folder**, and **Copy Path**:

![TinigLabs Render History](docs/history.png)

---

## Will My Computer Run This?

TinigLabs works on **Windows, macOS, and Linux** and auto-detects local paths on your own machine (nothing is hardcoded). You need about **4 GB of free disk space** for the voice engine (`llama.cpp`) and VoxCPM2 weights (3.6 GB total).

| Hardware | Speed Tier | Typical 15s Reel Render | Notes |
| --- | --- | --- | --- |
| **Dedicated GPU (6 GB+ VRAM)** *(AMD Vulkan, NVIDIA, Apple Silicon)* | Fast · Studio GPU | 30 to 60 seconds | Best experience; auto-selected with built-in GPU retry stability |
| **Integrated GPU / 4 GB VRAM** | Decent | 1 to 2 minutes | Works cleanly for Reels & Shorts |
| **CPU Only (8+ GB RAM)** | CPU Fallback Mode | 2 to 4 minutes | Switch to **CPU Mode** anytime in **Hardware & GPU** |

> Not sure about your specs? Click **Check My PC** in the top bar or visit `/hardware-and-gpu` and TinigLabs will test your PC, show your compatibility score (`0 to 100`), and estimate exact render times.

---

## Before You Start (2 Free Prerequisites)

If you don't already have **Node.js** and **FFmpeg** installed, install both once:

1. **Node.js 20 or newer:** Download the free **LTS** installer from [nodejs.org](https://nodejs.org) (click Next -> Install).
2. **FFmpeg** (powers Studio Booth mastering, MP3 export, and noise-floor cleanup):
   - **Windows (PowerShell):**
     ```powershell
     winget install Gyan.FFmpeg
     ```
     *(Close and reopen your terminal after installing so `ffmpeg` is recognized.)*
   - **macOS (Terminal):**
     ```bash
     brew install ffmpeg
     ```
   - **Ubuntu / Debian Linux:**
     ```bash
     sudo apt update && sudo apt install -y ffmpeg
     ```

---

## Quick Start (1 Command via `npx`)

### Option 1: Launch Directly with `npx` (Fastest)

Open PowerShell (Windows) or Terminal (macOS/Linux) and run:

```bash
npx tiniglabs --open
```

Your browser will open **`http://127.0.0.1:4800`** automatically. On your first visit, click **Download Engine & Model (3.6 GB)** inside the Web UI (or run `npx tiniglabs setup` in your terminal once).

### Option 2: Run from GitHub Source

```bash
# 1. Download TinigLabs
git clone https://github.com/mlester999/tiniglabs.git
cd tiniglabs

# 2. Install packages and build the Web Studio
npm install
npm run build

# 3. Download the free Apache-2.0 voice engine & VoxCPM2 weights (3.6 GB, one-time)
node bin/tiniglabs.js setup

# 4. Launch TinigLabs Web Studio in your browser
node bin/tiniglabs.js serve --open
```

---

## How to Use the Web Studio (4 Easy Steps)

No coding needed. On your first visit to **Director Studio**, an interactive skippable walkthrough shows you the ropes (and you can click **How to use** anytime):

1. **Choose a Filipino Voice:** Click **Sample** on any voice card on Home or in **Voice Cast** (`/voice-cast`) to audition all 17 Studio Booth voices across Tagalog, Bisaya, Ilonggo, Ilocano, and Batangueño instantly.
2. **Type Naturally (or Use Visual Beat Cards):** On Home, type your Tagalog or Taglish script with normal `,`, `.`, `?`, and `!` and leave **Smart Pauses & Tone (`Expressive ON`)** enabled. For longer stories or 2-host dialogues, open **Director Studio** (`/director-studio`) and split lines into visual cards with moods like `Curious`, `Suspense`, `Kwela`, `Serious`, or `Warm`.
3. **Add Custom Pauses:** Click `0.5s` or `0.7s` between cards in Director Studio for extra dramatic timing before reveals or punchlines.
4. **Generate, Polish & Export:** Click **Generate My Script** (Home) or **Generate Full Voiceover** (Studio). Fine-tune **Studio Mic Clarity**, **Studio Air**, **Clear Boxy / Kulob Tone**, or **Gentle "S" De-Esser** in the **Polish** tab in **0.5 seconds** (no GPU wait), then click **Export** or **Open in Folder** in **History** (`/history`).

---

## Meet the 17 Filipino & Regional Voices

All built-in voices are **100% synthetic Apache-2.0 personas** with 3D studio portraits and Studio HD previews (zero cloned celebrities or real people). You can also design new voices from text or clone your own voice (with consent) in **Voice Cast**.

| Name | ID | Language / Dialect | Role & Best For | Category |
| --- | --- | --- | --- | --- |
| **Arturo Reyes** ★ | `arturo` | Tagalog / Taglish | Senior News Anchor · Political Commentary & Explainers | News & Commentary |
| **Jomar Villanueva** ★ | `jomar` | Tagalog / Taglish | Witty Storyteller · History & Trivia Reels | Storytelling & Comedy |
| **Junrey Alcantara** | `junrey` | **Bisaya / Cebuano** | Cebuano Storyteller · Bisaya & Bislish Reels | Regional Voices |
| **Marisol Lacson** | `marisol` | **Ilonggo / Hiligaynon** | Malambing Ilongga Host · Warm Narration & Podcasts | Regional Voices |
| **Nilo Corpuz** | `nilo` | **Ilocano** | Northern Luzon Narrator · Heritage & News Stories | Regional Voices |
| **Berto Macatangay** | `berto` | **Batangueño / Tagalog** | Ala Eh Storyteller · Lively Batangas Kuwentuhan | Regional Voices |
| **Marco Soriano** | `marco` | Tagalog / Taglish | History & Trivia Host · Sharp Playful Timing | Storytelling & Comedy |
| **Ramon dela Cruz** | `ramon` | Tagalog / Taglish | Broadcast Journalist · Breaking Updates | News & Commentary |
| **Ernesto Velasco** | `ernesto` | Tagalog / Taglish | Investigative Narrator · Deep Baritone Documentaries | News & Commentary |
| **Miggy Santos** | `miggy` | Tagalog / Taglish | Upbeat Comedy Host · Pop Culture & Fun Trivia | Storytelling & Comedy |
| **Paolo Mendoza** | `paolo` | Tagalog / Taglish | High-Energy Host · Punchy Reels & TikTok Hooks | Storytelling & Comedy |
| **Bong Navarro** | `bong` | Tagalog / Taglish | Comedy Radio DJ · Maximum-Energy Reactions | Storytelling & Comedy |
| **Dante Alcaraz** | `dante` | Tagalog / Taglish | Documentary Narrator · Calm Cinema Storytelling | Documentary & Mystery |
| **Benjie Castillo** | `benjie` | Tagalog / Taglish | Folklore & Audiobooks · Warm Relatable Delivery | Storytelling & Comedy |
| **Lito Mercado** | `lito` | Tagalog / Taglish | Suspenseful Storyteller · Horror & Unsolved Mystery | Documentary & Mystery |
| **Clarisse Dizon** | `clarisse` | Tagalog / Taglish | Crisp Podcast Host · Warm Conversational Stories | Female Hosts |
| **Trixie Bautista** | `trixie` | Tagalog / Taglish | Social Media & Reels · Bright Expressive Taglish | Female Hosts |

---

## Connect to AI Coding Agents (Claude Code, Codex, Antigravity & Cursor)

### Easiest Way: Copy-Paste 1 Prompt
Open **Connect Agents** (`http://127.0.0.1:4800/connect-agents`), choose **Claude Code**, **Codex**, **Antigravity**, or **Cursor**, and follow the tailored **01 -> 02 -> 03** guide.

### Manual MCP Setup (10 Built-In Tools)

- **Claude Code:**
  ```bash
  claude mcp add tiniglabs -- npx -y tiniglabs mcp
  ```
- **OpenAI Codex (`~/.codex/config.toml`):**
  ```toml
  [mcp_servers.tiniglabs]
  command = "npx"
  args = ["-y", "tiniglabs", "mcp"]
  ```
- **Antigravity IDE / Cursor (`mcp_config.json` / `.cursor/mcp.json`):**
  ```json
  {
    "mcpServers": {
      "tiniglabs": {
        "command": "npx",
        "args": ["-y", "tiniglabs", "mcp"]
      }
    }
  }
  ```

*(Using a local GitHub clone without npm? Replace `"npx"` + `["-y", "tiniglabs", "mcp"]` with `"node"` + `["./bin/tiniglabs.js", "mcp"]`, or see [INSTALL.md](INSTALL.md).)*

### Install the Agent Skill (`npx skills add`)
```bash
# From GitHub:
npx skills add mlester999/tiniglabs --skill tiniglabs

# Or from your local cloned folder:
npx skills add . --skill tiniglabs
```

---

## Command-Line (CLI) Examples

Prefer generating straight from your terminal?

```bash
# Check GPU/CPU readiness score and auto-detected local paths
node bin/tiniglabs.js doctor

# List all 17 Filipino & regional voices
node bin/tiniglabs.js voices

# Preview how Smart Pauses & Director Mode splits your script (instant, no GPU)
node bin/tiniglabs.js render --style jomar --dry-run "Alam mo ba noong 1521? Grabe, purong ginto pala lahat!"

# Render a Studio HD WAV or 320 kbps MP3
node bin/tiniglabs.js render --style jomar -o outputs/reel.wav "[curious] Isipin mo ito... [pause 0.6] [suspense] Hatinggabi na noong 1521."
node bin/tiniglabs.js render --style arturo --text-file script.txt --format mp3 -o outputs/commentary.mp3
```

---

## Frequently Asked Questions (FAQ)

**Is TinigLabs really 100% free?**  
Yes. No accounts, no subscriptions, no API bills, and no watermarks. Everything runs locally on your own machine.

**Can I use TinigLabs voices for monetized Facebook Reels, YouTube, TikTok, or client projects?**  
Yes. TinigLabs and all 17 built-in voices run on **Apache-2.0 VoxCPM2** and **MIT llama.cpp** using 100% original synthetic personas. Always get explicit written permission before cloning any real person's voice.

**Do voices automatically follow `?`, `!`, commas, periods, and years like `1521` or `1987`?**  
Yes. **Smart Pauses & Tone** is ON by default on Home, Director Studio, and MCP. It automatically inserts natural breathing pauses at periods, commas, questions, and exclamations, adds vocal-booth expression, and speaks 4-digit years clearly in English.

**What if I don't have a strong graphics card (GPU)?**  
Open **Hardware & GPU** (`/hardware-and-gpu`), select **CPU Mode**, and click **Save Configuration**. TinigLabs runs cleanly on CPU for laptops without a dedicated graphics card.

**How do I tweak warmth, clarity, or `"S"` smoothness?**  
Open the **Polish** tab on the right panel of **Director Studio**, adjust **Studio Mic Clarity**, **Studio Air**, **Clear Boxy / Kulob Tone**, or **Gentle "S" De-Esser**, and click **Apply Sound Polish (0.5s)** to update your audio instantly without re-running the AI.

---

## Security & Local Privacy

TinigLabs is designed to run **strictly locally** on `127.0.0.1` with zero telemetry or cloud uploads:

- **Loopback-only API & DNS-Rebinding Protection:** Rejects non-localhost `Host`, `Origin`, and `cross-site` write requests so external websites cannot trigger local voice generation or change settings.
- **Executable & Model Path Validation:** Config endpoints strictly restrict binary paths to `llama-tts` / `llama-tts.exe` and model files to `.gguf` weights.
- **Verified Official Downloads:** One-time `setup` downloads only from official HTTPS `ggml-org/llama.cpp` and `ggml-org/VoxCPM2-GGUF` repositories using injection-safe archive extraction.

See [SECURITY.md](SECURITY.md) for our full security policy and responsible disclosure guidelines.

## Support Open-Source Filipino AI

If TinigLabs helps your Reels, YouTube channel, podcasts, or AI workflows, please consider leaving a **Star on GitHub** (`https://github.com/mlester999/tiniglabs`) or requesting a new Filipino voice in [GitHub Issues](https://github.com/mlester999/tiniglabs/issues/new?template=voice-request.yml)!

## License & Credits

- **TinigLabs:** [Apache-2.0](LICENSE)
- **VoxCPM2 & VoxCPM2-GGUF:** Apache-2.0 (`openbmb/VoxCPM2`, `ggml-org/VoxCPM2-GGUF`)
- **llama.cpp (`llama-tts`):** MIT (`ggml-org/llama.cpp`)

Contributions, bug reports, and new synthetic Filipino voice designs are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).
