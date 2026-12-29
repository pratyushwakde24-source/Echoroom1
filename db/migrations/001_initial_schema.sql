-- EchoRoom Phase 14 — Version-Controlled PostgreSQL Schema Migration (001)
-- Target: Render PostgreSQL (durable multi-user production database)
-- NOTE: Current app still runs on local JSON demo store (`data/echoroom.db.json`)
-- until PostgreSQL driver + authentication/tenant isolation are wired.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'LEARNER' CHECK (role IN ('LEARNER', 'TEACHER', 'ADMIN')),
  current_level VARCHAR(4) NOT NULL DEFAULT 'B1' CHECK (current_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  target_level VARCHAR(4) NOT NULL DEFAULT 'B2' CHECK (target_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  total_speaking_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_speaking_minutes >= 0),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  avatar_color VARCHAR(16) NOT NULL DEFAULT '#FF6B6B',
  unlocked_badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_practice_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(128) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS practice_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scenario_id VARCHAR(80) NOT NULL,
  scenario_title VARCHAR(160) NOT NULL,
  mode VARCHAR(24) NOT NULL DEFAULT 'AI_TUTOR',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  wpm_avg INTEGER NOT NULL DEFAULT 0,
  filler_count INTEGER NOT NULL DEFAULT 0,
  pause_count INTEGER NOT NULL DEFAULT 0,
  longest_pause_sec NUMERIC(6,2) NOT NULL DEFAULT 0,
  fluency_score INTEGER NOT NULL DEFAULT 0 CHECK (fluency_score BETWEEN 0 AND 100),
  cefr_estimate VARCHAR(4) NOT NULL DEFAULT 'B1',
  summary TEXT,
  best_moment TEXT,
  key_fix JSONB,
  timeline_points JSONB NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_started ON practice_sessions(user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS utterances (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  speaker VARCHAR(16) NOT NULL CHECK (speaker IN ('USER', 'AI', 'COACH')),
  speaker_name VARCHAR(80),
  text TEXT NOT NULL,
  start_ms INTEGER NOT NULL DEFAULT 0,
  end_ms INTEGER NOT NULL DEFAULT 0,
  wpm INTEGER NOT NULL DEFAULT 0,
  fillers JSONB NOT NULL DEFAULT '[]'::jsonb,
  sentiment VARCHAR(16) NOT NULL DEFAULT 'NEUTRAL',
  correction JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_utterances_session ON utterances(session_id, start_ms ASC);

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
CREATE INDEX IF NOT EXISTS idx_pronunciation_user_created ON pronunciation_attempts(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS club_rooms (
  id VARCHAR(80) PRIMARY KEY,
  topic VARCHAR(160) NOT NULL,
  subtitle TEXT,
  level_range VARCHAR(24) NOT NULL,
  host_teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'LIVE',
  breakout_active BOOLEAN NOT NULL DEFAULT FALSE,
  lightning_round_active BOOLEAN NOT NULL DEFAULT FALSE,
  active_power_card JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS club_memberships (
  id UUID PRIMARY KEY,
  room_id VARCHAR(80) NOT NULL REFERENCES club_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'TEACHER', 'OBSERVER')),
  speaking_time_sec INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  UNIQUE (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS club_messages (
  id UUID PRIMARY KEY,
  room_id VARCHAR(80) NOT NULL REFERENCES club_rooms(id) ON DELETE CASCADE,
  sender_id VARCHAR(80) NOT NULL,
  sender_name VARCHAR(120) NOT NULL,
  role VARCHAR(16) NOT NULL CHECK (role IN ('USER', 'MEMBER', 'COACH', 'SYSTEM', 'NUDGE')),
  text TEXT NOT NULL,
  target_participant_id VARCHAR(80),
  power_card JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_club_messages_room_created ON club_messages(room_id, created_at DESC);

CREATE TABLE IF NOT EXISTS homework_drills (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES practice_sessions(id) ON DELETE SET NULL,
  title VARCHAR(160) NOT NULL,
  type VARCHAR(24) NOT NULL CHECK (type IN ('SHADOWING', 'MINIMAL_PAIRS', 'RETELL', 'FILLER_FAST')),
  description TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_homework_user_completed ON homework_drills(user_id, completed);

INSERT INTO schema_migrations (version)
VALUES ('001_initial_schema')
ON CONFLICT (version) DO NOTHING;
