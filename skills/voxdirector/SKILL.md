---
name: voxdirector
description: Generate local, commercial-safe 48 kHz AI voiceovers with Director Mode acting cues, dramatic pauses, multi-voice switching, and broadcast de-essing using VoxDirector (VoxCPM2 + llama.cpp Vulkan). Trigger whenever the user asks to generate voiceovers, narration, Tagalog/Filipino or English Reels audio, design synthetic voices, or remaster TTS audio.
---

# VoxDirector Agent Skill

Use **VoxDirector** to turn plain ideas or scripts into expressive, human-paced, broadcast-mastered 48 kHz voiceovers (`.wav` or `.mp3`) running **100% locally on GPU** via **VoxCPM2 (Apache-2.0)**.

## Commercial-Use Safety Rule
- Every built-in voice in VoxDirector is a **100% synthetic Apache-2.0 VoxCPM2 Voice Design** voice — safe for monetized Facebook Reels, YouTube, TikTok, and commercial client work.
- **Never** clone a real creator, journalist, or public figure without explicit permission.

## Primary Voices (Locked-In Channel Defaults)
Call `voxdirector_list_voices` (MCP) or `npx voxdirector voices` (CLI) to see all voices. Most commonly requested:
- `reporter` — **Senior News Anchor** (*Politika Check* style: ~50yo resonant baritone, calm broadcast authority, de-essed `broadcast_warm`)
- `historyahe_story` — **Barkada Witty Storyteller** (*Historyahe #1* style: charming mid-20s tenor, smiling conversational storytelling, non-OA, `story_warm`)
- `historyahe_prof` — **Cool Funny History Prof** (dry-wit edutainment host, `story_warm`)
- `reporter_veteran` — **Veteran TV Reporter** (punchy late-40s news-desk cadence)
- `reporter_bass` — **Investigative Bass** (deep slow documentary gravitas)
- `mystery` — **Noir Mystery & True Crime** (late-night suspense)
- `pinay_warm` / `pinay_vlogger` — **Filipina Podcast & Reels Hosts**

## How to Write Natural, Non-Robotic Director Mode Scripts
Never dump a long monotone paragraph into a single line. Break scripts into **emotional beats** with explicit pauses so the speaker breathes, builds suspense, and reacts like a real voice actor:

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

Read [director-syntax.md](references/director-syntax.md) for all acting cues, `[act: ...]` custom directions, multi-voice `@voice` / `[voice: id]` syntax, and Tagalog/English writing tips.

## Execution Workflow

### Option A: Via MCP Server (Preferred when connected)
1. Call `voxdirector_health` if unsure whether the local Vulkan runtime is ready.
2. Optionally call `voxdirector_preview_script` to verify beat parsing and estimated duration.
3. Call `voxdirector_generate_speech` with:
   - `script`: Your Director Mode beat script
   - `voice_id`: e.g. `"historyahe_story"` or `"reporter"`
   - `mastering_preset`: `"story_warm"` (storytelling) or `"broadcast_warm"` (news/commentary)
   - `format`: `"wav"` (48 kHz lossless) or `"mp3"` (320 kbps)
   - `output_path`: Optional absolute output file path
4. If the user wants warmer bass, stronger de-essing, or MP3 export afterward, call `voxdirector_remaster_audio` with the returned `renderId` — completes in **<0.5 seconds** without re-running the GPU.
5. To create a brand-new synthetic voice, call `voxdirector_design_voice` with `voice_description`, `sample_text`, and optional `save_name`.

### Option B: Via CLI (If MCP is not connected)
```bash
# Preview beats & pauses (instant)
node bin/voxdirector.js render --style historyahe_story --text-file script.txt --dry-run

# Render 48 kHz WAV or 320k MP3
node bin/voxdirector.js render --style historyahe_story --text-file script.txt -o outputs/reel.wav
node bin/voxdirector.js render --style reporter --text-file news.txt --format mp3 -o outputs/politika.mp3

# Launch the interactive Web Studio UI
node bin/voxdirector.js serve --open
```
