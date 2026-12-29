import { getPool } from '../pool.ts';

/**
 * Parameterized PostgreSQL repository for user-scoped progress & homework.
 * Every query requires the server-validated `userId`.
 */
export async function getPgProgressForUser(userId: string) {
  const pool = getPool();
  const [progressRes, sessionsRes, homeworkRes, badgesRes] = await Promise.all([
    pool.query(
      `SELECT streak_days, total_speaking_minutes, xp, last_practice_date
       FROM learner_progress WHERE user_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT id, scenario_id, scenario_title, mode, started_at, ended_at,
              duration_sec, wpm_avg, filler_count, pause_count, longest_pause_sec, fluency_score, cefr_estimate
       FROM speaking_sessions
       WHERE user_id = $1 AND ended_at IS NOT NULL
       ORDER BY ended_at DESC
       LIMIT 25`,
      [userId],
    ),
    pool.query(
      `SELECT id, session_id, title, type, description, content, completed, completed_at
       FROM learning_homework
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 20`,
      [userId],
    ),
    pool.query(
      `SELECT badge_id, unlocked_at FROM achievements WHERE user_id = $1`,
      [userId],
    ),
  ]);

  return {
    progress: progressRes.rows[0] ?? {
      streak_days: 0,
      total_speaking_minutes: 0,
      xp: 0,
      last_practice_date: null,
    },
    sessions: sessionsRes.rows,
    homeworkDrills: homeworkRes.rows,
    unlockedBadges: badgesRes.rows.map((r) => r.badge_id as string),
  };
}

export async function completePgHomeworkForUser(homeworkId: string, userId: string): Promise<boolean> {
  const res = await getPool().query(
    `UPDATE learning_homework
     SET completed = TRUE, completed_at = NOW()
     WHERE id = $1 AND user_id = $2 AND completed = FALSE`,
    [homeworkId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}
