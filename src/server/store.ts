import fs from 'fs';
import path from 'path';
import scenariosData from '../../fixtures/scenarios.json';
import clubsData from '../../fixtures/club-scripts.json';
import homeworkTemplates from '../../fixtures/homework-templates.json';
import type {
  ClubMessage,
  ClubParticipant,
  ClubRoom,
  HeatmapCell,
  HomeworkDrill,
  PhonemeFamily,
  PracticeSession,
  ProgressPayload,
  PronunciationAttempt,
  Scenario,
  UserProfile,
  Utterance,
} from '../types/echoroom.ts';
import { scoreFluency } from '../lib/fluency/scorer.ts';
import { ALL_BADGES, CEFR_ORDER, getMinutesThresholdForLevel } from '../lib/gamification.ts';

interface ClubScriptRoom {
  id: string;
  topic: string;
  subtitle: string;
  levelRange: string;
  imageUrl: string;
  hostPersona: string;
  icebreaker: string;
  lightningPrompt: string;
  participants: {
    id: string;
    name: string;
    flag: string;
    city: string;
    level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
    bio: string;
    avatarColor: string;
    personaVoice: string;
    pitch: number;
    rate: number;
    lines: string[];
  }[];
  powerCards: { word: string; meaning: string; example: string }[];
  kudosTemplates: string[];
}

export interface EchoRoomDatabase {
  user: UserProfile;
  scenarios: Scenario[];
  sessions: PracticeSession[];
  utterances: Utterance[];
  pronunciationAttempts: PronunciationAttempt[];
  clubRooms: ClubRoom[];
  homeworkDrills: HomeworkDrill[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'echoroom.db.json');

function buildInitialHeatmap(participants: ClubParticipant[]): HeatmapCell[] {
  const cells: HeatmapCell[] = [];
  for (let bucket = 0; bucket < 8; bucket++) {
    for (const p of participants) {
      const silentTail = p.name === 'Tomas' && bucket >= 4;
      const baseFluency = silentTail ? 38 : Math.min(96, Math.max(54, p.fluencyScore + ((bucket * 7 + p.name.length * 3) % 15) - 7));
      cells.push({
        participantId: p.id,
        bucketIndex: bucket,
        fluency: baseFluency,
        speaking: !silentTail && (bucket + p.name.length) % 2 === 0,
      });
    }
  }
  return cells;
}

export function createSeedData(): EchoRoomDatabase {
  const now = Date.now();
  const dayMs = 86_400_000;

  const user: UserProfile = {
    id: 'user-minh',
    name: 'Minh',
    targetLevel: 'B2',
    currentLevel: 'B1',
    streakDays: 6,
    totalSpeakingMinutes: 248,
    avatarColor: '#FF6B6B',
    xp: 1240,
    unlockedBadges: ['first-words', 'marathon-speaker', 'streak-keeper'],
    lastPracticeDate: new Date(now).toISOString().slice(0, 10),
  };

  const scenarios = scenariosData as Scenario[];

  const sessions: PracticeSession[] = [
    {
      id: 'sess-seed-1',
      userId: user.id,
      mode: 'AI_TUTOR',
      scenarioId: 'coffee-shop',
      scenarioTitle: 'Coffee Shop',
      startedAt: new Date(now - 5 * dayMs).toISOString(),
      endedAt: new Date(now - 5 * dayMs + 260_000).toISOString(),
      durationSec: 260,
      wpmAvg: 108,
      fillerCount: 6,
      pauseCount: 3,
      longestPauseSec: 2.9,
      fluencyScore: 64,
      cefrEstimate: 'B1',
      summary: 'Warm, friendly ordering flow with solid politeness markers. Trimming a couple of "um" hesitations before drink sizes will push your pace comfortably into B2.',
      bestMoment: 'Could I get an iced oat latte with less sweetness, and warm up an almond croissant too?',
      keyFix: {
        userSaid: 'I want coffee with milk',
        betterSay: 'Could I get a latte, please?',
        why: '"Could I get..." sounds much warmer and more natural when ordering in English.',
      },
      timelinePoints: [
        { sec: 0, wpm: 88, fillers: 1, isPause: false },
        { sec: 45, wpm: 104, fillers: 2, isPause: true },
        { sec: 90, wpm: 112, fillers: 1, isPause: false },
        { sec: 135, wpm: 116, fillers: 1, isPause: false },
        { sec: 180, wpm: 109, fillers: 1, isPause: true },
        { sec: 225, wpm: 122, fillers: 0, isPause: false },
      ],
    },
    {
      id: 'sess-seed-2',
      userId: user.id,
      mode: 'AI_TUTOR',
      scenarioId: 'small-talk-party',
      scenarioTitle: 'Small Talk at a Party',
      startedAt: new Date(now - 3 * dayMs).toISOString(),
      endedAt: new Date(now - 3 * dayMs + 310_000).toISOString(),
      durationSec: 310,
      wpmAvg: 118,
      fillerCount: 4,
      pauseCount: 2,
      longestPauseSec: 2.2,
      fluencyScore: 71,
      cefrEstimate: 'B2',
      summary: 'Your confidence climbed sharply in the second half! Natural follow-up questions kept the rooftop conversation effortless and energetic.',
      bestMoment: 'You have to check out a tiny hidden gem near the river — their broth is unbelievable.',
      keyFix: {
        userSaid: 'I am know the host',
        betterSay: 'I know the host',
        why: '"Know" is a stative verb — pair it straight with the subject without "am".',
      },
      timelinePoints: [
        { sec: 0, wpm: 102, fillers: 1, isPause: false },
        { sec: 55, wpm: 114, fillers: 1, isPause: false },
        { sec: 110, wpm: 121, fillers: 1, isPause: true },
        { sec: 165, wpm: 126, fillers: 0, isPause: false },
        { sec: 220, wpm: 122, fillers: 1, isPause: false },
        { sec: 275, wpm: 130, fillers: 0, isPause: false },
      ],
    },
    {
      id: 'sess-seed-3',
      userId: user.id,
      mode: 'AI_TUTOR',
      scenarioId: 'airport-checkin',
      scenarioTitle: 'Airport Check-in',
      startedAt: new Date(now - 1 * dayMs).toISOString(),
      endedAt: new Date(now - 1 * dayMs + 285_000).toISOString(),
      durationSec: 285,
      wpmAvg: 126,
      fillerCount: 2,
      pauseCount: 1,
      longestPauseSec: 1.8,
      fluencyScore: 76,
      cefrEstimate: 'B2',
      summary: 'Crisp, steady delivery right inside the 100–150 WPM sweet spot. Your filler rate dropped by 50% compared to your previous session!',
      bestMoment: 'No, my laptop and power bank are safely inside my backpack as my carry-on.',
      keyFix: {
        userSaid: 'I go to Singapore',
        betterSay: "I'm flying to Singapore",
        why: 'Use present continuous for a trip happening right now.',
      },
      timelinePoints: [
        { sec: 0, wpm: 118, fillers: 1, isPause: false },
        { sec: 50, wpm: 124, fillers: 0, isPause: false },
        { sec: 100, wpm: 128, fillers: 1, isPause: false },
        { sec: 150, wpm: 132, fillers: 0, isPause: true },
        { sec: 200, wpm: 129, fillers: 0, isPause: false },
        { sec: 250, wpm: 134, fillers: 0, isPause: false },
      ],
    },
  ];

  const utterances: Utterance[] = [
    {
      id: 'utt-seed-1',
      sessionId: 'sess-seed-2',
      speaker: 'USER',
      speakerName: 'Minh',
      text: 'You have to check out a tiny hidden gem near the river — their broth is unbelievable.',
      startMs: 32000,
      endMs: 39000,
      wpm: 132,
      fillers: [],
      sentiment: 'CONFIDENT',
    },
    {
      id: 'utt-seed-2',
      sessionId: 'sess-seed-2',
      speaker: 'USER',
      speakerName: 'Minh',
      text: 'Um I am know the host from university and uh I really like the music.',
      startMs: 12000,
      endMs: 21000,
      wpm: 94,
      fillers: ['um', 'uh'],
      sentiment: 'HESITANT',
    },
    {
      id: 'utt-seed-3',
      sessionId: 'sess-seed-3',
      speaker: 'USER',
      speakerName: 'Minh',
      text: 'No, my laptop and power bank are safely inside my backpack as my carry-on.',
      startMs: 65000,
      endMs: 72000,
      wpm: 129,
      fillers: [],
      sentiment: 'CONFIDENT',
    },
  ];

  const pronunciationAttempts: PronunciationAttempt[] = [
    {
      id: 'pa-seed-1',
      userId: user.id,
      targetId: 'pt-1',
      targetSentence: 'I think three thousand students passed the test.',
      recognizedText: 'I sink three thousand students passed the tes',
      overallScore: 71,
      createdAt: new Date(now - 2 * dayMs).toISOString(),
      phonemeScores: [
        { symbol: '/θ/', exampleWord: 'think', score: 56, family: 'Interdental /θ/ /ð/', status: 'bad', vietnameseHint: 'Place tongue tip lightly between teeth.' },
        { symbol: '/θ/', exampleWord: 'three', score: 86, family: 'Interdental /θ/ /ð/', status: 'good', vietnameseHint: 'Clean airflow into /r/.' },
        { symbol: '/-st/', exampleWord: 'test', score: 61, family: 'Final Consonants', status: 'bad', vietnameseHint: 'Hold final /s/ and release crisp /t/.' },
      ],
      worstPhonemes: [
        {
          symbol: '/θ/',
          word: 'think',
          score: 56,
          family: 'Interdental /θ/ /ð/',
          vietnameseHint: 'Place tongue tip lightly between teeth (avoid "s").',
          mouthType: 'th',
          guidance: 'Let the tongue tip peek 2mm between upper and lower front teeth and blow soft air.',
          minimalPair: { wordA: 'think', ipaA: '/θɪŋk/', wordB: 'sink', ipaB: '/sɪŋk/', tip: 'Tongue between teeth for "think".' },
        },
      ],
    },
    {
      id: 'pa-seed-2',
      userId: user.id,
      targetId: 'pt-2',
      targetSentence: 'Please leave the green ship near the deep sheep farm.',
      recognizedText: 'Please leave the green ship near the deep sheep farm',
      overallScore: 89,
      createdAt: new Date(now - 1 * dayMs).toISOString(),
      phonemeScores: [
        { symbol: '/ɪ/', exampleWord: 'ship', score: 84, family: 'Vowel Length', status: 'good', vietnameseHint: 'Nice relaxed short vowel.' },
        { symbol: '/iː/', exampleWord: 'sheep', score: 93, family: 'Vowel Length', status: 'good', vietnameseHint: 'Clear stretched /iː/!' },
        { symbol: '/-v/', exampleWord: 'leave', score: 90, family: 'Final Consonants', status: 'good', vietnameseHint: 'Steady final voicing.' },
      ],
      worstPhonemes: [],
    },
  ];

  const clubRooms: ClubRoom[] = (clubsData as ClubScriptRoom[]).map((room) => {
    const participants: ClubParticipant[] = [
      {
        id: 'p-minh',
        roomId: room.id,
        name: user.name,
        flag: '🇻🇳',
        city: 'Ho Chi Minh City',
        level: user.currentLevel,
        bio: 'Practicing spontaneous speaking every day',
        avatarColor: '#FF6B6B',
        isSimulated: false,
        personaVoice: 'Samantha',
        pitch: 1,
        rate: 1,
        speakingTimeSec: 34,
        fluencyScore: 76,
        wpm: 124,
        silentSec: 12,
        silentAlerts: 0,
        breakoutGroup: null,
        lastLine: 'Just joined the table — excited to hear everyone!',
      },
      ...room.participants.map((p, idx) => ({
        id: p.id,
        roomId: room.id,
        name: p.name,
        flag: p.flag,
        city: p.city,
        level: p.level,
        bio: p.bio,
        avatarColor: p.avatarColor,
        isSimulated: true,
        personaVoice: p.personaVoice,
        pitch: p.pitch,
        rate: p.rate,
        speakingTimeSec: p.name === 'Tomas' ? 14 : 42 + idx * 14,
        fluencyScore: p.name === 'Tomas' ? 68 : 74 + idx * 5,
        wpm: p.name === 'Tomas' ? 98 : 114 + idx * 8,
        silentSec: p.name === 'Tomas' ? 68 : 14 + idx * 10,
        silentAlerts: p.name === 'Tomas' ? 1 : 0,
        breakoutGroup: null,
        lastLine: p.lines[0],
      })),
    ];

    const initialMessages: ClubMessage[] = [
      {
        id: `msg-${room.id}-1`,
        roomId: room.id,
        senderId: 'coach-aria',
        senderName: 'Aria (AI Coach)',
        role: 'COACH',
        text: room.icebreaker,
        timestamp: now - 120_000,
      },
      {
        id: `msg-${room.id}-2`,
        roomId: room.id,
        senderId: participants[1].id,
        senderName: participants[1].name,
        role: 'MEMBER',
        text: room.participants[0].lines[0],
        timestamp: now - 75_000,
      },
    ];

    return {
      id: room.id,
      topic: room.topic,
      subtitle: room.subtitle,
      levelRange: room.levelRange,
      imageUrl: room.imageUrl,
      hostPersona: room.hostPersona,
      status: 'LIVE',
      maxParticipants: 6,
      breakoutActive: false,
      lightningRoundActive: false,
      lightningPrompt: room.lightningPrompt,
      participants,
      messages: initialMessages,
      activePowerCard: null,
      heatmap: buildInitialHeatmap(participants),
    };
  });

  const homeworkDrills: HomeworkDrill[] = homeworkTemplates.slice(0, 3).map((tpl, i) => ({
    id: `hw-seed-${i + 1}`,
    userId: user.id,
    sessionId: 'sess-seed-3',
    title: tpl.title,
    type: tpl.type as HomeworkDrill['type'],
    description: tpl.description,
    content: tpl.content,
    completed: false,
  }));

  return {
    user,
    scenarios,
    sessions,
    utterances,
    pronunciationAttempts,
    clubRooms,
    homeworkDrills,
  };
}

class EchoRoomStore {
  private db: EchoRoomDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): EchoRoomDatabase {
    try {
      if (fs.existsSync(DB_PATH)) {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as EchoRoomDatabase;
        if (parsed.user && Array.isArray(parsed.scenarios) && Array.isArray(parsed.clubRooms)) {
          return parsed;
        }
      }
    } catch {
      // fall through to re-seed
    }
    const seeded = createSeedData();
    this.save(seeded);
    return seeded;
  }

  private save(next: EchoRoomDatabase = this.db): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const payload = JSON.stringify(next, null, 2);
      const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, payload, 'utf-8');
      try {
        fs.renameSync(tmpPath, DB_PATH);
      } catch {
        // Windows fallback if destination is briefly locked
        fs.writeFileSync(DB_PATH, payload, 'utf-8');
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      }
    } catch {
      // keep in-memory state working even in read-only env
    }
  }

  getUser(): UserProfile {
    return this.db.user;
  }

  getScenarios(): Scenario[] {
    return this.db.scenarios;
  }

  getScenario(id: string): Scenario | undefined {
    return this.db.scenarios.find((s) => s.id === id || s.slug === id);
  }

  createSession(params: { scenarioId: string; mode?: PracticeSession['mode']; userId?: string }): PracticeSession {
    const scenario = this.getScenario(params.scenarioId);
    const session: PracticeSession = {
      id: `sess-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: params.userId ?? this.db.user.id,
      mode: params.mode ?? 'AI_TUTOR',
      scenarioId: params.scenarioId,
      scenarioTitle: scenario?.title ?? 'Free Speaking',
      startedAt: new Date().toISOString(),
      durationSec: 0,
      wpmAvg: 0,
      fillerCount: 0,
      pauseCount: 0,
      longestPauseSec: 0,
      fluencyScore: 0,
      cefrEstimate: this.db.user.currentLevel,
      timelinePoints: [],
    };
    this.db.sessions.unshift(session);
    this.save();
    return session;
  }

  getSession(id: string): PracticeSession | undefined {
    return this.db.sessions.find((s) => s.id === id);
  }

  addUtterance(input: Omit<Utterance, 'id'>): Utterance {
    const utterance: Utterance = {
      ...input,
      id: `utt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    this.db.utterances.push(utterance);
    this.save();
    return utterance;
  }

  getSessionUtterances(sessionId: string): Utterance[] {
    return this.db.utterances.filter((u) => u.sessionId === sessionId);
  }

  endSession(params: {
    sessionId: string;
    durationSec: number;
    pauseCount: number;
    longestPauseSec: number;
    timelinePoints?: PracticeSession['timelinePoints'];
    customSummary?: string;
    keyFix?: PracticeSession['keyFix'];
    customHomework?: Omit<HomeworkDrill, 'id' | 'userId' | 'sessionId' | 'completed'>[];
  }): { session: PracticeSession; newHomework: HomeworkDrill[]; unlockedBadges: string[] } {
    const session = this.getSession(params.sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const sessionUtterances = this.getSessionUtterances(params.sessionId);
    const userUtterances = sessionUtterances.filter((u) => u.speaker === 'USER');
    const fullUserText = userUtterances.map((u) => u.text).join(' ');
    const effectiveDuration = Math.max(15, params.durationSec);

    const scored = scoreFluency({
      transcript: fullUserText || 'Thanks for practicing with me today.',
      durationSec: effectiveDuration,
      pauseCount: params.pauseCount,
      longestPauseSec: params.longestPauseSec,
      turnCount: Math.max(1, userUtterances.length),
    });

    const bestUtt = [...userUtterances].sort((a, b) => {
      const aScore = (a.sentiment === 'CONFIDENT' ? 20 : 0) - a.fillers.length * 6 + a.text.split(' ').length;
      const bScore = (b.sentiment === 'CONFIDENT' ? 20 : 0) - b.fillers.length * 6 + b.text.split(' ').length;
      return bScore - aScore;
    })[0];

    const correctionFromUtterance = sessionUtterances.find((u) => u.correction)?.correction;
    const scenario = this.getScenario(session.scenarioId);
    const fallbackFix = scenario?.nodes.find((n) => n.correction)?.correction;

    session.endedAt = new Date().toISOString();
    session.durationSec = effectiveDuration;
    session.wpmAvg = scored.wpmAvg;
    session.fillerCount = scored.fillerCount;
    session.pauseCount = params.pauseCount;
    session.longestPauseSec = Number(params.longestPauseSec.toFixed(1));
    session.fluencyScore = scored.fluencyScore;
    session.cefrEstimate = scored.cefrEstimate;
    session.bestMoment = bestUtt?.text ?? fullUserText.slice(0, 140);
    session.keyFix = params.keyFix ?? correctionFromUtterance ?? fallbackFix;
    session.timelinePoints =
      params.timelinePoints && params.timelinePoints.length > 0
        ? params.timelinePoints
        : userUtterances.map((u, idx) => ({
            sec: idx * Math.max(15, Math.round(effectiveDuration / Math.max(1, userUtterances.length))),
            wpm: u.wpm || scored.wpmAvg,
            fillers: u.fillers.length,
            isPause: idx === 1 && params.pauseCount > 0,
          }));
    session.summary =
      params.customSummary ??
      (scored.fillerCount <= 2
        ? `Strong spontaneous control at ${scored.wpmAvg} WPM with minimal fillers. Your responses carried steady ${scored.cefrEstimate} rhythm from opening to wrap-up.`
        : `Solid speaking stamina at ${scored.wpmAvg} WPM! Pausing silently instead of reaching for fillers ("${scored.fillerMatches.slice(0, 2).join('", "')}") will unlock an immediate +8 fluency jump.`);

    // Update user totals, XP & badges
    const addedMinutes = Math.max(1, Math.round(effectiveDuration / 60));
    this.db.user.totalSpeakingMinutes += addedMinutes;
    this.db.user.xp += addedMinutes * 50 + 40;
    const unlockedNow: string[] = [];
    if (!this.db.user.unlockedBadges.includes('first-words')) {
      this.db.user.unlockedBadges.push('first-words');
      unlockedNow.push('first-words');
    }
    if (scored.fillerCount <= 1 && !this.db.user.unlockedBadges.includes('filler-slayer')) {
      this.db.user.unlockedBadges.push('filler-slayer');
      unlockedNow.push('filler-slayer');
    }
    if (this.db.user.totalSpeakingMinutes >= 240 && !this.db.user.unlockedBadges.includes('marathon-speaker')) {
      this.db.user.unlockedBadges.push('marathon-speaker');
      unlockedNow.push('marathon-speaker');
    }

    // Generate 3 fresh homework drills tied to this session (Gemini personalized when available)
    const newHomework: HomeworkDrill[] =
      params.customHomework && params.customHomework.length > 0
        ? params.customHomework.slice(0, 3).map((tpl, idx) => ({
            id: `hw-${Date.now()}-${idx}`,
            userId: this.db.user.id,
            sessionId: session.id,
            title: tpl.title,
            type: tpl.type,
            description: tpl.description,
            content: tpl.content,
            completed: false,
          }))
        : homeworkTemplates.slice(0, 3).map((tpl, idx) => ({
            id: `hw-${Date.now()}-${idx}`,
            userId: this.db.user.id,
            sessionId: session.id,
            title: tpl.title,
            type: tpl.type as HomeworkDrill['type'],
            description: tpl.description,
            content: tpl.content,
            completed: false,
          }));
    // Prepend new drills while keeping completed ones for history
    this.db.homeworkDrills = [...newHomework, ...this.db.homeworkDrills].slice(0, 9);

    this.save();
    return { session, newHomework, unlockedBadges: unlockedNow };
  }

  savePronunciationAttempt(attempt: PronunciationAttempt): { attempt: PronunciationAttempt; unlockedBadges: string[] } {
    this.db.pronunciationAttempts.unshift(attempt);
    this.db.user.xp += 35;
    const unlockedNow: string[] = [];
    if (attempt.overallScore >= 88 && !this.db.user.unlockedBadges.includes('pronunciation-pro')) {
      this.db.user.unlockedBadges.push('pronunciation-pro');
      unlockedNow.push('pronunciation-pro');
    }
    this.save();
    return { attempt, unlockedBadges: unlockedNow };
  }

  getClubRooms(): ClubRoom[] {
    return this.db.clubRooms;
  }

  getClubRoom(roomId: string): ClubRoom | undefined {
    return this.db.clubRooms.find((r) => r.id === roomId);
  }

  updateClubRoom(roomId: string, updater: (room: ClubRoom) => void): ClubRoom | undefined {
    const room = this.getClubRoom(roomId);
    if (!room) return undefined;
    updater(room);
    this.save();
    return room;
  }

  completeHomework(id: string, ownerUserId?: string): { drill: HomeworkDrill; user: UserProfile } | 'FORBIDDEN' | undefined {
    const drill = this.db.homeworkDrills.find((d) => d.id === id);
    if (!drill) return undefined;
    if (ownerUserId && drill.userId !== ownerUserId) {
      return 'FORBIDDEN';
    }
    if (!drill.completed) {
      drill.completed = true;
      drill.completedAt = new Date().toISOString();
      this.db.user.streakDays += 1;
      this.db.user.xp += 75;
      if (!this.db.user.unlockedBadges.includes('streak-keeper') && this.db.user.streakDays >= 6) {
        this.db.user.unlockedBadges.push('streak-keeper');
      }
      this.save();
    }
    return { drill, user: this.db.user };
  }

  unlockBadge(badgeId: string): void {
    if (!this.db.user.unlockedBadges.includes(badgeId)) {
      this.db.user.unlockedBadges.push(badgeId);
      this.save();
    }
  }

  getProgress(filterUserId?: string): ProgressPayload {
    const user = this.db.user;
    const completedSessions = this.db.sessions.filter(
      (s) => Boolean(s.endedAt) && (!filterUserId || s.userId === filterUserId),
    );
    const scopedHomework = filterUserId
      ? this.db.homeworkDrills.filter((d) => d.userId === filterUserId)
      : this.db.homeworkDrills;
    const scopedPronunciation = filterUserId
      ? this.db.pronunciationAttempts.filter((a) => a.userId === filterUserId)
      : this.db.pronunciationAttempts;
    const currentIdx = CEFR_ORDER.indexOf(user.currentLevel);
    const nextLevel = CEFR_ORDER[Math.min(CEFR_ORDER.length - 1, currentIdx + 1)];
    const currentFloor = getMinutesThresholdForLevel(user.currentLevel);
    const nextTarget = getMinutesThresholdForLevel(nextLevel);
    const minutesToNextLevel = Math.max(0, nextTarget - user.totalSpeakingMinutes);
    const span = Math.max(1, nextTarget - currentFloor);
    const levelProgressPct = Math.min(100, Math.max(6, Math.round(((user.totalSpeakingMinutes - currentFloor) / span) * 100)));

    const families: PhonemeFamily[] = [
      'Final Consonants',
      'Interdental /θ/ /ð/',
      'Liquids /r/ /l/',
      'Vowel Length',
      'Word Stress',
      'Intonation',
    ];

    const familyTotals = new Map<PhonemeFamily, { sum: number; count: number }>();
    for (const att of scopedPronunciation) {
      for (const ps of att.phonemeScores) {
        const prev = familyTotals.get(ps.family) ?? { sum: 0, count: 0 };
        prev.sum += ps.score;
        prev.count += 1;
        familyTotals.set(ps.family, prev);
      }
    }

    const defaults: Record<PhonemeFamily, number> = {
      'Final Consonants': 68,
      'Interdental /θ/ /ð/': 64,
      'Liquids /r/ /l/': 74,
      'Vowel Length': 86,
      'Word Stress': 78,
      Intonation: 72,
    };

    const soundProfile = families.map((family) => {
      const entry = familyTotals.get(family);
      return {
        family,
        score: entry ? Math.round(entry.sum / entry.count) : defaults[family],
        attempts: entry?.count ?? 0,
      };
    });

    return {
      user,
      sessions: completedSessions,
      pronunciationAttempts: scopedPronunciation,
      homeworkDrills: scopedHomework,
      soundProfile,
      minutesToNextLevel,
      nextLevel,
      levelProgressPct,
      badges: ALL_BADGES,
    };
  }
}

export const store = new EchoRoomStore();
