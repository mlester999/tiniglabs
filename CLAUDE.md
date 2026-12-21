# CLAUDE.md — Tinig Workspace Guide

This repository is **Tinig**, an open-source, commercial-safe (Apache-2.0) 48 kHz **Filipino & Taglish AI Voice Studio** powered by **VoxCPM2 + llama.cpp Vulkan** + **FFmpeg Broadcast De-Esser**.

## Quick Actions When the User Asks for Voiceovers
1. **Prefer MCP tools** (auto-loaded via `.mcp.json` at repo root):
   - `tinig_list_voices` — see all 13 named Filipino voices (`Arturo`, `Jomar`, `Marco`, `Clarisse`, `Lito`, `Trixie`...)
   - `tinig_preview_script` — dry-run parse beats & pauses
   - `tinig_generate_speech` — render studio 48 kHz WAV/MP3 on local GPU/CPU
   - `tinig_remaster_audio` — instant (`<0.5s`) EQ/de-esser/MP3 re-mastering
   - `tinig_design_voice` — design & save new synthetic Apache-2.0 Filipino voices (**always give new voices a Filipino person name!**)
2. **Or run the CLI directly**:
   - `node bin/tinig.js render --style jomar --text-file script.txt -o outputs/reel.wav`
   - `node bin/tinig.js render --style arturo --text-file news.txt -o outputs/politika.wav`
   - `node bin/tinig.js serve --open` (launches Tinig Web Studio at `http://127.0.0.1:4800`)

## Locked-In Channel Cast (Commercial-Safe Apache-2.0)
- **Politika Check (News / Commentary):** `arturo` (**Arturo**, `broadcast_warm`)
- **Historyahe (Kwela / Storyteller):** `jomar` (**Jomar**, `story_warm`) — always use **Director Mode** tags (`[curious]`, `[suspense]`, `[amused]`, `[amazed]`, `[warm]`, `[pause 0.6]`) so delivery feels like a genuine human storyteller, not monotone reading.

## Development Commands
- `npm run build` — compiles TypeScript backend/CLI/MCP (`dist/`) and Vite React Web Studio (`dist/web/`)
- `npm test` — runs unit, REST API, and stdio MCP protocol tests
- `node bin/tinig.js doctor` — inspects GPU/CPU compatibility score, Vulkan devices, VoxCPM2 weights & FFmpeg
