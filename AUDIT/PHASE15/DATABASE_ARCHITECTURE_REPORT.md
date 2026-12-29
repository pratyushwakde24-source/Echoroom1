# EchoRoom — Phase 15 Database Architecture Report

- **Normalized 16-table PostgreSQL schema:** [`db/migrations/002_phase15_full_schema.sql`](file:///c:/Users/DELL/echoroom/db/migrations/002_phase15_full_schema.sql)
- Tables: `users`, `user_profiles`, `user_sessions`, `auth_tokens`, `learner_progress`, `speaking_sessions`, `speaking_feedback`, `pronunciation_attempts`, `vocabulary_items`, `learning_homework`, `achievements`, `speaking_clubs`, `club_memberships`, `club_sessions`, `teacher_student_relationships`, `notifications`, `audit_logs`, plus `schema_migrations`.
- All tables enforce UUID/PK keys, FKs with safe cascade/null rules, `CHECK` constraints, unique constraints, timestamps, and query indexes.
