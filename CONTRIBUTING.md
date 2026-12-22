# Contributing to TinigLabs

Thanks for helping make **TinigLabs** better for Filipino creators and developers!

## Local Development Setup

```bash
git clone https://github.com/mlester999/tiniglabs.git
cd tiniglabs
npm install
npm run build
npm test
```

To run the Web Studio with live reload while developing:
```bash
# Terminal 1: local API & engine server
npm run dev:server

# Terminal 2: Vite React frontend
npm run dev:web
```

## Commercial-Safety & Licensing Rules

Every contribution must preserve TinigLabs' **100% commercial-safe Apache-2.0** guarantee:
- **No cloned real speakers:** Built-in voices must be 100% synthetic pure-VoxCPM2 Voice Design personas (never real celebrities, broadcasters, or YouTubers).
- **No non-commercial weights or cloud scraping:** Do not add CC-BY-NC model weights or unofficial third-party TTS wrappers.
- **No personal paths or secrets:** Never commit local user paths, rendered outputs, `.gguf` weights, or binaries.

## Pull Request Checklist

1. Run `npm run build` and confirm zero TypeScript or Vite errors.
2. Run `npm test` and confirm all unit, REST API, and MCP protocol tests pass.
3. Verify desktop (`1440x900`) and mobile (`390x844`) layouts if you changed the UI.
4. Keep UI copy concise, beginner-friendly, and free of hardcoded machine paths.
