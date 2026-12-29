import { describe, expect, it } from 'vitest';
import { analyzeSpeechTranscript, buildLearnerProfile } from '../src/lib/intelligence/analyzer.ts';
import { estimateCefrFromSessions } from '../src/lib/intelligence/cefr.ts';
import { generateAdaptiveExercises } from '../src/lib/intelligence/exercises.ts';
import type { PracticeSession } from '../src/types/echoroom.ts';

function session(overrides: Partial<PracticeSession>): PracticeSession {
  return {
    id: `p20-${Math.random().toString(36).slice(2, 7)}`,
    userId: 'u-p20',
    mode: 'AI_TUTOR',
    scenarioId: 'job-interview',
    scenarioTitle: 'Job Interview',
    startedAt: '2026-12-20T10:00:00.000Z',
    durationSec: 180,
    wpmAvg: 124,
    fillerCount: 0,
    pauseCount: 1,
    longestPauseSec: 1.2,
    fluencyScore: 78,
    cefrEstimate: 'C1',
    ...overrides,
  };
}

describe('Phase 20 — End-to-End Speaking Intelligence & Adaptive Coach Pipeline', () => {
  it('routes a fast-speaking learner (>150 WPM) to Controlled Pacing & Pause Sprint', () => {
    const profile = buildLearnerProfile([
      session({ startedAt: '2026-12-21T10:00:00.000Z', wpmAvg: 182 }),
      session({ startedAt: '2026-12-20T10:00:00.000Z', wpmAvg: 188 }),
    ]);
    const ex = generateAdaptiveExercises(profile);
    expect(ex.some((e) => e.id === 'ex-pace-slowdown')).toBe(true);
    expect(ex.length).toBeLessThanOrEqual(3);
  });

  it('routes a slow-speaking learner (<100 WPM) to Rhythm & Flow Builder', () => {
    const profile = buildLearnerProfile([
      session({ startedAt: '2026-12-21T10:00:00.000Z', wpmAvg: 78 }),
      session({ startedAt: '2026-12-20T10:00:00.000Z', wpmAvg: 82 }),
    ]);
    const ex = generateAdaptiveExercises(profile);
    expect(ex.some((e) => e.id === 'ex-pace-flow')).toBe(true);
    expect(ex.length).toBeLessThanOrEqual(3);
  });

  it('caps adaptive recommendations at 3 distinct items with valid reasons', () => {
    const profile = buildLearnerProfile([
      session({
        startedAt: '2026-12-21T10:00:00.000Z',
        wpmAvg: 82,
        fillerCount: 5,
        keyFix: { userSaid: 'I am agree', betterSay: 'I agree', why: 'agree is a verb' },
      }),
      session({
        startedAt: '2026-12-20T10:00:00.000Z',
        wpmAvg: 84,
        fillerCount: 4,
        keyFix: { userSaid: 'I am agree', betterSay: 'I agree', why: 'agree is a verb' },
      }),
    ]);
    const ex = generateAdaptiveExercises(profile);
    expect(ex.length).toBe(3);
    expect(new Set(ex.map((e) => e.id)).size).toBe(3);
    for (const item of ex) {
      expect(item.reason.length).toBeGreaterThan(8);
    }
  });

  it('completes full transcript -> analyzer -> profile -> CEFR -> exercises pipeline cleanly', () => {
    const transcript =
      'Because we refactored the dashboard state machine, users no longer saw infinite loading states. However, we also need to discuss about pacing during live interviews.';
    const analysis = analyzeSpeechTranscript(transcript, 25);
    expect(analysis.connectorCount).toBeGreaterThanOrEqual(2);
    expect(analysis.grammarFlags.some((g) => g.patternId === 'discuss_about')).toBe(true);

    const sessions = [
      session({ startedAt: '2026-12-22T10:00:00.000Z', fluencyScore: 81, wpmAvg: 128, fillerCount: 1 }),
      session({ startedAt: '2026-12-20T10:00:00.000Z', fluencyScore: 73, wpmAvg: 118, fillerCount: 2 }),
      session({ startedAt: '2026-12-18T10:00:00.000Z', fluencyScore: 69, wpmAvg: 110, fillerCount: 3 }),
    ];
    const cefr = estimateCefrFromSessions(sessions);
    const profile = buildLearnerProfile(sessions, [], cefr.estimatedLevel);
    const exercises = generateAdaptiveExercises(profile);

    expect(cefr.confidence).toBe('medium');
    expect(Number.isFinite(cefr.overallScore)).toBe(true);
    expect(profile.fluencyTrend).toBe('improving');
    expect(profile.hasSufficientHistory).toBe(true);
    expect(exercises.length).toBeGreaterThanOrEqual(2);
  });
});
