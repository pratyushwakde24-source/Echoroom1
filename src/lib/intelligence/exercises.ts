import type { CEFRLevel, HomeworkType } from '../../types/echoroom.ts';
import type { LearnerIntelligenceProfile } from './analyzer.ts';

export interface AdaptiveExercise {
  id: string;
  title: string;
  type: HomeworkType;
  difficulty: CEFRLevel;
  href: string;
  objective: string;
  instructions: string;
  expectedDurationMin: number;
  evaluationCriteria: string[];
  reason: string;
}

/**
 * Generates targeted next speaking exercises grounded in the learner's real profile.
 */
export function generateAdaptiveExercises(profile: LearnerIntelligenceProfile): AdaptiveExercise[] {
  const exercises: AdaptiveExercise[] = [];

  if (!profile.hasSufficientHistory) {
    return [
      {
        id: 'ex-baseline-interview',
        title: 'Baseline Speaking Check-in',
        type: 'RETELL',
        difficulty: profile.currentCefr,
        href: '/practice/job-interview',
        objective: 'Establish your natural WPM, filler rate, and response depth.',
        instructions: 'Answer 4–6 turns naturally about a project you are proud of.',
        expectedDurationMin: 4,
        evaluationCriteria: ['Complete sentences', 'Steady 100–150 WPM pace', 'Clear examples'],
        reason: 'Recommended first step to unlock personalized analytics.',
      },
      {
        id: 'ex-baseline-lab',
        title: 'Sound Profile Warm-up',
        type: 'MINIMAL_PAIRS',
        difficulty: profile.currentCefr,
        href: '/lab',
        objective: 'Identify which English sound families need the most attention.',
        instructions: 'Practice 3 sentences and compare minimal pairs slowly.',
        expectedDurationMin: 3,
        evaluationCriteria: ['Final consonants audible', 'Clear vowel contrast'],
        reason: 'Builds your initial Pronunciation Lab radar profile.',
      },
    ];
  }

  // 1. Recurring grammar/phrasing fix
  if (profile.recurringFixes.length > 0) {
    const topFix = profile.recurringFixes[0];
    exercises.push({
      id: 'ex-grammar-fix',
      title: `Upgrade “${topFix.phrase}”`,
      type: 'SHADOWING',
      difficulty: profile.currentCefr,
      href: '/practice/job-interview',
      objective: `Replace “${topFix.phrase}” naturally with “${topFix.betterSay}”.`,
      instructions: `Use “${topFix.betterSay}” smoothly in three different spoken sentences during your next practice round.`,
      expectedDurationMin: 3,
      evaluationCriteria: ['Accurate phrasing', 'Zero hesitation before verb', 'Natural intonation'],
      reason: `Detected in ${topFix.count} recorded session${topFix.count === 1 ? '' : 's'}.`,
    });
  }

  // 2. Filler-word discipline
  if (profile.avgFillers >= 1.5) {
    exercises.push({
      id: 'ex-filler-fast',
      title: 'Zero-Filler 60-Second Sprint',
      type: 'FILLER_FAST',
      difficulty: profile.currentCefr,
      href: '/practice/ielts-part-2',
      objective: 'Replace “um” and “uh” with calm 1-second silent pauses.',
      instructions: 'Speak continuously for one minute on a single prompt without using filler words.',
      expectedDurationMin: 2,
      evaluationCriteria: ['< 1 filler per minute', 'Steady 100–150 WPM pace', 'Clear ending'],
      reason: `Current average is ${profile.avgFillers} fillers per session.`,
    });
  }

  // 3. Pronunciation target
  if (profile.weakestPhonemes.length > 0) {
    const weakest = profile.weakestPhonemes[0];
    exercises.push({
      id: 'ex-pron-target',
      title: `Refine ${weakest.family}`,
      type: 'MINIMAL_PAIRS',
      difficulty: profile.currentCefr,
      href: '/lab',
      objective: `Lift clarity on ${weakest.family} above 80%.`,
      instructions: 'Listen slowly, compare minimal pairs, and record 3 clean repetitions.',
      expectedDurationMin: 3,
      evaluationCriteria: ['Consistent target contrast', 'Audible word endings'],
      reason: `Currently your lowest pronunciation family (${weakest.score}%).`,
    });
  }

  // 4. Pace balancing (faster is NOT automatically better)
  if (profile.avgWpm > 150) {
    exercises.push({
      id: 'ex-pace-slowdown',
      title: 'Controlled Pacing & Pause Sprint',
      type: 'RETELL',
      difficulty: profile.currentCefr,
      href: '/practice/job-interview',
      objective: 'Ease speaking pace into the calm 100–150 WPM executive range.',
      instructions: 'Pause for one full beat at every period and emphasize key nouns slowly.',
      expectedDurationMin: 3,
      evaluationCriteria: ['100–150 WPM pace', 'Clear phrasing breaks', 'Confident tone'],
      reason: `Current average pace is ${profile.avgWpm} WPM (above 150 target band).`,
    });
  } else if (profile.avgWpm > 0 && profile.avgWpm < 100) {
    exercises.push({
      id: 'ex-pace-flow',
      title: 'Rhythm & Flow Builder',
      type: 'RETELL',
      difficulty: profile.currentCefr,
      href: '/practice/coffee-shop',
      objective: 'Bring speaking pace gently into the 100–150 WPM conversational zone.',
      instructions: 'Retell a short story using linking words like “because”, “so”, and “however”.',
      expectedDurationMin: 4,
      evaluationCriteria: ['100–150 WPM pace', 'Short pauses only', 'Natural phrasing'],
      reason: `Current average pace is ${profile.avgWpm} WPM (below 100–150 target band).`,
    });
  }

  // Ensure at least 2 useful recommendations
  if (exercises.length < 2) {
    exercises.push({
      id: 'ex-star-stretch',
      title: 'STAR Storytelling Stretch',
      type: 'RETELL',
      difficulty: profile.currentCefr,
      href: profile.weakestScenario ? '/practice' : '/practice/salary-negotiation',
      objective: 'Structure persuasive answers with Situation, Task, Action, and Result.',
      instructions: 'Deliver a crisp 60-second example highlighting measurable impact.',
      expectedDurationMin: 5,
      evaluationCriteria: ['Clear structure', 'Concrete numbers', 'Varied vocabulary'],
      reason: profile.weakestScenario
        ? `Target your lowest-scoring scenario: ${profile.weakestScenario}.`
        : 'Recommended to keep momentum toward the next CEFR band.',
    });
  }

  return exercises.slice(0, 3);
}
