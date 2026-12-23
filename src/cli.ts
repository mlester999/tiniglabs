import fs from "node:fs";
import path from "node:path";
import { Command } from "commander";
import open from "open";
import { getHardwareHealth, loadConfig } from "./core/config.js";
import { parseDirectorScript } from "./core/director.js";
import { listVoices } from "./core/voices.js";
import { designAndMaybeSaveVoice, startRenderJob } from "./core/engine.js";
import { runSetup } from "./core/setup.js";
import { buildIntegrationSnippets, startServer } from "./server/app.js";
import { startMcpServer } from "./mcp/server.js";
import type { MasteringPresetId, OutputFormat } from "./core/types.js";

const program = new Command();

program
  .name("tiniglabs")
  .description(
    "TinigLabs: Open-source, 100% free local Filipino & Taglish AI Voice Studio (VoxCPM2 Vulkan + Web Studio + CLI + MCP)",
  )
  .version("1.2.0");

program
  .command("serve", { isDefault: true })
  .description("Launch the TinigLabs Web Studio & local API server")
  .option("-p, --port <number>", "Port to listen on", "4800")
  .option("--host <host>", "Host interface", "127.0.0.1")
  .option("--open", "Automatically open TinigLabs Studio in your default browser", false)
  .action(async (opts) => {
    const port = Number(opts.port) || loadConfig().port || 4800;
    const srv = await startServer({ port, host: opts.host });
    const health = getHardwareHealth();
    if (!["127.0.0.1", "localhost", "::1"].includes(String(opts.host || "127.0.0.1").toLowerCase())) {
      console.warn(`\n  [WARNING] Server bound to non-loopback host (${opts.host}). Only use this on a trusted private LAN.`);
    }
    console.log(`\n  TinigLabs | Filipino & Taglish AI Voice Studio running at ${srv.url}`);
    console.log(`  Hardware   : ${health.performance.tierLabel} (${health.performance.score}/100) · ${health.performance.acceleratorName}`);
    console.log(`  Engine     : ${health.ready ? "READY (VoxCPM2 48 kHz + FFmpeg De-Esser)" : "SETUP NEEDED (run `node bin/tiniglabs.js setup`)"}`);
    console.log(`  MCP Server : npx tiniglabs mcp\n`);
    if (opts.open) {
      await open(srv.url);
    }
  });

program
  .command("mcp")
  .description("Run the stdio Model Context Protocol (MCP) server for Claude Code, Codex, Antigravity & Cursor")
  .action(async () => {
    await startMcpServer();
  });

program
  .command("render [text]")
  .description("Render a Tagalog/Taglish plain or Director Mode script directly from the CLI")
  .option("--text-file <path>", "UTF-8 .txt script file (supports [emotion], [pause X], [voice: name])")
  .option("--style <voiceId>", "Filipino voice ID (e.g. arturo, jomar, junrey, marisol, nilo, berto, clarisse)", "jomar")
  .option("--voice-design <desc>", "Free-text English voice description instead of reference voice")
  .option("--emotion <tag>", "Default acting cue (curious, suspense, whisper, amused, kwela, amazed, serious, sad, excited, warm)")
  .option("--mastering <preset>", "broadcast_warm | story_warm | kwela_crisp | deep_bass | female_smooth | raw")
  .option("--format <fmt>", "Output format: wav or mp3", "wav")
  .option("--pause <sec>", "Default pause between beats in seconds", "0.45")
  .option("--seed <n>", "Base random seed", "42")
  .option("--temp <n>", "Flow-matching temperature", "1.0")
  .option("--dry-run", "Preview parsed beats and pauses without running GPU synthesis", false)
  .option("-o, --output <path>", "Output .wav or .mp3 path")
  .action(async (text, opts) => {
    const script = opts.textFile
      ? fs.readFileSync(path.resolve(opts.textFile), "utf8").trim()
      : String(text || "").trim();
    if (!script) {
      console.error("Error: Provide script text or --text-file <path>");
      process.exit(1);
    }

    if (opts.dryRun) {
      const parsed = parseDirectorScript(script, {
        defaultVoiceId: opts.style,
        defaultEmotion: opts.emotion,
        defaultPauseSec: Number(opts.pause),
      });
      let i = 0;
      for (const item of parsed.items) {
        if (item.kind === "pause") {
          console.log(`  --- PAUSE ${item.seconds.toFixed(2)}s ---`);
        } else {
          i++;
          console.log(
            `[${i}/${parsed.beatCount}] voice=${item.voiceId || opts.style} emotion=${item.emotionId || "natural"} | ${item.text}`,
          );
        }
      }
      console.log(`\nEstimated duration: ~${parsed.estimatedDurationSec}s (${parsed.beatCount} beats, ${parsed.totalPauseSec}s pauses)`);
      return;
    }

    const job = startRenderJob({
      script,
      voiceId: opts.style,
      voiceDesign: opts.voiceDesign,
      emotion: opts.emotion,
      mastering: opts.mastering ? { preset: opts.mastering as MasteringPresetId } : undefined,
      format: (opts.format as OutputFormat) || "wav",
      pauseSec: Number(opts.pause),
      seed: Number(opts.seed),
      temp: Number(opts.temp),
      outputPath: opts.output,
    });

    job.emitter.on("progress", (ev) => {
      if (ev.status === "running" || ev.status === "mastering") {
        console.log(`[${String(ev.percent).padStart(3)}%] ${ev.message}`);
      }
    });

    const record = await job.promise;
    console.log(`\nSaved ${record.format.toUpperCase()} (${record.durationSec}s @ ${record.sampleRate} Hz): ${record.filePath}`);
    if (record.srtPath) {
      console.log(`Saved Captions (.srt): ${record.srtPath}`);
    }
  });

program
  .command("voices")
  .description("List all commercial-safe Filipino voices (Arturo, Jomar, Clarisse, etc.)")
  .action(() => {
    const voices = listVoices();
    for (const v of voices) {
      const badge = v.pinned ? " ★" : "";
      console.log(`${v.id.padEnd(14)} | ${v.name}${badge} (${v.subtitle}, ${v.category})`);
    }
  });

program
  .command("design")
  .description("Create a brand-new Apache-2.0 synthetic Filipino voice from a text description")
  .requiredOption("--desc <text>", "Voice description in English")
  .requiredOption("--text <text>", "Sample Tagalog/Taglish text to audition")
  .option("--save-id <id>", "Save into voice library with this Filipino name slug (e.g. carlo)")
  .option("--save-name <name>", "Save into voice library with this Filipino name (e.g. Carlo)")
  .option("--subtitle <text>", "Role/style subtitle (e.g. Taglish Tech Host)")
  .option("--mastering <preset>", "Mastering preset", "story_warm")
  .option("--seed <n>", "Random seed", "101")
  .action(async (opts) => {
    const res = await designAndMaybeSaveVoice({
      voiceDescription: opts.desc,
      sampleText: opts.text,
      masteringPreset: opts.mastering as MasteringPresetId,
      seed: Number(opts.seed),
      save: opts.saveName
        ? { id: opts.saveId, name: opts.saveName, subtitle: opts.subtitle }
        : undefined,
    });
    console.log(`Audition WAV (${res.render.durationSec}s): ${res.render.filePath}`);
    if (res.savedVoice) {
      console.log(`Saved voice '${res.savedVoice.id}' (${res.savedVoice.name}) to TinigLabs library.`);
    }
  });

program
  .command("setup")
  .description("Auto-detect existing VoxCPM2 models or download official llama.cpp + VoxCPM2-GGUF (Apache-2.0)")
  .option("--force", "Force re-download binaries and GGUF weights", false)
  .action(async (opts) => {
    const res = await runSetup({
      force: opts.force,
      onLog: (m) => console.log(m),
    });
    console.log("\nTinigLabs setup complete:", JSON.stringify(res, null, 2));
  });

program
  .command("doctor")
  .description("Inspect GPU/CPU compatibility score, Vulkan devices, VoxCPM2 weights, and FFmpeg de-esser")
  .action(() => {
    console.log(JSON.stringify(getHardwareHealth(), null, 2));
  });

program
  .command("install-mcp [target]")
  .description("Show MCP setup config for claude | codex | antigravity | cursor | skills")
  .action((target = "all") => {
    const s = buildIntegrationSnippets();
    const t = String(target).toLowerCase();
    if (t === "claude" || t === "all") {
      console.log("=== Claude Code ===");
      console.log(s.claudeCodeCli);
      console.log(s.claudeJson + "\n");
    }
    if (t === "codex" || t === "all") {
      console.log("=== OpenAI Codex (~/.codex/config.toml) ===");
      console.log(s.codexCli);
      console.log(s.codexToml + "\n");
    }
    if (t === "antigravity" || t === "all") {
      console.log("=== Antigravity IDE (mcp_config.json) ===");
      console.log(s.antigravityJson + "\n");
    }
    if (t === "cursor" || t === "all") {
      console.log("=== Cursor / Windsurf ===");
      console.log(s.cursorJson + "\n");
    }
    if (t === "skills" || t === "all") {
      console.log("=== Agent Skills (npx skills add) ===");
      console.log("Local : " + s.skillsAddLocal);
      console.log("GitHub: " + s.skillsAddGithub + "\n");
    }
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
