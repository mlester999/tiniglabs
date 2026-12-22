# TinigLabs

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-171614.svg)](LICENSE)
[![100% Free & Commercial Safe](https://img.shields.io/badge/Commercial_Use-100%25_Free_%26_Monetizable-047857.svg)](https://github.com/mlester999/tiniglabs)
[![48 kHz VoxCPM2](https://img.shields.io/badge/Audio-48%20kHz%20WAV%20%26%20MP3-A87C2D.svg)](#meet-the-13-filipino-voice-talents)
[![MCP Ready](https://img.shields.io/badge/MCP-Claude%20%7C%20Codex%20%7C%20Cursor-2B211B.svg)](#connect-to-ai-coding-agents-claude-code-codex-antigravity--cursor)

**100% free, open-source, commercial-safe Filipino & Taglish 48 kHz AI Voice Studio that runs directly on your own computer.**

No monthly subscriptions. No cloud API keys. No watermarks or royalties. **100% cleared to monetize commercially** on **Facebook Reels, YouTube Shorts, TikTok, podcasts, ads, and client work**, plus native MCP support for **Claude Code, OpenAI Codex, Antigravity, and Cursor**.

![TinigLabs Homepage and Talent Patchbay](docs/home.png)

---

## Why TinigLabs?

Most AI voice tools either charge expensive monthly fees, pronounce Tagalog awkwardly, or read long scripts in one flat, robotic breath with piercing `"S"` sounds. **TinigLabs** solves all of that locally on your machine:

- **100% Free & Local:** Runs completely on your own GPU or CPU using open-source **VoxCPM2 (48 kHz, Apache-2.0)** and **llama.cpp**. Your scripts and audio never leave your PC.
- **13 Named Filipino Voices (Commercial-Safe):** Meet **Arturo Reyes**, **Jomar Villanueva**, **Marco Soriano**, **Clarisse Dizon**, **Lito Mercado**, and 8 more original synthetic Filipino voices safe for monetized Facebook Reels, YouTube, TikTok, and client work.
- **Director Mode (Natural Human Pacing):** Break scripts into short **Beats** with real emotions (`Curious`, `Suspense`, `Amused`, `Serious`, `Warm`, etc.), exact silence pauses (`0.5s`, `0.7s`), and two-host conversations.
- **Broadcast De-Esser & 0.5s Re-Master:** Automatically smooths out harsh `"S"` sibilance and adds warm studio chest resonance via FFmpeg. Tweak EQ sliders and re-export WAV or MP3 in **under 0.5 seconds** without re-running the AI.
- **Built-in GPU/CPU Checker & Live ETA:** Automatically detects your hardware, scores speed (`0-100`), estimates render time before you click Render, and supports **CPU Fallback Mode** if you don't have a dedicated GPU.
- **Native MCP Server & Agent Skill:** Let Claude Code, OpenAI Codex, Antigravity, or Cursor write and generate Filipino voiceovers directly from your chat.

![TinigLabs Director Studio with Step-by-Step Guide](docs/studio.png)

---

## Will My Computer Run This?

TinigLabs works on Windows, macOS, and Linux. You need about **2.5 GB of free disk space** for the voice engine and model weights.

| Hardware | Speed Tier | Typical 15s Reel Render | Notes |
| --- | --- | --- | --- |
| **Dedicated GPU (6 GB+ VRAM)** *(AMD Vulkan, NVIDIA, Apple Silicon)* | Fast · Studio GPU | ~30-55 seconds | Best experience; auto-selected by default |
| **Integrated GPU / 4 GB VRAM** | Decent | ~1-2 minutes | Works cleanly for Reels & Shorts |
| **CPU Only (8+ GB RAM)** | CPU Fallback Mode | ~2-4 minutes | Toggle CPU Mode anytime in **Hardware & GPU** |

> Don't worry about guessing your specs. Open **Hardware & GPU** inside the app and TinigLabs will test your PC and show your exact score and estimated render times.

---

## Before You Start (2 Free Prerequisites)

If you don't already have **Node.js** and **FFmpeg** installed, install both once:

1. **Node.js 20 or newer:** Download the free **LTS** installer from [nodejs.org](https://nodejs.org) (click Next -> Install).
2. **FFmpeg** (handles audio mastering, MP3 export, and smooth de-essing):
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

## Quick Start (3 Minutes)

### Option 1: Install from GitHub (Recommended)

Open PowerShell (Windows) or Terminal (macOS/Linux) and run these commands one by one:

```bash
# 1. Download TinigLabs
git clone https://github.com/mlester999/tiniglabs.git
cd tiniglabs

# 2. Install packages and build the Web Studio
npm install
npm run build

# 3. Download the free Apache-2.0 voice engine & VoxCPM2 weights (~2.5 GB, one-time)
node bin/tiniglabs.js setup

# 4. Launch TinigLabs Web Studio in your browser
node bin/tiniglabs.js serve --open
```

Your browser will open **`http://127.0.0.1:4800`** automatically.

### Option 2: Run via `npx` *(Once published to npm)*

```bash
npx tiniglabs setup
npx tiniglabs --open
```

---

## How to Use the Web Studio (4 Easy Steps)

You don't need any coding skills to use TinigLabs. Inside **Director Studio**, an interactive first-visit tour walks you through everything (and you can click **How to use** anytime):

1. **Pick a Filipino Voice:** Try **Jomar Villanueva** for fun history/storytelling Reels, **Arturo Reyes** for serious news/commentary, or browse all 13 voices in **Voice Cast**. Click Play to audition any voice instantly.
2. **Write Short "Beats":** Instead of pasting one giant paragraph, put **1 to 2 short sentences** in each Beat card and pick a **Mood** (`Curious`, `Suspense`, `Amused`, `Serious`, `Warm`). Short beats sound genuinely human instead of robotic.
3. **Set Natural Pauses:** Between Beat cards, click **`0.5s`** or **`0.7s`** to add clean breathing silence right before a joke, reveal, or plot twist.
4. **Render & Export:** Click the terracotta **`Render (WAV)`** button. When it finishes, listen in the bottom player, tweak **De-Esser** or **Chest Warmth** in **0.5 seconds** (no GPU wait), and click **Export** to save your 48 kHz `.wav` or 320 kbps `.mp3`.

---

## Meet the 13 Filipino Voice Talents

All built-in voices are **100% synthetic Apache-2.0 personas** at 48 kHz (no cloned real celebrities or creators). You can also design new voices from a text description or clone your own voice (with consent) inside **Voice Cast**.

| Channel | Name | ID | Best For | Category |
| --- | --- | --- | --- | --- |
| `CH 01` | **Arturo Reyes** ★ | `arturo` | Senior News Anchor · Commentary | News & Commentary |
| `CH 02` | **Jomar Villanueva** ★ | `jomar` | Witty Storyteller · History Reels | Storytelling & Comedy |
| `CH 03` | **Marco Soriano** | `marco` | History & Trivia Host · Dry Humor | Storytelling & Comedy |
| `CH 04` | **Ramon dela Cruz** | `ramon` | Broadcast Journalist · Breaking News | News & Commentary |
| `CH 05` | **Ernesto Velasco** | `ernesto` | Deep Investigative Narrator | News & Commentary |
| `CH 06` | **Miggy Santos** | `miggy` | Upbeat Comedy & Pop Culture Host | Storytelling & Comedy |
| `CH 07` | **Paolo Mendoza** | `paolo` | High-Energy Trivia & Hooks | Storytelling & Comedy |
| `CH 08` | **Bong Navarro** | `bong` | High-Energy Comedy Radio DJ | Storytelling & Comedy |
| `CH 09` | **Dante Alcaraz** | `dante` | Calm Cinema Documentary Narrator | Documentary & Mystery |
| `CH 10` | **Benjie Castillo** | `benjie` | Warm Folklore & Audiobooks | Storytelling & Comedy |
| `CH 11` | **Lito Mercado** | `lito` | Late-Night Mystery & True Crime | Documentary & Mystery |
| `CH 12` | **Clarisse Dizon** | `clarisse` | Warm Filipina Podcast Host | Female Hosts |
| `CH 13` | **Trixie Bautista** | `trixie` | Upbeat Filipina Social Media & Reels | Female Hosts |

---

## Connect to AI Coding Agents (Claude Code, Codex, Antigravity & Cursor)

### Easiest Way: Copy-Paste 1 Prompt
Open the **Connect Agents** tab inside TinigLabs (`http://127.0.0.1:4800`), pick your agent (**Claude Code**, **Codex**, **Antigravity**, or **Cursor**), and copy-paste the single setup prompt directly into your agent chat.

### Manual MCP Setup (8 Built-In Tools)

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

Prefer rendering straight from the terminal?

```bash
# Check GPU/CPU readiness score and paths
node bin/tiniglabs.js doctor

# List all 13 Filipino voices
node bin/tiniglabs.js voices

# Preview how a Director Mode script splits into beats and pauses (instant, no GPU)
node bin/tiniglabs.js render --style jomar --dry-run "[curious] Isipin mo ito... [pause 0.6] [amazed] Ginto lahat!"

# Render a 48 kHz WAV or 320 kbps MP3
node bin/tiniglabs.js render --style jomar -o outputs/reel.wav "[curious] Isipin mo ito... [pause 0.6] [suspense] Hatinggabi na noong 1521."
node bin/tiniglabs.js render --style arturo --text-file script.txt --format mp3 -o outputs/commentary.mp3
```

---

## Frequently Asked Questions (FAQ)

**Is TinigLabs really 100% free?**  
Yes. There is no account, no subscription, and no API bill. Everything runs locally on your own computer.

**Can I use TinigLabs voices for monetized Facebook Reels, YouTube, TikTok, or client projects?**  
Yes. TinigLabs and all 13 built-in voices are powered by **Apache-2.0 VoxCPM2** and **MIT llama.cpp** using 100% original synthetic personas. Always get explicit written permission before cloning any real person's voice.

**What if I don't have a strong graphics card (GPU)?**  
Open **Hardware & GPU** inside TinigLabs, select **CPU Mode**, and click **Save Configuration**. It will run cleanly on your processor (just a bit slower than a GPU).

**Why does my voice sound rushed or robotic?**  
Split long paragraphs into separate **Beat Cards** (1-2 short sentences each) and add a `0.5s` or `0.7s` pause between beats. You can also add `...` inside a sentence for a natural breath.

**How do I reduce sharp "S" sounds?**  
The Broadcast De-Esser is already ON by default. If you want an even smoother sound, open the **De-Esser** tab on the right panel of Director Studio, adjust the sliders, and click **Instant Re-Master Last Take (0.5s)**.

---

## License & Credits

- **TinigLabs:** [Apache-2.0](LICENSE)
- **VoxCPM2 & VoxCPM2-GGUF:** Apache-2.0 (`openbmb/VoxCPM2`, `ggml-org/VoxCPM2-GGUF`)
- **llama.cpp (`llama-tts`):** MIT (`ggml-org/llama.cpp`)

Contributions, bug reports, and new synthetic Filipino voice designs are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).
