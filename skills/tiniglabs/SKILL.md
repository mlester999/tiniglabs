---
name: tiniglabs
description: Generate 100% free, local, commercial-safe 48 kHz Filipino, Tagalog, and Taglish AI voiceovers with Director Mode acting cues, dramatic pauses, multi-voice dialogues, and broadcast de-essing using TinigLabs (VoxCPM2 + llama.cpp Vulkan). Trigger whenever the user asks to generate Tagalog/Taglish/Filipino voiceovers, FB Reels or YouTube narration, design new Filipino voices, or remaster TTS audio.
---

# TinigLabs: Filipino & Taglish AI Voice Studio Skill

Use **TinigLabs** to turn plain ideas or scripts into expressive, human-paced, broadcast-mastered 48 kHz Tagalog, Taglish, and English voiceovers (`.wav` or `.mp3`) running **100% free on your local GPU or CPU** via **VoxCPM2 (Apache-2.0)**.

## Naming & Commercial-Use Rules
- **Always use real full Filipino names** when designing or saving new voices (e.g. `Carlo Mendoza`, `Bea Navarro`), and put the vibe/style in `subtitle`.
- Every built-in voice in TinigLabs is a **100% synthetic Apache-2.0 VoxCPM2 Voice Design** persona, safe for monetized Facebook Reels, YouTube, TikTok, and commercial client work.
- **Never** clone a real creator, journalist, or public figure without explicit permission.

## Featured Filipino Voice Cast
Call `tinig_list_voices` (MCP) or `npx tiniglabs voices` (CLI) for the full cast:
- `arturo`: **Arturo Reyes** (*Senior News Anchor*: ~50yo resonant baritone, calm broadcast authority, `broadcast_warm`)
- `jomar`: **Jomar Villanueva** (*Witty Storyteller*: charming mid-20s tenor, smiling conversational storytelling, `story_warm`)
- `marco`: **Marco Soriano** (*History & Trivia Host*: punchy witty edutainment host, `story_warm`)
- `ramon`: **Ramon dela Cruz** (*Broadcast Journalist*)
- `ernesto`: **Ernesto Velasco** (*Investigative Narrator*)
- `miggy` / `paolo` / `bong`: **Miggy Santos, Paolo Mendoza, Bong Navarro** (*Upbeat Comedy / High-Energy / Radio DJ*)
- `dante` / `benjie` / `lito`: **Dante Alcaraz, Benjie Castillo, Lito Mercado** (*Documentary / Folklore / Suspense*)
- `clarisse` / `trixie`: **Clarisse Dizon, Trixie Bautista** (*Podcast Host / Social Media & Reels*)

## How to Write Natural, Non-Robotic Director Mode Scripts
Never dump a long monotone paragraph into one line. Break Tagalog/Taglish scripts into **emotional beats** with explicit pauses so the speaker breathes, builds suspense, and lands reveals naturally:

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

## Execution Workflow

### Option A: Via MCP Server (Preferred when connected)
1. Call `tinig_health` to check GPU/CPU compatibility score & estimated speed.
2. Optionally call `tinig_preview_script` to verify beat parsing and estimated duration.
3. Call `tinig_generate_speech` with `script`, `voice_id`, `mastering_preset`, `format`, and optional `output_path`.
4. To adjust warmth, de-essing, or export MP3 afterward, call `tinig_remaster_audio` with the returned `renderId` (finishes in **<0.5s** with zero GPU wait).
5. To design a brand-new Filipino voice, call `tinig_design_voice` with a full Filipino `save_name`, `subtitle`, `voice_description`, and `sample_text`.

### Option B: Via CLI
```bash
# Preview beats & pauses (instant)
npx tiniglabs render --style jomar --text-file script.txt --dry-run

# Render 48 kHz WAV or 320k MP3
npx tiniglabs render --style jomar --text-file script.txt -o outputs/reel.wav
npx tiniglabs render --style arturo --text-file news.txt --format mp3 -o outputs/politika.mp3

# Launch TinigLabs Web Studio
npx tiniglabs serve --open
```
