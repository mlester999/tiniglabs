# Security Policy

## Local-First Privacy Architecture

**TinigLabs** is built to run **100% locally** on your own machine (`127.0.0.1`) with zero accounts, zero cloud APIs, and zero telemetry:

- Your scripts, voice clones, and generated audio files stay strictly on your local disk (`~/.tinig/` or `TINIG_HOME`).
- The Web Studio API binds exclusively to loopback (`127.0.0.1`) by default.
- The only outbound network requests TinigLabs ever makes are:
  1. **One-time `setup`:** Downloads official open-source binaries from `https://github.com/ggml-org/llama.cpp/` and `https://huggingface.co/ggml-org/VoxCPM2-GGUF/`.
  2. **Optional GitHub Star badge:** Read-only `GET https://api.github.com/repos/mlester999/tiniglabs` cached for 15 minutes (gracefully skipped offline).

## Built-In Security Controls

1. **DNS-Rebinding & Cross-Origin CSRF Protection:**
   - Validates `Host` headers against loopback addresses (`127.0.0.1`, `localhost`, `[::1]`).
   - Locks CORS strictly to localhost origins and rejects cross-origin (`Origin`) and `Sec-Fetch-Site: cross-site` write requests with HTTP `403`.
   - Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
2. **Strict Config & Binary Path Validation:**
   - `POST /api/config` strictly requires `llamaTtsPath` to resolve to `llama-tts` or `llama-tts.exe`, model paths to end with `.gguf`, and device selectors to match `cpu` or a numeric Vulkan index.
3. **Command-Injection-Free Subprocess Execution:**
   - All `llama-tts`, `ffmpeg`, `ffprobe`, and OS file-manager invocations use argument-array `spawn` / `execFileSync` (never shell string interpolation).
   - Windows archive extraction passes source and destination paths via environment variables (`-LiteralPath $env:TINIG_ZIP_SRC`).
4. **Upload & Download Safety:**
   - Custom voice uploads validate allowed audio extensions, enforce a 50 MB size cap, require explicit voice-ownership consent, and delete temporary upload files immediately.
   - Audio downloads sanitize `Content-Disposition` filenames.

## Supported Versions

Security fixes are maintained on the latest release on the `master` branch.

## Reporting a Vulnerability

If you discover a security vulnerability in TinigLabs, please **do not** open a public issue with exploit details before we can patch it. Instead:

1. Use **GitHub Private Vulnerability Reporting** (`Security` -> `Advisories` -> `Report a vulnerability`) on [mlester999/tiniglabs](https://github.com/mlester999/tiniglabs/security), or
2. Open a minimal contact notice in [GitHub Issues](https://github.com/mlester999/tiniglabs/issues) requesting a private channel.

We aim to acknowledge reports within 48 hours and ship a tested fix promptly.
