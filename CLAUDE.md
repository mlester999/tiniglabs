# CLAUDE.md — VoxDirector Workspace Guide

This repository is **VoxDirector**, a local, commercial-safe (Apache-2.0) 48 kHz AI Voiceover & Director Studio powered by **VoxCPM2 + llama.cpp Vulkan** + **FFmpeg Broadcast De-Esser**.

## Quick Actions When the User Asks for Voiceovers
1. **Prefer MCP tools** (defined in `.mcp.json` at repo root):
   - `voxdirector_list_voices` — see all available voices
   - `voxdirector_preview_script` — dry-run parse beats & pauses
   - `voxdirector_generate_speech` — render studio 48 kHz WAV/MP3 on local GPU
   - `voxdirector_remaster_audio` — instant (<0.5s) EQ/de-esser/MP3 re-mastering
   - `voxdirector_design_voice` — design & save new synthetic Apache-2.0 voices
2. **Or run the CLI directly**:
   - `node bin/voxdirector.js render --style historyahe_story --text-file script.txt -o outputs/reel.wav`
   - `node bin/voxdirector.js render --style reporter --text-file script.txt -o outputs/news.wav`
   - `node bin/voxdirector.js serve --open` (launches Web Studio at `http://127.0.0.1:4800`)

## Locked-In Channel Voices (Commercial-Safe Apache-2.0)
- **Politika Check (News / Explainer):** `reporter` (`broadcast_warm`)
- **Historyahe (Kwela / Storyteller):** `historyahe_story` (`story_warm`) — always use **Director Mode** tags (`[curious]`, `[suspense]`, `[amused]`, `[amazed]`, `[warm]`, `[pause 0.6]`) so delivery feels like a genuine human storyteller, not flat monotone reading.

## Development Commands
- `npm run build` — compiles TypeScript backend/CLI/MCP (`dist/`) and Vite React Web Studio (`dist/web/`)
- `npm test` — runs unit & MCP protocol handshake tests
- `node bin/voxdirector.js doctor` — verifies Vulkan GPU, `llama-tts`, VoxCPM2 GGUF weights, and FFmpeg `deesser`
