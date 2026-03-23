# Live Call Translator

Desktop overlay app for live call translation (Zoom/Meet/Teams workflow) with optional short reply hints.

## What is included

- Always-on-top transparent Electron overlay
- Two modes:
  - `Translation only`
  - `Translation + hints` (for fast response drafts)
- Language controls (`auto`, `en`, `ru`, `uz`, etc.)
- Lightweight conversation memory for better hint relevance
- Built-in local ingest API for automatic transcript feed
- **Whisper STT** bundled as `whisper_worker.exe` — app can auto-start it (no separate Python after build)
- Queue, duplicate filter, retries, and structured app logs
- Build pipeline for Windows installer (`.exe`)

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
copy .env.example .env
```

3. Put your API key into `.env`:

```env
OPENAI_API_KEY=...
```

4. Run app:

```bash
npm start
```

## Build installer (Windows)

**Full build (recommended):** bundles `whisper_worker.exe` so users only run **Live Call Translator**.

1. One-time: build the Whisper worker binary (requires Python 3.10+):

```bash
npm run build:whisper
```

2. Build the desktop installer:

```bash
npm run build
```

Or one command:

```bash
npm run build:full
```

Output installer will be in `dist/`. The installed app starts **ingest** + **Whisper worker** automatically when **Auto ingest** and **Start Whisper worker** are enabled in the UI.

**Without** `whisper_worker.exe`, the app still runs; use manual paste/queue or build the worker later.

## Production ingestion API

The app starts a local server on `127.0.0.1:47811` (configurable in UI).

- Health check:

```bash
curl http://127.0.0.1:47811/health
```

- Push transcript chunk:

```bash
curl -X POST http://127.0.0.1:47811/ingest -H "Content-Type: application/json" -d "{\"text\":\"Tell me about your experience\",\"source\":\"captions\"}"
```

PowerShell example:

```powershell
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:47811/ingest" -ContentType "application/json" -Body '{"text":"Tell me about your experience","source":"captions"}'
```

This allows you to connect any external STT/captions pipeline to the desktop app.

## Whisper worker (automatic speech → overlay)

After `npm run build:whisper`, **`Live Call Translator.exe`** starts **`whisper_worker.exe`** from `resources/worker/` when:

- **Auto ingest** is ON  
- **Start Whisper worker (exe)** is ON  

Set **Mic / cable device #** to the input that receives Zoom/Meet audio (often **VB-Cable**). Use `python worker/whisper_worker.py --list-devices` during development to find the index.

**Developer / script mode:** you can still run `python worker/whisper_worker.py` from a venv — see `worker/README.md`.

## Hotkeys

- `Ctrl + H` - hide/show overlay window
- `Ctrl + Shift + Up` - set `translation` mode
- `Ctrl + Shift + Down` - set `hybrid` mode
- `Ctrl/Cmd + Enter` in input field - process current text

## Productization next steps

- Code signing + auto-update channel
- Add secure key management and cloud relay for team accounts
- Add license/subscription checks
- Add usage analytics and billing backend
- Add automatic updater and code signing
