# EchoRoom — Render Configuration Report

- Blueprint: [`render.yaml`](file:///c:/Users/DELL/echoroom/render.yaml)
- Service: `echoroom` (`runtime: node`, `region: singapore`, `plan: free`)
- Database: `echoroom-postgres` (`region: singapore`, `plan: free`)
- Build: `npm install && npm run build` | Start: `npm start` | Health: `/api/health`
- Env vars set automatically: `NODE_ENV=production`, `DEMO_MODE=auto`, `REQUIRE_AUTH=true`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `DATABASE_SSL=true`, `SESSION_SECRET` (`generateValue: true`), `DATABASE_URL` (from database).
- Manual secrets to paste in Render UI: `GEMINI_API_KEY`, `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`, `ALLOWED_ORIGIN`, `APP_BASE_URL`.
