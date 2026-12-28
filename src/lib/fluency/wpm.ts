export interface WordTimestamp {
  word: string;
  tsMs: number;
}

/**
 * Counts meaningful spoken words in a transcript.
 */
export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/**
 * Computes rolling words-per-minute over a sliding window (default 10s).
 */
export function calculateRollingWpm(
  wordEvents: WordTimestamp[],
  nowMs: number,
  windowMs = 10_000,
): number {
  const cutoff = nowMs - windowMs;
  const recent = wordEvents.filter((w) => w.tsMs >= cutoff && w.tsMs <= nowMs);
  if (recent.length === 0) return 0;
  const effectiveWindowSec = Math.max(2.5, Math.min(windowMs, Math.max(2500, nowMs - recent[0].tsMs + 800)) / 1000);
  const wpm = (recent.length / effectiveWindowSec) * 60;
  return Math.round(Math.min(260, Math.max(0, wpm)));
}

/**
 * Computes average WPM for a finished utterance or full session.
 */
export function calculateAverageWpm(text: string, durationSec: number): number {
  const words = countWords(text);
  if (words === 0 || durationSec <= 0) return 0;
  return Math.round(Math.min(260, (words / durationSec) * 60));
}

/**
 * Maps WPM to a friendly speaking pace band.
 */
export function getWpmBand(wpm: number): 'slow' | 'target' | 'fast' {
  if (wpm === 0) return 'slow';
  if (wpm < 100) return 'slow';
  if (wpm <= 150) return 'target';
  return 'fast';
}
