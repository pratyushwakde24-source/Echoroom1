import { z } from 'zod';
import scenariosData from '../../../fixtures/scenarios.json';
import type { Scenario, TutorTurnResponse, Utterance } from '../../types/echoroom.ts';

export const hintChipSchema = z.object({
  phrase: z.string().min(1),
  translation: z.string().min(1),
  example: z.string().min(1),
});

export const correctionSchema = z.object({
  userSaid: z.string().min(1),
  betterSay: z.string().min(1),
  why: z.string().min(1),
});

export const tutorTurnSchema = z.object({
  reply: z.string().min(1),
  followUpQuestion: z.string().optional(),
  hintChips: z.array(hintChipSchema),
  difficultyAdjust: z.enum(['UP', 'DOWN', 'HOLD']),
  correctionOfTheTurn: correctionSchema.optional(),
  isWrapUp: z.boolean().optional(),
  quickReplies: z.array(z.string()).optional(),
  source: z.enum(['gemini', 'scripted']).optional(),
});

export const SCENARIOS: Scenario[] = scenariosData as Scenario[];

export function getScenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id || s.slug === id);
}

/**
 * Deterministic mock branching tutor engine.
 * - Handles silence >12s fallback gracefully
 * - Matches keywords across scenario nodes
 * - Surfaces ONE gentle correction when detected (or on turn 2/3)
 * - Wraps up naturally within 6-8 turns
 */
export function nextTurn(params: {
  scenario: Scenario;
  history: Pick<Utterance, 'speaker' | 'text'>[];
  userUtterance: string;
  silenceSec?: number;
  correctionAlreadyGiven?: boolean;
}): TutorTurnResponse {
  const { scenario, history, userUtterance, silenceSec = 0, correctionAlreadyGiven = false } = params;
  const userTurnCount = history.filter((h) => h.speaker === 'USER').length + 1;

  // Silence >12s fallback
  if (!userUtterance.trim() || silenceSec > 12) {
    return tutorTurnSchema.parse({
      reply: scenario.silenceFallback,
      hintChips: scenario.openingHints.slice(0, 2),
      difficultyAdjust: 'HOLD',
      quickReplies: scenario.openingQuickReplies,
      isWrapUp: false,
      source: 'scripted',
    });
  }

  // Wrap up warmly at turn 6-7
  if (userTurnCount >= 6) {
    return tutorTurnSchema.parse({
      reply: scenario.wrapUpLine,
      hintChips: [],
      difficultyAdjust: 'HOLD',
      isWrapUp: true,
      quickReplies: [],
      source: 'scripted',
    });
  }

  const lower = userUtterance.toLowerCase();

  // Score nodes by keyword matches
  let bestNode = scenario.nodes[Math.min(userTurnCount - 1, scenario.nodes.length - 1)];
  let bestScore = -1;

  for (const node of scenario.nodes) {
    let score = 0;
    for (const kw of node.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestNode = node;
    }
  }

  // Check if a correction rule actually applies to what the learner said
  let correction = undefined;
  const normalizedLower = lower.replace(/[^a-z0-9\s]/g, '').trim();
  if (!correctionAlreadyGiven) {
    if (bestNode.correction) {
      const targetPhrase = bestNode.correction.userSaid
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .trim();
      if (targetPhrase && normalizedLower.includes(targetPhrase)) {
        correction = bestNode.correction;
      }
    }
    if (!correction && lower.includes('i am agree')) {
      correction = {
        userSaid: 'I am agree',
        betterSay: 'I agree',
        why: "'Agree' is already a verb in English, so skip 'am'.",
      };
    } else if (!correction && lower.includes('there have')) {
      correction = {
        userSaid: 'there have',
        betterSay: 'there are',
        why: "Use 'there is / there are' to express existence.",
      };
    } else if (!correction && lower.includes('i am know')) {
      correction = {
        userSaid: 'I am know',
        betterSay: 'I know',
        why: "'Know' is a stative verb — no 'am' needed.",
      };
    } else if (!correction && lower.includes('go to ') && scenario.id === 'airport-checkin') {
      correction = {
        userSaid: 'I go to...',
        betterSay: "I'm flying to...",
        why: 'Use present continuous for travel happening right now.',
      };
    }
  }

  if (bestNode.nextNodeId?.endsWith('-wrap') && userTurnCount >= 4) {
    return tutorTurnSchema.parse({
      reply: `${bestNode.reply} ${scenario.wrapUpLine}`,
      hintChips: [],
      difficultyAdjust: bestNode.difficultyAdjust,
      correctionOfTheTurn: correction,
      isWrapUp: true,
      quickReplies: [],
      source: 'scripted',
    });
  }

  const naturalOpeners = ['I see — ', 'Love that. ', 'Great point! ', ''];
  const prefix = bestNode.reply.length < 100 && userTurnCount > 1 && userTurnCount % 2 === 0
    ? naturalOpeners[userTurnCount % naturalOpeners.length]
    : '';

  const fallbackHints = bestNode.hintChips.length > 0 ? bestNode.hintChips : scenario.openingHints.slice(0, 2);
  const fallbackQuick =
    bestNode.quickReplies.length > 0
      ? bestNode.quickReplies
      : scenario.nodes[Math.min(userTurnCount, scenario.nodes.length - 1)].quickReplies;

  return tutorTurnSchema.parse({
    reply: `${prefix}${bestNode.reply}`,
    followUpQuestion: bestNode.followUpQuestion,
    hintChips: fallbackHints,
    difficultyAdjust: bestNode.difficultyAdjust,
    correctionOfTheTurn: correction,
    isWrapUp: false,
    quickReplies: fallbackQuick,
    source: 'scripted',
  });
}
