import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  applyGlossary,
  buildFallbackSrtFromScript,
  buildMasteringFilter,
  buildProsodyCue,
  buildSrtFromSegments,
  classifyPunctuationTone,
  FILIPINO_GLOSSARY_PRESETS,
  formatSrtTimestamp,
  getHardwareHealth,
  getVoice,
  listVoices,
  normalizeFilipinoSpeechText,
  parseBulkScriptsText,
  parseDirectorScript,
  pickBestVkDevice,
  resolveLlamaCppAsset,
  resolveMasteringSettings,
  selectLlamaCppAsset,
  serializeDirectorItems,
  splitTextByPunctuation,
} from "../dist/index.js";
import { startServer, validateConfigPatch } from "../dist/server/app.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

test("Director Mode parser handles emotions, pauses, custom [act:], and multi-voice switching", () => {
  const script = `
[voice: arturo] [serious] Malinaw ang 1987 Constitution.
[pause 0.6]
[voice: jomar] [amused] Akala nila simple lang... [pause 0.8] [act: chuckling softly] Pero may plot twist!
[warm] Salamat sa pakikinig.
`.trim();

  const parsed = parseDirectorScript(script, { defaultVoiceId: "arturo", defaultPauseSec: 0.45 });
  assert.equal(parsed.beatCount, 4);
  assert.deepEqual(parsed.voicesUsed, ["arturo", "jomar"]);
  assert.ok(parsed.emotionsUsed.includes("serious"));
  assert.ok(parsed.emotionsUsed.includes("amused"));
  assert.ok(parsed.emotionsUsed.includes("custom"));
  assert.ok(parsed.emotionsUsed.includes("warm"));

  const pauses = parsed.items.filter((i) => i.kind === "pause").map((i) => i.seconds);
  assert.deepEqual(pauses, [0.6, 0.8, 0.45]);

  const serialized = serializeDirectorItems(parsed.items, "arturo");
  assert.match(serialized, /\[voice: jomar\]/);
  assert.match(serialized, /\[pause 0\.8\]/);
  assert.match(serialized, /\[act: chuckling softly\]/);
});

test("Smart Filipino punctuation honors periods, commas, ?, and ! with expressive cues and spoken years", () => {
  const userScript =
    "Alam mo ba, noong 1521, bago pa dumating ang mga Kastila, may mga datu na sa Pilipinas na literal na balot sa ginto mula ulo hanggang paa? Parang teleserye lang diba?";
  const parsed = parseDirectorScript(userScript, { defaultVoiceId: "jomar" });
  assert.equal(parsed.beatCount, 3, "Long comma-heavy question + follow-up question splits into 3 balanced expressive beats");
  const pauses = parsed.items.filter((i) => i.kind === "pause").map((i) => i.seconds);
  assert.deepEqual(pauses, [0.24, 0.48], "Inserts 0.24s comma breath pause and 0.48s question pause");
  const speaks = parsed.items.filter((i) => i.kind === "speak");
  assert.equal(speaks[0].punctuationTone, "continuation");
  assert.equal(speaks[1].punctuationTone, "question");
  assert.match(speaks[1].text, /^May mga datu/, "Comma-split continuation clause starts cleanly capitalized");
  assert.equal(speaks[2].punctuationTone, "question");

  // Mixed statement + question + exclamation + abbreviations/decimals
  const mixed =
    "Ayon kay Dr. Jose Rizal noong 1896, malinaw ang 3.14 na datos. Totoo ba talaga ito? Grabe, purong ginto pala lahat!";
  const chunks = splitTextByPunctuation(mixed);
  assert.equal(chunks.length, 3, "Must NOT split inside Dr. or 3.14, and MUST isolate ., ?, and !");
  assert.equal(chunks[0].tone, "statement");
  assert.equal(chunks[1].tone, "question");
  assert.equal(chunks[1].pauseAfter, 0.48);
  assert.equal(chunks[2].tone, "exclamation");

  // Period-separated statements MUST breathe instead of rushing dere-deretso
  const news = "Magandang gabi, Pilipinas. Hihimayin natin ang bagong panukalang batas.";
  const newsChunks = splitTextByPunctuation(news);
  assert.equal(newsChunks.length, 2, "Period boundary must get its own breath pause");
  assert.ok(newsChunks[0].pauseAfter >= 0.36);

  // Ultra-short 1-word openers stay attached so VoxCPM2 never hallucinates short fragments
  assert.equal(splitTextByPunctuation("Oo. Totoo yan.").length, 1);

  // Spoken text normalizer for years (including with trailing comma/period), currency, percent, and Tagalog question tags
  assert.equal(
    normalizeFilipinoSpeechText("Noong 1521, at 1987 hanggang 2026, may ₱500 at 50%."),
    "Noong fifteen twenty-one, at nineteen eighty-seven hanggang twenty twenty-six, may 500 pesos at 50 percent.",
  );
  assert.equal(normalizeFilipinoSpeechText("Presyo ay 2026.5 o ₱1987."), "Presyo ay 2026.5 o 1987 pesos.");
  assert.equal(
    normalizeFilipinoSpeechText("Parang teleserye lang diba?"),
    "Parang teleserye lang, di ba?",
  );
  assert.equal(
    normalizeFilipinoSpeechText("Kanami gid pamatian indi bala?"),
    "Kanami gid pamatian, indi bala?",
  );
  assert.equal(
    normalizeFilipinoSpeechText("Nagpintas ti pakasaritaan saan kadi?"),
    "Nagpintas ti pakasaritaan, saan kadi?",
  );
  assert.equal(normalizeFilipinoSpeechText("Noong 2005 at 1900."), "Noong two thousand five at nineteen hundred.");
  assert.equal(classifyPunctuationTone("Wait lang, seryoso?!"), "surprised_question");

  // Vivid expressive timbre-safe prosody cues anchored in dry studio vocal-booth acoustics (zero indoor room drift)
  assert.match(
    buildProsodyCue({ tone: "question", voiceDefaultEmotion: "serious" }) || "",
    /close-mic studio condenser microphone.*serious expressive.*rising questioning intonation/i,
  );
  assert.match(
    buildProsodyCue({ tone: "question", voiceDefaultEmotion: "kwela" }) || "",
    /close-mic studio condenser microphone.*expressive animated curious.*rising questioning intonation/i,
  );
  assert.match(
    buildProsodyCue({ tone: "exclamation", voiceDefaultEmotion: "kwela" }) || "",
    /close-mic studio condenser microphone.*genuinely amazed expressive enthusiastic exclamation/i,
  );
  assert.ok(
    !/indoor/i.test(buildProsodyCue({ tone: "exclamation", voiceDefaultEmotion: "kwela" }) || ""),
    "Prosody cues must never include 'indoor' room-mic wording",
  );
  assert.match(
    buildProsodyCue({ tone: "statement", voiceDefaultEmotion: "kwela" }) || "",
    /warm expressive engaging storytelling.*natural pauses at commas/i,
  );
  assert.match(
    buildProsodyCue({ tone: "statement", voiceDefaultEmotion: "serious" }) || "",
    /authoritative warm expressive.*natural pauses at commas/i,
  );
  assert.match(
    buildProsodyCue({ baseCue: "calm serious tone", tone: "question" }) || "",
    /calm serious tone.*rising questioning intonation/i,
  );
  assert.equal(
    buildProsodyCue({ tone: "question", smartIntonation: false }),
    undefined,
  );
});

test("Mastering filter builder includes transparent Studio Booth noise floor, warm EQ, gentle deesser & respects raw bypass", () => {
  const broadcast = resolveMasteringSettings({ preset: "broadcast_warm" });
  const filter = buildMasteringFilter(broadcast);
  assert.ok(filter, "Expected non-null filter");
  assert.match(filter, /highpass=f=68:poles=2/);
  assert.match(filter, /afftdn=nr=8:nf=-36:tn=1/);
  assert.match(filter, /equalizer=f=320:t=q:w=1\.2:g=-1\.4/);
  assert.match(filter, /equalizer=f=3000:t=q:w=1\.0:g=1\.0/);
  assert.match(filter, /deesser=i=0\.16:m=0\.25:f=0\.72:s=o/);
  assert.match(filter, /equalizer=f=7300:t=q:w=2\.4:g=-1\.0/);
  assert.match(filter, /highshelf=f=11000:g=1\.2/);
  assert.match(filter, /loudnorm=I=-16/);

  const raw = resolveMasteringSettings({ preset: "raw" });
  assert.equal(buildMasteringFilter(raw), null);
});

test("Voice library ships 17 named Filipino & regional commercial-safe voices, aliases, and hardware telemetry", () => {
  const voices = listVoices();
  assert.ok(voices.length >= 17, `Expected >= 17 voices, got ${voices.length}`);
  assert.ok(voices.some((v) => v.id === "arturo" && v.name === "Arturo Reyes" && v.commercialSafe));
  assert.ok(voices.some((v) => v.id === "jomar" && v.name === "Jomar Villanueva" && v.commercialSafe));
  assert.ok(voices.some((v) => v.id === "clarisse" && v.name === "Clarisse Dizon"));
  assert.ok(voices.some((v) => v.id === "junrey" && v.name === "Junrey Alcantara" && v.language === "Bisaya / Cebuano"));
  assert.ok(voices.some((v) => v.id === "marisol" && v.name === "Marisol Lacson" && v.language === "Ilonggo / Hiligaynon"));
  assert.ok(voices.some((v) => v.id === "nilo" && v.name === "Nilo Corpuz" && v.language === "Ilocano"));
  assert.ok(voices.some((v) => v.id === "berto" && v.name === "Berto Macatangay" && v.language === "Batangueño / Tagalog"));

  // Legacy aliases resolve cleanly
  assert.equal(getVoice("reporter")?.id, "arturo");
  assert.equal(getVoice("historyahe_story")?.id, "jomar");

  const health = getHardwareHealth();
  assert.equal(typeof health.ready, "boolean");
  assert.equal(health.performance.checks.length, 5);
  assert.ok(health.performance.score >= 0 && health.performance.score <= 100);
  assert.ok(health.performance.estimates.reel15sSec > 0);
  if (health.ready && !process.env.CI) {
    assert.equal(health.ffmpeg.hasDeesser, true);
    assert.ok(health.devices.length >= 1);
    assert.equal(health.performance.compatible, true);
  }
});

test("REST API serves health, voices, dotfile-safe audio, preview, SRT, glossary, batch, setup status, and integrations", async () => {
  const srv = await startServer({ port: 4899, host: "127.0.0.1" });
  try {
    const healthRes = await fetch(`${srv.url}/api/health`).then((r) => r.json());
    assert.equal(typeof healthRes.health.ready, "boolean");

    const voices = await fetch(`${srv.url}/api/voices`).then((r) => r.json());
    assert.ok(Array.isArray(voices) && voices.length >= 17);

    const voiceAudioRes = await fetch(`${srv.url}/api/voices/arturo/audio`);
    assert.equal(voiceAudioRes.status, 200);
    assert.match(voiceAudioRes.headers.get("content-type") || "", /audio\/mpeg|audio\/wav/);
    assert.ok(Number(voiceAudioRes.headers.get("content-length") || 0) > 10000);
    await voiceAudioRes.body?.cancel();
    assert.ok(voices.filter((v) => v.builtin).every((v) => v.audioUrl.includes("?v=5")), "All 17 built-in voices should serve transparent Studio Booth previews");

    const avatarRes = await fetch(`${srv.url}/api/voices/jomar/avatar`);
    assert.equal(avatarRes.status, 200);
    assert.match(avatarRes.headers.get("content-type") || "", /image\/webp/);
    assert.ok(Number(avatarRes.headers.get("content-length") || 0) > 2000);
    await avatarRes.body?.cancel();

    for (const id of ["lito", "trixie", "junrey", "marisol", "nilo", "berto"]) {
      const av = await fetch(`${srv.url}/api/voices/${id}/avatar`);
      assert.equal(av.status, 200);
      await av.body?.cancel();
    }

    for (const spaRoute of ["/history", "/director-studio", "/voice-cast", "/batch-queue", "/connect-agents", "/hardware-and-gpu"]) {
      const pageRes = await fetch(`${srv.url}${spaRoute}`);
      assert.equal(pageRes.status, 200);
      assert.match(pageRes.headers.get("content-type") || "", /text\/html/);
      await pageRes.body?.cancel();
    }

    const revealMissing = await fetch(`${srv.url}/api/renders/nonexistent_id/reveal`, { method: "POST" });
    assert.equal(revealMissing.status, 404);
    await revealMissing.body?.cancel();

    const srtMissing = await fetch(`${srv.url}/api/renders/nonexistent_id/srt`);
    assert.equal(srtMissing.status, 404);
    await srtMissing.body?.cancel();

    const setupStatus = await fetch(`${srv.url}/api/setup/status`).then((r) => r.json());
    assert.equal(typeof setupStatus.active, "boolean");

    const glossaryRes = await fetch(`${srv.url}/api/glossary`).then((r) => r.json());
    assert.ok(Array.isArray(glossaryRes.entries));
    assert.ok(Array.isArray(glossaryRes.presets) && glossaryRes.presets.length >= 8);

    const glossaryPreview = await fetch(`${srv.url}/api/glossary/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "Ayon sa DOTr at DPWH noong 2026, ₱1.5B ang budget sa EDSA.",
        entries: FILIPINO_GLOSSARY_PRESETS.map((p, i) => ({ ...p, id: `p_${i}` })),
      }),
    }).then((r) => r.json());
    assert.match(glossaryPreview.spoken, /D O T R/);
    assert.match(glossaryPreview.spoken, /D P W H/);
    assert.match(glossaryPreview.spoken, /1\.5 billion pesos/);
    assert.match(glossaryPreview.spoken, /twenty twenty-six/);

    // Batch Queue API dry lifecycle (pause -> enqueue -> inspect -> remove -> resume)
    await fetch(`${srv.url}/api/batch/pause`, { method: "POST" }).then((r) => r.json());
    const enqRes = await fetch(`${srv.url}/api/batch/enqueue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        autoStart: false,
        voiceId: "jomar",
        format: "wav",
        bulkText: "# Clip A\nUnang linya.\n\n---\n\n# Clip B\nPangalawang linya.",
      }),
    }).then((r) => r.json());
    assert.equal(enqRes.added.length, 2);
    assert.equal(enqRes.added[0].title, "Clip A");
    assert.equal(enqRes.added[1].title, "Clip B");
    for (const item of enqRes.added) {
      const del = await fetch(`${srv.url}/api/batch/${encodeURIComponent(item.id)}`, { method: "DELETE" }).then((r) => r.json());
      assert.equal(del.ok, true);
    }
    const resumed = await fetch(`${srv.url}/api/batch/start`, { method: "POST" }).then((r) => r.json());
    assert.equal(resumed.paused, false);

    const ghStats = await fetch(`${srv.url}/api/github/stats`).then((r) => r.json());
    assert.equal(ghStats.repo, "mlester999/tiniglabs");
    assert.equal(ghStats.url, "https://github.com/mlester999/tiniglabs");
    assert.equal(ghStats.license, "Apache-2.0");

    const intg = await fetch(`${srv.url}/api/integrations`).then((r) => r.json());
    assert.equal(intg.tools.length, 10);
    assert.match(intg.codexToml, /\[mcp_servers\.tiniglabs\]/);
    assert.match(intg.codexToml, /npx/);
    const serializedIntg = JSON.stringify(intg);
    assert.ok(!/C:\\\\Users|\/Users\/|\/home\//i.test(serializedIntg), "Integration snippets must not leak machine-specific home paths");

    const preview = await fetch(`${srv.url}/api/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        script: "[curious] Alam mo ba...\n[pause 0.7]\n[warm] Totoo yan.",
        voiceId: "jomar",
      }),
    }).then((r) => r.json());
    assert.equal(preview.beatCount, 2);
    assert.equal(preview.totalPauseSec, 0.7);
  } finally {
    await srv.close();
  }
});

test("SRT subtitle generator, Filipino glossary, and bulk batch script parser work cleanly", () => {
  assert.equal(formatSrtTimestamp(0), "00:00:00,000");
  assert.equal(formatSrtTimestamp(65.432), "00:01:05,432");

  const srt = buildSrtFromSegments([
    { text: "Alam mo ba, noong 1521, may mga datu na balot sa ginto?", startSec: 0, endSec: 4.2 },
    { text: "Parang teleserye lang diba?", startSec: 4.8, endSec: 6.5 },
  ]);
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:0/);
  assert.match(srt, /00:00:04,800 --> 00:00:06,500\nParang teleserye lang diba\?/);

  const fallbackSrt = buildFallbackSrtFromScript("[curious] Una ito.\n[pause 0.6]\n[warm] Pangalawa ito.", 5.0);
  assert.match(fallbackSrt, /Una ito\./);
  assert.match(fallbackSrt, /Pangalawa ito\./);

  const presetEntries = FILIPINO_GLOSSARY_PRESETS.map((p, idx) => ({ ...p, id: `p_${idx}` }));
  assert.equal(applyGlossary("DOTr at DPWH sa EDSA", presetEntries), "D O T R at D P W H sa Ed-sah");
  assert.equal(
    normalizeFilipinoSpeechText("May ₱1.5B at PHP 500M pondo ang DOTr noong 2026.", presetEntries),
    "May 1.5 billion pesos at 500 million pesos pondo ang D O T R noong twenty twenty-six.",
  );

  const parsedBulk = parseBulkScriptsText("# Reel 1\nHello world\n\n---\n\n# Reel 2\nMabuhay Pilipinas");
  assert.equal(parsedBulk.length, 2);
  assert.equal(parsedBulk[0].title, "Reel 1");
  assert.equal(parsedBulk[0].script, "Hello world");
  assert.equal(parsedBulk[1].title, "Reel 2");
  assert.equal(parsedBulk[1].script, "Mabuhay Pilipinas");
});

test("Localhost security hardening blocks DNS rebinding, cross-origin CSRF, and arbitrary binary config paths", async () => {
  const srv = await startServer({ port: 4898, host: "127.0.0.1" });
  try {
    // 1. Security response headers are present and X-Powered-By is stripped
    const okHealth = await fetch(`${srv.url}/api/health`);
    assert.equal(okHealth.status, 200);
    assert.equal(okHealth.headers.get("x-content-type-options"), "nosniff");
    assert.equal(okHealth.headers.get("x-frame-options"), "DENY");
    assert.equal(okHealth.headers.get("referrer-policy"), "no-referrer");
    assert.equal(okHealth.headers.get("x-powered-by"), null);
    await okHealth.body?.cancel();

    // 2. Cross-origin Origin header is blocked with 403 on both GET and POST
    const evilGet = await fetch(`${srv.url}/api/health`, {
      headers: { Origin: "https://evil.example" },
    });
    assert.equal(evilGet.status, 403);
    await evilGet.body?.cancel();

    const evilPost = await fetch(`${srv.url}/api/config`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ vkDevice: "cpu" }),
    });
    assert.equal(evilPost.status, 403);
    await evilPost.body?.cancel();

    // 3. Cross-site Sec-Fetch-Site write request is blocked with 403
    const csrfWrite = await fetch(`${srv.url}/api/system/open-output-dir`, {
      method: "POST",
      headers: { "Sec-Fetch-Site": "cross-site" },
    });
    assert.equal(csrfWrite.status, 403);
    await csrfWrite.body?.cancel();

    // 4. DNS-rebinding Host header is rejected with 403
    const dnsRebindStatus = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port: 4898,
          path: "/api/health",
          method: "GET",
          headers: { Host: "rebind.evil.example:4898" },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on("error", reject);
      req.end();
    });
    assert.equal(dnsRebindStatus, 403);

    // 5. POST /api/config blocks arbitrary executables, non-GGUF weights, and invalid vkDevice
    const badBinary = await fetch(`${srv.url}/api/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ llamaTtsPath: "C:\\Windows\\System32\\powershell.exe" }),
    });
    assert.equal(badBinary.status, 400);
    await badBinary.body?.cancel();

    const badModel = await fetch(`${srv.url}/api/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modelPath: "C:\\temp\\not-a-model.exe" }),
    });
    assert.equal(badModel.status, 400);
    await badModel.body?.cancel();

    const badDevice = await fetch(`${srv.url}/api/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vkDevice: "0; calc.exe" }),
    });
    assert.equal(badDevice.status, 400);
    await badDevice.body?.cancel();

    // Valid config patches pass strict validator on both Windows and POSIX paths
    const goodPatchWin = validateConfigPatch({
      llamaTtsPath: "C:\\runtime\\bin\\llama-tts.exe",
      modelPath: "C:\\runtime\\models\\VoxCPM2-Q8_0.gguf",
      mmprojPath: "C:\\runtime\\models\\mmproj-VoxCPM2-BF16.gguf",
      vkDevice: "cpu",
      defaultPauseSec: 0.45,
      defaultTemp: 1.0,
      defaultSeed: 42,
    });
    assert.equal(goodPatchWin.ok, true);

    const goodPatchPosix = validateConfigPatch({
      llamaTtsPath: "/usr/local/bin/llama-tts",
      modelPath: "/home/user/.tinig/runtime/models/VoxCPM2-Q8_0.gguf",
      vkDevice: "0",
    });
    assert.equal(goodPatchPosix.ok, true);
  } finally {
    await srv.close();
  }
});

test("First-time cold-start helpers default CPU-only machines to cpu and resolve official llama.cpp binary releases", async () => {
  assert.equal(pickBestVkDevice([]), "cpu", "Machines with 0 detected GPUs must default to safe CPU mode");

  const sampleAssets = [
    { name: "llama-b9999-bin-win-vulkan-x64.zip", browser_download_url: "https://github.com/ggml-org/llama.cpp/releases/download/b9999/llama-b9999-bin-win-vulkan-x64.zip" },
    { name: "llama-b9999-bin-win-vulkan-arm64.zip", browser_download_url: "https://github.com/ggml-org/llama.cpp/releases/download/b9999/llama-b9999-bin-win-vulkan-arm64.zip" },
    { name: "llama-b9999-bin-macos-arm64.tar.gz", browser_download_url: "https://github.com/ggml-org/llama.cpp/releases/download/b9999/llama-b9999-bin-macos-arm64.tar.gz" },
    { name: "llama-b9999-bin-macos-x64.tar.gz", browser_download_url: "https://github.com/ggml-org/llama.cpp/releases/download/b9999/llama-b9999-bin-macos-x64.tar.gz" },
    { name: "llama-b9999-bin-ubuntu-vulkan-x64.tar.gz", browser_download_url: "https://github.com/ggml-org/llama.cpp/releases/download/b9999/llama-b9999-bin-ubuntu-vulkan-x64.tar.gz" },
  ];
  assert.equal(selectLlamaCppAsset(sampleAssets, "win32", "x64")?.name, "llama-b9999-bin-win-vulkan-x64.zip");
  assert.equal(selectLlamaCppAsset(sampleAssets, "win32", "arm64")?.name, "llama-b9999-bin-win-vulkan-arm64.zip");
  assert.equal(selectLlamaCppAsset(sampleAssets, "darwin", "arm64")?.name, "llama-b9999-bin-macos-arm64.tar.gz");
  assert.equal(selectLlamaCppAsset(sampleAssets, "darwin", "x64")?.name, "llama-b9999-bin-macos-x64.tar.gz");
  assert.equal(selectLlamaCppAsset(sampleAssets, "linux", "x64")?.name, "llama-b9999-bin-ubuntu-vulkan-x64.tar.gz");

  // Live resolution skips empty tag releases (like v1.2.0) and resolves an official binary archive
  if (!process.env.CI) {
    const liveAsset = await resolveLlamaCppAsset();
    assert.match(liveAsset.browser_download_url, /^https:\/\/github\.com\/ggml-org\/llama\.cpp\/releases\/download\//);
    assert.match(liveAsset.name, /llama-.*bin-/i);
  }
});

test("Stdio MCP server completes JSON-RPC initialize, tools/list, and tools/call cleanly", async () => {
  const child = spawn(process.execPath, [path.join(ROOT, "bin", "tiniglabs.js"), "mcp"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const responses = new Map();
  let buf = "";
  child.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined) responses.set(msg.id, msg);
    }
  });

  const send = (obj) => child.stdin.write(JSON.stringify(obj) + "\n");
  const waitForId = async (id, timeoutMs = 8000) => {
    const start = Date.now();
    while (!responses.has(id)) {
      if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for MCP id=${id}`);
      await new Promise((r) => setTimeout(r, 25));
    }
    return responses.get(id);
  };

  try {
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "tinig-test", version: "1.0.0" },
      },
    });
    const initResp = await waitForId(1);
    assert.equal(initResp.result.serverInfo.name, "tiniglabs");

    send({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });

    send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    const toolsResp = await waitForId(2);
    const toolNames = toolsResp.result.tools.map((t) => t.name);
    assert.equal(toolNames.length, 10);
    assert.ok(toolNames.includes("tinig_generate_speech"));
    assert.ok(toolNames.includes("tinig_design_voice"));
    assert.ok(toolNames.includes("tinig_remaster_audio"));
    assert.ok(toolNames.includes("tinig_batch_queue"));
    assert.ok(toolNames.includes("tinig_manage_glossary"));

    send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "tinig_preview_script",
        arguments: {
          script: "[curious] Alam mo ba?\n[pause 0.6]\n[amazed] Ginto lahat!",
          voice_id: "jomar",
        },
      },
    });
    const callResp = await waitForId(3);
    const parsedBody = JSON.parse(callResp.result.content[0].text);
    assert.equal(parsedBody.beatCount, 2);
    assert.equal(parsedBody.totalPauseSec, 0.6);

    send({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "tinig_health", arguments: {} } });
    const healthResp = await waitForId(4);
    const healthBody = JSON.parse(healthResp.result.content[0].text);
    assert.equal(typeof healthBody.health.ready, "boolean");

    send({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "tinig_batch_queue", arguments: { action: "status" } },
    });
    const batchResp = await waitForId(5);
    const batchBody = JSON.parse(batchResp.result.content[0].text);
    assert.ok(Array.isArray(batchBody.items));

    send({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "tinig_manage_glossary", arguments: { action: "list" } },
    });
    const glosResp = await waitForId(6);
    const glosBody = JSON.parse(glosResp.result.content[0].text);
    assert.ok(Array.isArray(glosBody.entries));
  } finally {
    child.kill();
  }
});
