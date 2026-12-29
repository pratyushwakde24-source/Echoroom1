import { describe, expect, it } from 'vitest';
import { analyzeSpeechTranscript, buildLearnerProfile } from '../src/lib/intelligence/analyzer.ts';
import { estimateCefrFromSessions } from '../src/lib/intelligence/cefr.ts';
import { generateAdaptiveExercises } from '../src/lib/intelligence/exercises.ts';
import type { PracticeSession } from '../src/types/echoroom.ts';

function makeSession(overrides: Partial<PracticeSession> = {}): PracticeSession {
  return {
    id: `s-${Math.random().toString(36).slice(2, 7)}`,
    userId: 'u-1',
    mode: 'AI_TUTOR',
    scenarioId: 'job-interview',
    scenarioTitle: 'Job Interview',
    startedAt: new Date().toISOString(),
    durationSec: 120,
    wpmAvg: 124,
    fillerCount: 1,
    pauseCount: 1,
    longestPauseSec: 1.5,
    fluencyScore: 76,
    cefrEstimate: 'B2',
    ...overrides,
  };
}

describe('Phase 19 — AI Speaking Intelligence & Personalized Fluency Coach', () => {
  it('analyzes grammar risks, repeated words, connectors and distinguishes measured vs estimated', () => {
    const res = analyzeSpeechTranscript(
      'I am agree with this decision because the project project project needs much more better structure. However, let us discuss about the timeline first.',
      45,
    );
    expect(res.wordCount).toBeGreaterThan(15);
    expect(res.connectorCount).toBeGreaterThanOrEqual(2);
    expect(res.grammarFlags.map((g) => g.patternId)).toEqual(
      expect.arrayContaining(['be_agree', 'more_better', 'discuss_about']),
    );
    expect(res.repeatedContentWords.some((r) => r.word === 'project' && r.count === 3)).toBe(true);
    expect(res.dataOrigin.measured).toContain('wordCount');
    expect(res.dataOrigin.estimated).toContain('complexityScore');
  });

  it('handles new learners with zero sessions honestly without inventing history', () => {
    const profile = buildLearnerProfile([], []);
    expect(profile.sessionCount).toBe(0);
    expect(profile.hasSufficientHistory).toBe(false);
    expect(profile.fluencyTrend).toBe('insufficient_data');
    expect(profile.fluencyDeltaVsPrevious).toBeNull();
    expect(profile.recurringFixes).toHaveLength(0);

    const cefr = estimateCefrFromSessions([]);
    expect(cefr.confidence).toBe('low');
    expect(cefr.disclaimer).toMatch(/not an official CEFR certification/i);

    const ex = generateAdaptiveExercises(profile);
    expect(ex.length).toBeGreaterThanOrEqual(2);
    expect(ex[0].title).toMatch(/Baseline/i);
  });

  it('detects improving fluency trend, recurring fixes and generates targeted exercises', () => {
    const sessions: PracticeSession[] = [
      makeSession({ startedAt: '2026-12-20T10:00:00.000Z', fluencyScore: 80, fillerCount: 3, keyFix: { userSaid: 'I am agree', betterSay: 'I agree', why: 'agree is a verb' } }),
      makeSession({ startedAt: '2026-12-18T10:00:00.000Z', fluencyScore: 78, fillerCount: 2, keyFix: { userSaid: 'I am agree', betterSay: 'I agree', why: 'agree is a verb' } }),
      makeSession({ startedAt: '2026-12-12T10:00:00.000Z', fluencyScore: 68, fillerCount: 4, scenarioId: 'coffee-shop', scenarioTitle: 'Coffee Shop' }),
      makeSession({ startedAt: '2026-12-10T10:00:00.000Z', fluencyScore: 66, fillerCount: 4, scenarioId: 'coffee-shop', scenarioTitle: 'Coffee Shop' }),
    ];

    const profile = buildLearnerProfile(sessions, []);
    expect(profile.fluencyTrend).toBe('improving');
    expect(profile.fluencyDeltaVsPrevious).toBeGreaterThanOrEqual(10);
    expect(profile.recurringFixes[0]).toMatchObject({ phrase: 'I am agree', betterSay: 'I agree', count: 2 });
    expect(profile.strongestScenario).toBe('Job Interview');
    expect(profile.weakestScenario).toBe('Coffee Shop');

    const exercises = generateAdaptiveExercises(profile);
    expect(exercises.some((e) => e.id === 'ex-grammar-fix')).toBe(true);
    expect(exercises.some((e) => e.id === 'ex-filler-fast')).toBe(true);
  });

  it('scores CEFR confidence by sample size and does not reward excessively fast speech', () => {
    const normalPace = estimateCefrFromSessions([
      makeSession({ wpmAvg: 125 }),
      makeSession({ wpmAvg: 128 }),
      makeSession({ wpmAvg: 122 }),
      makeSession({ wpmAvg: 130 }),
      makeSession({ wpmAvg: 126 }),
    ]);
    const tooFast = estimateCefrFromSessions([
      makeSession({ wpmAvg: 210 }),
      makeSession({ wpmAvg: 210 }),
    ]);
    expect(normalPace.confidence).toBe('high');
    expect(tooFast.confidence).toBe('medium');
    expect(normalPace.dimensions.paceControl).toBeGreaterThan(tooFast.dimensions.paceControl);
  });
});
