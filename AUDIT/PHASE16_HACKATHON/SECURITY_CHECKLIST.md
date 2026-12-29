# EchoRoom — Hackathon Security Checklist

- [x] `.env` ignored by Git
- [x] `data/echoroom.db.json` ignored by Git
- [x] Zero secrets in `render.yaml`
- [x] `npm audit --omit=dev`: `0` vulnerabilities
- [x] Frontend bundle scan: `0` matches for `GEMINI_API_KEY`, `AGORA_APP_CERTIFICATE`, `DATABASE_URL`, `SESSION_SECRET`, `EMAIL_API_KEY`
- [x] `scrypt` password hashing, SHA-256 opaque sessions, `HttpOnly`/`SameSite=Lax`/`Secure` (prod) cookies, CSRF guard, RBAC, tenant isolation tests passing (`22/22`)
