import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeSpeechTranscript, buildLearnerProfile } from '../src/lib/intelligence/analyzer.ts';
import { estimateCefrFromSessions } from '../src/lib/intelligence/cefr.ts';
import { generateAdaptiveExercises } from '../src/lib/intelligence/exercises.ts';
import type { PracticeSession } from '../src/types/echoroom.ts';

const VALID_ROUTE_PREFIXES = ['/practice', '/lab', '/clubs', '/progress'];

describe('Phase 19.1 — Real-data integration, NaN safety & chronological accuracy', () => {
  it('selects longest_pause_sec in PostgreSQL progress repository query', () => {
    const repo = readFileSync(
      resolve(import.meta.dirname, '../src/server/db/repositories/progress.repository.ts'),
      'utf8',
    );
    expect(repo).toContain('longest_pause_sec');
  });

  it('never produces NaN even when DB rows omit longestPauseSec or contain undefined numerics', () => {
    const partialSessions = [
      {
        id: 'pg-1',
        userId: 'u-1',
        mode: 'AI_TUTOR',
        scenarioId: 'job-interview',
        scenarioTitle: 'Job Interview',
        startedAt: '2026-12-29T10:00:00.000Z',
        endedAt: '2026-12-29T10:05:00.000Z',
        durationSec: 300,
        wpmAvg: 120,
        fillerCount: 1,
        pauseCount: 1,
        longestPauseSec: undefined as unknown as number,
        fluencyScore: 76,
        cefrEstimate: 'B2',
      },
      {
        id: 'pg-2',
        userId: 'u-1',
        mode: 'AI_TUTOR',
        scenarioId: 'coffee-shop',
        scenarioTitle: 'Coffee Shop',
        startedAt: '2026-12-28T10:00:00.000Z',
        endedAt: '2026-12-28T10:04:00.000Z',
        durationSec: 240,
        wpmAvg: 112,
        fillerCount: 2,
        pauseCount: 2,
        longestPauseSec: Number.NaN,
        fluencyScore: 68,
        cefrEstimate: 'B1',
      },
    ] as PracticeSession[];

    const cefr = estimateCefrFromSessions(partialSessions);
    expect(Number.isFinite(cefr.dimensions.pauseControl)).toBe(true);
    expect(Number.isFinite(cefr.overallScore)).toBe(true);
    expect(cefr.overallScore).toBeGreaterThan(0);

    const profile = buildLearnerProfile(partialSessions, []);
    expect(Number.isFinite(profile.avgFluency)).toBe(true);
    expect(Number.isFinite(profile.avgWpm)).toBe(true);
    expect(Number.isFinite(profile.avgFillers)).toBe(true);
    expect(profile.fluencyTrend).toBe('improving');
  });

  it('sorts unsorted session arrays chronologically before computing trends', () => {
    const older: PracticeSession = {
      id: 'old',
      userId: 'u-1',
      mode: 'AI_TUTOR',
      scenarioId: 'job-interview',
      scenarioTitle: 'Job Interview',
      startedAt: '2026-12-01T10:00:00.000Z',
      endedAt: '2026-12-01T10:04:00.000Z',
      durationSec: 240,
      wpmAvg: 95,
      fillerCount: 5,
      pauseCount: 3,
      longestPauseSec: 2.5,
      fluencyScore: 58,
      cefrEstimate: 'B1',
    };
    const newer: PracticeSession = {
      id: 'new',
      userId: 'u-1',
      mode: 'AI_TUTOR',
      scenarioId: 'job-interview',
      scenarioTitle: 'Job Interview',
      startedAt: '2026-12-20T10:00:00.000Z',
      endedAt: '2026-12-20T10:04:00.000Z',
      durationSec: 240,
      wpmAvg: 126,
      fillerCount: 1,
      pauseCount: 1,
      longestPauseSec: 1.2,
      fluencyScore: 80,
      cefrEstimate: 'C1',
    };

    // Pass oldest first — engine must still detect improving trend (80 - 58 = +22)
    const profile = buildLearnerProfile([older, newer], []);
    expect(profile.fluencyTrend).toBe('improving');
    expect(profile.fluencyDeltaVsPrevious).toBe(22);

    const exercises = generateAdaptiveExercises(profile);
    for (const ex of exercises) {
      expect(VALID_ROUTE_PREFIXES.some((p) => ex.href.startsWith(p))).toBe(true);
    }
  });

  it('handles empty, punctuation-heavy, and large (>1000-word) transcripts quickly without errors', () => {
    const empty = analyzeSpeechTranscript('   ... ???  ', 0);
    expect(empty.wordCount).toBe(0);
    expect(empty.complexityScore).toBe(0);
    expect(empty.grammarFlags).toHaveLength(0);

    const large = Array.from({ length: 120 }, () =>
      'Because we improved onboarding latency, however, users completed every speaking exercise smoothly.',
    ).join(' ');
    const t0 = performance.now();
    const res = analyzeSpeechTranscript(large, 300);
    const ms = performance.now() - t0;

    expect(res.wordCount).toBeGreaterThan(1000);
    expect(ms).toBeLessThan(50);
  });
});
