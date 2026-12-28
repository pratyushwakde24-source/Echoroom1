import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import clubScripts from './fixtures/club-scripts.json';
import { store } from './src/server/store.ts';
import { realtimeHub } from './src/server/realtime.ts';
import { generateTutorTurn, getAiMode } from './src/server/ai.ts';
import { scorePronunciation } from './src/lib/pronunciation/scorer.ts';
import { detectFillers } from './src/lib/fluency/fillers.ts';
import { calculateAverageWpm } from './src/lib/fluency/wpm.ts';
import { classifyUtteranceSentiment } from './src/lib/fluency/scorer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getRtcConfig() {
  const hasAgora =
    process.env.DEMO_MODE !== 'mock' &&
    Boolean(process.env.AGORA_APP_ID?.trim()) &&
    Boolean(process.env.AGORA_APP_CERTIFICATE?.trim());
  return {
    rtcMode: (hasAgora ? 'LIVE' : 'SIM') as 'SIM' | 'LIVE',
    aiMode: getAiMode(),
    agoraAppId: hasAgora ? process.env.AGORA_APP_ID!.trim() : null,
  };
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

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

  app.post('/api/tutor/turn', async (req, res) => {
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

  app.post('/api/session', (req, res) => {
    const { scenarioId = 'job-interview', mode = 'AI_TUTOR' } = req.body ?? {};
    const session = store.createSession({ scenarioId, mode });
    res.status(201).json({ session });
  });

  app.post('/api/session/:id/utterance', (req, res) => {
    const session = store.getSession(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    const { speaker = 'USER', speakerName, text = '', startMs = 0, endMs = 4000, correction } = req.body ?? {};
    const durationSec = Math.max(2, (endMs - startMs) / 1000);
    const fillers = detectFillers(text, durationSec).matches;
    const wpm = req.body?.wpm ?? calculateAverageWpm(text, durationSec);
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

  app.post('/api/session/:id/end', (req, res) => {
    try {
      const { durationSec = 90, pauseCount = 1, longestPauseSec = 1.6, timelinePoints, customSummary, keyFix } = req.body ?? {};
      const result = store.endSession({
        sessionId: req.params.id,
        durationSec,
        pauseCount,
        longestPauseSec,
        timelinePoints,
        customSummary,
        keyFix,
      });
      realtimeHub.broadcast(`session:${req.params.id}`, 'session:ended', result);
      res.json(result);
    } catch (error) {
      res.status(404).json({ error: error instanceof Error ? error.message : 'Session not found' });
    }
  });

  app.get('/api/session/:id/stream', (req, res) => {
    const unsubscribe = realtimeHub.subscribe(`session:${req.params.id}`, res);
    req.on('close', unsubscribe);
  });

  app.post('/api/pronunciation/score', (req, res) => {
    const { targetId, recognizedText = '' } = req.body ?? {};
    if (!targetId) {
      res.status(400).json({ error: 'targetId is required' });
      return;
    }
    const rawAttempt = scorePronunciation({
      targetId,
      recognizedText,
      userId: store.getUser().id,
    });
    const saved = store.savePronunciationAttempt(rawAttempt);
    res.json(saved);
  });

  app.get('/api/agora/token', (req, res) => {
    const cfg = getRtcConfig();
    const channel = String(req.query.channel ?? 'echoroom-demo');
    const role = String(req.query.role ?? 'speaker');

    if (cfg.rtcMode === 'SIM') {
      res.json({
        mode: 'SIM',
        channel,
        role,
        token: null,
        message: 'Running in deterministic SIM mode (no Agora credentials required).',
      });
      return;
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const signature = crypto
      .createHmac('sha256', process.env.AGORA_APP_CERTIFICATE!)
      .update(`${process.env.AGORA_APP_ID}:${channel}:${role}:${expiresAt}`)
      .digest('hex');

    res.json({
      mode: 'LIVE',
      channel,
      role,
      appId: cfg.agoraAppId,
      expiresAt,
      token: `${expiresAt}.${signature}`,
    });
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
    const { type, participantId, text, senderId, senderName, word, meaning, example } = req.body ?? {};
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

  app.get('/api/progress', (_req, res) => {
    res.json(store.getProgress());
  });

  app.post('/api/homework/:id/complete', (req, res) => {
    const result = store.completeHomework(req.params.id);
    if (!result) {
      res.status(404).json({ error: 'Homework drill not found' });
      return;
    }
    res.json(result);
  });

  return app;
}

async function startServer() {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EchoRoom server listening on http://localhost:${PORT} (${getRtcConfig().rtcMode} mode)`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
