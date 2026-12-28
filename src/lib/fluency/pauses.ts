export const PAUSE_THRESHOLD_MS = 1500;

export interface PauseState {
  pauseCount: number;
  longestPauseSec: number;
  currentPauseSec: number;
  inPause: boolean;
}

/**
 * Evaluates live pause state given the last speech timestamp.
 */
export function evaluatePause(
  lastSpeechMs: number,
  nowMs: number,
  previousCount: number,
  previousLongestSec: number,
  alreadyCountedCurrentPause: boolean,
): PauseState & { newlyTriggered: boolean } {
  if (lastSpeechMs <= 0 || nowMs <= lastSpeechMs) {
    return {
      pauseCount: previousCount,
      longestPauseSec: previousLongestSec,
      currentPauseSec: 0,
      inPause: false,
      newlyTriggered: false,
    };
  }

  const elapsedMs = nowMs - lastSpeechMs;
  const elapsedSec = Number((elapsedMs / 1000).toFixed(1));
  const inPause = elapsedMs > PAUSE_THRESHOLD_MS;
  const newlyTriggered = inPause && !alreadyCountedCurrentPause;
  const pauseCount = newlyTriggered ? previousCount + 1 : previousCount;
  const longestPauseSec = inPause ? Math.max(previousLongestSec, elapsedSec) : previousLongestSec;

  return {
    pauseCount,
    longestPauseSec,
    currentPauseSec: elapsedSec,
    inPause,
    newlyTriggered,
  };
}
