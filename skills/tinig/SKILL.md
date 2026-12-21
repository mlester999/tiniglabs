---
name: tinig
description: Generate local, commercial-safe 48 kHz Filipino, Tagalog, and Taglish AI voiceovers with Director Mode acting cues, dramatic pauses, multi-voice dialogues, and broadcast de-essing using Tinig (VoxCPM2 + llama.cpp Vulkan). Trigger whenever the user asks to generate Tagalog/Taglish/Filipino voiceovers, FB Reels or YouTube narration, design new Filipino voices, or remaster TTS audio.
---

# Tinig — Filipino & Taglish AI Voice Studio Skill

Use **Tinig** to turn plain ideas or scripts into expressive, human-paced, broadcast-mastered 48 kHz Tagalog, Taglish, and English voiceovers (`.wav` or `.mp3`) running **100% locally on GPU or CPU** via **VoxCPM2 (Apache-2.0)**.

## Naming & Commercial-Use Rules
- **Always use real Filipino person names** when designing or saving new voices (e.g. `Carlo`, `Bea`, `Kuya Jun`, `Tita Marites`) — put the vibe/style in `subtitle`, never as the person's name.
- Every built-in voice in Tinig is a **100% synthetic Apache-2.0 VoxCPM2 Voice Design** persona — safe for monetized Facebook Reels, YouTube, TikTok, and commercial client work.
- **Never** clone a real creator, journalist, or public figure without explicit permission.

## Featured Filipino Voice Cast
Call `tinig_list_voices` (MCP) or `npx tinig voices` (CLI) for the full cast:
- `arturo` — **Arturo** (*Senior News Anchor · Politika Check*: ~50yo resonant baritone, calm broadcast authority, `broadcast_warm`)
- `jomar` — **Jomar** (*Witty Storyteller · Historyahe #1*: charming mid-20s tenor, smiling conversational storytelling, non-OA, `story_warm`)
- `marco` — **Marco** (*Cool History Prof · Dry Humor*: punchy witty edutainment host, `story_warm`)
- `ramon` — **Ramon** (*Veteran TV Reporter · News Desk*)
- `ernesto` — **Ernesto** (*Investigative Bass · Exposé*)
- `miggy` / `paolo` / `bong` — **Miggy, Paolo, Bong** (*Upbeat Kwela / High-Energy Trivia / Hype FM DJ*)
- `dante` / `benjie` / `lito` — **Dante, Benjie, Lito** (*Cinema Docu / Warm Folklore / Late-Night Mystery*)
- `clarisse` / `trixie` — **Clarisse, Trixie** (*Warm Filipina Podcast Host / Upbeat Reels Vlogger*)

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

See [director-syntax.md](references/director-syntax.md) for all acting cues, `[act: ...]` custom directions, and 2-host `[voice: arturo]` / `[voice: jomar]` syntax.

## Execution Workflow

### Option A: Via MCP Server (Preferred when connected)
1. Call `tinig_health` to check GPU/CPU compatibility score & estimated speed.
2. Optionally call `tinig_preview_script` to verify beat parsing and estimated duration.
3. Call `tinig_generate_speech` with:
   - `script`: Your Director Mode beat script
   - `voice_id`: e.g. `"jomar"` or `"arturo"` (or `"clarisse"`, `"lito"`, etc.)
   - `mastering_preset`: `"story_warm"` (storytelling) or `"broadcast_warm"` (news/commentary)
   - `format`: `"wav"` (48 kHz lossless) or `"mp3"` (320 kbps)
   - `output_path`: Optional absolute output file path
4. If the user wants warmer bass, stronger de-essing, or MP3 export afterward, call `tinig_remaster_audio` with the returned `renderId` — completes in **<0.5 seconds** with zero GPU wait.
5. To design a brand-new Filipino voice, call `tinig_design_voice` with a Filipino `save_name` (e.g. `"Carlo"`), `subtitle`, `voice_description`, and `sample_text`.

### Option B: Via CLI
```bash
# Preview beats & pauses (instant)
npx tinig render --style jomar --text-file script.txt --dry-run

# Render 48 kHz WAV or 320k MP3
npx tinig render --style jomar --text-file script.txt -o outputs/reel.wav
npx tinig render --style arturo --text-file news.txt --format mp3 -o outputs/politika.mp3

# Launch Tinig Web Studio
npx tinig serve --open
```
