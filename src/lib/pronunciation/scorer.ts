import type {
  PhonemeScore,
  PronunciationAttempt,
  PronunciationTarget,
  WorstPhonemeCard,
} from '../../types/echoroom.ts';
import { getPronunciationTargetById } from './targets.ts';

function normalizeWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Deterministic hash so scoring is repeatable for identical inputs.
 */
function seededJitter(seed: string, range = 4): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = (Math.abs(hash) % 1000) / 1000;
  return Math.round((normalized * 2 - 1) * range);
}

/**
 * Common Vietnamese-speaker substitution patterns detected deterministically.
 */
function detectCommonError(expectedWord: string, recognizedNorm: string): { penalty: number; reason?: string } {
  const word = normalizeWord(expectedWord);
  if (recognizedNorm.includes(word)) {
    return { penalty: 0 };
  }

  const substitutions: Record<string, string[]> = {
    think: ['sink', 'tink', 'ting', 'fink'],
    three: ['tree', 'free', 'sree'],
    test: ['tes', 'tex'],
    first: ['firs', 'fir'],
    flights: ['flight', 'fligh', 'fly'],
    checked: ['check', 'chek'],
    ship: ['sheep', 'sip'],
    sheep: ['ship', 'seep'],
    really: ['leally', 'riri', 'willy'],
    lights: ['rights', 'light', 'nites'],
    road: ['load', 'row'],
    this: ['dis', 'zis'],
    thursday: ['tursday', 'sursday'],
    brother: ['broder', 'brader'],
    leave: ['live', 'leaf'],
    pull: ['pool', 'pun'],
    full: ['fool', 'fun'],
    six: ['sic', 'sit'],
    bugs: ['bug', 'back'],
    makes: ['make'],
    feels: ['feel', 'fill'],
    teams: ['team'],
  };

  const candidates = substitutions[word] ?? [];
  for (const cand of candidates) {
    if (recognizedNorm.includes(cand)) {
      return { penalty: 38, reason: `Detected "${cand}" instead of "${word}"` };
    }
  }

  // Final consonant dropping heuristic (e.g., "tes" for "test")
  if (word.length >= 4 && recognizedNorm.includes(word.slice(0, -1))) {
    return { penalty: 28, reason: 'Final consonant softened or dropped' };
  }

  return { penalty: 34, reason: 'Word not clearly matched' };
}

export function scorePronunciation(params: {
  targetId: string;
  recognizedText: string;
  userId?: string;
}): PronunciationAttempt {
  const target: PronunciationTarget =
    getPronunciationTargetById(params.targetId) ??
    ({
      id: params.targetId,
      sentence: params.recognizedText,
      ipa: '',
      focusFamily: 'Final Consonants',
      difficulty: 'B1',
      expectedPhonemes: [],
      minimalPair: { wordA: 'think', ipaA: '/θɪŋk/', wordB: 'sink', ipaB: '/sɪŋk/', tip: 'Tongue tip between teeth.' },
      tipForVietnamese: '',
    } as PronunciationTarget);

  const recognizedNorm = params.recognizedText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const targetNorm = target.sentence
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const isExactMatch = recognizedNorm === targetNorm && recognizedNorm.length > 0;

  const targetWords = targetNorm.split(' ').filter(Boolean);
  const matchedWords = targetWords.filter((w) => recognizedNorm.split(' ').includes(w)).length;
  const wordCoverage = targetWords.length > 0 ? matchedWords / targetWords.length : 1;

  const phonemeScores: PhonemeScore[] = target.expectedPhonemes.map((item) => {
    const err = detectCommonError(item.word, recognizedNorm);
    const jitter = isExactMatch ? Math.abs(seededJitter(item.word + target.id, 3)) : seededJitter(item.word + recognizedNorm, 5);
    const base = isExactMatch ? 97 : 92 - err.penalty;
    const score = Math.min(100, Math.max(28, base + jitter));
    const status: 'good' | 'warn' | 'bad' = score >= 82 ? 'good' : score >= 62 ? 'warn' : 'bad';

    return {
      symbol: item.symbol,
      exampleWord: item.word,
      score,
      family: item.family,
      status,
      vietnameseHint: err.reason ? `${err.reason}. ${item.vietnameseHint}` : item.vietnameseHint,
    };
  });

  const avgPhoneme =
    phonemeScores.length > 0
      ? phonemeScores.reduce((acc, p) => acc + p.score, 0) / phonemeScores.length
      : Math.round(wordCoverage * 100);

  const overallScore = isExactMatch
    ? Math.max(95, Math.round(avgPhoneme))
    : Math.min(99, Math.max(25, Math.round(avgPhoneme * 0.72 + wordCoverage * 100 * 0.28)));

  const sortedWorst = [...phonemeScores].sort((a, b) => a.score - b.score).slice(0, 3);
  const worstPhonemes: WorstPhonemeCard[] = sortedWorst.map((ps) => {
    const def = target.expectedPhonemes.find((e) => e.word === ps.exampleWord && e.symbol === ps.symbol) ?? target.expectedPhonemes[0];
    return {
      symbol: ps.symbol,
      word: ps.exampleWord,
      score: ps.score,
      family: ps.family,
      vietnameseHint: def?.vietnameseHint ?? ps.vietnameseHint,
      mouthType: def?.mouthType ?? 'final_stop',
      guidance: def?.guidance ?? 'Slow down and articulate this sound cleanly.',
      minimalPair: target.minimalPair,
    };
  });

  return {
    id: `pa-${Date.now()}-${Math.abs(seededJitter(params.recognizedText, 999))}`,
    userId: params.userId ?? 'user-minh',
    targetId: target.id,
    targetSentence: target.sentence,
    recognizedText: params.recognizedText,
    phonemeScores,
    worstPhonemes,
    overallScore,
    createdAt: new Date().toISOString(),
  };
}
