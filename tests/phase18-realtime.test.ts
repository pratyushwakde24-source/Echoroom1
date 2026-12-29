import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSttController } from '../src/lib/voice/stt.ts';
import { AgoraRTCClient } from '../src/lib/rtc/agora-engine.ts';
import { createEmptyFluencySnapshot, scoreFluency } from '../src/lib/fluency/scorer.ts';
import { calculateAverageWpm } from '../src/lib/fluency/wpm.ts';

class FakeSpeechRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  stopped = false;
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
    this.onend?.();
  }
}

describe('Phase 18 — Real-time STT, Agora RTC & Fluency invariants', () => {
  const origWindow = (globalThis as Record<string, unknown>).window;

  afterEach(() => {
    if (origWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });

  it('prevents stale onFinal callbacks when STT is aborted on unmount', () => {
    let latest: FakeSpeechRecognition | null = null;
    (globalThis as Record<string, unknown>).window = {
      SpeechRecognition: class extends FakeSpeechRecognition {
        constructor() {
          super();
          latest = this;
        }
      },
    };

    const onFinal = vi.fn();
    const onEnd = vi.fn();
    const ctrl = createSttController({
      onInterim: vi.fn(),
      onFinal,
      onError: vi.fn(),
      onEnd,
    });

    expect(ctrl.start()).toBe(true);
    latest!.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: 'stale unmount speech' } }],
    });

    ctrl.abort?.();
    latest!.onend?.();

    expect(onFinal).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('maps STT error codes to friendly recovery messages', () => {
    let latest: FakeSpeechRecognition | null = null;
    (globalThis as Record<string, unknown>).window = {
      SpeechRecognition: class extends FakeSpeechRecognition {
        constructor() {
          super();
          latest = this;
        }
      },
    };

    const errors: string[] = [];
    const ctrl = createSttController({
      onInterim: vi.fn(),
      onFinal: vi.fn(),
      onError: (msg) => errors.push(msg),
      onEnd: vi.fn(),
    });

    expect(ctrl.start()).toBe(true);
    latest!.onerror?.({ error: 'no-speech' });
    latest!.onerror?.({ error: 'audio-capture' });
    latest!.onerror?.({ error: 'network' });
    latest!.onerror?.({ error: 'not-allowed' });

    expect(errors[0]).toMatch(/No speech detected/i);
    expect(errors[1]).toMatch(/No microphone detected/i);
    expect(errors[2]).toMatch(/network error/i);
    expect(errors[3]).toMatch(/permission denied/i);
  });

  it('deduplicates AgoraRTCClient mode changes and resets cleanly on leave/rejoin', async () => {
    const events: Array<{ mode: string; state: string }> = [];
    const client = new AgoraRTCClient('');
    const unsub = client.onModeChange((mode, state) => events.push({ mode, state }));

    await client.join('echoroom-club-tech-ai', 'speaker');
    expect(client.mode).toBe('SIM');
    expect(client.connectionState).toBe('sim');
    expect(client.realRemoteCount).toBe(0);

    await client.join('echoroom-club-tech-ai', 'speaker');
    await client.leave();
    expect(client.mode).toBe('SIM');
    expect(client.connectionState).toBe('disconnected');

    // No consecutive identical (mode, state) transitions
    for (let i = 1; i < events.length; i++) {
      const same = events[i].mode === events[i - 1].mode && events[i].state === events[i - 1].state;
      expect(same).toBe(false);
    }
    unsub();
  });

  it('keeps Fluency HUD metrics bounded and free of NaN/negatives under silence', () => {
    const empty = createEmptyFluencySnapshot();
    expect(empty.wpm).toBe(0);
    expect(empty.fillerCount).toBe(0);
    expect(empty.pauseCount).toBe(0);
    expect(empty.fluencyScore).toBeGreaterThanOrEqual(0);
    expect(empty.fluencyScore).toBeLessThanOrEqual(100);

    expect(calculateAverageWpm('', 0)).toBe(0);
    expect(Number.isFinite(calculateAverageWpm('', 30))).toBe(true);

    const silentScore = scoreFluency({
      transcript: '',
      durationSec: 0,
      pauseCount: 5,
      longestPauseSec: 12,
      turnCount: 0,
    });
    expect(silentScore.fluencyScore).toBeGreaterThanOrEqual(0);
    expect(silentScore.fluencyScore).toBeLessThanOrEqual(100);
    expect(Number.isNaN(silentScore.uniqueWordRatio)).toBe(false);
  });
});
