import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import agoraTokenPkg from 'agora-token';
import clubScripts from './fixtures/club-scripts.json';
import { store } from './src/server/store.ts';
import { realtimeHub } from './src/server/realtime.ts';
import { generateSessionFeedback, generateTutorTurn, getAiMode, getGeminiModel } from './src/server/ai.ts';
import { checkDatabaseHealth, closePool, isPostgresConfigured } from './src/server/db/pool.ts';
import { runMigrations } from './src/server/db/migrations.ts';
import {
  authenticateUser,
  changeUserPassword,
  createPasswordResetToken,
  getAuthStorageMode,
  isTeacherAssignedToStudent,
  registerUser,
  resetPasswordWithToken,
  revokeSession,
  verifyEmailToken,
} from './src/server/auth/service.ts';
import {
  attachAuth,
  clearSessionCookie,
  requireAuth,
  requireRole,
  setSessionCookie,
  verifyCsrfOrigin,
} from './src/server/auth/middleware.ts';
import { isEmailConfigured, sendAuthEmail } from './src/server/auth/email.ts';

const { RtcTokenBuilder, RtcRole } = agoraTokenPkg;
import { scorePronunciation } from './src/lib/pronunciation/scorer.ts';
import { detectFillers } from './src/lib/fluency/fillers.ts';
import { calculateAverageWpm } from './src/lib/fluency/wpm.ts';
import { classifyUtteranceSentiment } from './src/lib/fluency/scorer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const createSessionSchema = z.object({
  scenarioId: z.string().min(1).max(80).default('job-interview'),
  mode: z.enum(['AI_TUTOR', 'CLUB', 'PRONUNCIATION', 'CLASS']).default('AI_TUTOR'),
});

const utteranceSchema = z.object({
  speaker: z.enum(['USER', 'AI', 'COACH']).default('USER'),
  speakerName: z.string().max(80).optional(),
  text: z.string().max(2000).default(''),
  startMs: z.number().finite().min(0).default(0),
  endMs: z.number().finite().min(0).default(4000),
  wpm: z.number().finite().min(0).max(400).optional(),
  correction: z
    .object({
      userSaid: z.string(),
      betterSay: z.string(),
      why: z.string(),
    })
    .optional(),
});

const endSessionSchema = z.object({
  durationSec: z.number().finite().min(1).max(7200).default(90),
  pauseCount: z.number().int().min(0).max(500).default(1),
  longestPauseSec: z.number().finite().min(0).max(300).default(1.6),
  timelinePoints: z
    .array(
      z.object({
        sec: z.number().finite().min(0),
        wpm: z.number().finite().min(0).max(400),
        fillers: z.number().int().min(0),
        isPause: z.boolean(),
      }),
    )
    .optional(),
  customSummary: z.string().max(1000).optional(),
  keyFix: z
    .object({
      userSaid: z.string(),
      betterSay: z.string(),
      why: z.string(),
    })
    .optional(),
});

const pronunciationScoreSchema = z.object({
  targetId: z.string().min(1).max(80),
  recognizedText: z.string().max(1000).default(''),
});

const clubActionSchema = z.object({
  type: z.enum(['message', 'nudge', 'power_card', 'breakout', 'reunite', 'lightning', 'kudos']),
  participantId: z.string().max(80).optional(),
  text: z.string().max(1200).optional(),
  senderId: z.string().max(80).optional(),
  senderName: z.string().max(80).optional(),
  word: z.string().max(80).optional(),
  meaning: z.string().max(240).optional(),
  example: z.string().max(400).optional(),
});

function getRtcConfig() {
  const hasAgoraCreds =
    process.env.DEMO_MODE !== 'mock' &&
    Boolean(process.env.AGORA_APP_ID?.trim()) &&
    Boolean(process.env.AGORA_APP_CERTIFICATE?.trim());
  return {
    rtcMode: (hasAgoraCreds ? 'LIVE' : 'SIM') as 'SIM' | 'LIVE',
    aiMode: getAiMode(),
    aiModel: getAiMode() === 'gemini' ? getGeminiModel() : null,
    agoraAppId: hasAgoraCreds ? process.env.AGORA_APP_ID!.trim() : null,
    agoraConfigured: hasAgoraCreds,
    rtcDetail: hasAgoraCreds
      ? 'Agora credentials & real RtcTokenBuilder ready; rooms display LIVE after channel join succeeds.'
      : 'Running deterministic zero-key SIM transport.',
  };
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Lightweight security headers (zero extra dependencies)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  // Request ID & structured JSON logging (never logs secrets, tokens, or bodies)
  app.use((req, res, next) => {
    const reqId = (req.headers['x-request-id'] as string | undefined)?.slice(0, 64) || crypto.randomUUID();
    res.setHeader('X-Request-Id', reqId);
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/') && process.env.NODE_ENV !== 'test') {
        console.log(
          JSON.stringify({
            level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
            reqId,
            method: req.method,
            path: req.path,
            status: res.statusCode,
            durationMs: Date.now() - start,
          }),
        );
      }
    });
    next();
  });

  // Strict CORS allowlist for split frontend/backend hosting
  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  if (allowedOrigin) {
    app.use((req, res, next) => {
      const origin = req.headers.origin;
      if (origin === allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Request-Id');
      }
      if (req.method === 'OPTIONS') {
        res.status(origin === allowedOrigin ? 204 : 403).end();
        return;
      }
      next();
    });
  }

  // Simple sliding-window in-memory rate limiter for expensive endpoints
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const rateLimit = (maxPerMinute: number): express.RequestHandler => (req, res, next) => {
    const key = `${req.path}:${req.ip || 'local'}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (bucket.count >= maxPerMinute) {
      res.status(429).json({ error: 'Too many requests — please wait a moment and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };

  // Liveness check for Render / Railway / uptime monitors (zero secrets)
  app.get('/api/health', (_req, res) => {
    const cfg = getRtcConfig();
    res.json({
      status: 'ok',
      uptimeSec: Math.round(process.uptime()),
      aiMode: cfg.aiMode,
      agoraConfigured: cfg.agoraConfigured,
      timestamp: new Date().toISOString(),
    });
  });

  // Attach authenticated user from HttpOnly server-side session cookie + CSRF check
  app.use('/api', verifyCsrfOrigin, attachAuth);

  // Dependency readiness check (honestly reports Postgres + Auth status)
  app.get('/api/ready', async (_req, res) => {
    const cfg = getRtcConfig();
    const pgConfigured = isPostgresConfigured();
    const dbHealth = pgConfigured ? await checkDatabaseHealth() : { ok: true, mode: 'local_json_ephemeral' };
    const isDurable = pgConfigured && Boolean(dbHealth.ok);
    res.status(pgConfigured && !dbHealth.ok ? 503 : 200).json({
      status: pgConfigured && !dbHealth.ok ? 'degraded' : 'ready',
      deploymentTier: isDurable ? 'production_db_ready' : 'demo_only',
      checks: {
        store: {
          ok: dbHealth.ok,
          mode: pgConfigured ? 'postgresql' : 'local_json_ephemeral',
          durable: isDurable,
          ...(pgConfigured && 'latencyMs' in dbHealth && dbHealth.latencyMs !== undefined
            ? { latencyMs: dbHealth.latencyMs }
            : {}),
        },
        auth: {
          ok: true,
          implemented: true,
          storageMode: getAuthStorageMode(),
          emailConfigured: isEmailConfigured(),
        },
        ai: {
          ok: true,
          mode: cfg.aiMode,
        },
        rtc: {
          ok: true,
          mode: cfg.agoraConfigured ? 'agora_token_ready' : 'sim',
        },
      },
      timestamp: new Date().toISOString(),
    });
  });

  // =========================================================================
  // Phase 15 Authentication & RBAC API Routes
  // =========================================================================
  const registerSchema = z.object({
    email: z.string().email().max(255),
    password: z.string().min(8).max(128),
    name: z.string().min(2).max(120),
    role: z.enum(['LEARNER', 'TEACHER']).optional(),
  });

  const loginSchema = z.object({
    email: z.string().email().max(255),
    password: z.string().min(1).max(128),
  });

  const resetSchema = z.object({
    token: z.string().min(10).max(200),
    newPassword: z.string().min(8).max(128),
  });

  const changePwdSchema = z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
  });

  app.post('/api/auth/register', rateLimit(20), async (req, res) => {
    const parsed = registerSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid name, email, and password (min 8 chars).' });
      return;
    }
    try {
      const { user, rawVerifyToken } = await registerUser(parsed.data);
      const emailResult = await sendAuthEmail({
        to: user.email,
        subject: 'Verify your EchoRoom account',
        html: `<p>Welcome to EchoRoom, ${user.name}! Verification token: <code>${rawVerifyToken}</code></p>`,
      });
      res.status(201).json({
        user,
        emailVerification: {
          delivered: emailResult.delivered,
          provider: emailResult.provider,
          message: emailResult.message,
          ...(process.env.NODE_ENV !== 'production' && !emailResult.delivered ? { devVerifyToken: rawVerifyToken } : {}),
        },
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        // Generic conflict message to limit enumeration risk
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      res.status(500).json({ error: 'Unable to register account right now.' });
    }
  });

  app.post('/api/auth/login', rateLimit(25), async (req, res) => {
    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const result = await authenticateUser({
      email: parsed.data.email,
      password: parsed.data.password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    if (!result) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    setSessionCookie(res, result.rawSessionToken, result.expiresAt);
    res.json({ user: result.user });
  });

  app.post('/api/auth/logout', async (req, res) => {
    if (req.sessionToken) {
      await revokeSession(req.sessionToken);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: req.authUser, authStorageMode: getAuthStorageMode(), emailConfigured: isEmailConfigured() });
  });

  app.post('/api/auth/verify-email', rateLimit(20), async (req, res) => {
    const token = String(req.body?.token ?? '');
    if (!token) {
      res.status(400).json({ error: 'Verification token is required.' });
      return;
    }
    const ok = await verifyEmailToken(token);
    if (!ok) {
      res.status(400).json({ error: 'Invalid or expired verification token.' });
      return;
    }
    res.json({ verified: true });
  });

  app.post('/api/auth/forgot-password', rateLimit(15), async (req, res) => {
    const email = String(req.body?.email ?? '');
    if (!email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    const rawToken = await createPasswordResetToken(email);
    let emailDelivered = false;
    if (rawToken) {
      const emailRes = await sendAuthEmail({
        to: email,
        subject: 'Reset your EchoRoom password',
        html: `<p>Your EchoRoom password reset token: <code>${rawToken}</code></p>`,
      });
      emailDelivered = emailRes.delivered;
    }
    // Always return generic 200 to prevent account enumeration
    res.json({
      message: 'If an account matches that email, reset instructions have been processed.',
      emailDelivered,
      ...(process.env.NODE_ENV !== 'production' && rawToken && !emailDelivered ? { devResetToken: rawToken } : {}),
    });
  });

  app.post('/api/auth/reset-password', rateLimit(15), async (req, res) => {
    const parsed = resetSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid token and new password (min 8 chars) are required.' });
      return;
    }
    const ok = await resetPasswordWithToken(parsed.data.token, parsed.data.newPassword);
    if (!ok) {
      res.status(400).json({ error: 'Invalid or expired reset token.' });
      return;
    }
    clearSessionCookie(res);
    res.json({ reset: true });
  });

  app.post('/api/auth/change-password', requireAuth, async (req, res) => {
    const parsed = changePwdSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Current password and new password (min 8 chars) are required.' });
      return;
    }
    const ok = await changeUserPassword(req.authUser!.id, parsed.data.currentPassword, parsed.data.newPassword);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    clearSessionCookie(res);
    res.json({ changed: true });
  });

  // Protected RBAC + Tenant Isolation routes (Teacher Cockpit / Admin)
  app.get('/api/teacher/students/:studentId/summary', requireRole('TEACHER', 'ADMIN'), async (req, res) => {
    const actor = req.authUser!;
    const targetStudentId = String(req.params.studentId);
    if (actor.role !== 'ADMIN') {
      const assigned = await isTeacherAssignedToStudent(actor.id, targetStudentId);
      if (!assigned) {
        res.status(403).json({ error: 'You are not assigned to this student.' });
        return;
      }
    }
    res.json({
      studentId: targetStudentId,
      authorizedBy: actor.role,
      note: 'Teacher-student relationship verified server-side.',
    });
  });

  app.get('/api/admin/status', requireRole('ADMIN'), (_req, res) => {
    res.json({
      authStorageMode: getAuthStorageMode(),
      postgresConfigured: isPostgresConfigured(),
      emailConfigured: isEmailConfigured(),
    });
  });

  // Protected learner-scoped profile endpoint (never trusts client-supplied userId)
  app.get('/api/me/overview', requireAuth, (req, res) => {
    res.json({
      user: req.authUser,
      message: 'Scoped strictly to authenticated server-side session.',
    });
  });

  app.get('/api/config', (_req, res) => {
    res.json(getRtcConfig());
  });

  app.get('/api/scenarios', (_req, res) => {
    res.json({ scenarios: store.getScenarios() });
  });

  app.get('/api/scenarios/:id', (req, res) => {
    const scenario = store.getScenario(req.params.id);
    if (!scenario) {
      res.status(404).json({ error: 'Scenario not found' });
      return;
    }
    res.json({ scenario });
  });

  app.post('/api/tutor/turn', rateLimit(40), async (req, res) => {
    try {
      const { scenarioId, history = [], userUtterance = '', silenceSec = 0, correctionAlreadyGiven = false, userMetrics } = req.body ?? {};
      const scenario = store.getScenario(scenarioId) ?? store.getScenarios()[0];
      const result = await generateTutorTurn({
        scenario,
        history,
        userUtterance,
        silenceSec,
        correctionAlreadyGiven,
        userMetrics,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to generate tutor turn' });
    }
  });

function isStrictAuthMode(): boolean {
  return process.env.REQUIRE_AUTH === 'true' || isPostgresConfigured();
}

const VALID_AGORA_CHANNEL_RE = /^(echoroom-club-(tech-ai|travel-stories|debate-night)|room-[a-z0-9-]+|echoroom-[a-z0-9-]+)$/;

  app.post('/api/session', (req, res) => {
    if (isStrictAuthMode() && !req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const parsed = createSessionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session payload', details: parsed.error.flatten() });
      return;
    }
    const ownerId = req.authUser?.id;
    const session = store.createSession({
      scenarioId: parsed.data.scenarioId,
      mode: parsed.data.mode,
      userId: ownerId,
    });
    res.status(201).json({ session });
  });

  app.post('/api/session/:id/utterance', (req, res) => {
    if (isStrictAuthMode() && !req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const session = store.getSession(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    if (isStrictAuthMode() && session.userId !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Forbidden: session belongs to another learner.' });
      return;
    }
    const parsed = utteranceSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid utterance payload', details: parsed.error.flatten() });
      return;
    }
    const { speaker, speakerName, text, startMs, endMs, correction } = parsed.data;
    const durationSec = Math.max(2, (endMs - startMs) / 1000);
    const fillers = detectFillers(text, durationSec).matches;
    const wpm = parsed.data.wpm ?? calculateAverageWpm(text, durationSec);
    const sentiment = classifyUtteranceSentiment(text, fillers.length, wpm);

    const utterance = store.addUtterance({
      sessionId: session.id,
      speaker,
      speakerName,
      text,
      startMs,
      endMs,
      wpm,
      fillers,
      sentiment,
      correction,
    });

    realtimeHub.broadcast(`session:${session.id}`, 'utterance', utterance);
    res.status(201).json({ utterance });
  });

  app.post('/api/session/:id/end', async (req, res) => {
    if (isStrictAuthMode() && !req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const parsed = endSessionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid end-session payload', details: parsed.error.flatten() });
      return;
    }
    const existing = store.getSession(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    if (isStrictAuthMode() && existing.userId !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Forbidden: session belongs to another learner.' });
      return;
    }
    try {
      const { durationSec, pauseCount, longestPauseSec, timelinePoints, customSummary, keyFix } = parsed.data;
      const userTranscripts = store
        .getSessionUtterances(req.params.id)
        .filter((u) => u.speaker === 'USER')
        .map((u) => u.text);
      const aiFeedback =
        !customSummary && getAiMode() === 'gemini' && userTranscripts.length > 0
          ? await generateSessionFeedback({
              scenarioTitle: existing.scenarioTitle,
              userTranscripts,
              wpmAvg: existing.wpmAvg || Math.round((userTranscripts.join(' ').split(/\s+/).length / Math.max(15, durationSec)) * 60),
              fillerCount: existing.fillerCount,
              cefrEstimate: existing.cefrEstimate,
            })
          : null;

      const result = store.endSession({
        sessionId: req.params.id,
        durationSec,
        pauseCount,
        longestPauseSec,
        timelinePoints,
        customSummary: customSummary ?? aiFeedback?.summary,
        keyFix,
        customHomework: aiFeedback?.customDrills,
      });
      realtimeHub.broadcast(`session:${req.params.id}`, 'session:ended', result);
      res.json({ ...result, feedbackSource: aiFeedback ? 'gemini' : 'scripted' });
    } catch (error) {
      res.status(404).json({ error: error instanceof Error ? error.message : 'Session not found' });
    }
  });

  app.get('/api/session/:id/stream', (req, res) => {
    const unsubscribe = realtimeHub.subscribe(`session:${req.params.id}`, res);
    req.on('close', unsubscribe);
  });

  app.post('/api/pronunciation/score', (req, res) => {
    const parsed = pronunciationScoreSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'targetId is required', details: parsed.error.flatten() });
      return;
    }
    const { targetId, recognizedText } = parsed.data;
    const rawAttempt = scorePronunciation({
      targetId,
      recognizedText,
      userId: store.getUser().id,
    });
    const saved = store.savePronunciationAttempt(rawAttempt);
    res.json({
      ...saved,
      scoringMethod: 'transcript_heuristic',
      disclaimer: 'Scores are transcript-derived estimates comparing recognized text against target words and common substitution patterns (not acoustic phoneme alignment).',
    });
  });

  app.get('/api/agora/token', rateLimit(60), (req, res) => {
    if (isStrictAuthMode() && !req.authUser) {
      res.status(401).json({ error: 'Authentication required for Agora token generation.' });
      return;
    }
    const cfg = getRtcConfig();
    const rawChannel = String(req.query.channel ?? 'echoroom-club-tech-ai').trim();
    if (!VALID_AGORA_CHANNEL_RE.test(rawChannel)) {
      res.status(400).json({ error: 'Unauthorized or invalid channel name.' });
      return;
    }
    const channel = rawChannel.slice(0, 64);
    const roleParam = req.query.role === 'observer' ? 'observer' : 'speaker';
    // Server-controlled UID (never blindly trust arbitrary negative/out-of-range UIDs)
    const uid = Math.floor(100_000 + Math.random() * 899_999);

    if (!cfg.agoraConfigured || !cfg.agoraAppId || !process.env.AGORA_APP_CERTIFICATE?.trim()) {
      res.json({
        mode: 'SIM',
        channel,
        role: roleParam,
        uid,
        token: null,
        placeholder: true,
        message: 'Running in deterministic SIM mode (no Agora credentials required).',
      });
      return;
    }

    try {
      const appId = cfg.agoraAppId;
      const appCertificate = process.env.AGORA_APP_CERTIFICATE!.trim();
      const rtcRole = roleParam === 'observer' ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;
      const expireSeconds = 3600;
      const expiresAt = Math.floor(Date.now() / 1000) + expireSeconds;

      const token = RtcTokenBuilder.buildTokenWithUid(
        appId,
        appCertificate,
        channel,
        uid,
        rtcRole,
        expireSeconds,
        expireSeconds,
      );

      res.json({
        mode: 'LIVE',
        channel,
        role: roleParam,
        uid,
        appId,
        expiresAt,
        token,
        placeholder: false,
      });
    } catch (err) {
      console.warn('[rtc] Failed to build Agora token:', err instanceof Error ? err.message.slice(0, 80) : 'unknown');
      res.status(500).json({
        mode: 'SIM',
        channel,
        role: roleParam,
        token: null,
        placeholder: true,
        error: 'Unable to generate Agora RTC token — check server credentials.',
      });
    }
  });

  app.get('/api/clubs', (_req, res) => {
    res.json({ rooms: store.getClubRooms() });
  });

  app.get('/api/clubs/:roomId', (req, res) => {
    const room = store.getClubRoom(req.params.roomId);
    if (!room) {
      res.status(404).json({ error: 'Club room not found' });
      return;
    }
    res.json({ room });
  });

  app.get('/api/clubs/:roomId/stream', (req, res) => {
    const unsubscribe = realtimeHub.subscribe(`club:${req.params.roomId}`, res);
    req.on('close', unsubscribe);
  });

  app.post('/api/clubs/:roomId/action', (req, res) => {
    const { roomId } = req.params;
    const parsed = clubActionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid club action', details: parsed.error.flatten() });
      return;
    }
    const { type, participantId, text, senderId, senderName, word, meaning, example } = parsed.data;
    const script = (clubScripts as { id: string; powerCards: { word: string; meaning: string; example: string }[]; lightningPrompt: string; kudosTemplates: string[] }[]).find(
      (r) => r.id === roomId,
    );

    const updated = store.updateClubRoom(roomId, (room) => {
      const now = Date.now();
      if (type === 'message' && text) {
        const isUser = senderId === 'p-minh' || !senderId;
        room.messages.push({
          id: `msg-${now}-${Math.floor(Math.random() * 1000)}`,
          roomId,
          senderId: senderId ?? 'p-minh',
          senderName: senderName ?? store.getUser().name,
          role: isUser ? 'USER' : senderId === 'coach-aria' ? 'COACH' : 'MEMBER',
          text,
          timestamp: now,
        });
        const target = room.participants.find((p) => p.id === (senderId ?? 'p-minh'));
        if (target) {
          target.speakingTimeSec += 12;
          target.silentSec = 0;
          target.lastLine = text;
          target.fluencyScore = Math.min(97, target.fluencyScore + 2);
          target.wpm = Math.min(148, Math.max(108, target.wpm + 3));
        }
        if (isUser) {
          store.unlockBadge('club-catalyst');
        }
        const nextBucket = Math.min(7, Math.floor((room.messages.length - 1) / 2) % 8);
        room.heatmap.push({
          participantId: senderId ?? 'p-minh',
          bucketIndex: nextBucket,
          fluency: target?.fluencyScore ?? 80,
          speaking: true,
        });
      } else if (type === 'nudge' && participantId) {
        const target = room.participants.find((p) => p.id === participantId);
        if (target) {
          target.silentSec = 0;
          target.silentAlerts += 1;
          room.messages.push({
            id: `nudge-${now}`,
            roomId,
            senderId: 'teacher',
            senderName: 'Coach Hint',
            role: 'NUDGE',
            text: text ?? `Hey ${target.name}, we'd love your quick take! Try starting with: "In my experience..."`,
            targetParticipantId: target.id,
            timestamp: now,
          });
        }
      } else if (type === 'power_card') {
        const fallbackCard = script?.powerCards[room.messages.length % (script.powerCards.length || 1)] ?? {
          word: 'breathtaking',
          meaning: 'astonishing or awe-inspiring',
          example: 'The drop in real-time voice latency feels breathtaking.',
        };
        const card = {
          id: `pc-${now}`,
          word: word ?? fallbackCard.word,
          meaning: meaning ?? fallbackCard.meaning,
          example: example ?? fallbackCard.example,
          droppedAt: now,
        };
        room.activePowerCard = card;
        room.messages.push({
          id: `msg-pc-${now}`,
          roomId,
          senderId: 'coach-aria',
          senderName: 'Aria (AI Coach)',
          role: 'COACH',
          text: `Vocabulary Power Card dropped! Try using "${card.word}" in your next turn.`,
          powerCard: card,
          timestamp: now,
        });
      } else if (type === 'breakout') {
        room.breakoutActive = true;
        room.breakoutPrompts = {
          A: 'Room A: Share one concrete habit that keeps your speaking relaxed under pressure.',
          B: 'Room B: Debate whether AI feedback helps beginners speak sooner.',
        };
        room.participants.forEach((p, idx) => {
          p.breakoutGroup = idx % 2 === 0 ? 'A' : 'B';
        });
        room.messages.push({
          id: `msg-bo-${now}`,
          roomId,
          senderId: 'coach-aria',
          senderName: 'Aria (AI Coach)',
          role: 'SYSTEM',
          text: 'Breakout pairs opened! Participants split into Room A and Room B with focused coach prompts.',
          timestamp: now,
        });
      } else if (type === 'reunite') {
        room.breakoutActive = false;
        room.participants.forEach((p) => {
          p.breakoutGroup = null;
        });
        room.messages.push({
          id: `msg-ru-${now}`,
          roomId,
          senderId: 'coach-aria',
          senderName: 'Aria (AI Coach)',
          role: 'SYSTEM',
          text: 'Welcome back to the main circle! Share one takeaway from your breakout pair.',
          timestamp: now,
        });
      } else if (type === 'lightning') {
        room.lightningRoundActive = !room.lightningRoundActive;
        if (room.lightningRoundActive) {
          room.messages.push({
            id: `msg-lr-${now}`,
            roomId,
            senderId: 'coach-aria',
            senderName: 'Aria (AI Coach)',
            role: 'COACH',
            text: script?.lightningPrompt ?? '60-second Lightning Round! Give a crisp two-sentence take with zero fillers!',
            timestamp: now,
          });
        }
      } else if (type === 'kudos') {
        room.messages.push({
          id: `msg-ku-${now}`,
          roomId,
          senderId: 'coach-aria',
          senderName: 'Aria (AI Coach)',
          role: 'COACH',
          text: script?.kudosTemplates[0] ?? 'Amazing energy everyone! Clear phrasing and warm turn-taking.',
          timestamp: now,
        });
      }
      if (room.messages.length > 40) {
        room.messages = room.messages.slice(-40);
      }
    });

    if (!updated) {
      res.status(404).json({ error: 'Club room not found' });
      return;
    }

    realtimeHub.broadcast(`club:${roomId}`, 'room:updated', { room: updated, actionType: type });
    res.json({ room: updated });
  });

  app.get('/api/progress', (req, res) => {
    if (isStrictAuthMode() && !req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const scopeUserId = isStrictAuthMode() ? req.authUser!.id : undefined;
    res.json(store.getProgress(scopeUserId));
  });

  app.post('/api/homework/:id/complete', (req, res) => {
    if (isStrictAuthMode() && !req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const ownerUserId = isStrictAuthMode() ? req.authUser!.id : undefined;
    const result = store.completeHomework(req.params.id, ownerUserId);
    if (result === 'FORBIDDEN') {
      res.status(403).json({ error: 'Forbidden: homework belongs to another learner.' });
      return;
    }
    if (!result) {
      res.status(404).json({ error: 'Homework drill not found' });
      return;
    }
    res.json(result);
  });

  // Safe global error handler — never leaks stack traces or secrets to clients
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const reqId = res.getHeader('X-Request-Id');
    console.error(
      JSON.stringify({
        level: 'error',
        reqId,
        error: err.message?.slice(0, 160) || 'Unhandled server error',
      }),
    );
    if (res.headersSent) return;
    res.status(500).json({ error: 'Internal server error', requestId: reqId ?? null });
  });

  return app;
}

async function startServer() {
  // Automatically apply versioned PostgreSQL migrations on startup when DATABASE_URL is set.
  // Essential for Render Free tier (which has no interactive SSH shell).
  if (isPostgresConfigured()) {
    try {
      const mig = await runMigrations();
      console.log(JSON.stringify({ level: 'info', event: 'migrations_ready', ...mig }));
    } catch (err) {
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'migrations_failed',
          error: err instanceof Error ? err.message.slice(0, 160) : 'Migration error',
        }),
      );
      if (process.env.NODE_ENV === 'production') {
        process.exit(1);
      }
    }
  }

  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const fallbackDistPath = path.resolve(process.cwd(), 'dist');
    const staticRoot = path.basename(__dirname) === 'dist' ? __dirname : distPath;
    const resolvedStatic = staticRoot || fallbackDistPath;
    app.use(express.static(resolvedStatic));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(resolvedStatic, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    const cfg = getRtcConfig();
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'server_started',
        port: PORT,
        nodeEnv: process.env.NODE_ENV || 'development',
        aiMode: cfg.aiMode,
        agoraConfigured: cfg.agoraConfigured,
        storageMode: isPostgresConfigured() ? 'postgresql' : 'local_json_ephemeral',
        deploymentTier: isPostgresConfigured() ? 'production_db_ready' : 'demo_only',
      }),
    );
  });

  const shutdown = (signal: string) => {
    console.log(JSON.stringify({ level: 'info', event: 'server_shutdown', signal }));
    server.close(() => {
      void closePool().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
