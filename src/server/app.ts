import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express, { type Request, type Response } from "express";
import cors from "cors";
import multer from "multer";
import {
  autoDetectPaths,
  detectGpuDevices,
  getDataDir,
  getHardwareHealth,
  getOutputsDir,
  loadConfig,
  PACKAGE_ROOT,
  pickBestVkDevice,
  saveConfig,
} from "../core/config.js";
import { EMOTIONS, parseDirectorScript, serializeDirectorItems } from "../core/director.js";
import { MASTERING_PRESETS } from "../core/audio.js";
import {
  FILIPINO_GLOSSARY_PRESETS,
  loadGlossary,
  saveGlossary,
} from "../core/glossary.js";
import { normalizeFilipinoSpeechText } from "../core/prosody.js";
import { buildFallbackSrtFromScript } from "../core/subtitles.js";
import {
  batchEmitter,
  cancelCurrentBatchItem,
  clearCompletedBatchItems,
  enqueueBatchItems,
  getBatchSnapshot,
  parseBulkScriptsText,
  pauseBatchQueue,
  removeBatchItem,
  retryBatchItem,
  startBatchQueue,
} from "../core/batch.js";
import {
  cancelSetupJob,
  getActiveSetupJob,
  startSetupJob,
} from "../core/setup.js";
import {
  addCustomVoice,
  deleteCustomVoice,
  getVoice,
  listVoices,
  loadTemplates,
} from "../core/voices.js";
import { deleteRender, getRender, listRenders } from "../core/history.js";
import {
  cancelJob,
  getActiveJob,
  remasterExistingRender,
  startRenderJob,
} from "../core/engine.js";
import type {
  GlossaryEntry,
  MasteringPresetId,
  OutputFormat,
  RenderProgressEvent,
  SetupProgressEvent,
} from "../core/types.js";

const upload = multer({
  dest: path.join(os.tmpdir(), "tinig-uploads"),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const ALLOWED_AUDIO_EXTS = new Set([
  ".wav",
  ".mp3",
  ".m4a",
  ".flac",
  ".ogg",
  ".webm",
  ".aac",
  ".opus",
]);
const LOOPBACK_HOST_RE = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i;
const LOOPBACK_ORIGIN_RE = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i;
const VALID_MASTERING_PRESETS = new Set(Object.keys(MASTERING_PRESETS));

export function isLoopbackHostHeader(hostHeader: string | undefined): boolean {
  if (!hostHeader) return true;
  return LOOPBACK_HOST_RE.test(hostHeader.trim());
}

export function isAllowedLocalOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  return LOOPBACK_ORIGIN_RE.test(origin.trim());
}

export function validateConfigPatch(
  body: Record<string, unknown> | undefined,
): { ok: true; patch: Record<string, unknown> } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid configuration payload." };
  }

  const patch: Record<string, unknown> = {};
  const checkCleanString = (val: unknown, label: string, maxLen = 512): string | null => {
    if (typeof val !== "string") return `${label} must be a string.`;
    if (val.includes("\0")) return `${label} contains invalid null characters.`;
    if (val.length > maxLen) return `${label} is too long.`;
    return null;
  };

  if (body.llamaTtsPath !== undefined) {
    const err = checkCleanString(body.llamaTtsPath, "llamaTtsPath");
    if (err) return { ok: false, error: err };
    const trimmed = (body.llamaTtsPath as string).trim();
    if (trimmed) {
      const base = path.posix.basename(trimmed.replace(/\\/g, "/")).toLowerCase();
      if (base !== "llama-tts" && base !== "llama-tts.exe") {
        return {
          ok: false,
          error: "llamaTtsPath must point to a valid llama-tts or llama-tts.exe binary.",
        };
      }
    }
    patch.llamaTtsPath = trimmed;
  }

  for (const key of ["modelPath", "mmprojPath"] as const) {
    if (body[key] !== undefined) {
      const err = checkCleanString(body[key], key);
      if (err) return { ok: false, error: err };
      const trimmed = (body[key] as string).trim();
      if (trimmed && !trimmed.toLowerCase().endsWith(".gguf")) {
        return { ok: false, error: `${key} must point to a .gguf model file.` };
      }
      patch[key] = trimmed;
    }
  }

  if (body.vkDevice !== undefined) {
    const err = checkCleanString(body.vkDevice, "vkDevice", 16);
    if (err) return { ok: false, error: err };
    const trimmed = (body.vkDevice as string).trim().toLowerCase();
    if (trimmed && !/^(?:cpu|\d{1,2})$/.test(trimmed)) {
      return { ok: false, error: "vkDevice must be 'cpu' or a numeric Vulkan device index." };
    }
    patch.vkDevice = trimmed;
  }

  if (body.outputDir !== undefined) {
    const err = checkCleanString(body.outputDir, "outputDir");
    if (err) return { ok: false, error: err };
    patch.outputDir = (body.outputDir as string).trim();
  }

  if (body.defaultVoice !== undefined) {
    const err = checkCleanString(body.defaultVoice, "defaultVoice", 64);
    if (err) return { ok: false, error: err };
    const trimmed = (body.defaultVoice as string).trim();
    if (trimmed && !/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
      return { ok: false, error: "defaultVoice contains invalid characters." };
    }
    patch.defaultVoice = trimmed;
  }

  if (body.defaultMastering !== undefined) {
    const err = checkCleanString(body.defaultMastering, "defaultMastering", 32);
    if (err) return { ok: false, error: err };
    const trimmed = (body.defaultMastering as string).trim();
    if (!VALID_MASTERING_PRESETS.has(trimmed)) {
      return { ok: false, error: "Invalid mastering preset." };
    }
    patch.defaultMastering = trimmed;
  }

  if (body.defaultPauseSec !== undefined) {
    const n = Number(body.defaultPauseSec);
    if (!Number.isFinite(n) || n < 0 || n > 5) {
      return { ok: false, error: "defaultPauseSec must be between 0 and 5 seconds." };
    }
    patch.defaultPauseSec = n;
  }

  if (body.defaultTemp !== undefined) {
    const n = Number(body.defaultTemp);
    if (!Number.isFinite(n) || n < 0.1 || n > 2.0) {
      return { ok: false, error: "defaultTemp must be between 0.1 and 2.0." };
    }
    patch.defaultTemp = n;
  }

  if (body.defaultSeed !== undefined) {
    const n = Number(body.defaultSeed);
    if (!Number.isInteger(n) || n < 0 || n > 2147483647) {
      return { ok: false, error: "defaultSeed must be a non-negative 32-bit integer." };
    }
    patch.defaultSeed = n;
  }

  return { ok: true, patch };
}

function sanitizeDownloadFilename(name: string): string {
  const cleaned = path.posix.basename(name.replace(/\\/g, "/")).replace(/["\r\n\\\/]/g, "_").trim();
  return cleaned || "tiniglabs_audio.wav";
}

const GITHUB_REPO = "mlester999/tiniglabs";
const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;
const GITHUB_CACHE_TTL_MS = 15 * 60 * 1000;

interface GitHubStatsCache {
  repo: string;
  url: string;
  stars: number | null;
  forks: number | null;
  license: string;
  fetchedAt: string | null;
  expiresAt: number;
}

let githubStatsCache: GitHubStatsCache | null = null;

async function getCachedGitHubStats(): Promise<Omit<GitHubStatsCache, "expiresAt">> {
  const now = Date.now();
  if (githubStatsCache && githubStatsCache.expiresAt > now) {
    const { expiresAt: _ignored, ...rest } = githubStatsCache;
    return rest;
  }

  const fallback: Omit<GitHubStatsCache, "expiresAt"> = {
    repo: GITHUB_REPO,
    url: GITHUB_URL,
    stars: githubStatsCache?.stars ?? null,
    forks: githubStatsCache?.forks ?? null,
    license: "Apache-2.0",
    fetchedAt: githubStatsCache?.fetchedAt ?? null,
  };

  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "TinigLabs-Studio/1.0",
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) {
      githubStatsCache = { ...fallback, expiresAt: now + 3 * 60 * 1000 };
      return fallback;
    }
    const data = (await res.json()) as {
      stargazers_count?: number;
      forks_count?: number;
      license?: { spdx_id?: string } | null;
    };
    const fresh: Omit<GitHubStatsCache, "expiresAt"> = {
      repo: GITHUB_REPO,
      url: GITHUB_URL,
      stars: typeof data.stargazers_count === "number" ? data.stargazers_count : null,
      forks: typeof data.forks_count === "number" ? data.forks_count : null,
      license:
        data.license?.spdx_id && data.license.spdx_id !== "NOASSERTION"
          ? data.license.spdx_id
          : "Apache-2.0",
      fetchedAt: new Date().toISOString(),
    };
    githubStatsCache = { ...fresh, expiresAt: now + GITHUB_CACHE_TTL_MS };
    return fresh;
  } catch {
    githubStatsCache = { ...fallback, expiresAt: now + 3 * 60 * 1000 };
    return fallback;
  }
}

function readMcpActivity(): { lastTool: string; timestamp: string } | null {
  try {
    const p = path.join(getDataDir(), "mcp-activity.json");
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, "utf8")) as { lastTool: string; timestamp: string };
  } catch {
    return null;
  }
}

export function buildIntegrationSnippets() {
  const cliBinRel = "./bin/tiniglabs.js";
  const installMdLocal = "http://127.0.0.1:4800/INSTALL.md";
  const installMdGithub = "https://github.com/mlester999/tiniglabs/blob/master/INSTALL.md";
  const makePrompt = (agentName: string, mode: "local" | "github") =>
    mode === "local"
      ? `Set up TinigLabs (100% free local Filipino & Taglish AI Voice Studio) in ${agentName} using the guide at ${installMdLocal} (or ./INSTALL.md in the cloned repo). Register the TinigLabs MCP server using "node ./bin/tiniglabs.js mcp" and install the tiniglabs agent skill, then verify by calling tinig_list_voices.`
      : `Set up TinigLabs (100% free open-source Filipino & Taglish AI Voice Studio) in ${agentName} using the guide at ${installMdGithub}. Register the TinigLabs MCP server with "npx -y tiniglabs mcp" and install the tiniglabs skill, then verify by calling tinig_list_voices.`;

  const portableMcpJson = JSON.stringify(
    {
      mcpServers: {
        tiniglabs: {
          command: "npx",
          args: ["-y", "tiniglabs", "mcp"],
        },
      },
    },
    null,
    2,
  );

  return {
    localBinPath: cliBinRel,
    installMdLocal,
    installMdGithub,
    lastMcpActivity: readMcpActivity(),
    prompts: {
      claude: {
        local: makePrompt("Claude Code", "local"),
        github: makePrompt("Claude Code", "github"),
      },
      codex: {
        local: makePrompt("Codex", "local"),
        github: makePrompt("Codex", "github"),
      },
      antigravity: {
        local: makePrompt("Antigravity", "local"),
        github: makePrompt("Antigravity", "github"),
      },
      cursor: {
        local: makePrompt("Cursor", "local"),
        github: makePrompt("Cursor", "github"),
      },
      other: {
        local: makePrompt("this coding agent", "local"),
        github: makePrompt("this coding agent", "github"),
      },
    },
    testPrompt:
      "List my TinigLabs Filipino voices, then render a 15-second Taglish FB Reel intro using Jomar Villanueva with [curious] and [amused] beats and a [pause 0.6].",
    claudeCodeCli: `claude mcp add tiniglabs -- npx -y tiniglabs mcp`,
    claudeCodeNpx: `claude mcp add tiniglabs -- node "${cliBinRel}" mcp`,
    claudeJson: portableMcpJson,
    codexCli: `codex mcp add tiniglabs -- npx -y tiniglabs mcp`,
    codexToml: `[mcp_servers.tiniglabs]\ncommand = "npx"\nargs = ["-y", "tiniglabs", "mcp"]`,
    antigravityJson: portableMcpJson,
    cursorJson: portableMcpJson,
    skillsAddGithub: `npx skills add mlester999/tiniglabs --skill tiniglabs`,
    skillsAddLocal: `npx skills add . --skill tiniglabs`,
    tools: [
      { name: "tinig_generate_speech", desc: "Render Studio HD Tagalog/Taglish WAV/MP3 + CapCut .srt captions with Director Mode beats, emotions & pauses" },
      { name: "tinig_list_voices", desc: "List all 17 named Filipino & regional commercial-safe voices (Tagalog, Bisaya, Ilonggo, Ilocano, Batangueño)" },
      { name: "tinig_list_emotions", desc: "List all acting/emotion cues & Director Mode syntax" },
      { name: "tinig_preview_script", desc: "Dry-run parse a Director script into beats & duration" },
      { name: "tinig_design_voice", desc: "Create & save a new named Filipino Apache-2.0 voice from text" },
      { name: "tinig_remaster_audio", desc: "Instant (<0.5s) EQ, de-esser & LUFS remaster without GPU" },
      { name: "tinig_list_renders", desc: "Browse past rendered audio files, .srt captions, and local paths" },
      { name: "tinig_batch_queue", desc: "Queue multiple Reels/Shorts scripts for sequential overnight rendering" },
      { name: "tinig_manage_glossary", desc: "Read or update custom Filipino/Taglish pronunciation rules (e.g. DOTr, DPWH)" },
      { name: "tinig_health", desc: "Check GPU/CPU compatibility score, Vulkan GPU, VoxCPM2 weights & FFmpeg" },
    ],
  };
}

function revealInFileManager(targetPath: string, isDirectory: boolean): void {
  const resolved = path.resolve(targetPath);
  if (process.platform === "win32") {
    const args = isDirectory ? [resolved] : [`/select,${resolved}`];
    spawn("explorer.exe", args, { detached: true, stdio: "ignore", windowsHide: false }).unref();
    return;
  }
  if (process.platform === "darwin") {
    const args = isDirectory ? [resolved] : ["-R", resolved];
    spawn("open", args, { detached: true, stdio: "ignore" }).unref();
    return;
  }
  const dirToOpen = isDirectory ? resolved : path.dirname(resolved);
  spawn("xdg-open", [dirToOpen], { detached: true, stdio: "ignore" }).unref();
}

export function createApp(options: { allowRemoteHost?: boolean } = {}) {
  const app = express();
  app.disable("x-powered-by");

  // Localhost hardening: security headers, DNS-rebinding Host guard, and cross-origin CSRF protection
  app.use((req: Request, res: Response, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");

    if (!options.allowRemoteHost && !isLoopbackHostHeader(req.headers.host)) {
      res.status(403).json({ error: "Forbidden: invalid Host header for local TinigLabs server." });
      return;
    }

    const origin = req.headers.origin;
    if (!options.allowRemoteHost && origin && !isAllowedLocalOrigin(origin)) {
      res.status(403).json({ error: "Forbidden: cross-origin requests to local TinigLabs API are blocked." });
      return;
    }

    const isWriteMethod = !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
    const secFetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
    if (!options.allowRemoteHost && isWriteMethod && secFetchSite === "cross-site") {
      res.status(403).json({ error: "Forbidden: cross-site write requests are blocked." });
      return;
    }

    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (options.allowRemoteHost || isAllowedLocalOrigin(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
    }),
  );
  app.use(express.json({ limit: "4mb" }));

  // --- Health & Settings ---
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      health: getHardwareHealth(),
      config: loadConfig(),
    });
  });

  app.post("/api/config", (req: Request, res: Response) => {
    const validated = validateConfigPatch(req.body as Record<string, unknown> | undefined);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const config = saveConfig(validated.patch);
    res.json({ config, health: getHardwareHealth() });
  });

  app.post("/api/config/autodetect", (_req: Request, res: Response) => {
    const detected = autoDetectPaths();
    const devs = detected.llamaTtsPath ? detectGpuDevices(detected.llamaTtsPath) : [];
    const vkDevice = pickBestVkDevice(devs);
    const config = saveConfig({
      llamaTtsPath: detected.llamaTtsPath,
      modelPath: detected.modelPath,
      mmprojPath: detected.mmprojPath,
      vkDevice,
    });
    res.json({ config, health: getHardwareHealth() });
  });

  // --- 1-Click In-App Setup Downloader (SSE) ---
  app.get("/api/setup/status", (_req: Request, res: Response) => {
    const active = getActiveSetupJob();
    res.json({
      active: Boolean(
        active && !["completed", "failed", "cancelled"].includes(active.lastEvent.stage),
      ),
      jobId: active?.id ?? null,
      event: active?.lastEvent ?? null,
    });
  });

  app.post("/api/setup/start", (req: Request, res: Response) => {
    const force = Boolean(req.body?.force);
    const job = startSetupJob({ force });
    res.json({ jobId: job.id, event: job.lastEvent });
  });

  app.post("/api/setup/:jobId/cancel", (req: Request, res: Response) => {
    const ok = cancelSetupJob(String(req.params.jobId));
    res.json({ ok });
  });

  app.get("/api/setup/:jobId/stream", (req: Request, res: Response) => {
    const jobId = String(req.params.jobId);
    const job = getActiveSetupJob(jobId);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const send = (ev: SetupProgressEvent) => {
      const payload =
        ev.stage === "completed"
          ? { ...ev, health: getHardwareHealth(), config: loadConfig() }
          : ev;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    if (!job) {
      send({
        jobId,
        stage: "failed",
        stepIndex: 0,
        stepTotal: 4,
        percent: 0,
        message: "Setup job not found or expired.",
        error: "Setup job not found",
      });
      res.end();
      return;
    }

    send(job.lastEvent);
    if (["completed", "failed", "cancelled"].includes(job.lastEvent.stage)) {
      res.end();
      return;
    }

    const onProgress = (ev: SetupProgressEvent) => {
      send(ev);
      if (["completed", "failed", "cancelled"].includes(ev.stage)) {
        job.emitter.off("progress", onProgress);
        res.end();
      }
    };

    job.emitter.on("progress", onProgress);
    req.on("close", () => {
      job.emitter.off("progress", onProgress);
    });
  });

  // --- Custom Filipino / Taglish Pronunciation Glossary ---
  app.get("/api/glossary", (_req: Request, res: Response) => {
    res.json({
      entries: loadGlossary(),
      presets: FILIPINO_GLOSSARY_PRESETS,
    });
  });

  app.put("/api/glossary", (req: Request, res: Response) => {
    const incoming = req.body?.entries;
    if (!Array.isArray(incoming)) {
      res.status(400).json({ error: "entries must be an array" });
      return;
    }
    const entries = saveGlossary(incoming as Array<Partial<GlossaryEntry>>);
    res.json({ entries });
  });

  app.post("/api/glossary/preview", (req: Request, res: Response) => {
    const text = String(req.body?.text || "");
    const entries = Array.isArray(req.body?.entries)
      ? (req.body.entries as GlossaryEntry[])
      : loadGlossary();
    const spoken = normalizeFilipinoSpeechText(text, entries);
    res.json({ original: text, spoken });
  });

  // --- Batch Script Queue / Multi-Clip Export ---
  app.get("/api/batch", (_req: Request, res: Response) => {
    res.json(getBatchSnapshot());
  });

  app.get("/api/batch/stream", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const send = (snap: ReturnType<typeof getBatchSnapshot>) => {
      res.write(`data: ${JSON.stringify(snap)}\n\n`);
    };

    send(getBatchSnapshot());
    batchEmitter.on("update", send);
    req.on("close", () => {
      batchEmitter.off("update", send);
    });
  });

  app.post("/api/batch/enqueue", (req: Request, res: Response) => {
    const autoStart = req.body?.autoStart !== false;
    let inputs: Array<{
      title?: string;
      script: string;
      voiceId?: string;
      format?: OutputFormat;
      masteringPreset?: MasteringPresetId;
      smartIntonation?: boolean;
      pauseSec?: number;
      seed?: number;
      temp?: number;
    }> = [];

    if (typeof req.body?.bulkText === "string" && req.body.bulkText.trim()) {
      const blocks = parseBulkScriptsText(req.body.bulkText);
      inputs = blocks.map((b) => ({
        title: b.title,
        script: b.script,
        voiceId: req.body.voiceId ? String(req.body.voiceId) : undefined,
        format: req.body.format === "mp3" ? "mp3" : "wav",
        masteringPreset: req.body.masteringPreset as MasteringPresetId | undefined,
        smartIntonation: req.body.smartIntonation !== false,
      }));
    } else if (Array.isArray(req.body?.items)) {
      inputs = req.body.items
        .filter((x: unknown) => x && typeof x === "object")
        .map((x: Record<string, unknown>) => ({
          title: x.title ? String(x.title) : undefined,
          script: String(x.script || ""),
          voiceId: x.voiceId ? String(x.voiceId) : undefined,
          format: x.format === "mp3" ? "mp3" : "wav",
          masteringPreset: x.masteringPreset as MasteringPresetId | undefined,
          smartIntonation: x.smartIntonation !== false,
          pauseSec: typeof x.pauseSec === "number" ? x.pauseSec : undefined,
          seed: typeof x.seed === "number" ? x.seed : undefined,
          temp: typeof x.temp === "number" ? x.temp : undefined,
        }));
    }

    if (inputs.length === 0) {
      res.status(400).json({ error: "Provide at least one script in items or bulkText." });
      return;
    }

    const added = enqueueBatchItems(inputs, { autoStart });
    res.json({ added, snapshot: getBatchSnapshot() });
  });

  app.post("/api/batch/start", (_req: Request, res: Response) => {
    res.json(startBatchQueue());
  });

  app.post("/api/batch/pause", (_req: Request, res: Response) => {
    res.json(pauseBatchQueue());
  });

  app.post("/api/batch/cancel-current", (_req: Request, res: Response) => {
    res.json({ ok: cancelCurrentBatchItem(), snapshot: getBatchSnapshot() });
  });

  app.post("/api/batch/clear-completed", (_req: Request, res: Response) => {
    const removed = clearCompletedBatchItems();
    res.json({ removed, snapshot: getBatchSnapshot() });
  });

  app.post("/api/batch/:id/retry", (req: Request, res: Response) => {
    const ok = retryBatchItem(String(req.params.id));
    res.json({ ok, snapshot: getBatchSnapshot() });
  });

  app.delete("/api/batch/:id", (req: Request, res: Response) => {
    const ok = removeBatchItem(String(req.params.id));
    res.json({ ok, snapshot: getBatchSnapshot() });
  });

  // --- Metadata ---
  app.get("/api/emotions", (_req: Request, res: Response) => {
    res.json(EMOTIONS);
  });

  app.get("/api/mastering-presets", (_req: Request, res: Response) => {
    res.json(MASTERING_PRESETS);
  });

  app.get("/api/templates", (_req: Request, res: Response) => {
    res.json(loadTemplates());
  });

  app.get("/api/integrations", (_req: Request, res: Response) => {
    res.json(buildIntegrationSnippets());
  });

  app.get("/INSTALL.md", (_req: Request, res: Response) => {
    const p = path.join(PACKAGE_ROOT, "INSTALL.md");
    if (!fs.existsSync(p)) {
      res.status(404).send("INSTALL.md not found");
      return;
    }
    res.type("text/markdown; charset=utf-8").sendFile(p, { dotfiles: "allow" });
  });

  // --- Voices ---
  app.get("/api/voices", (_req: Request, res: Response) => {
    const voices = listVoices().map((v) => ({
      ...v,
      audioUrl: `/api/voices/${encodeURIComponent(v.id)}/audio${v.previewPath ? "?v=5" : ""}`,
      avatarUrl: v.avatarPath ? `/api/voices/${encodeURIComponent(v.id)}/avatar?v=2` : undefined,
    }));
    res.json(voices);
  });

  app.get("/api/voices/:id/audio", (req: Request, res: Response) => {
    const id = String(req.params.id);
    const voice = getVoice(id);
    const targetAudio =
      voice?.previewPath && fs.existsSync(voice.previewPath)
        ? voice.previewPath
        : voice?.audioPath;
    if (!voice || !targetAudio || !fs.existsSync(targetAudio)) {
      res.status(404).json({ error: "Voice audio not found" });
      return;
    }
    res.sendFile(path.resolve(targetAudio), { dotfiles: "allow" });
  });

  app.get("/api/voices/:id/avatar", (req: Request, res: Response) => {
    const id = String(req.params.id);
    const voice = getVoice(id);
    if (!voice?.avatarPath || !fs.existsSync(voice.avatarPath)) {
      res.status(404).json({ error: "Voice avatar not found" });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=604800");
    res.type("image/webp").sendFile(path.resolve(voice.avatarPath), { dotfiles: "allow" });
  });

  app.post("/api/voices/upload", upload.single("audio"), async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "Missing audio file upload" });
      return;
    }
    try {
      const ext = path.extname(file.originalname || "").toLowerCase();
      if (ext && !ALLOWED_AUDIO_EXTS.has(ext)) {
        res.status(400).json({ error: `Unsupported audio file type (${ext}). Use WAV, MP3, M4A, FLAC, OGG, or WEBM.` });
        return;
      }
      const name = String(req.body.name || "").trim();
      if (!name || name.length > 80) {
        res.status(400).json({ error: "Voice name is required (max 80 characters)." });
        return;
      }
      const consent = String(req.body.consent || "false") === "true";
      if (!consent) {
        res.status(400).json({ error: "You must confirm you own or have permission to clone this voice." });
        return;
      }
      const saved = await addCustomVoice({
        id: req.body.id ? String(req.body.id) : undefined,
        name,
        subtitle: req.body.subtitle ? String(req.body.subtitle) : "Custom Uploaded Voice",
        category: req.body.category ? String(req.body.category) : "Custom Voices",
        language: req.body.language ? String(req.body.language) : "Tagalog / English",
        gender: (req.body.gender as "male" | "female" | "neutral") || "neutral",
        ageGroup: req.body.ageGroup ? String(req.body.ageGroup) : "Adult",
        description: req.body.description ? String(req.body.description) : undefined,
        defaultMastering: (req.body.defaultMastering as MasteringPresetId) || "story_warm",
        sourceAudioPath: file.path,
        commercialSafe: true,
      });
      res.json({ ...saved, audioUrl: `/api/voices/${encodeURIComponent(saved.id)}/audio` });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      try {
        fs.unlinkSync(file.path);
      } catch {
        // ignore
      }
    }
  });

  app.post("/api/voices/save-from-render", async (req: Request, res: Response) => {
    try {
      const renderId = String(req.body.renderId || "");
      const name = String(req.body.name || "").trim();
      if (!renderId || !name) {
        res.status(400).json({ error: "renderId and name are required" });
        return;
      }
      const render = getRender(renderId);
      if (!render || !fs.existsSync(render.filePath)) {
        res.status(404).json({ error: "Render not found" });
        return;
      }
      const saved = await addCustomVoice({
        id: req.body.id ? String(req.body.id) : undefined,
        name,
        subtitle: req.body.subtitle ? String(req.body.subtitle) : "Custom Voice Design",
        category: req.body.category ? String(req.body.category) : "Custom Voices",
        gender: (req.body.gender as "male" | "female" | "neutral") || "neutral",
        ageGroup: req.body.ageGroup ? String(req.body.ageGroup) : "Adult",
        description: req.body.description ? String(req.body.description) : render.voiceDesign,
        defaultMastering: render.mastering.preset || "story_warm",
        sourceAudioPath: render.filePath,
        designPrompt: render.voiceDesign,
        commercialSafe: true,
      });
      res.json({ ...saved, audioUrl: `/api/voices/${encodeURIComponent(saved.id)}/audio` });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/api/voices/:id", (req: Request, res: Response) => {
    const id = String(req.params.id);
    const v = getVoice(id);
    if (!v) {
      res.status(404).json({ error: "Voice not found" });
      return;
    }
    if (v.builtin) {
      res.status(400).json({ error: "Built-in starter voices cannot be deleted." });
      return;
    }
    deleteCustomVoice(id);
    res.json({ ok: true });
  });

  // --- Director Script Preview & Serialization ---
  app.post("/api/preview", (req: Request, res: Response) => {
    const script = String(req.body.script || "");
    const parsed = parseDirectorScript(script, {
      defaultVoiceId: req.body.voiceId ? String(req.body.voiceId) : undefined,
      defaultEmotion: req.body.emotion ? String(req.body.emotion) : undefined,
      defaultPauseSec: typeof req.body.pauseSec === "number" ? req.body.pauseSec : 0.45,
      maxChars: typeof req.body.maxChars === "number" ? req.body.maxChars : 320,
      smartIntonation: req.body.smartIntonation !== false,
    });
    res.json(parsed);
  });

  app.post("/api/serialize", (req: Request, res: Response) => {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const defaultVoiceId = req.body.defaultVoiceId ? String(req.body.defaultVoiceId) : undefined;
    res.json({ script: serializeDirectorItems(items, defaultVoiceId) });
  });

  // --- Rendering & SSE Job Progress ---
  app.post("/api/render", (req: Request, res: Response) => {
    const script = String(req.body.script || "").trim();
    if (!script) {
      res.status(400).json({ error: "Script text is required" });
      return;
    }
    if (script.length > 25000) {
      res.status(400).json({ error: "Script exceeds 25,000 character limit." });
      return;
    }
    const job = startRenderJob({
      script,
      voiceId: req.body.voiceId ? String(req.body.voiceId) : undefined,
      voiceDesign: req.body.voiceDesign ? String(req.body.voiceDesign) : undefined,
      emotion: req.body.emotion ? String(req.body.emotion) : undefined,
      mastering: req.body.mastering,
      format: (req.body.format as OutputFormat) || "wav",
      pauseSec: typeof req.body.pauseSec === "number" ? req.body.pauseSec : undefined,
      seed: typeof req.body.seed === "number" ? req.body.seed : undefined,
      temp: typeof req.body.temp === "number" ? req.body.temp : undefined,
      maxChars: typeof req.body.maxChars === "number" ? req.body.maxChars : undefined,
      smartIntonation: typeof req.body.smartIntonation === "boolean" ? req.body.smartIntonation : true,
      title: req.body.title ? String(req.body.title) : undefined,
    });
    res.json({ jobId: job.id });
  });

  app.get("/api/jobs/:jobId/stream", (req: Request, res: Response) => {
    const jobId = String(req.params.jobId);
    const job = getActiveJob(jobId);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const send = (ev: RenderProgressEvent) => {
      const payload = ev.record
        ? {
            ...ev,
            record: {
              ...ev.record,
              audioUrl: `/api/renders/${encodeURIComponent(ev.record.id)}/audio?v=${Date.now()}`,
              srtUrl: `/api/renders/${encodeURIComponent(ev.record.id)}/srt`,
            },
          }
        : ev;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    if (!job) {
      send({
        jobId,
        status: "failed",
        beatIndex: 0,
        beatTotal: 1,
        percent: 0,
        message: "Job not found or expired",
        error: "Job not found",
      });
      res.end();
      return;
    }

    send(job.lastEvent);
    if (["completed", "failed", "cancelled"].includes(job.lastEvent.status)) {
      res.end();
      return;
    }

    const onProgress = (ev: RenderProgressEvent) => {
      send(ev);
      if (["completed", "failed", "cancelled"].includes(ev.status)) {
        job.emitter.off("progress", onProgress);
        res.end();
      }
    };

    job.emitter.on("progress", onProgress);
    req.on("close", () => {
      job.emitter.off("progress", onProgress);
    });
  });

  app.post("/api/jobs/:jobId/cancel", (req: Request, res: Response) => {
    const ok = cancelJob(String(req.params.jobId));
    res.json({ ok });
  });

  // --- Renders & Instant Re-Master ---
  app.get("/api/renders", (_req: Request, res: Response) => {
    const renders = listRenders().map((r) => ({
      ...r,
      audioUrl: `/api/renders/${encodeURIComponent(r.id)}/audio?v=${encodeURIComponent(r.sizeBytes)}`,
      srtUrl: `/api/renders/${encodeURIComponent(r.id)}/srt`,
    }));
    res.json(renders);
  });

  app.get("/api/renders/:id/srt", (req: Request, res: Response) => {
    const rec = getRender(String(req.params.id));
    if (!rec) {
      res.status(404).json({ error: "Render not found" });
      return;
    }
    const baseName = sanitizeDownloadFilename(
      rec.srtFileName || rec.fileName.replace(/\.(wav|mp3)$/i, ".srt"),
    );
    const srtName = baseName.toLowerCase().endsWith(".srt") ? baseName : `${baseName}.srt`;
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${srtName}"`);
    }
    if (rec.srtPath && fs.existsSync(rec.srtPath)) {
      res.type("application/x-subrip; charset=utf-8").sendFile(path.resolve(rec.srtPath), { dotfiles: "allow" });
      return;
    }
    const generated = buildFallbackSrtFromScript(rec.script, rec.durationSec);
    res.type("application/x-subrip; charset=utf-8").send(generated);
  });

  app.get("/api/renders/:id/audio", (req: Request, res: Response) => {
    const rec = getRender(String(req.params.id));
    if (!rec || !fs.existsSync(rec.filePath)) {
      res.status(404).json({ error: "Render audio not found" });
      return;
    }
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${sanitizeDownloadFilename(rec.fileName)}"`);
      res.sendFile(path.resolve(rec.filePath), { dotfiles: "allow" });
      return;
    }
    res.sendFile(path.resolve(rec.filePath), { dotfiles: "allow" });
  });

  app.post("/api/renders/:id/remaster", async (req: Request, res: Response) => {
    try {
      const updated = await remasterExistingRender({
        renderId: String(req.params.id),
        mastering: req.body.mastering || {},
        format: req.body.format as OutputFormat | undefined,
      });
      res.json({
        ...updated,
        audioUrl: `/api/renders/${encodeURIComponent(String(req.params.id))}/audio?v=${Date.now()}`,
        srtUrl: `/api/renders/${encodeURIComponent(String(req.params.id))}/srt`,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/renders/:id/reveal", (req: Request, res: Response) => {
    const rec = getRender(String(req.params.id));
    if (!rec) {
      res.status(404).json({ error: "Render not found" });
      return;
    }
    const exists = fs.existsSync(rec.filePath);
    const target = exists ? rec.filePath : path.dirname(rec.filePath);
    if (!fs.existsSync(target)) {
      res.status(404).json({ error: "Saved audio folder not found on disk" });
      return;
    }
    try {
      revealInFileManager(target, !exists);
      res.json({ ok: true, path: target });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/system/open-output-dir", (_req: Request, res: Response) => {
    try {
      const dir = getOutputsDir(loadConfig());
      revealInFileManager(dir, true);
      res.json({ ok: true, path: dir });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/github/stats", async (_req: Request, res: Response) => {
    const stats = await getCachedGitHubStats();
    res.json(stats);
  });

  app.delete("/api/renders/:id", (req: Request, res: Response) => {
    const ok = deleteRender(String(req.params.id));
    res.json({ ok });
  });

  // --- Serve Built React Web Studio ---
  const webDist = path.join(PACKAGE_ROOT, "dist", "web");
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist, { dotfiles: "allow" }));
    app.get("/{*splat}", (req: Request, res: Response, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(path.join(webDist, "index.html"), { dotfiles: "allow" });
    });
  }

  return app;
}

export async function startServer(options: { port?: number; host?: string } = {}) {
  const cfg = loadConfig();
  const port = options.port ?? cfg.port ?? 4800;
  const host = options.host || "127.0.0.1";
  const allowRemoteHost = !["127.0.0.1", "localhost", "::1"].includes(host.toLowerCase());
  const app = createApp({ allowRemoteHost });
  return new Promise<{ url: string; close: () => Promise<void> }>((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const url = `http://${host}:${port}`;
      resolve({
        url,
        close: () =>
          new Promise<void>((res, rej) => {
            server.closeAllConnections?.();
            server.close((e) => (e ? rej(e) : res()));
          }),
      });
    });
    server.on("error", reject);
  });
}
