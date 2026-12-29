# EchoRoom — Database Configuration Report

- PostgreSQL driver: `pg` + connection pool (`src/server/db/pool.ts`).
- Auto-migrations: enabled on startup in `server.ts` whenever `DATABASE_URL` is set (`001_initial_schema.sql` → `002_phase15_full_schema.sql` with `ALTER TABLE users ADD COLUMN IF NOT EXISTS` upgrade guards).
- Fails safely in production if migrations fail (`process.exit(1)` — never silently switches to ephemeral JSON).
- Render Free Postgres expires after 30 days; upgrade to Starter only if keeping EchoRoom live long-term.
