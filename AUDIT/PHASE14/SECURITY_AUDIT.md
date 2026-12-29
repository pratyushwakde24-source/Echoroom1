# EchoRoom — Phase 14 Security Audit

## Verified Controls
- **Dependency audit (`npm audit --omit=dev`):** **`0` vulnerabilities** (`info:0, low:0, moderate:0, high:0, critical:0`).
- **Bundle secret scan (`dist\assets\*.js`):** **`0` matches** for `GEMINI_API_KEY` or `AGORA_APP_CERTIFICATE`.
- **Git exclusion:** `.env`, `.env.*` (except `.env.example`), and `data/` excluded.
- **Security headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`.
- **Request IDs & safe error handling:** `X-Request-Id` (`crypto.randomUUID()`) attached to every response; global error handler returns `{ error: "Internal server error", requestId }` with **no stack traces**.
- **Structured logging:** Logs only `{ level, reqId, method, path, status, durationMs }` — never logs headers, bodies, query tokens, or credentials.
- **Strict CORS (`ALLOWED_ORIGIN`):** Exact origin match only with `Vary: Origin`; `403` on disallowed `OPTIONS` preflight.
- **Rate limiting:** In-memory sliding window on `POST /api/tutor/turn` (`40/min`) and `GET /api/agora/token` (`60/min`).
- **Zod input validation:** Active on session, utterance, session-end, pronunciation, and club action endpoints.

## Remaining Security Blockers for Public Multi-User Launch
1. **No authentication / authorization** (`auth.implemented: false` in `/api/ready`).
2. **No tenant isolation** (single demo learner `Minh`).
3. **In-memory rate limiter** (resets on restart; single instance only).
4. **No CSP header** tuned for Agora `*.sd-rtn.com` / Google Fonts yet.
