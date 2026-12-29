# EchoRoom — Phase 13 Security Audit

## Hardened Controls Implemented
- **Secret isolation:** `GEMINI_API_KEY` and `AGORA_APP_CERTIFICATE` are read exclusively server-side (`src/server/ai.ts`, `server.ts`). Verified **`0`** occurrences in `dist\assets\*.js`.
- **Git hygiene:** `.env`, `.env.*` (except `.env.example`), and `data/` are ignored by `.gitignore`.
- **Security headers (`server.ts`):** Added `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: SAMEORIGIN` (verified in Vitest).
- **Rate limiting (`server.ts`):** Added sliding-window in-memory rate limiters on `POST /api/tutor/turn` (`40/min` per IP) and `GET /api/agora/token` (`60/min` per IP).
- **CORS (`server.ts`):** Optional explicit `ALLOWED_ORIGIN` env var for split hosting; safe same-origin default when unset.
- **Request validation:** Zod schemas guard session creation, utterance logging, session end, pronunciation scoring, and club actions.
- **Health endpoint:** `GET /api/health` exposes only non-sensitive uptime/mode booleans.
- **Token scoping:** Agora tokens generated via official `RtcTokenBuilder.buildTokenWithUid` with `3600s` TTL and `PUBLISHER` / `SUBSCRIBER` role scoping.

## Remaining Security Limitations (Before Public Multi-User Launch)
1. **No authentication/authorization layer:** Single demo learner (`Minh`); all endpoints are currently public on localhost.
2. **In-memory rate limiter:** Resets on server restart; move to Redis/Upstash for multi-instance production scaling.
3. **No CSP header yet:** Add a tailored `Content-Security-Policy` covering Google Fonts and Agora `*.sd-rtn.com` / `*.agora.io` WebSocket/media domains before public launch.
