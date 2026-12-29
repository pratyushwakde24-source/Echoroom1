import crypto from 'crypto';
import { getPool, withTransaction } from '../pool.ts';

export interface PgSpeakingSession {
  id: string;
  userId: string;
  scenarioId: string;
  scenarioTitle: string;
  mode: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  wpmAvg: number;
  fillerCount: number;
  pauseCount: number;
  fluencyScore: number;
  cefrEstimate: string;
}

/**
 * Parameterized PostgreSQL repository for speaking sessions.
 * Every query scopes strictly by authenticated `userId` to prevent cross-tenant access.
 */
export async function createPgSession(params: {
  userId: string;
  scenarioId: string;
  scenarioTitle: string;
  mode?: string;
}): Promise<PgSpeakingSession> {
  const id = crypto.randomUUID();
  const res = await getPool().query(
    `INSERT INTO speaking_sessions (id, user_id, scenario_id, scenario_title, mode)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, scenario_id, scenario_title, mode, started_at, ended_at,
               duration_sec, wpm_avg, filler_count, pause_count, fluency_score, cefr_estimate`,
    [id, params.userId, params.scenarioId, params.scenarioTitle, params.mode ?? 'AI_TUTOR'],
  );
  const r = res.rows[0];
  return {
    id: r.id,
    userId: r.user_id,
    scenarioId: r.scenario_id,
    scenarioTitle: r.scenario_title,
    mode: r.mode,
    startedAt: new Date(r.started_at).toISOString(),
    endedAt: r.ended_at ? new Date(r.ended_at).toISOString() : null,
    durationSec: r.duration_sec,
    wpmAvg: r.wpm_avg,
    fillerCount: r.filler_count,
    pauseCount: r.pause_count,
    fluencyScore: r.fluency_score,
    cefrEstimate: r.cefr_estimate,
  };
}

export async function getPgSessionForUser(sessionId: string, userId: string): Promise<PgSpeakingSession | null> {
  const res = await getPool().query(
    `SELECT id, user_id, scenario_id, scenario_title, mode, started_at, ended_at,
            duration_sec, wpm_avg, filler_count, pause_count, fluency_score, cefr_estimate
     FROM speaking_sessions
     WHERE id = $1 AND user_id = $2`,
    [sessionId, userId],
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    scenarioId: r.scenario_id,
    scenarioTitle: r.scenario_title,
    mode: r.mode,
    startedAt: new Date(r.started_at).toISOString(),
    endedAt: r.ended_at ? new Date(r.ended_at).toISOString() : null,
    durationSec: r.duration_sec,
    wpmAvg: r.wpm_avg,
    fillerCount: r.filler_count,
    pauseCount: r.pause_count,
    fluencyScore: r.fluency_score,
    cefrEstimate: r.cefr_estimate,
  };
}

export async function endPgSessionForUser(params: {
  sessionId: string;
  userId: string;
  durationSec: number;
  wpmAvg: number;
  fillerCount: number;
  pauseCount: number;
  longestPauseSec: number;
  fluencyScore: number;
  cefrEstimate: string;
  summary: string;
  source: 'gemini' | 'scripted';
}): Promise<boolean> {
  return withTransaction(async (client) => {
    const upd = await client.query(
      `UPDATE speaking_sessions
       SET ended_at = NOW(), duration_sec = $3, wpm_avg = $4, filler_count = $5,
           pause_count = $6, longest_pause_sec = $7, fluency_score = $8, cefr_estimate = $9
       WHERE id = $1 AND user_id = $2`,
      [
        params.sessionId,
        params.userId,
        params.durationSec,
        params.wpmAvg,
        params.fillerCount,
        params.pauseCount,
        params.longestPauseSec,
        params.fluencyScore,
        params.cefrEstimate,
      ],
    );
    if (!upd.rowCount) return false;
    await client.query(
      `INSERT INTO speaking_feedback (id, session_id, user_id, source, summary)
       VALUES ($1, $2, $3, $4, $5)`,
      [crypto.randomUUID(), params.sessionId, params.userId, params.source, params.summary],
    );
    const addedMins = Math.max(1, Math.round(params.durationSec / 60));
    await client.query(
      `UPDATE learner_progress
       SET total_speaking_minutes = total_speaking_minutes + $2,
           xp = xp + $3,
           last_practice_date = CURRENT_DATE,
           updated_at = NOW()
       WHERE user_id = $1`,
      [params.userId, addedMins, addedMins * 50 + 40],
    );
    return true;
  });
}
