import type { CEFRLevel, PracticeSession } from '../../types/echoroom.ts';
import { mapScoreToCefr } from '../fluency/scorer.ts';

export interface CefrAssessment {
  estimatedLevel: CEFRLevel;
  confidence: 'low' | 'medium' | 'high';
  sampleCount: number;
  dimensions: {
    fluency: number;
    paceControl: number;
    fillerDiscipline: number;
    pauseControl: number;
    consistency: number;
  };
  overallScore: number;
  disclaimer: string;
}

/**
 * Multi-session structured CEFR estimate derived from recorded practice sessions.
 * Clearly labeled as AI-estimated — never official certification.
 */
export function estimateCefrFromSessions(sessions: PracticeSession[]): CefrAssessment {
  const sampleCount = sessions.length;
  const disclaimer =
    'AI-estimated from recorded practice transcripts and timing — not an official CEFR certification.';

  if (sampleCount === 0) {
    return {
      estimatedLevel: 'A1',
      confidence: 'low',
      sampleCount: 0,
      dimensions: { fluency: 0, paceControl: 0, fillerDiscipline: 0, pauseControl: 0, consistency: 0 },
      overallScore: 0,
      disclaimer,
    };
  }

  const safeNum = (v: unknown, fallback = 0): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;

  const sorted = [...sessions].sort((a, b) => {
    const ta = new Date(a.endedAt ?? a.startedAt).getTime();
    const tb = new Date(b.endedAt ?? b.startedAt).getTime();
    if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 0;
    return tb - ta;
  });

  const recent = sorted.slice(0, 8);
  const fluency = Math.round(recent.reduce((s, x) => s + safeNum(x.fluencyScore), 0) / recent.length);

  // Pace control: reward staying in 100-150 WPM (faster is NOT automatically better)
  const paceScores = recent.map((s) => {
    const wpm = safeNum(s.wpmAvg);
    if (wpm >= 100 && wpm <= 150) return 100;
    if (wpm > 0 && wpm < 100) return Math.max(25, Math.round((wpm / 100) * 100));
    if (wpm > 150) return Math.max(45, Math.round(100 - (wpm - 150) * 0.7));
    return 0;
  });
  const paceControl = Math.round(paceScores.reduce((a, b) => a + b, 0) / paceScores.length);

  const fillerDiscipline = Math.round(
    recent.reduce((s, x) => s + Math.max(20, 100 - Math.max(0, safeNum(x.fillerCount)) * 14), 0) / recent.length,
  );

  const pauseControl = Math.round(
    recent.reduce(
      (s, x) =>
        s +
        Math.max(
          20,
          100 - Math.max(0, safeNum(x.pauseCount)) * 12 - Math.max(0, safeNum(x.longestPauseSec) - 2) * 8,
        ),
      0,
    ) / recent.length,
  );

  // Consistency across sessions (lower variance = higher score)
  let consistency = 60;
  if (recent.length >= 2) {
    const mean = fluency;
    const variance = recent.reduce((s, x) => s + (safeNum(x.fluencyScore) - mean) ** 2, 0) / recent.length;
    const stdDev = Math.sqrt(variance);
    consistency = Math.max(25, Math.min(100, Math.round(100 - stdDev * 2.2)));
  }

  const overallScore = Math.round(
    fluency * 0.35 + paceControl * 0.2 + fillerDiscipline * 0.2 + pauseControl * 0.15 + consistency * 0.1,
  );

  const confidence: CefrAssessment['confidence'] =
    sampleCount >= 5 ? 'high' : sampleCount >= 2 ? 'medium' : 'low';

  return {
    estimatedLevel: mapScoreToCefr(overallScore),
    confidence,
    sampleCount,
    dimensions: { fluency, paceControl, fillerDiscipline, pauseControl, consistency },
    overallScore,
    disclaimer,
  };
}
