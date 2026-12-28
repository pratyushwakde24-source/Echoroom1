import confetti from 'canvas-confetti';
import type { BadgeDef, CEFRLevel } from '../types/echoroom.ts';

export const ALL_BADGES: BadgeDef[] = [
  {
    id: 'first-words',
    title: 'First Words',
    description: 'Completed your first live speaking room',
    color: '#2EC4B6',
    icon: 'mic',
  },
  {
    id: 'marathon-speaker',
    title: 'Marathon Speaker',
    description: 'Logged 240+ total speaking minutes',
    color: '#FF6B6B',
    icon: 'flame',
  },
  {
    id: 'filler-slayer',
    title: 'Filler Slayer',
    description: 'Finished a session with 1 or fewer fillers',
    color: '#8B7CF6',
    icon: 'zap',
  },
  {
    id: 'streak-keeper',
    title: 'Streak Keeper',
    description: 'Practiced 6+ days in a row',
    color: '#FFD166',
    icon: 'award',
  },
  {
    id: 'club-catalyst',
    title: 'Club Catalyst',
    description: 'Spoke live in a social speaking club',
    color: '#2EC4B6',
    icon: 'users',
  },
  {
    id: 'pronunciation-pro',
    title: 'Clear Articulator',
    description: 'Scored 88+ on a Pronunciation Lab drill',
    color: '#FF6B6B',
    icon: 'sparkles',
  },
];

export const CEFR_ORDER: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function getMinutesThresholdForLevel(level: CEFRLevel): number {
  switch (level) {
    case 'A1':
      return 0;
    case 'A2':
      return 120;
    case 'B1':
      return 220;
    case 'B2':
      return 588;
    case 'C1':
      return 960;
    case 'C2':
      return 1400;
  }
}

export function getXpLevel(xp: number): { level: number; progressPct: number; xpInLevel: number; xpNeeded: number } {
  const perLevel = 500;
  const level = Math.floor(xp / perLevel) + 1;
  const xpInLevel = xp % perLevel;
  return {
    level,
    progressPct: Math.round((xpInLevel / perLevel) * 100),
    xpInLevel,
    xpNeeded: perLevel,
  };
}

export function fireCelebrationConfetti(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    confetti({
      particleCount: 85,
      spread: 72,
      origin: { y: 0.65 },
      colors: ['#FF6B6B', '#2EC4B6', '#FFD166', '#8B7CF6'],
    });
  } catch {
    // ignore confetti errors in headless browsers
  }
}

export function playSoftChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.42);
  } catch {
    // ignore autoplay restriction
  }
}
