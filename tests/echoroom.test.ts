import { describe, expect, it } from 'vitest';
import transcripts from '../fixtures/transcripts.fixture.json';
import { calculateAverageWpm, calculateRollingWpm } from '../src/lib/fluency/wpm.ts';
import { detectFillers } from '../src/lib/fluency/fillers.ts';
import { evaluatePause } from '../src/lib/fluency/pauses.ts';
import { mapScoreToCefr, scoreFluency, classifyUtteranceSentiment, getUniqueWordRatio } from '../src/lib/fluency/scorer.ts';
import { SCENARIOS, nextTurn, tutorTurnSchema } from '../src/lib/ai/tutor.ts';
import { scorePronunciation } from '../src/lib/pronunciation/scorer.ts';
import { SimRTCClient } from '../src/lib/rtc/sim-engine.ts';
import { AgoraRTCClient } from '../src/lib/rtc/agora-engine.ts';
import { generateTutorTurn } from '../src/server/ai.ts';
import { createSeedData } from '../src/server/store.ts';
import { createApp } from '../server.ts';

describe('Fluency Engine (100% local)', () => {
  it('computes accurate average and rolling WPM', () => {
    expect(calculateAverageWpm(transcripts.clean.text, transcripts.clean.durationSec)).toBeGreaterThanOrEqual(105);
    const words = [
      { word: 'hello', tsMs: 1000 },
      { word: 'world', tsMs: 2000 },
      { word: 'this', tsMs: 3000 },
      { word: 'feels', tsMs: 4000 },
      { word: 'great', tsMs: 5000 },
    ];
    expect(calculateRollingWpm(words, 5000, 10_000)).toBeGreaterThan(40);
  });

  it('detects English and Vietnamese transfer fillers', () => {
    const res = detectFillers(transcripts.fillerHeavy.text, transcripts.fillerHeavy.durationSec);
    expect(res.count).toBeGreaterThanOrEqual(8);
    expect(res.matches).toContain('um');
    expect(res.matches).toContain('à');
    expect(res.matches).toContain('kiểu');
    expect(res.matches).toContain('you know');
  });

  it('flags pauses exceeding 1.5s threshold', () => {
    const shortGap = evaluatePause(1000, 2200, 0, 0, false);
    expect(shortGap.inPause).toBe(false);
    expect(shortGap.pauseCount).toBe(0);

    const longGap = evaluatePause(1000, 3200, 0, 0, false);
    expect(longGap.inPause).toBe(true);
    expect(longGap.newlyTriggered).toBe(true);
    expect(longGap.pauseCount).toBe(1);
    expect(longGap.longestPauseSec).toBe(2.2);
  });

  it('maps clean vs filler-heavy transcripts into accurate CEFR bands', () => {
    const clean = scoreFluency({
      transcript: transcripts.clean.text,
      durationSec: transcripts.clean.durationSec,
      pauseCount: transcripts.clean.pauseCount,
      longestPauseSec: transcripts.clean.longestPauseSec,
    });
    const heavy = scoreFluency({
      transcript: transcripts.fillerHeavy.text,
      durationSec: transcripts.fillerHeavy.durationSec,
      pauseCount: transcripts.fillerHeavy.pauseCount,
      longestPauseSec: transcripts.fillerHeavy.longestPauseSec,
    });

    expect(clean.fluencyScore).toBeGreaterThan(heavy.fluencyScore);
    expect(mapScoreToCefr(92)).toBe('C2');
    expect(mapScoreToCefr(72)).toBe('B2');
    expect(mapScoreToCefr(58)).toBe('B1');
  });
});

describe('AI Tutor Brain (mock branching trees)', () => {
  it('reaches wrap-up within 8 turns for every scenario and validates zod schema', () => {
    expect(SCENARIOS.length).toBe(6);

    for (const scenario of SCENARIOS) {
      const history: { speaker: 'USER' | 'AI'; text: string }[] = [];
      let wrapped = false;
      for (let turn = 0; turn < 7; turn++) {
        const res = nextTurn({
          scenario,
          history,
          userUtterance: scenario.openingQuickReplies[0] ?? 'Yes, I agree and feel excited about that.',
        });
        expect(() => tutorTurnSchema.parse(res)).not.toThrow();
        history.push({ speaker: 'USER', text: 'Sample reply' });
        history.push({ speaker: 'AI', text: res.reply });
        if (res.isWrapUp) {
          wrapped = true;
          break;
        }
      }
      expect(wrapped).toBe(true);
    }
  });

  it('triggers graceful silence fallback when silence exceeds 12s', () => {
    const res = nextTurn({
      scenario: SCENARIOS[0],
      history: [],
      userUtterance: '',
      silenceSec: 15,
    });
    expect(res.reply).toBe(SCENARIOS[0].silenceFallback);
  });
});

describe('Pronunciation Scorer', () => {
  it('awards >= 95 for an exact matching reading', () => {
    const perfect = scorePronunciation({
      targetId: 'pt-1',
      recognizedText: 'I think three thousand students passed the test.',
    });
    expect(perfect.overallScore).toBeGreaterThanOrEqual(95);
  });

  it('flags known Vietnamese-speaker substitution patterns', () => {
    const attempt = scorePronunciation({
      targetId: 'pt-1',
      recognizedText: 'I sink three thousand students passed the tes',
    });
    const thinkPhoneme = attempt.phonemeScores.find((p) => p.exampleWord === 'think');
    const testPhoneme = attempt.phonemeScores.find((p) => p.exampleWord === 'test');
    expect(thinkPhoneme?.score).toBeLessThan(70);
    expect(testPhoneme?.score).toBeLessThan(70);
    expect(attempt.worstPhonemes.length).toBeGreaterThan(0);
  });
});

describe('SimRTCClient', () => {
  it('emits join/leave/volume events and keeps latency within 40-120ms', async () => {
    const client = new SimRTCClient([{ uid: 'claire', name: 'Claire', role: 'coach' }]);
    const joined: string[] = [];
    const left: string[] = [];
    const volPeaks: number[] = [];

    client.onUserJoined((p) => joined.push(p.uid));
    client.onUserLeft((p) => left.push(p.uid));
    client.onVolumeIndicator((levels) => {
      if (levels.length > 0) volPeaks.push(levels[0].level);
    });

    await client.join('test-room', 'speaker');
    client.setActiveSpeaker('claire', 0.85);
    for (let i = 0; i < 12; i++) {
      client.emitTick();
      const lat = client.getLatencyMs();
      expect(lat).toBeGreaterThanOrEqual(40);
      expect(lat).toBeLessThanOrEqual(120);
    }

    expect(joined).toContain('claire');
    expect(volPeaks.some((v) => v > 0.3)).toBe(true);

    await client.leave();
    expect(left).toContain('claire');
  });
});

describe('Seed data & Express API smoke tests', () => {
  it('seeds Minh, 6 scenarios, 3 past sessions, 2 pronunciation attempts, and 3 drills', () => {
    const seed = createSeedData();
    expect(seed.user.name).toBe('Minh');
    expect(seed.user.streakDays).toBe(6);
    expect(seed.user.totalSpeakingMinutes).toBe(248);
    expect(seed.scenarios.length).toBe(6);
    expect(seed.sessions.length).toBe(3);
    expect(seed.pronunciationAttempts.length).toBe(2);
    expect(seed.homeworkDrills.length).toBe(3);
  });

  it('serves live session lifecycle and API endpoints cleanly', async () => {
    const savedDemoMode = process.env.DEMO_MODE;
    process.env.DEMO_MODE = 'mock';
    const app = createApp();
    const server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const base = `http://127.0.0.1:${port}`;

    try {
      const cfg = await fetch(`${base}/api/config`).then((r) => r.json());
      expect(['SIM', 'LIVE']).toContain(cfg.rtcMode);

      const scenariosRes = await fetch(`${base}/api/scenarios`).then((r) => r.json());
      expect(scenariosRes.scenarios.length).toBe(6);

      const tokenRes = await fetch(`${base}/api/agora/token?channel=echoroom-demo`).then((r) => r.json());
      expect(tokenRes.channel).toBe('echoroom-demo');

      const created = await fetch(`${base}/api/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: 'job-interview' }),
      }).then((r) => r.json());
      expect(created.session.id).toBeTruthy();

      await fetch(`${base}/api/session/${created.session.id}/utterance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          speaker: 'USER',
          text: 'I led a mobile redesign project that cut load time in half.',
          startMs: 0,
          endMs: 5000,
        }),
      });

      const ended = await fetch(`${base}/api/session/${created.session.id}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationSec: 45, pauseCount: 0, longestPauseSec: 1.0 }),
      }).then((r) => r.json());
      expect(ended.session.fluencyScore).toBeGreaterThan(0);
      expect(ended.newHomework.length).toBe(3);

      const pron = await fetch(`${base}/api/pronunciation/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId: 'pt-1', recognizedText: 'I sink three thousand students passed the tes' }),
      }).then((r) => r.json());
      expect(pron.attempt.overallScore).toBeLessThan(95);

      const progress = await fetch(`${base}/api/progress`).then((r) => r.json());
      expect(progress.sessions.length).toBeGreaterThanOrEqual(3);
    } finally {
      process.env.DEMO_MODE = savedDemoMode;
      server.close();
    }
  });

  it('validates invalid payloads, handles 404s, clubs lifecycle, homework, and SSE headers', async () => {
    const app = createApp();
    const server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const base = `http://127.0.0.1:${port}`;

    try {
      // 404 checks
      const missingScenario = await fetch(`${base}/api/scenarios/does-not-exist`);
      expect(missingScenario.status).toBe(404);
      const missingClub = await fetch(`${base}/api/clubs/does-not-exist`);
      expect(missingClub.status).toBe(404);
      const missingSession = await fetch(`${base}/api/session/does-not-exist/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationSec: 30, pauseCount: 0, longestPauseSec: 0 }),
      });
      expect(missingSession.status).toBe(404);

      // 400 validation checks
      const badPron = await fetch(`${base}/api/pronunciation/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recognizedText: 'missing target' }),
      });
      expect(badPron.status).toBe(400);

      const badClubAction = await fetch(`${base}/api/clubs/tech-ai/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'invalid_action' }),
      });
      expect(badClubAction.status).toBe(400);

      // Health endpoint, readiness endpoint & security headers check
      const healthRes = await fetch(`${base}/api/health`);
      expect(healthRes.status).toBe(200);
      expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(healthRes.headers.get('x-frame-options')).toBe('SAMEORIGIN');
      expect(healthRes.headers.get('x-request-id')).toBeTruthy();
      const health = await healthRes.json();
      expect(health.status).toBe('ok');
      expect(typeof health.uptimeSec).toBe('number');
      expect((health as any).geminiApiKey).toBeUndefined();

      const readyRes = await fetch(`${base}/api/ready`);
      expect(readyRes.status).toBe(200);
      const ready = await readyRes.json();
      expect(ready.status).toBe('ready');
      expect(ready.deploymentTier).toBe('demo_only');
      expect(ready.checks.store.durable).toBe(false);
      expect(ready.checks.auth.implemented).toBe(true);

      // Honest RTC config check
      const cfg = await fetch(`${base}/api/config`).then((r) => r.json());
      expect(['SIM', 'LIVE']).toContain(cfg.rtcMode);
      expect(typeof cfg.rtcDetail).toBe('string');
      expect(typeof cfg.agoraConfigured).toBe('boolean');

      // Club actions lifecycle
      const powerRes = await fetch(`${base}/api/clubs/tech-ai/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'power_card', word: 'momentum' }),
      }).then((r) => r.json());
      expect(powerRes.room.activePowerCard.word).toBe('momentum');

      const breakoutRes = await fetch(`${base}/api/clubs/tech-ai/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'breakout' }),
      }).then((r) => r.json());
      expect(breakoutRes.room.breakoutActive).toBe(true);

      const reuniteRes = await fetch(`${base}/api/clubs/tech-ai/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'reunite' }),
      }).then((r) => r.json());
      expect(reuniteRes.room.breakoutActive).toBe(false);

      const nudgeRes = await fetch(`${base}/api/clubs/tech-ai/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'nudge', participantId: 'p-tomas', text: 'Jump in Tomas!' }),
      }).then((r) => r.json());
      expect(nudgeRes.room.messages.some((m: { role: string }) => m.role === 'NUDGE')).toBe(true);

      // Homework completion check
      const progBefore = await fetch(`${base}/api/progress`).then((r) => r.json());
      const firstDrill = progBefore.homeworkDrills[0];
      expect(firstDrill).toBeTruthy();
      const hwRes = await fetch(`${base}/api/homework/${encodeURIComponent(firstDrill.id)}/complete`, {
        method: 'POST',
      }).then((r) => r.json());
      expect(hwRes.drill.completed).toBe(true);

      // SSE headers & connected event check
      const ac = new AbortController();
      const sseRes = await fetch(`${base}/api/clubs/tech-ai/stream`, { signal: ac.signal });
      expect(sseRes.headers.get('content-type')).toContain('text/event-stream');
      const reader = sseRes.body?.getReader();
      if (reader) {
        const chunk = await reader.read();
        const text = new TextDecoder().decode(chunk.value);
        expect(text).toContain('event: connected');
      }
      ac.abort();
    } finally {
      server.close();
    }
  });
});

describe('Fluency edge cases & honest Agora fallback', () => {
  it('does not double-count an already-counted pause', () => {
    const repeated = evaluatePause(1000, 4000, 1, 2.2, true);
    expect(repeated.inPause).toBe(true);
    expect(repeated.newlyTriggered).toBe(false);
    expect(repeated.pauseCount).toBe(1);
    expect(repeated.longestPauseSec).toBe(3.0);
  });

  it('classifies utterance sentiment and vocabulary uniqueness', () => {
    expect(classifyUtteranceSentiment('um uh I think maybe this is okay', 2, 70)).toBe('HESITANT');
    expect(classifyUtteranceSentiment('I confidently led our cross-functional product launch last quarter.', 0, 128)).toBe('CONFIDENT');
    expect(getUniqueWordRatio('one two three four')).toBe(1);
    expect(getUniqueWordRatio('very very very very')).toBe(0.25);
  });

  it('keeps AgoraRTCClient honestly in SIM mode until a real browser channel join succeeds', async () => {
    const client = new AgoraRTCClient('fake-app-id', [{ uid: 'p1', name: 'Peer', role: 'speaker' }]);
    expect(client.mode).toBe('SIM');
    expect(client.connectionState).toBe('disconnected');
    await client.join('test-channel', 'speaker');
    // In Node (non-browser) it safely falls back to SIM without crashing
    expect(client.mode).toBe('SIM');
    await client.leave();
    expect(client.connectionState).toBe('disconnected');
  });

  it('respects DEMO_MODE=mock and generates real Agora 007 tokens in DEMO_MODE=auto', async () => {
    const savedMode = process.env.DEMO_MODE;
    const savedAppId = process.env.AGORA_APP_ID;
    const savedCert = process.env.AGORA_APP_CERTIFICATE;
    const app = createApp();
    const server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const base = `http://127.0.0.1:${port}`;

    try {
      // DEMO_MODE=mock forces SIM + scripted even if credentials are present
      process.env.DEMO_MODE = 'mock';
      process.env.AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
      process.env.AGORA_APP_CERTIFICATE = 'fedcba9876543210fedcba9876543210';
      const mockCfg = await fetch(`${base}/api/config`).then((r) => r.json());
      expect(mockCfg.rtcMode).toBe('SIM');
      expect(mockCfg.aiMode).toBe('scripted');

      // DEMO_MODE=auto with valid-format creds produces real Agora RtcTokenBuilder token
      process.env.DEMO_MODE = 'auto';
      const tokenRes = await fetch(`${base}/api/agora/token?channel=echoroom-club-tech-ai&role=speaker&uid=123456`).then((r) => r.json());
      expect(tokenRes.mode).toBe('LIVE');
      expect(tokenRes.placeholder).toBe(false);
      expect(typeof tokenRes.token).toBe('string');
      expect(tokenRes.token.startsWith('007')).toBe(true);
      expect(tokenRes.appCertificate).toBeUndefined();
    } finally {
      process.env.DEMO_MODE = savedMode;
      process.env.AGORA_APP_ID = savedAppId;
      process.env.AGORA_APP_CERTIFICATE = savedCert;
      server.close();
    }
  });

  it('handles Gemini structured response, retries 429, and falls back to scripted on failure', async () => {
    // 1. Success path with mocked structured JSON response
    const mockSuccess = {
      interactions: {
        create: async () => ({
          output_text: JSON.stringify({
            reply: 'That mobile optimization sounds impressive!',
            followUpQuestion: 'What metric improved the most?',
            difficultyAdjust: 'UP',
            hintChips: [{ phrase: 'load latency', translation: 'độ trễ tải', example: 'We cut load latency by 40%.' }],
            quickReplies: ['Time to interactive dropped fast.', 'Memory usage fell by half.', 'Crash rate hit near zero.'],
          }),
        }),
      },
    } as any;

    const ok = await generateTutorTurn({
      scenario: SCENARIOS[0],
      history: [],
      userUtterance: 'I optimized our React Native app.',
      clientOverride: mockSuccess,
    });
    expect(ok.source).toBe('gemini');
    expect(ok.reply).toContain('impressive');

    // 2. Rate-limit retry then success
    let calls = 0;
    const mockRetry = {
      interactions: {
        create: async () => {
          calls += 1;
          if (calls === 1) {
            const err: any = new Error('rate limit');
            err.status = 429;
            throw err;
          }
          return {
            output_text: JSON.stringify({
              reply: 'Recovered smoothly!',
              difficultyAdjust: 'HOLD',
              hintChips: [{ phrase: 'resilient', translation: 'bền bỉ', example: 'Our pipeline stayed resilient.' }],
            }),
          };
        },
      },
    } as any;
    const retried = await generateTutorTurn({
      scenario: SCENARIOS[0],
      history: [],
      userUtterance: 'I built a resilient backend.',
      clientOverride: mockRetry,
    });
    expect(calls).toBe(2);
    expect(retried.source).toBe('gemini');

    // 3. Malformed response falls back cleanly to scripted tree
    const mockBad = {
      interactions: {
        create: async () => ({ output_text: 'not valid json{{' }),
      },
    } as any;
    const fallback = await generateTutorTurn({
      scenario: SCENARIOS[0],
      history: [],
      userUtterance: 'I led a student project.',
      clientOverride: mockBad,
    });
    expect(fallback.source).toBe('scripted');
    expect(fallback.reply.length).toBeGreaterThan(10);
  });
});
