import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { nextTurn, tutorTurnSchema } from '../lib/ai/tutor.ts';
import type { HomeworkDrill, Scenario, TutorTurnResponse, Utterance } from '../types/echoroom.ts';

const GEMINI_TIMEOUT_MS = 12_000;
const GEMINI_MAX_RETRIES = 1;
const FAST_REALTIME_MODEL = 'gemini-3.5-flash-lite';

function isGeminiEnabled(): boolean {
  if (process.env.DEMO_MODE === 'mock' && !process.env.FORCE_GEMINI) {
    return false;
  }
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

let cachedClient: GoogleGenAI | null = null;
let cachedKeySignature: string | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiEnabled()) return null;
  const key = process.env.GEMINI_API_KEY!.trim();
  const sig = `${key.length}:${key.slice(-4)}`;
  if (!cachedClient || cachedKeySignature !== sig) {
    cachedClient = new GoogleGenAI({ apiKey: key });
    cachedKeySignature = sig;
  }
  return cachedClient;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || FAST_REALTIME_MODEL;
}

export function getAiMode(): 'gemini' | 'scripted' {
  return isGeminiEnabled() ? 'gemini' : 'scripted';
}

function isRetryableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: number }).status;
  const msg = String((err as { message?: string }).message ?? '').toLowerCase();
  return status === 429 || status === 503 || status === 500 || msg.includes('rate') || msg.includes('timeout') || msg.includes('temporar');
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Gemini request timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callGeminiJson(params: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  clientOverride?: GoogleGenAI | null;
}): Promise<unknown> {
  const ai = params.clientOverride ?? getGeminiClient();
  if (!ai) {
    throw new Error('Gemini client unavailable');
  }
  // If a custom mocked client implements interactions.create (unit tests), use it directly.
  if (params.clientOverride && typeof (ai as any).interactions?.create === 'function' && typeof (ai as any).models?.generateContent !== 'function') {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= GEMINI_MAX_RETRIES; attempt++) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model: getGeminiModel(),
            input: params.prompt,
            system_instruction: params.systemInstruction,
            store: false,
            generation_config: { thinking_level: 'minimal' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: params.schema,
            },
          }),
          GEMINI_TIMEOUT_MS,
        );
        const rawText = interaction.output_text?.trim() || '';
        if (!rawText) throw new Error('Gemini returned empty response');
        return JSON.parse(rawText);
      } catch (err) {
        lastErr = err;
        if (attempt < GEMINI_MAX_RETRIES && isRetryableError(err)) {
          await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
          continue;
        }
        break;
      }
    }
    throw lastErr ?? new Error('Gemini call failed');
  }

  const configured = getGeminiModel();
  // Prefer low-latency flash-lite for live voice turns if the configured model is a slow thinking model
  const modelsToTry =
    configured === 'gemini-helium'
      ? [FAST_REALTIME_MODEL]
      : configured === FAST_REALTIME_MODEL
        ? [configured]
        : [configured, FAST_REALTIME_MODEL];

  let lastError: unknown;
  for (const model of modelsToTry) {
    for (let attempt = 0; attempt <= GEMINI_MAX_RETRIES; attempt++) {
      try {
        const res = await withTimeout(
          ai.models.generateContent({
            model,
            contents: params.prompt,
            config: {
              systemInstruction: params.systemInstruction,
              responseMimeType: 'application/json',
              responseJsonSchema: params.schema,
            },
          }),
          GEMINI_TIMEOUT_MS,
        );
        const rawText = res.text?.trim() || '';
        if (!rawText) {
          throw new Error('Gemini returned empty response');
        }
        return JSON.parse(rawText);
      } catch (err) {
        lastError = err;
        if (attempt < GEMINI_MAX_RETRIES && isRetryableError(err)) {
          await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
          continue;
        }
        break;
      }
    }
  }
  throw lastError ?? new Error('Gemini call failed');
}

export async function generateTutorTurn(params: {
  scenario: Scenario;
  history: Pick<Utterance, 'speaker' | 'text'>[];
  userUtterance: string;
  silenceSec?: number;
  correctionAlreadyGiven?: boolean;
  userMetrics?: { wpm?: number; fillerCount?: number };
  clientOverride?: GoogleGenAI | null;
}): Promise<TutorTurnResponse> {
  const ai = params.clientOverride ?? getGeminiClient();
  const userTurnCount = params.history.filter((h) => h.speaker === 'USER').length + 1;

  // Handle silence fallback locally
  if (!params.userUtterance.trim() || (params.silenceSec ?? 0) > 12 || !ai) {
    return nextTurn(params);
  }

  const isWrapUpTurn = userTurnCount >= 6;

  try {
    const transcriptSummary = params.history
      .slice(-8)
      .map((m) => `${m.speaker}: ${m.text}`)
      .join('\n');

    const prompt = [
      `Scenario: ${params.scenario.title} (${params.scenario.difficulty}, ${params.scenario.category})`,
      `Persona: ${params.scenario.persona.name} — ${params.scenario.persona.role}`,
      `Turn number: ${userTurnCount} of 6`,
      `User metrics: WPM=${params.userMetrics?.wpm ?? 0}, Fillers=${params.userMetrics?.fillerCount ?? 0}`,
      `Conversation history:\n${transcriptSummary || '(Opening turn)'}`,
      `Learner just said: "${params.userUtterance}"`,
      params.correctionAlreadyGiven
        ? 'Do NOT include correctionOfTheTurn (one gentle correction was already given in this session).'
        : 'If there is a genuine grammar or phrasing mistake in what the learner just said, include ONE gentle correctionOfTheTurn referencing the EXACT phrase they used. Otherwise omit correctionOfTheTurn.',
      isWrapUpTurn
        ? 'This is the final turn (turn 6). Warmly wrap up the conversation praising something specific the learner shared, with empty quickReplies and no followUpQuestion.'
        : 'Respond naturally and specifically to what the learner said in 1-2 short warm sentences plus 1 contextual followUpQuestion, 2 helpful vocabulary hintChips with short Vietnamese translations and examples, and 3 natural quickReplies the learner can tap to answer your follow-up question.',
    ].join('\n');

    const parsedJson = await callGeminiJson({
      prompt,
      systemInstruction: `${params.scenario.systemPrompt} Always keep your tone encouraging, concise, natural, and tailored to live spoken English practice. Never repeat generic canned praise.`,
      clientOverride: ai,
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
    });

    const record = parsedJson as Record<string, unknown>;
    const normalizedCorrection =
      !params.correctionAlreadyGiven && record.correctionOfTheTurn && typeof record.correctionOfTheTurn === 'object'
        ? record.correctionOfTheTurn
        : undefined;

    const validated = tutorTurnSchema.parse({
      ...record,
      correctionOfTheTurn: normalizedCorrection,
      quickReplies: Array.isArray(record.quickReplies) ? record.quickReplies.slice(0, 3) : [],
      hintChips: Array.isArray(record.hintChips) ? record.hintChips.slice(0, 3) : [],
      isWrapUp: isWrapUpTurn,
      source: 'gemini',
    });
    return validated;
  } catch (err) {
    console.warn(
      '[ai] Gemini turn fallback to scripted:',
      err instanceof Error ? err.message.slice(0, 120) : 'unknown error',
    );
    return nextTurn(params);
  }
}

const sessionFeedbackSchema = z.object({
  summary: z.string().min(10).max(500),
  homeworkDrills: z
    .array(
      z.object({
        title: z.string().min(3).max(80),
        type: z.enum(['SHADOWING', 'MINIMAL_PAIRS', 'RETELL', 'FILLER_FAST']),
        description: z.string().min(8).max(240),
        prompt: z.string().min(5).max(220),
      }),
    )
    .min(1)
    .max(3),
});

export async function generateSessionFeedback(params: {
  scenarioTitle: string;
  userTranscripts: string[];
  wpmAvg: number;
  fillerCount: number;
  cefrEstimate: string;
  clientOverride?: GoogleGenAI | null;
}): Promise<{ summary: string; customDrills?: Omit<HomeworkDrill, 'id' | 'userId' | 'sessionId' | 'completed'>[] } | null> {
  const ai = params.clientOverride ?? getGeminiClient();
  if (!ai || params.userTranscripts.length === 0) return null;

  try {
    const prompt = [
      `Scenario: ${params.scenarioTitle}`,
      `Learner turns:\n${params.userTranscripts.slice(-6).map((t, i) => `${i + 1}. "${t}"`).join('\n')}`,
      `Metrics: ${params.wpmAvg} WPM, ${params.fillerCount} fillers, CEFR estimate ${params.cefrEstimate}.`,
      'Write a warm, specific 2-sentence coaching summary and 3 short personalized speaking homework drills tied directly to what the learner said.',
    ].join('\n');

    const raw = await callGeminiJson({
      prompt,
      systemInstruction: 'You are EchoRoom’s supportive speaking coach. Keep feedback concise, specific, and motivating.',
      clientOverride: ai,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          homeworkDrills: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                type: { type: 'string', enum: ['SHADOWING', 'MINIMAL_PAIRS', 'RETELL', 'FILLER_FAST'] },
                description: { type: 'string' },
                prompt: { type: 'string' },
              },
              required: ['title', 'type', 'description', 'prompt'],
            },
          },
        },
        required: ['summary', 'homeworkDrills'],
      },
    });

    const parsed = sessionFeedbackSchema.parse(raw);
    return {
      summary: parsed.summary,
      customDrills: parsed.homeworkDrills.map((d) => ({
        title: d.title,
        type: d.type,
        description: d.description,
        content: { prompt: d.prompt },
      })),
    };
  } catch (err) {
    console.warn(
      '[ai] Gemini session feedback fallback to local:',
      err instanceof Error ? err.message.slice(0, 120) : 'unknown error',
    );
    return null;
  }
}
