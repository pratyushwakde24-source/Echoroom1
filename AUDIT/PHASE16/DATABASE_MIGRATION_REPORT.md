# EchoRoom — Phase 16 Database Migration Report

- **Pre-deployment bug caught & fixed:** `001_initial_schema.sql` created a minimal `users` table without `password_hash`, `email_verified`, `is_demo`, or `status`, which would have caused `002_phase15_full_schema.sql`'s `CREATE TABLE IF NOT EXISTS users` to no-op.
- **Fix applied:** Added `ALTER TABLE users ADD COLUMN IF NOT EXISTS ...` safety upgrades to [`002_phase15_full_schema.sql`](file:///c:/Users/DELL/echoroom/db/migrations/002_phase15_full_schema.sql).
- **Live execution status:** **NOT EXECUTED** (awaiting provisioned Render PostgreSQL `DATABASE_URL`).
