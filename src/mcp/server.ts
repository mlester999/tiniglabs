import fs from "node:fs";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getDataDir, getHardwareHealth, loadConfig } from "../core/config.js";
import { EMOTIONS, parseDirectorScript } from "../core/director.js";
import { MASTERING_PRESETS } from "../core/audio.js";
import { listVoices } from "../core/voices.js";
import { listRenders } from "../core/history.js";
import { loadGlossary, saveGlossary } from "../core/glossary.js";
import { enqueueBatchItems, getBatchSnapshot } from "../core/batch.js";
import {
  designAndMaybeSaveVoice,
  remasterExistingRender,
  renderScriptSync,
} from "../core/engine.js";
import type { MasteringPresetId, OutputFormat } from "../core/types.js";

const MASTERING_ENUM = z.enum([
  "broadcast_warm",
  "story_warm",
  "kwela_crisp",
  "deep_bass",
  "female_smooth",
  "raw",
]);

function recordMcpActivity(tool: string): void {
  try {
    const p = path.join(getDataDir(), "mcp-activity.json");
    fs.writeFileSync(
      p,
      JSON.stringify({ lastTool: tool, timestamp: new Date().toISOString() }, null, 2),
      "utf8",
    );
  } catch {
    // ignore
  }
}

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "tiniglabs",
    version: "1.2.0",
  });

  // 1. Hardware & GPU/CPU compatibility health check
  server.tool(
    "tinig_health",
    "Check TinigLabs local engine status, GPU/CPU compatibility score (0-100), estimated render speed, Vulkan GPU devices, VoxCPM2 GGUF weights, and FFmpeg de-esser.",
    {},
    async () => {
      recordMcpActivity("tinig_health");
      const health = getHardwareHealth();
      const config = loadConfig();
      return {
        content: [{ type: "text", text: JSON.stringify({ health, config }, null, 2) }],
      };
    },
  );

  // 2. List all named Filipino voices
  server.tool(
    "tinig_list_voices",
    "List all available TinigLabs Filipino & Regional voices (17 named personas: Tagalog/Taglish like 'arturo', 'jomar', 'marco', 'clarisse', 'lito', 'trixie', plus Regional voices 'junrey' Bisaya/Cebuano, 'marisol' Ilonggo/Hiligaynon, 'nilo' Ilocano, and 'berto' Batangueño, plus custom voices). All 100% Apache-2.0 commercial-safe.",
    {
      category: z.string().optional().describe("Optional category filter (e.g. 'Balita', 'Kuwento', 'Dokyu', 'Babaeng Host')"),
    },
    async ({ category }) => {
      recordMcpActivity("tinig_list_voices");
      let voices = listVoices();
      if (category) {
        const q = category.toLowerCase();
        voices = voices.filter((v) => v.category.toLowerCase().includes(q));
      }
      const summary = voices.map((v) => ({
        id: v.id,
        name: v.name,
        subtitle: v.subtitle,
        category: v.category,
        language: v.language,
        gender: v.gender,
        ageGroup: v.ageGroup,
        defaultMastering: v.defaultMastering,
        defaultEmotion: v.defaultEmotion,
        commercialSafe: v.commercialSafe,
        builtin: v.builtin,
        description: v.description,
      }));
      return {
        content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
      };
    },
  );

  // 3. List emotions & Director Mode syntax
  server.tool(
    "tinig_list_emotions",
    "List all Director Mode acting/emotion cues ([curious], [suspense], [whisper], [amused], [kwela], [amazed], [serious], [sad], [excited], [warm]) and pause/multi-voice syntax rules.",
    {},
    async () => {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                emotions: EMOTIONS,
                masteringPresets: Object.keys(MASTERING_PRESETS),
                syntax: {
                  emotionTag: "[suspense] Hatinggabi na noong 1521...",
                  customActingCue: "[act: chuckling softly while speaking] Akala nila tahimik na!",
                  pauseTag: "[pause 0.7]  (standalone line or inline mid-sentence)",
                  voiceSwitchTag: "[voice: arturo] or @arturo  (for 2-host Tagalog/Taglish reels)",
                },
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  // 4. Dry-run preview of a Director script
  server.tool(
    "tinig_preview_script",
    "Dry-run parse a Tagalog/Taglish Director Mode script into structured beats, acting cues, pauses, and estimated duration without running GPU synthesis.",
    {
      script: z.string().min(1).describe("Plain text or Director Mode script with [emotion], [pause X], [voice: name], or [act: ...] tags"),
      voice_id: z.string().optional().describe("Default voice ID (e.g. 'jomar' or 'arturo')"),
      emotion: z.string().optional().describe("Default emotion tag for lines without explicit tags"),
      pause_sec: z.number().min(0.05).max(5).optional().describe("Default pause between beats/paragraphs in seconds (default 0.45)"),
    },
    async ({ script, voice_id, emotion, pause_sec }) => {
      recordMcpActivity("tinig_preview_script");
      const parsed = parseDirectorScript(script, {
        defaultVoiceId: voice_id,
        defaultEmotion: emotion,
        defaultPauseSec: pause_sec,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(parsed, null, 2) }],
      };
    },
  );

  // 5. Generate speech
  server.tool(
    "tinig_generate_speech",
    "Generate studio-mastered 48 kHz Tagalog/Taglish/English voiceover locally on GPU or CPU using Tinig (VoxCPM2 + Director Mode Controllable Cloning, per-beat emotions, pauses, and broadcast de-essing). Returns the saved WAV/MP3 path and metadata.",
    {
      script: z
        .string()
        .min(1)
        .describe("Text or Director Mode script supporting [curious], [suspense], [whisper], [amused], [kwela], [amazed], [serious], [sad], [excited], [warm], [act: ...], [pause 0.6], and [voice: arturo|jomar|...]."),
      voice_id: z
        .string()
        .optional()
        .describe("Named Filipino voice ID from tinig_list_voices (e.g. 'arturo' for Politika Check senior news anchor, 'jomar' for Historyahe #1 storyteller, 'clarisse', 'lito', 'trixie')."),
      voice_design: z
        .string()
        .optional()
        .describe("Optional free-text English voice description to synthesize a brand-new synthetic voice instead of voice_id."),
      emotion: z
        .string()
        .optional()
        .describe("Default acting emotion cue for lines without inline tags (e.g. 'suspense', 'kwela', 'serious')."),
      mastering_preset: MASTERING_ENUM.optional().describe("Broadcast mastering & de-esser preset (default: voice's preset)."),
      deess_intensity: z.number().min(0).max(1).optional().describe("Optional de-esser intensity override (0.0 to 1.0)."),
      format: z.enum(["wav", "mp3"]).optional().describe("Output format: 'wav' (48 kHz lossless, default) or 'mp3' (320 kbps)."),
      pause_sec: z.number().min(0.05).max(5).optional().describe("Default pause between beats in seconds (default 0.45)."),
      smart_intonation: z.boolean().optional().describe("Auto-split '?' and '!' sentences with natural pauses, rising question/exclamation prosody cues, and English year pronunciation (default true)."),
      seed: z.number().int().optional().describe("Base random seed (default 42; auto-increments per beat)."),
      temp: z.number().min(0.1).max(2.0).optional().describe("Flow-matching temperature (default 1.0)."),
      output_path: z.string().optional().describe("Optional absolute file path to save the output audio."),
      title: z.string().optional().describe("Optional display title for render history."),
    },
    async (args) => {
      recordMcpActivity("tinig_generate_speech");
      const mastering =
        args.mastering_preset || args.deess_intensity !== undefined
          ? {
              preset: args.mastering_preset as MasteringPresetId | undefined,
              deessIntensity: args.deess_intensity,
            }
          : undefined;

      const record = await renderScriptSync({
        script: args.script,
        voiceId: args.voice_id,
        voiceDesign: args.voice_design,
        emotion: args.emotion,
        mastering,
        format: (args.format as OutputFormat) || "wav",
        pauseSec: args.pause_sec,
        smartIntonation: args.smart_intonation ?? true,
        seed: args.seed,
        temp: args.temp,
        outputPath: args.output_path,
        title: args.title,
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: true,
                renderId: record.id,
                filePath: record.filePath,
                srtPath: record.srtPath || null,
                format: record.format,
                durationSec: record.durationSec,
                sampleRate: record.sampleRate,
                beatCount: record.beatCount,
                voiceId: record.voiceId,
                voiceName: record.voiceName,
                masteringPreset: record.mastering.preset,
                elapsedSec: record.elapsedSec,
                commercialSafe: true,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  // 6. Voice Design + optional save with Filipino name
  server.tool(
    "tinig_design_voice",
    "Synthesize a brand-new 100% commercial-safe (Apache-2.0) Filipino voice from a natural-language description, and optionally save it into the Tinig voice library. Always give saved voices a natural Filipino person name (e.g. 'Carlo', 'Bea', 'Kuya Jun') rather than generic role labels.",
    {
      voice_description: z.string().min(5).describe("English description of the speaker (age, gender, tone, pace, mic feel, never shouting)."),
      sample_text: z.string().min(5).describe("Sample Tagalog/Taglish script to audition the voice."),
      mastering_preset: MASTERING_ENUM.optional(),
      seed: z.number().int().optional(),
      save_as_id: z.string().optional().describe("Lowercase Filipino name slug (e.g. 'carlo', 'bea')."),
      save_name: z.string().optional().describe("Filipino person display name (e.g. 'Carlo', 'Bea')."),
      subtitle: z.string().optional().describe("Role/style subtitle (e.g. 'Taglish Tech Reviewer')."),
      category: z.string().optional(),
    },
    async (args) => {
      const result = await designAndMaybeSaveVoice({
        voiceDescription: args.voice_description,
        sampleText: args.sample_text,
        masteringPreset: args.mastering_preset as MasteringPresetId | undefined,
        seed: args.seed,
        save: args.save_name
          ? {
              id: args.save_as_id,
              name: args.save_name,
              subtitle: args.subtitle,
              category: args.category,
            }
          : undefined,
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: true,
                renderId: result.render.id,
                audioPath: result.render.filePath,
                durationSec: result.render.durationSec,
                savedVoice: result.savedVoice
                  ? { id: result.savedVoice.id, name: result.savedVoice.name, audioPath: result.savedVoice.audioPath }
                  : null,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  // 7. Instant FFmpeg Re-Master
  server.tool(
    "tinig_remaster_audio",
    "Instantly (<0.5s) re-master a previous render (from its clean unmastered raw backup) or any WAV/MP3 with new EQ, warmth, de-esser, loudness, or WAV/MP3 format — zero GPU wait.",
    {
      render_id: z.string().optional().describe("Render ID from tinig_generate_speech or tinig_list_renders."),
      input_path: z.string().optional().describe("Or an external WAV/MP3 file path."),
      output_path: z.string().optional(),
      mastering_preset: MASTERING_ENUM.optional(),
      warmth_db: z.number().min(-4).max(8).optional(),
      deess_intensity: z.number().min(0).max(1).optional(),
      sibilance_cut_db: z.number().min(-10).max(0).optional(),
      lufs: z.number().min(-24).max(-10).optional(),
      format: z.enum(["wav", "mp3"]).optional(),
    },
    async (args) => {
      const updated = await remasterExistingRender({
        renderId: args.render_id,
        inputPath: args.input_path,
        outputPath: args.output_path,
        format: args.format as OutputFormat | undefined,
        mastering: {
          preset: args.mastering_preset as MasteringPresetId | undefined,
          warmthDb: args.warmth_db,
          deessIntensity: args.deess_intensity,
          sibilanceCutDb: args.sibilance_cut_db,
          lufs: args.lufs,
        },
      });
      return {
        content: [{ type: "text", text: JSON.stringify({ ok: true, result: updated }, null, 2) }],
      };
    },
  );

  // 8. List recent renders
  server.tool(
    "tinig_list_renders",
    "List recently generated Tinig voiceovers with their file paths, voices, durations, and scripts.",
    {
      limit: z.number().int().min(1).max(50).optional().describe("Max records to return (default 15)"),
    },
    async ({ limit }) => {
      const renders = listRenders()
        .slice(0, limit ?? 15)
        .map((r) => ({
          id: r.id,
          title: r.title,
          createdAt: r.createdAt,
          voiceId: r.voiceId,
          voiceName: r.voiceName,
          durationSec: r.durationSec,
          format: r.format,
          filePath: r.filePath,
          srtPath: r.srtPath || null,
          beatCount: r.beatCount,
        }));
      return {
        content: [{ type: "text", text: JSON.stringify(renders, null, 2) }],
      };
    },
  );

  // 9. Batch Script Queue
  server.tool(
    "tinig_batch_queue",
    "Queue multiple Filipino/Taglish scripts for sequential local rendering (audio + CapCut .srt captions), or inspect the current batch queue status.",
    {
      action: z.enum(["status", "enqueue"]).default("status").describe("Inspect queue or enqueue new scripts"),
      items: z
        .array(
          z.object({
            title: z.string().optional(),
            script: z.string().min(1),
            voice_id: z.string().optional(),
            format: z.enum(["wav", "mp3"]).optional(),
            mastering_preset: MASTERING_ENUM.optional(),
            smart_intonation: z.boolean().optional(),
          }),
        )
        .optional()
        .describe("Scripts to enqueue when action='enqueue'"),
      auto_start: z.boolean().optional().describe("Start rendering immediately after enqueuing (default true)"),
    },
    async (args) => {
      recordMcpActivity("tinig_batch_queue");
      if (args.action === "enqueue" && args.items && args.items.length > 0) {
        const added = enqueueBatchItems(
          args.items.map((x) => ({
            title: x.title,
            script: x.script,
            voiceId: x.voice_id,
            format: x.format as OutputFormat | undefined,
            masteringPreset: x.mastering_preset as MasteringPresetId | undefined,
            smartIntonation: x.smart_intonation ?? true,
          })),
          { autoStart: args.auto_start ?? true },
        );
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, addedCount: added.length, snapshot: getBatchSnapshot() }, null, 2) }],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(getBatchSnapshot(), null, 2) }],
      };
    },
  );

  // 10. Custom Filipino Pronunciation Glossary
  server.tool(
    "tinig_manage_glossary",
    "List or add custom Filipino/Taglish pronunciation overrides (e.g. DOTr -> 'D O T R', DPWH -> 'D P W H') applied automatically during voice synthesis while keeping .srt captions clean.",
    {
      action: z.enum(["list", "upsert", "remove"]).default("list"),
      term: z.string().optional().describe("Written term to match (e.g. 'DOTr')"),
      spoken: z.string().optional().describe("Phonetic / spoken replacement (e.g. 'D O T R')"),
      note: z.string().optional(),
    },
    async (args) => {
      recordMcpActivity("tinig_manage_glossary");
      const current = loadGlossary();
      if (args.action === "upsert" && args.term && args.spoken) {
        const filtered = current.filter((e) => e.term.toLowerCase() !== args.term!.trim().toLowerCase());
        const saved = saveGlossary([
          { term: args.term, spoken: args.spoken, note: args.note, enabled: true, wholeWord: true },
          ...filtered,
        ]);
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, entries: saved }, null, 2) }] };
      }
      if (args.action === "remove" && args.term) {
        const saved = saveGlossary(
          current.filter((e) => e.term.toLowerCase() !== args.term!.trim().toLowerCase()),
        );
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, entries: saved }, null, 2) }] };
      }
      return { content: [{ type: "text", text: JSON.stringify({ entries: current }, null, 2) }] };
    },
  );

  // Resources
  server.resource("voices", "tinig://voices", async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(listVoices(), null, 2),
      },
    ],
  }));

  server.resource("director-guide", "tinig://director-guide", async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: "text/markdown",
        text: [
          "# Tinig — Filipino & Taglish Director Mode Reference",
          "",
          "Use beat-by-beat tags to direct genuine human emotion, pacing, and pauses:",
          "- `[curious]`, `[suspense]`, `[whisper]`, `[amused]`, `[kwela]`, `[amazed]`, `[serious]`, `[sad]`, `[excited]`, `[warm]`",
          "- `[act: custom English acting direction]`",
          "- `[pause 0.6]` (exact silence beat in seconds)",
          "- `[voice: arturo]` or `@arturo` (switch voices mid-script)",
          "",
          "Featured Filipino Voice Cast (100% Commercial-Safe Apache-2.0):",
          "- `arturo` — Arturo (Senior News Anchor · Politika Check style)",
          "- `jomar` — Jomar (Witty Storyteller · Historyahe #1 style)",
          "- `marco` — Marco (Cool History Prof · Dry Humor)",
          "- `clarisse` — Clarisse (Warm Filipina Podcast Host)",
          "- `lito` — Lito (Late-Night Mystery & True Crime)",
          "- `trixie` — Trixie (Upbeat Filipina Reels Vlogger)",
        ].join("\n"),
      },
    ],
  }));

  return server;
}

export async function startMcpServer(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[tinig] MCP stdio server ready");
}
