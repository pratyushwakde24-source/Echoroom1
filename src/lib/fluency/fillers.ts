const SINGLE_WORD_FILLERS = ['um', 'uh', 'er', 'ah', 'like', 'basically', 'actually', 'literally', 'kinda', 'à', 'ừm', 'ừ', 'ờ', 'kiểu'];
const PHRASE_FILLERS = ['you know', 'i mean', 'sort of', 'kind of'];

export interface FillerDetectionResult {
  count: number;
  matches: string[];
  perMinute: number;
}

/**
 * Detects English and Vietnamese transfer filler words/phrases in speech text.
 */
export function detectFillers(text: string, durationSec = 60): FillerDetectionResult {
  const normalized = text.toLowerCase().replace(/[.,!?;:"'()—–-]+/g, ' ').trim();
  if (!normalized) {
    return { count: 0, matches: [], perMinute: 0 };
  }

  const matches: string[] = [];
  let working = ` ${normalized} `;

  for (const phrase of PHRASE_FILLERS) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<=\\s)${escaped}(?=\\s)`, 'gi');
    const found = working.match(regex);
    if (found) {
      matches.push(...found.map(() => phrase));
      working = working.replace(regex, ' ');
    }
  }

  const tokens = working.trim().split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (SINGLE_WORD_FILLERS.includes(token)) {
      matches.push(token);
    }
  }

  const minutes = Math.max(durationSec / 60, 0.25);
  return {
    count: matches.length,
    matches,
    perMinute: Number((matches.length / minutes).toFixed(1)),
  };
}
