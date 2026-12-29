# EchoRoom — Render Preparation Checklist (NO DEPLOYMENT PERFORMED)

1. [ ] Create Render PostgreSQL (`echoroom-postgres`) from `render.yaml`.
2. [ ] Confirm `DATABASE_URL` is linked via `fromDatabase: connectionString` and `DATABASE_SSL="true"`.
3. [ ] Add secrets in Render dashboard (never commit): `GEMINI_API_KEY`, `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`, `SESSION_SECRET`, optional `EMAIL_PROVIDER=resend` + `EMAIL_API_KEY` + `EMAIL_FROM`.
4. [ ] Set `ALLOWED_ORIGIN` and `APP_BASE_URL` to your exact `https://<app>.onrender.com` URL.
5. [ ] Run `runMigrations()` against Render Postgres to apply `001` & `002` schemas.
6. [ ] Optionally run `npx tsx src/server/db/migrate-json.ts` to seed isolated `minh-demo@echoroom.local`.
7. [ ] Verify `GET /api/health` (`200 ok`) and `GET /api/ready` (`200 ready`, `deploymentTier: "production_db_ready"`, `durable: true`).
8. [ ] Verify 2-device human Agora mic-to-mic audio over Render HTTPS.
