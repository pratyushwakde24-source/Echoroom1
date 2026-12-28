import type { CEFRLevel, FluencyMetricsSnapshot, SentimentType } from '../../types/echoroom.ts';
import { calculateAverageWpm, countWords } from './wpm.ts';
import { detectFillers } from './fillers.ts';

export interface FluencyScoreInput {
  transcript: string;
  durationSec: number;
  pauseCount: number;
  longestPauseSec: number;
  turnCount?: number;
  energyLevel?: number;
}

export interface FluencyScoreResult {
  fluencyScore: number;
  cefrEstimate: CEFRLevel;
  wpmAvg: number;
  fillerCount: number;
  fillerMatches: string[];
  fillerRatePerMin: number;
  uniqueWordRatio: number;
  breakdown: {
    pace: number;
    fillers: number;
    pauses: number;
    vocabulary: number;
    turnLength: number;
  };
}

/**
 * Documented heuristic mapping from composite fluency score (0-100) to CEFR band.
 * - 88..100 => C2
 * - 78..87  => C1
 * - 66..77  => B2
 * - 52..65  => B1
 * - 36..51  => A2
 * -  0..35  => A1
 */
export function mapScoreToCefr(score: number): CEFRLevel {
  if (score >= 88) return 'C2';
  if (score >= 78) return 'C1';
  if (score >= 66) return 'B2';
  if (score >= 52) return 'B1';
  if (score >= 36) return 'A2';
  return 'A1';
}

export function getUniqueWordRatio(text: string): number {
  const words = text
    .toLowerCase()
    .replace(/[^a-zà-ỹ0-9'\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (words.length === 0) return 0;
  return Number((new Set(words).size / words.length).toFixed(2));
}

export function classifyUtteranceSentiment(text: string, fillerCount: number, wpm: number): SentimentType {
  const words = countWords(text);
  if (fillerCount >= 2 || (wpm > 0 && wpm < 75)) return 'HESITANT';
  if (words >= 8 && fillerCount === 0 && wpm >= 95) return 'CONFIDENT';
  return 'NEUTRAL';
}

/**
 * Deterministic, 100% local composite fluency scorer. No LLM calls.
 * Weights:
 * - Pace (WPM in 100-150 target band): 30%
 * - Filler discipline (<3 fillers/min ideal): 25%
 * - Pause discipline (low count & short longest pause): 20%
 * - Vocabulary breadth (unique word ratio): 15%
 * - Turn depth (words per turn): 10%
 */
export function scoreFluency(input: FluencyScoreInput): FluencyScoreResult {
  const durationSec = Math.max(1, input.durationSec);
  const words = countWords(input.transcript);
  const wpmAvg = calculateAverageWpm(input.transcript, durationSec);
  const fillerResult = detectFillers(input.transcript, durationSec);
  const uniqueWordRatio = getUniqueWordRatio(input.transcript);
  const turns = Math.max(1, input.turnCount ?? 1);
  const wordsPerTurn = words / turns;

  // Pace score (0..100)
  let pace = 0;
  if (wpmAvg >= 100 && wpmAvg <= 150) {
    pace = 100;
  } else if (wpmAvg > 0 && wpmAvg < 100) {
    pace = Math.max(20, Math.round((wpmAvg / 100) * 100));
  } else if (wpmAvg > 150) {
    pace = Math.max(40, Math.round(100 - (wpmAvg - 150) * 0.8));
  }

  // Filler score (0..100)
  const fillerRatePerMin = fillerResult.perMinute;
  const fillers =
    fillerRatePerMin <= 1
      ? 100
      : fillerRatePerMin <= 3
        ? Math.round(100 - (fillerRatePerMin - 1) * 10)
        : Math.max(10, Math.round(80 - (fillerRatePerMin - 3) * 8));

  // Pause score (0..100)
  const pausePenalty = input.pauseCount * 10 + Math.max(0, input.longestPauseSec - 1.5) * 12;
  const pauses = Math.max(15, Math.round(100 - pausePenalty));

  // Vocabulary breadth (0..100)
  const vocabulary = Math.min(100, Math.round(uniqueWordRatio * 120));

  // Turn depth (0..100) — ideal 12+ words per turn
  const turnLength = Math.min(100, Math.round((wordsPerTurn / 14) * 100));

  const weighted = pace * 0.3 + fillers * 0.25 + pauses * 0.2 + vocabulary * 0.15 + turnLength * 0.1;
  const fluencyScore = words === 0 ? 0 : Math.min(100, Math.max(0, Math.round(weighted)));

  return {
    fluencyScore,
    cefrEstimate: mapScoreToCefr(fluencyScore),
    wpmAvg,
    fillerCount: fillerResult.count,
    fillerMatches: fillerResult.matches,
    fillerRatePerMin,
    uniqueWordRatio,
    breakdown: {
      pace,
      fillers,
      pauses,
      vocabulary,
      turnLength,
    },
  };
}

export function createEmptyFluencySnapshot(): FluencyMetricsSnapshot {
  return {
    wpm: 0,
    fillerCount: 0,
    recentFillers: [],
    pauseCount: 0,
    longestPauseSec: 0,
    currentPauseSec: 0,
    confidenceScore: 74,
    fluencyScore: 0,
    cefrEstimate: 'B1',
    uniqueWordRatio: 0,
  };
}
