# Tinig Director Mode Syntax Reference

## Acting / Emotion Tags
Place at the beginning of a line (or immediately after an inline `[pause X]`):

| Tag | Delivery Vibe | Best Used For |
| --- | --- | --- |
| `[curious]` | Warm, leaning in, inviting | Opening hooks (`Isipin mo ito...`) |
| `[suspense]` | Soft, hushed, slower atmosphere | Setting the scene, tension building |
| `[whisper]` | Very quiet, intimate mystery | Horror, secrets, true crime (`Lito`) |
| `[amused]` | Playful, wry smile, indoor volume | Plot twists, funny realizations (`Jomar`, `Marco`) |
| `[kwela]` | Lighthearted witty Pinoy humor (never OA) | Taglish edutainment & storytelling |
| `[amazed]` | Genuine enthusiastic reveal (no shouting) | Big reveals & surprising facts |
| `[serious]` | Grounded broadcast authority | News commentary & legal facts (`Arturo`, `Ramon`) |
| `[sad]` | Gentle empathetic somber tone | Heartfelt historical/emotional beats |
| `[excited]` | Lively high-retention energy | Shorts hooks (`Paolo`, `Trixie`) |
| `[warm]` | Friendly heartfelt closing | Outros & takeaways (`Clarisse`, `Benjie`) |
| `[neutral]` | Pure voice timbre, no style override | Straight neutral narration |
| `[act: ...]` | Any custom English acting cue | e.g. `[act: chuckling softly while speaking]` |

## Pause Control
- Standalone line: `[pause 0.6]` or `[pause 1.2s]`
- Inline mid-sentence: `[suspense] Akala nila tapos na... [pause 0.7] [amused] Pero simula pa lang pala.`
- Inside a beat: use `...` for soft natural breath pauses without splitting the beat.

## Multi-Voice Dialogues
Switch speakers mid-script using `[voice: <name>]` or `@<name>`:
```text
[voice: arturo] [serious] Malinaw sa 1987 Constitution ang checks and balances.
[pause 0.5]
[voice: jomar] [amused] Pero sa totoong buhay, bakit parang laging may plot twist?
```

## Filipino / Taglish Reel Best Practices
1. **Avoid shouting triggers (`?!` or `!!!` on every line)** unless you explicitly want max-hype DJ energy. Use commas, periods, and `...` for human storyteller pacing.
2. **4-digit years (`1521`, `1896`, `1987`, `2026`)**: VoxCPM2 naturally pronounces years in clean English inside Tagalog/Taglish scripts.
3. **Keep each beat under ~200 characters** so each emotional beat lands cleanly and transitions smoothly.
4. **Sibilance ("S") safety**: Leave mastering enabled (`broadcast_warm` or `story_warm`) — FFmpeg's dynamic `deesser` + `6.8 kHz -4.5 dB` cut keeps 48 kHz `"S"` consonants silky smooth.
