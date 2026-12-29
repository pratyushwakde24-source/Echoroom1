# EchoRoom — Security Review

**Date:** 2026-12-29

## Findings & Mitigations
1. **Secrets & Environment Hygiene:**
   - `.env.example` contains only empty optional keys. No secrets, tokens, or certificates are committed.
   - `AGORA_APP_CERTIFICATE` and `GEMINI_API_KEY` are read exclusively server-side (`server.ts`, `src/server/ai.ts`) and never returned to the browser.
   - Added `data/` to `.gitignore` so runtime session state (`data/echoroom.db.json`) is not accidentally committed.
2. **Input Validation (Hardened):**
   - Added Zod validation schemas in `server.ts` for `POST /api/session`, `POST /api/session/:id/utterance`, `POST /api/session/:id/end`, `POST /api/pronunciation/score`, and `POST /api/clubs/:roomId/action` with sensible string length caps and numeric bounds.
   - Invalid payloads return HTTP `400` with structured error details.
3. **Persistence Safety (Hardened):**
   - Upgraded `src/server/store.ts` `save()` to write to a temporary file and atomically rename (`fs.renameSync`) to prevent partial JSON corruption.
4. **Honest Token / Transport Disclosure:**
   - `GET /api/agora/token` uses a placeholder HMAC-SHA256 signature when Agora env vars are set; it now explicitly returns `placeholder: true` and `mode: 'SIM'` until replaced with official `agora-token` (`RtcTokenBuilder`).
5. **Client-Side Safety:**
   - No `dangerouslySetInnerHTML`, `eval`, or `new Function` anywhere in `src/`.
   - All URL parameters (`scenarioId`, `roomId`) are passed through `encodeURIComponent()` on client fetches.
   - No authentication layer is implemented (intentional single-learner hackathon demo); add user auth + per-user data isolation before public multi-user deployment.
