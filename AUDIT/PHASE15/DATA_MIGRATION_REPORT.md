# EchoRoom — Phase 15 Data Migration Report

- Implemented idempotent CLI migrator: [`src/server/db/migrate-json.ts`](file:///c:/Users/DELL/echoroom/src/server/db/migrate-json.ts).
- Deterministic UUID mapping + `ON CONFLICT DO NOTHING` guarantees safe repeatable runs without duplicate imports.
- **Data isolation:** Legacy `Minh` demo data is migrated strictly into `minh-demo@echoroom.local` (`is_demo = TRUE`) with a random unguessable password — never assigned to newly registered real users.
- Source `data/echoroom.db.json` is **never deleted**.
- **Execution status:** Not executed live yet (awaiting external `DATABASE_URL` PostgreSQL instance).
