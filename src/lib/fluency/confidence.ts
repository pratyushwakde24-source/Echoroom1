/**
 * Computes a local 0-100 confidence indicator from speech energy, pace, and continuity.
 */
export function computeConfidenceScore(params: {
  energyLevel: number; // 0..1
  wpm: number;
  currentPauseSec: number;
  recentFillerCount: number;
}): number {
  const energyComponent = Math.min(1, Math.max(0, params.energyLevel)) * 30;
  const wpmComponent =
    params.wpm === 0
      ? 24
      : params.wpm >= 100 && params.wpm <= 150
        ? 45
        : Math.max(12, 45 - Math.min(Math.abs(params.wpm - 125) * 0.45, 33));
  const pausePenalty = Math.min(25, Math.max(0, params.currentPauseSec - 1.5) * 6);
  const fillerPenalty = Math.min(20, params.recentFillerCount * 5);

  const raw = 25 + energyComponent + wpmComponent - pausePenalty - fillerPenalty;
  return Math.round(Math.min(100, Math.max(18, raw)));
}
