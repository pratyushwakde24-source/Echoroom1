-- EchoRoom Hotfix Migration 003
-- Legacy 001_initial_schema.sql created `users.name` as NOT NULL, whereas Phase 15
-- stores display names in `user_profiles.display_name`. Make `users.name` nullable
-- safely so registration against PostgreSQL succeeds without error.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'name' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE users ALTER COLUMN name DROP NOT NULL;
  END IF;
END $$;

INSERT INTO schema_migrations (version)
VALUES ('003_fix_users_name_nullable')
ON CONFLICT (version) DO NOTHING;
