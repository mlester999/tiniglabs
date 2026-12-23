# CLAUDE.md: TinigLabs Workspace Guide

This repository is **TinigLabs**, a 100% free, open-source, commercial-safe (Apache-2.0) 48 kHz **Filipino & Taglish AI Voice Studio** running locally on your machine via **VoxCPM2 + llama.cpp Vulkan** + **FFmpeg Broadcast De-Esser**.

## Quick Actions When the User Asks for Voiceovers
1. **Prefer MCP tools** (auto-loaded via `.mcp.json` at repo root):
   - `tinig_list_voices`: see all 17 named Filipino & regional voices (`Arturo Reyes`, `Jomar Villanueva`, `Junrey Alcantara`, `Marisol Lacson`, `Nilo Corpuz`, `Berto Macatangay`, `Marco Soriano`, `Clarisse Dizon`...)
   - `tinig_preview_script`: dry-run parse beats & pauses
   - `tinig_generate_speech`: render studio 48 kHz WAV/MP3 on local GPU/CPU
   - `tinig_remaster_audio`: instant (`<0.5s`) EQ/de-esser/MP3 re-mastering
   - `tinig_design_voice`: design & save new synthetic Apache-2.0 Filipino voices (**always give new voices a full Filipino person name!**)
2. **Or run the CLI directly**:
   - `node bin/tiniglabs.js render --style jomar --text-file script.txt -o outputs/reel.wav`
   - `node bin/tiniglabs.js render --style arturo --text-file news.txt -o outputs/politika.wav`
   - `node bin/tiniglabs.js serve --open` (launches TinigLabs Web Studio at `http://127.0.0.1:4800`)

## Locked-In Channel Cast (Commercial-Safe Apache-2.0)
- **Politika Check (News / Commentary):** `arturo` (**Arturo Reyes**, `broadcast_warm`)
- **Historyahe (Kwela / Storyteller):** `jomar` (**Jomar Villanueva**, `story_warm`). Always use **Director Mode** tags (`[curious]`, `[suspense]`, `[amused]`, `[amazed]`, `[warm]`, `[pause 0.6]`) so delivery feels like a genuine human storyteller, not monotone reading.

## Development Commands
- `npm run build`: compiles TypeScript backend/CLI/MCP (`dist/`) and Vite React Web Studio (`dist/web/`)
- `npm test`: runs unit, REST API, and stdio MCP protocol tests
- `node bin/tiniglabs.js doctor`: inspects GPU/CPU compatibility score, Vulkan devices, VoxCPM2 weights & FFmpeg
