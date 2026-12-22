import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  buildMasteringFilter,
  getHardwareHealth,
  getVoice,
  listVoices,
  parseDirectorScript,
  resolveMasteringSettings,
  serializeDirectorItems,
} from "../dist/index.js";
import { startServer } from "../dist/server/app.js";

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

test("Mastering filter builder includes dynamic deesser & respects raw bypass", () => {
  const broadcast = resolveMasteringSettings({ preset: "broadcast_warm" });
  const filter = buildMasteringFilter(broadcast);
  assert.ok(filter, "Expected non-null filter");
  assert.match(filter, /deesser=i=0\.55/);
  assert.match(filter, /equalizer=f=6800:t=q:w=1\.1:g=-4\.5/);
  assert.match(filter, /loudnorm=I=-16/);

  const raw = resolveMasteringSettings({ preset: "raw" });
  assert.equal(buildMasteringFilter(raw), null);
});

test("Voice library ships 13 named Filipino commercial-safe voices, aliases, and hardware telemetry", () => {
  const voices = listVoices();
  assert.ok(voices.length >= 13, `Expected >= 13 voices, got ${voices.length}`);
  assert.ok(voices.some((v) => v.id === "arturo" && v.name === "Arturo Reyes" && v.commercialSafe));
  assert.ok(voices.some((v) => v.id === "jomar" && v.name === "Jomar Villanueva" && v.commercialSafe));
  assert.ok(voices.some((v) => v.id === "clarisse" && v.name === "Clarisse Dizon"));

  // Legacy aliases resolve cleanly
  assert.equal(getVoice("reporter")?.id, "arturo");
  assert.equal(getVoice("historyahe_story")?.id, "jomar");

  const health = getHardwareHealth();
  assert.equal(health.ready, true, `Hardware should auto-detect ready: ${JSON.stringify(health)}`);
  assert.equal(health.ffmpeg.hasDeesser, true);
  assert.ok(health.devices.length >= 1);
  assert.equal(health.performance.compatible, true);
  assert.ok(health.performance.score >= 70 && health.performance.score <= 100);
  assert.equal(health.performance.checks.length, 5);
  assert.ok(health.performance.estimates.reel15sSec > 0);
});

test("REST API serves health, voices, dotfile-safe audio, preview, and integrations", async () => {
  const srv = await startServer({ port: 4899, host: "127.0.0.1" });
  try {
    const healthRes = await fetch(`${srv.url}/api/health`).then((r) => r.json());
    assert.equal(healthRes.health.ready, true);

    const voices = await fetch(`${srv.url}/api/voices`).then((r) => r.json());
    assert.ok(Array.isArray(voices) && voices.length >= 13);

    const voiceAudioRes = await fetch(`${srv.url}/api/voices/arturo/audio`);
    assert.equal(voiceAudioRes.status, 200);
    assert.ok(Number(voiceAudioRes.headers.get("content-length") || 0) > 10000);
    await voiceAudioRes.body?.cancel();

    const avatarRes = await fetch(`${srv.url}/api/voices/jomar/avatar`);
    assert.equal(avatarRes.status, 200);
    assert.match(avatarRes.headers.get("content-type") || "", /image\/webp/);
    assert.ok(Number(avatarRes.headers.get("content-length") || 0) > 2000);
    await avatarRes.body?.cancel();

    for (const id of ["lito", "trixie"]) {
      const av = await fetch(`${srv.url}/api/voices/${id}/avatar`);
      assert.equal(av.status, 200);
      await av.body?.cancel();
    }

    for (const spaRoute of ["/history", "/director-studio", "/voice-cast", "/connect-agents", "/hardware-and-gpu"]) {
      const pageRes = await fetch(`${srv.url}${spaRoute}`);
      assert.equal(pageRes.status, 200);
      assert.match(pageRes.headers.get("content-type") || "", /text\/html/);
      await pageRes.body?.cancel();
    }

    const revealMissing = await fetch(`${srv.url}/api/renders/nonexistent_id/reveal`, { method: "POST" });
    assert.equal(revealMissing.status, 404);
    await revealMissing.body?.cancel();

    const ghStats = await fetch(`${srv.url}/api/github/stats`).then((r) => r.json());
    assert.equal(ghStats.repo, "mlester999/tiniglabs");
    assert.equal(ghStats.url, "https://github.com/mlester999/tiniglabs");
    assert.equal(ghStats.license, "Apache-2.0");

    const intg = await fetch(`${srv.url}/api/integrations`).then((r) => r.json());
    assert.equal(intg.tools.length, 8);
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
    assert.equal(toolNames.length, 8);
    assert.ok(toolNames.includes("tinig_generate_speech"));
    assert.ok(toolNames.includes("tinig_design_voice"));
    assert.ok(toolNames.includes("tinig_remaster_audio"));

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
    assert.equal(healthBody.health.ready, true);
  } finally {
    child.kill();
  }
});
