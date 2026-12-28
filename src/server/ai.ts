import { GoogleGenAI } from '@google/genai';
import { nextTurn, tutorTurnSchema } from '../lib/ai/tutor.ts';
import type { Scenario, TutorTurnResponse, Utterance } from '../types/echoroom.ts';

function isGeminiEnabled(): boolean {
  if (process.env.DEMO_MODE === 'mock' && !process.env.FORCE_GEMINI) {
    return false;
  }
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiEnabled()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export function getAiMode(): 'gemini' | 'scripted' {
  return isGeminiEnabled() ? 'gemini' : 'scripted';
}

export async function generateTutorTurn(params: {
  scenario: Scenario;
  history: Pick<Utterance, 'speaker' | 'text'>[];
  userUtterance: string;
  silenceSec?: number;
  correctionAlreadyGiven?: boolean;
  userMetrics?: { wpm?: number; fillerCount?: number };
}): Promise<TutorTurnResponse> {
  const ai = getGeminiClient();
  const userTurnCount = params.history.filter((h) => h.speaker === 'USER').length + 1;

  // Always handle silence fallback or fast wrap-up locally
  if (!params.userUtterance.trim() || (params.silenceSec ?? 0) > 12 || userTurnCount >= 6 || !ai) {
    return nextTurn(params);
  }

  try {
    const transcriptSummary = params.history
      .slice(-6)
      .map((m) => `${m.speaker}: ${m.text}`)
      .join('\n');

    const prompt = [
      `Scenario: ${params.scenario.title} (${params.scenario.difficulty})`,
      `Turn number: ${userTurnCount} of 6`,
      `User metrics: WPM=${params.userMetrics?.wpm ?? 0}, Fillers=${params.userMetrics?.fillerCount ?? 0}`,
      `Recent history:\n${transcriptSummary}`,
      `Learner just said: "${params.userUtterance}"`,
      params.correctionAlreadyGiven
        ? 'Do NOT include correctionOfTheTurn (already given once).'
        : 'If there is a clear grammar or phrasing upgrade, include ONE gentle correctionOfTheTurn.',
      'Respond naturally in 1-2 short warm sentences plus 1 follow-up question, 2 helpful vocabulary hintChips with Vietnamese translations, and 3 natural quickReplies the learner can tap to speak next.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: `${params.scenario.systemPrompt} Keep responses concise and encouraging for live spoken English practice.`,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            followUpQuestion: { type: 'string' },
            difficultyAdjust: { type: 'string', enum: ['UP', 'DOWN', 'HOLD'] },
            hintChips: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  phrase: { type: 'string' },
                  translation: { type: 'string' },
                  example: { type: 'string' },
                },
                required: ['phrase', 'translation', 'example'],
              },
            },
            quickReplies: {
              type: 'array',
              items: { type: 'string' },
            },
            correctionOfTheTurn: {
              type: 'object',
              properties: {
                userSaid: { type: 'string' },
                betterSay: { type: 'string' },
                why: { type: 'string' },
              },
              required: ['userSaid', 'betterSay', 'why'],
            },
          },
          required: ['reply', 'difficultyAdjust', 'hintChips'],
        },
      },
    });

    const parsedJson = JSON.parse(interaction.output_text?.trim() || '{}');
    const validated = tutorTurnSchema.parse({
      ...parsedJson,
      isWrapUp: userTurnCount >= 6,
      source: 'gemini',
    });
    return validated;
  } catch {
    // Graceful fallback to deterministic branching scenario tree
    return nextTurn(params);
  }
}
