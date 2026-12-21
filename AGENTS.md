# AGENTS.md — Tinig Instructions for Codex & AI Agents

This repository is **Tinig**, an open-source local GPU/CPU 48 kHz **Filipino & Taglish AI Voice Studio** (VoxCPM2 Apache-2.0 + llama.cpp Vulkan + FFmpeg Broadcast De-Esser).

## Generating Voiceovers in This Project
Call the **Tinig MCP server** (`node bin/tinig.js mcp`) or run the CLI directly:

```bash
# 1. Inspect the named Filipino voice cast
node bin/tinig.js voices

# 2. Dry-run verify beats & pauses
node bin/tinig.js render --style jomar --text-file script.txt --dry-run

# 3. Render 48 kHz WAV or 320 kbps MP3
node bin/tinig.js render --style jomar --text-file script.txt -o outputs/reel.wav
node bin/tinig.js render --style arturo --text-file news.txt --format mp3 -o outputs/politika.mp3
```

## Locked-In Channel Cast
- `arturo` — **Arturo** (Senior News Anchor · *Politika Check* style, `broadcast_warm`)
- `jomar` — **Jomar** (Witty Storyteller · *Historyahe #1* style, `story_warm`)
- **Naming Rule:** Always give any newly designed voice a realistic Filipino person name (e.g. `Carlo`, `Bea`, `Kuya Jun`) instead of generic role labels.

## Director Mode Rules (Avoid Robotic Monotone Output!)
Write scripts beat-by-beat using emotion tags and explicit pauses:
- Emotions: `[curious]`, `[suspense]`, `[whisper]`, `[amused]`, `[kwela]`, `[amazed]`, `[serious]`, `[sad]`, `[excited]`, `[warm]`, or `[act: custom English direction]`
- Pauses: `[pause 0.6]`, `[pause 0.8]` (standalone or inline)
- Multi-voice: `[voice: arturo]` / `[voice: jomar]`
- Avoid excessive `?!` / `!!!` unless you want hype DJ delivery.

## MCP Setup for Codex (`~/.codex/config.toml`)
Run `node bin/tinig.js install-mcp codex` to print the exact TOML snippet.

## Build & Test
- `npm run build` — builds TypeScript (`dist/`) + React Web Studio (`dist/web/`)
- `npm test` — runs unit tests and MCP stdio handshake tests
