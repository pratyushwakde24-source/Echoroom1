# EchoRoom — Phase 13 Deployment Guide

**Recommended host:** **Render** or **Railway** (single persistent Node service serving `dist/` static frontend + Express API + long-lived SSE streams + `/api/agora/token`).

| Platform | Fit for EchoRoom | Notes |
| --- | --- | --- |
| **Render** (`render.yaml` included) | **Best** | Native Node web service, HTTPS included, `/api/health` check, SSE works cleanly |
| **Railway** | **Great** | Easy persistent volume option for `data/echoroom.db.json` or managed Postgres |
| **Vercel** | Partial | Serverless functions do **not** keep long-lived SSE hubs reliably; use only for static frontend with separate Node backend |

## Render Blueprint ([render.yaml](file:///c:/Users/DELL/echoroom/render.yaml))
- **Build command:** `npm install && npm run build`
- **Start command:** `npm start` (`node dist/server.mjs`)
- **Health check:** `/api/health`
- **HTTPS:** Required automatically by Render/Railway for browser microphone access (`getUserMedia` / Web Speech API / Agora RTC).

## Required Environment Variables (set in host dashboard, never commit)
- `NODE_ENV=production`
- `DEMO_MODE=auto` (or `mock` for guaranteed zero-key demo)
- `GEMINI_MODEL=gemini-3.5-flash-lite`
- `GEMINI_API_KEY` *(secret)*
- `AGORA_APP_ID`
- `AGORA_APP_CERTIFICATE` *(secret)*
- `ALLOWED_ORIGIN` *(optional, only if splitting frontend/backend domains)*

*Note: No deployment was executed during this audit.*
