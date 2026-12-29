import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { closePool, isPostgresConfigured, withTransaction } from './pool.ts';
import { runMigrations } from './migrations.ts';
import { hashPassword } from '../auth/password.ts';
import type { EchoRoomDatabase } from '../store.ts';

const SOURCE_JSON_PATH = path.resolve(process.cwd(), 'data', 'echoroom.db.json');

/**
 * Deterministic UUID v5-like helper for idempotent re-runs of JSON migration.
 */
function deterministicUuid(seed: string): string {
  const hash = crypto.createHash('sha256').update(`echoroom:${seed}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `a${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

export async function migrateJsonToPostgres(jsonPath = SOURCE_JSON_PATH) {
  if (!isPostgresConfigured()) {
    throw new Error('DATABASE_URL must be set to run migrate-json');
  }
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Source JSON file not found: ${jsonPath}`);
  }

  await runMigrations();
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as EchoRoomDatabase;

  const stats = { inserted: 0, skipped: 0, failed: 0 };
  const demoUserId = deterministicUuid(`demo-user:${raw.user.id}`);
  const randomDemoPassword = crypto.randomBytes(24).toString('base64url');
  const demoPasswordHash = await hashPassword(randomDemoPassword);

  await withTransaction(async (client) => {
    // Isolate legacy Minh demo data into an explicit demo account (never assigned to new real users)
    const userRes = await client.query(
      `INSERT INTO users (id, email, password_hash, role, email_verified, is_demo)
       VALUES ($1, $2, $3, 'LEARNER', TRUE, TRUE)
       ON CONFLICT (id) DO NOTHING`,
      [demoUserId, 'minh-demo@echoroom.local', demoPasswordHash],
    );
    if (userRes.rowCount) stats.inserted += 1;
    else stats.skipped += 1;

    await client.query(
      `INSERT INTO user_profiles (user_id, display_name, avatar_color, current_level, target_level)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO NOTHING`,
      [demoUserId, raw.user.name, raw.user.avatarColor, raw.user.currentLevel, raw.user.targetLevel],
    );

    await client.query(
      `INSERT INTO learner_progress (user_id, streak_days, total_speaking_minutes, xp, last_practice_date)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO NOTHING`,
      [demoUserId, raw.user.streakDays, raw.user.totalSpeakingMinutes, raw.user.xp, raw.user.lastPracticeDate],
    );

    for (const s of raw.sessions ?? []) {
      const sid = deterministicUuid(`session:${s.id}`);
      const res = await client.query(
        `INSERT INTO speaking_sessions
          (id, user_id, scenario_id, scenario_title, mode, started_at, ended_at, duration_sec, wpm_avg, filler_count, pause_count, longest_pause_sec, fluency_score, cefr_estimate, timeline_points)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO NOTHING`,
        [
          sid,
          demoUserId,
          s.scenarioId,
          s.scenarioTitle,
          s.mode,
          s.startedAt,
          s.endedAt ?? null,
          s.durationSec,
          s.wpmAvg,
          s.fillerCount,
          s.pauseCount,
          s.longestPauseSec,
          s.fluencyScore,
          s.cefrEstimate,
          JSON.stringify(s.timelinePoints ?? []),
        ],
      );
      if (res.rowCount) {
        stats.inserted += 1;
        if (s.summary) {
          await client.query(
            `INSERT INTO speaking_feedback (id, session_id, user_id, source, summary, best_moment, key_fix)
             VALUES ($1,$2,$3,'scripted',$4,$5,$6)
             ON CONFLICT (id) DO NOTHING`,
            [deterministicUuid(`feedback:${s.id}`), sid, demoUserId, s.summary, s.bestMoment ?? null, JSON.stringify(s.keyFix ?? null)],
          );
        }
      } else {
        stats.skipped += 1;
      }
    }

    for (const c of raw.clubRooms ?? []) {
      const res = await client.query(
        `INSERT INTO speaking_clubs (id, topic, subtitle, level_range, status, max_participants)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO NOTHING`,
        [c.id, c.topic, c.subtitle, c.levelRange, c.status, c.maxParticipants],
      );
      if (res.rowCount) stats.inserted += 1;
      else stats.skipped += 1;
    }

    for (const badge of raw.user.unlockedBadges ?? []) {
      await client.query(
        `INSERT INTO achievements (id, user_id, badge_id)
         VALUES ($1,$2,$3)
         ON CONFLICT (user_id, badge_id) DO NOTHING`,
        [deterministicUuid(`badge:${raw.user.id}:${badge}`), demoUserId, badge],
      );
    }
  });

  // Never delete source JSON file
  return stats;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  migrateJsonToPostgres()
    .then((stats) => {
      console.log(JSON.stringify({ event: 'migration_complete', ...stats }));
      return closePool();
    })
    .catch(async (err) => {
      console.error(JSON.stringify({ event: 'migration_failed', error: err.message }));
      await closePool();
      process.exit(1);
    });
}
