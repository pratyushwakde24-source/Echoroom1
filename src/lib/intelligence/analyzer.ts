import type { CEFRLevel, PhonemeFamily, PracticeSession, PronunciationAttempt } from '../../types/echoroom.ts';
import { countWords } from '../fluency/wpm.ts';
import { detectFillers } from '../fluency/fillers.ts';
import { getUniqueWordRatio } from '../fluency/scorer.ts';

export interface GrammarFlag {
  patternId: string;
  matched: string;
  suggestion: string;
  explanation: string;
}

export interface SpeechAnalysisResult {
  // Directly measured
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  fillerCount: number;
  fillerRatePerMin: number;
  fillerMatches: string[];
  repeatedContentWords: { word: string; count: number }[];
  // Transcript-derived estimates
  uniqueWordRatio: number;
  connectorCount: number;
  connectorsUsed: string[];
  vocabularyRange: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
  complexityScore: number; // 0..100 heuristic
  grammarFlags: GrammarFlag[];
  dataOrigin: {
    measured: string[];
    estimated: string[];
  };
}

export interface LearnerIntelligenceProfile {
  sessionCount: number;
  totalSpeakingMinutes: number;
  avgFluency: number;
  avgWpm: number;
  avgFillers: number;
  fluencyTrend: 'improving' | 'steady' | 'needs_focus' | 'insufficient_data';
  paceDeltaVsPrevious: number | null;
  fillerDeltaVsPrevious: number | null;
  fluencyDeltaVsPrevious: number | null;
  recurringFixes: { phrase: string; betterSay: string; count: number }[];
  weakestPhonemes: { family: PhonemeFamily; score: number }[];
  strongestScenario: string | null;
  weakestScenario: string | null;
  currentCefr: CEFRLevel;
  weeklySummary: string;
  hasSufficientHistory: boolean;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'have', 'from', 'was', 'were',
  'are', 'not', 'but', 'you', 'your', 'about', 'what', 'when', 'where', 'which',
  'will', 'would', 'could', 'should', 'into', 'very', 'just', 'like', 'also',
  'then', 'than', 'they', 'them', 'there', 'their', 'been', 'being', 'more',
]);

const DISCOURSE_CONNECTORS = [
  'because', 'however', 'therefore', 'although', 'furthermore', 'meanwhile',
  'consequently', 'for example', 'for instance', 'in addition', 'on the other hand',
  'as a result', 'first', 'second', 'finally', 'overall', 'instead', 'whereas',
];

const GRAMMAR_PATTERNS: Array<{
  id: string;
  regex: RegExp;
  suggestion: string;
  explanation: string;
}> = [
  {
    id: 'be_agree',
    regex: /\bi am agree\b/i,
    suggestion: 'I agree',
    explanation: '"agree" is already a verb in English, so no "am" is needed before it.',
  },
  {
    id: 'more_better',
    regex: /\bmore better\b/i,
    suggestion: 'much better',
    explanation: '"better" is already comparative — avoid pairing it with "more".',
  },
  {
    id: 'discuss_about',
    regex: /\bdiscuss about\b/i,
    suggestion: 'discuss',
    explanation: '"discuss" takes a direct object without "about".',
  },
  {
    id: 'explain_me',
    regex: /\bexplain me\b/i,
    suggestion: 'explain to me',
    explanation: 'Use "to" before the listener: "explain something to me".',
  },
  {
    id: 'depend_of',
    regex: /\bdepend of\b/i,
    suggestion: 'depend on',
    explanation: 'The verb "depend" always pairs with the preposition "on".',
  },
  {
    id: 'informations',
    regex: /\binformations\b/i,
    suggestion: 'information',
    explanation: '"information" is uncountable in English and has no plural "-s".',
  },
  {
    id: 'advices',
    regex: /\badvices\b/i,
    suggestion: 'advice',
    explanation: '"advice" is uncountable — say "some advice" or "a piece of advice".',
  },
  {
    id: 'return_back',
    regex: /\breturn back\b/i,
    suggestion: 'return',
    explanation: '"return" already means go/come back — "back" is redundant.',
  },
];

export function analyzeSpeechTranscript(transcript: string, durationSec = 30): SpeechAnalysisResult {
  const cleaned = transcript.trim();
  const wordCount = countWords(cleaned);
  const sentences = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentenceCount = Math.max(wordCount > 0 ? 1 : 0, sentences.length);
  const avgWordsPerSentence = sentenceCount > 0 ? Number((wordCount / sentenceCount).toFixed(1)) : 0;

  const fillers = detectFillers(cleaned, Math.max(1, durationSec));
  const uniqueWordRatio = getUniqueWordRatio(cleaned);

  // Repeated content words (>=3 occurrences, length >=4, not stop words)
  const counts = new Map<string, number>();
  for (const raw of cleaned.toLowerCase().replace(/[^a-z'\s]/g, ' ').split(/\s+/)) {
    if (raw.length < 4 || STOP_WORDS.has(raw)) continue;
    counts.set(raw, (counts.get(raw) ?? 0) + 1);
  }
  const repeatedContentWords = [...counts.entries()]
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }));

  // Discourse connectors
  const lower = cleaned.toLowerCase();
  const connectorsUsed = DISCOURSE_CONNECTORS.filter((c) => lower.includes(c));
  const connectorCount = connectorsUsed.length;

  // Grammar risk patterns (transcript-derived heuristic)
  const grammarFlags: GrammarFlag[] = [];
  for (const p of GRAMMAR_PATTERNS) {
    const match = cleaned.match(p.regex);
    if (match) {
      grammarFlags.push({
        patternId: p.id,
        matched: match[0],
        suggestion: p.suggestion,
        explanation: p.explanation,
      });
    }
  }

  // Vocabulary range heuristic
  const vocabularyRange: SpeechAnalysisResult['vocabularyRange'] =
    uniqueWordRatio >= 0.68 && wordCount >= 20
      ? 'ADVANCED'
      : uniqueWordRatio >= 0.5 && wordCount >= 10
        ? 'INTERMEDIATE'
        : 'BASIC';

  // Sentence complexity heuristic (0..100)
  const depthFactor = Math.min(1, avgWordsPerSentence / 16) * 55;
  const connectorFactor = Math.min(1, connectorCount / 3) * 30;
  const diversityFactor = Math.min(1, uniqueWordRatio / 0.75) * 15;
  const complexityScore = wordCount === 0 ? 0 : Math.min(100, Math.round(depthFactor + connectorFactor + diversityFactor));

  return {
    wordCount,
    sentenceCount,
    avgWordsPerSentence,
    fillerCount: fillers.count,
    fillerRatePerMin: fillers.perMinute,
    fillerMatches: fillers.matches,
    repeatedContentWords,
    uniqueWordRatio,
    connectorCount,
    connectorsUsed,
    vocabularyRange,
    complexityScore,
    grammarFlags,
    dataOrigin: {
      measured: ['wordCount', 'sentenceCount', 'avgWordsPerSentence', 'fillerCount', 'repeatedContentWords'],
      estimated: ['uniqueWordRatio', 'vocabularyRange', 'complexityScore', 'grammarFlags'],
    },
  };
}

export function buildLearnerProfile(
  sessions: PracticeSession[],
  pronunciationAttempts: PronunciationAttempt[] = [],
  currentCefr: CEFRLevel = 'B1',
): LearnerIntelligenceProfile {
  const safeNum = (v: unknown, fallback = 0): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;

  const sortedSessions = [...sessions].sort((a, b) => {
    const ta = new Date(a.endedAt ?? a.startedAt).getTime();
    const tb = new Date(b.endedAt ?? b.startedAt).getTime();
    if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 0;
    return tb - ta;
  });

  const sessionCount = sortedSessions.length;
  const totalSpeakingMinutes = Math.round(
    sortedSessions.reduce((sum, s) => sum + Math.max(0, safeNum(s.durationSec)), 0) / 60,
  );

  if (sessionCount === 0) {
    return {
      sessionCount: 0,
      totalSpeakingMinutes: 0,
      avgFluency: 0,
      avgWpm: 0,
      avgFillers: 0,
      fluencyTrend: 'insufficient_data',
      paceDeltaVsPrevious: null,
      fillerDeltaVsPrevious: null,
      fluencyDeltaVsPrevious: null,
      recurringFixes: [],
      weakestPhonemes: [],
      strongestScenario: null,
      weakestScenario: null,
      currentCefr,
      weeklySummary:
        'Complete your first speaking session to unlock personalized fluency trends, grammar insights, and adaptive exercises.',
      hasSufficientHistory: false,
    };
  }

  const avgFluency = Math.round(sortedSessions.reduce((s, x) => s + safeNum(x.fluencyScore), 0) / sessionCount);
  const avgWpm = Math.round(sortedSessions.reduce((s, x) => s + safeNum(x.wpmAvg), 0) / sessionCount);
  const avgFillers = Number((sortedSessions.reduce((s, x) => s + safeNum(x.fillerCount), 0) / sessionCount).toFixed(1));

  // Trend across recent 3 vs previous 3 (or insufficient_data if < 2 sessions)
  let fluencyTrend: LearnerIntelligenceProfile['fluencyTrend'] = 'insufficient_data';
  let paceDeltaVsPrevious: number | null = null;
  let fillerDeltaVsPrevious: number | null = null;
  let fluencyDeltaVsPrevious: number | null = null;

  if (sessionCount >= 2) {
    const recentSlice = sortedSessions.slice(0, Math.min(3, Math.floor(sessionCount / 2) || 1));
    const priorSlice = sortedSessions.slice(recentSlice.length, recentSlice.length * 2);
    if (priorSlice.length > 0) {
      const recentFlu = recentSlice.reduce((s, x) => s + x.fluencyScore, 0) / recentSlice.length;
      const priorFlu = priorSlice.reduce((s, x) => s + x.fluencyScore, 0) / priorSlice.length;
      const recentWpm = recentSlice.reduce((s, x) => s + x.wpmAvg, 0) / recentSlice.length;
      const priorWpm = priorSlice.reduce((s, x) => s + x.wpmAvg, 0) / priorSlice.length;
      const recentFill = recentSlice.reduce((s, x) => s + x.fillerCount, 0) / recentSlice.length;
      const priorFill = priorSlice.reduce((s, x) => s + x.fillerCount, 0) / priorSlice.length;

      fluencyDeltaVsPrevious = Math.round(recentFlu - priorFlu);
      paceDeltaVsPrevious = Math.round(recentWpm - priorWpm);
      fillerDeltaVsPrevious = Number((recentFill - priorFill).toFixed(1));

      fluencyTrend =
        fluencyDeltaVsPrevious >= 3
          ? 'improving'
          : fluencyDeltaVsPrevious <= -3
            ? 'needs_focus'
            : 'steady';
    }
  }

  // Recurring grammar/phrasing fixes from persisted session keyFix records
  const fixMap = new Map<string, { phrase: string; betterSay: string; count: number }>();
  for (const s of sessions) {
    if (!s.keyFix?.userSaid) continue;
    const key = s.keyFix.userSaid.trim().toLowerCase();
    const existing = fixMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      fixMap.set(key, {
        phrase: s.keyFix.userSaid.trim(),
        betterSay: s.keyFix.betterSay.trim(),
        count: 1,
      });
    }
  }
  const recurringFixes = [...fixMap.values()].sort((a, b) => b.count - a.count).slice(0, 3);

  // Strongest & weakest scenario categories (by average fluency score)
  const scenMap = new Map<string, { title: string; sum: number; count: number }>();
  for (const s of sessions) {
    const cur = scenMap.get(s.scenarioId);
    if (cur) {
      cur.sum += s.fluencyScore;
      cur.count += 1;
    } else {
      scenMap.set(s.scenarioId, { title: s.scenarioTitle, sum: s.fluencyScore, count: 1 });
    }
  }
  const scenRanked = [...scenMap.values()]
    .map((x) => ({ title: x.title, avg: x.sum / x.count }))
    .sort((a, b) => b.avg - a.avg);
  const strongestScenario = scenRanked[0]?.title ?? null;
  const weakestScenario = scenRanked.length >= 2 ? scenRanked[scenRanked.length - 1].title : null;

  // Weakest pronunciation families from real attempts
  const phMap = new Map<PhonemeFamily, { sum: number; count: number }>();
  for (const attempt of pronunciationAttempts) {
    for (const p of attempt.phonemeScores) {
      const cur = phMap.get(p.family);
      if (cur) {
        cur.sum += p.score;
        cur.count += 1;
      } else {
        phMap.set(p.family, { sum: p.score, count: 1 });
      }
    }
  }
  const weakestPhonemes = [...phMap.entries()]
    .map(([family, v]) => ({ family, score: Math.round(v.sum / v.count) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);

  // Evidence-backed summary sentence
  const trendNote =
    fluencyTrend === 'improving' && fluencyDeltaVsPrevious !== null
      ? `Fluency rose by +${fluencyDeltaVsPrevious} pts compared with your previous sessions.`
      : fluencyTrend === 'needs_focus' && fluencyDeltaVsPrevious !== null
        ? `Fluency dipped by ${Math.abs(fluencyDeltaVsPrevious)} pts recently — a short warm-up drill will help.`
        : sessionCount >= 2
          ? 'Your speaking fluency is holding steady across recent sessions.'
          : 'Complete one more session to unlock trend comparisons.';

  const fixNote =
    recurringFixes.length > 0
      ? ` Watch for “${recurringFixes[0].phrase}” → “${recurringFixes[0].betterSay}”.`
      : '';

  const weeklySummary = `Across ${sessionCount} recorded session${sessionCount === 1 ? '' : 's'} (${avgFluency} avg fluency, ${avgWpm} WPM, ${avgFillers} fillers/session): ${trendNote}${fixNote}`;

  return {
    sessionCount,
    totalSpeakingMinutes,
    avgFluency,
    avgWpm,
    avgFillers,
    fluencyTrend,
    paceDeltaVsPrevious,
    fillerDeltaVsPrevious,
    fluencyDeltaVsPrevious,
    recurringFixes,
    weakestPhonemes,
    strongestScenario,
    weakestScenario,
    currentCefr,
    weeklySummary,
    hasSufficientHistory: sessionCount >= 2,
  };
}
