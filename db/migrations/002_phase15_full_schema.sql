-- EchoRoom Phase 15 — Complete Production Multi-Tenant PostgreSQL Schema
-- Covers all 16 core tables + auth verification/reset tokens + schema_migrations.
-- Safe, additive migration (IF NOT EXISTS) — never drops existing data.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(80) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. users (authentication identity & role)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'LEARNER' CHECK (role IN ('LEARNER', 'TEACHER', 'ADMIN')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'DELETED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Safety upgrades if migrating from legacy 001_initial_schema.sql
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

-- 2. user_profiles (public/display profile fields separated from auth)
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name VARCHAR(120) NOT NULL,
  avatar_color VARCHAR(16) NOT NULL DEFAULT '#FF6B6B',
  bio TEXT,
  city VARCHAR(120),
  native_language VARCHAR(40) NOT NULL DEFAULT 'vi',
  current_level VARCHAR(4) NOT NULL DEFAULT 'B1' CHECK (current_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  target_level VARCHAR(4) NOT NULL DEFAULT 'B2' CHECK (target_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. user_sessions (opaque server-side session hashes)
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(128) UNIQUE NOT NULL,
  user_agent VARCHAR(255),
  ip_address VARCHAR(64),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);

-- Verification & password reset single-use hashed tokens
CREATE TABLE IF NOT EXISTS auth_tokens (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose VARCHAR(24) NOT NULL CHECK (purpose IN ('EMAIL_VERIFY', 'PASSWORD_RESET')),
  token_hash VARCHAR(128) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose ON auth_tokens(user_id, purpose);

-- 4. learner_progress (authoritative server-computed XP, streak, minutes)
CREATE TABLE IF NOT EXISTS learner_progress (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  total_speaking_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_speaking_minutes >= 0),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  last_practice_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. speaking_sessions
CREATE TABLE IF NOT EXISTS speaking_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scenario_id VARCHAR(80) NOT NULL,
  scenario_title VARCHAR(160) NOT NULL,
  mode VARCHAR(24) NOT NULL DEFAULT 'AI_TUTOR',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  wpm_avg INTEGER NOT NULL DEFAULT 0 CHECK (wpm_avg >= 0),
  filler_count INTEGER NOT NULL DEFAULT 0 CHECK (filler_count >= 0),
  pause_count INTEGER NOT NULL DEFAULT 0 CHECK (pause_count >= 0),
  longest_pause_sec NUMERIC(6,2) NOT NULL DEFAULT 0,
  fluency_score INTEGER NOT NULL DEFAULT 0 CHECK (fluency_score BETWEEN 0 AND 100),
  cefr_estimate VARCHAR(4) NOT NULL DEFAULT 'B1',
  timeline_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_speaking_sessions_user_started ON speaking_sessions(user_id, started_at DESC);

-- 6. speaking_feedback
CREATE TABLE IF NOT EXISTS speaking_feedback (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES speaking_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source VARCHAR(20) NOT NULL DEFAULT 'scripted' CHECK (source IN ('gemini', 'scripted')),
  summary TEXT NOT NULL,
  best_moment TEXT,
  key_fix JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_speaking_feedback_user ON speaking_feedback(user_id);

-- 7. pronunciation_attempts
CREATE TABLE IF NOT EXISTS pronunciation_attempts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id VARCHAR(64) NOT NULL,
  target_sentence TEXT NOT NULL,
  recognized_text TEXT NOT NULL,
  scoring_method VARCHAR(40) NOT NULL DEFAULT 'transcript_heuristic',
  overall_score INTEGER NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  phoneme_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  worst_phonemes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pron_attempts_user_created ON pronunciation_attempts(user_id, created_at DESC);

-- 8. vocabulary_items
CREATE TABLE IF NOT EXISTS vocabulary_items (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  phrase VARCHAR(160) NOT NULL,
  translation VARCHAR(200),
  example TEXT,
  source_session_id UUID REFERENCES speaking_sessions(id) ON DELETE SET NULL,
  mastery_level INTEGER NOT NULL DEFAULT 1 CHECK (mastery_level BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, phrase)
);

-- 9. learning_homework
CREATE TABLE IF NOT EXISTS learning_homework (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES speaking_sessions(id) ON DELETE SET NULL,
  title VARCHAR(160) NOT NULL,
  type VARCHAR(24) NOT NULL CHECK (type IN ('SHADOWING', 'MINIMAL_PAIRS', 'RETELL', 'FILLER_FAST')),
  description TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_learning_homework_user_completed ON learning_homework(user_id, completed);

-- 10. achievements
CREATE TABLE IF NOT EXISTS achievements (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id VARCHAR(64) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, badge_id)
);

-- 11. speaking_clubs
CREATE TABLE IF NOT EXISTS speaking_clubs (
  id VARCHAR(80) PRIMARY KEY,
  topic VARCHAR(160) NOT NULL,
  subtitle TEXT,
  level_range VARCHAR(24) NOT NULL,
  host_teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(16) NOT NULL DEFAULT 'LIVE',
  max_participants INTEGER NOT NULL DEFAULT 12,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. club_memberships
CREATE TABLE IF NOT EXISTS club_memberships (
  id UUID PRIMARY KEY,
  club_id VARCHAR(80) NOT NULL REFERENCES speaking_clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('MEMBER', 'TEACHER', 'OBSERVER')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  UNIQUE (club_id, user_id)
);

-- 13. club_sessions
CREATE TABLE IF NOT EXISTS club_sessions (
  id UUID PRIMARY KEY,
  club_id VARCHAR(80) NOT NULL REFERENCES speaking_clubs(id) ON DELETE CASCADE,
  agora_channel VARCHAR(120) NOT NULL,
  started_by UUID REFERENCES users(id) ON DELETE SET NULL,
  breakout_active BOOLEAN NOT NULL DEFAULT FALSE,
  lightning_round_active BOOLEAN NOT NULL DEFAULT FALSE,
  active_power_card JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- 14. teacher_student_relationships
CREATE TABLE IF NOT EXISTS teacher_student_relationships (
  id UUID PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PENDING', 'REMOVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (teacher_id, student_id),
  CHECK (teacher_id <> student_id)
);
CREATE INDEX IF NOT EXISTS idx_ts_rel_teacher ON teacher_student_relationships(teacher_id);
CREATE INDEX IF NOT EXISTS idx_ts_rel_student ON teacher_student_relationships(student_id);

-- 15. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, read_at);

-- 16. audit_logs (security & administrative trail)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  resource_type VARCHAR(64) NOT NULL,
  resource_id VARCHAR(128),
  ip_address VARCHAR(64),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created ON audit_logs(actor_user_id, created_at DESC);

INSERT INTO schema_migrations (version)
VALUES ('002_phase15_full_schema')
ON CONFLICT (version) DO NOTHING;
