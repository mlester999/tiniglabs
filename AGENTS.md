# AGENTS.md — VoxDirector Instructions for Codex & AI Agents

This repository is **VoxDirector**, a local GPU-accelerated 48 kHz AI Voiceover & Director Studio (VoxCPM2 Apache-2.0 + llama.cpp Vulkan + FFmpeg Broadcast Mastering).

## Generating Voiceovers in This Project
You can either call the **VoxDirector MCP server** (`node bin/voxdirector.js mcp`) or run the CLI directly:

```bash
# 1. Inspect available commercial-safe voices
node bin/voxdirector.js voices

# 2. Dry-run verify beats & pauses
node bin/voxdirector.js render --style historyahe_story --text-file script.txt --dry-run

# 3. Render 48 kHz WAV or 320 kbps MP3
node bin/voxdirector.js render --style historyahe_story --text-file script.txt -o outputs/reel.wav
node bin/voxdirector.js render --style reporter --text-file news.txt --format mp3 -o outputs/politika.mp3
```

## Locked-In Channel Voices
- `reporter` — Senior News Anchor (*Politika Check* style, `broadcast_warm` de-essed preset)
- `historyahe_story` — Barkada Witty Storyteller (*Historyahe* #1 style, `story_warm` de-essed preset)

## Director Mode Rules (Avoid Robotic Monotone Output!)
Write scripts beat-by-beat using emotion tags and explicit pauses:
- Emotions: `[curious]`, `[suspense]`, `[whisper]`, `[amused]`, `[kwela]`, `[amazed]`, `[serious]`, `[sad]`, `[excited]`, `[warm]`, or `[act: custom English direction]`
- Pauses: `[pause 0.6]`, `[pause 0.8]` (on its own line or inline)
- Multi-voice: `[voice: reporter]` / `[voice: historyahe_story]`
- Keep beats conversational (avoid excessive `?!` / `!` which triggers shouting).

## MCP Setup for Codex (`~/.codex/config.toml`)
Run `node bin/voxdirector.js install-mcp codex` to print the exact TOML snippet for this machine.

## Build & Test
- `npm run build` — builds TypeScript (`dist/`) + React Web Studio (`dist/web/`)
- `npm test` — runs unit tests and MCP stdio handshake tests
