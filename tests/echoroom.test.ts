import { describe, expect, it } from 'vitest';
import transcripts from '../fixtures/transcripts.fixture.json';
import { calculateAverageWpm, calculateRollingWpm } from '../src/lib/fluency/wpm.ts';
import { detectFillers } from '../src/lib/fluency/fillers.ts';
import { evaluatePause } from '../src/lib/fluency/pauses.ts';
import { mapScoreToCefr, scoreFluency } from '../src/lib/fluency/scorer.ts';
import { SCENARIOS, nextTurn, tutorTurnSchema } from '../src/lib/ai/tutor.ts';
import { scorePronunciation } from '../src/lib/pronunciation/scorer.ts';
import { SimRTCClient } from '../src/lib/rtc/sim-engine.ts';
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

      const tokenRes = await fetch(`${base}/api/agora/token?channel=demo`).then((r) => r.json());
      expect(tokenRes.channel).toBe('demo');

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
      server.close();
    }
  });
});
