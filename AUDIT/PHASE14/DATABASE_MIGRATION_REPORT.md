# EchoRoom — Phase 14 Database Migration Report

- **Current Runtime Store:** Atomic local JSON store (`data/echoroom.db.json` via `src/server/store.ts`).
- **Local DB Tools Check:** `psql` and `docker` are not installed on this Windows host; no `DATABASE_URL` is configured.
- **Version-Controlled Migration Created:** [`db/migrations/001_initial_schema.sql`](file:///c:/Users/DELL/echoroom/db/migrations/001_initial_schema.sql)
  - Tables: `schema_migrations`, `users`, `auth_sessions`, `practice_sessions`, `utterances`, `pronunciation_attempts`, `club_rooms`, `club_memberships`, `club_messages`, `homework_drills`.
  - Foreign keys with `ON DELETE CASCADE` / `SET NULL`, `CHECK` constraints, unique constraints, and performance indexes.
- **Restart Persistence Test (Actual Local JSON Store):**
  - Created session `sess-1798526766746-856` via `POST /api/session`, logged utterance, ended session (`7 → 8` sessions).
  - Killed production server daemon (`node dist/server.mjs`) and restarted cleanly.
  - Verified `GET /api/progress` still returned **`8` sessions** and **`sess-1798526766746-856`** intact!
- **Honest Readiness Disclosure:** `GET /api/ready` explicitly reports `"deploymentTier": "demo_only"`, `"mode": "local_json_ephemeral"`, `"durable": false`. Render's ordinary filesystem is ephemeral across redeploys, so switching to Render PostgreSQL + wiring the `pg` / Prisma adapter is **required** before multi-user production launch.
