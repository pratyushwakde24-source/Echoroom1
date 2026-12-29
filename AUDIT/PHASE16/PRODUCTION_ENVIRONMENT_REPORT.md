# EchoRoom — Phase 16 Production Environment Report

Required in Render Environment Dashboard (zero secret values committed):
- `NODE_ENV=production`, `DEMO_MODE=auto`, `REQUIRE_AUTH=true`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `DATABASE_SSL=true`
- `DATABASE_URL` (auto-linked from `echoroom-postgres`)
- `SESSION_SECRET` (`generateValue: true` in `render.yaml`)
- `GEMINI_API_KEY`, `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE` (`sync: false`)
- `ALLOWED_ORIGIN`, `APP_BASE_URL` (exact `https://<app>.onrender.com`)
- Optional email delivery: `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, `EMAIL_FROM`
