export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type ScenarioCategory = 'INTERVIEW' | 'TRAVEL' | 'BUSINESS' | 'IELTS' | 'CASUAL';
export type SessionMode = 'AI_TUTOR' | 'CLUB' | 'PRONUNCIATION' | 'CLASS';
export type SpeakerRole = 'USER' | 'AI' | 'COACH';
export type SentimentType = 'CONFIDENT' | 'HESITANT' | 'NEUTRAL';
export type ClubStatus = 'LOBBY' | 'LIVE' | 'ENDED';
export type HomeworkType = 'SHADOWING' | 'MINIMAL_PAIRS' | 'RETELL' | 'FILLER_FAST';
export type DifficultyAdjust = 'UP' | 'DOWN' | 'HOLD';
export type PhonemeFamily = 'Final Consonants' | 'Interdental /θ/ /ð/' | 'Liquids /r/ /l/' | 'Vowel Length' | 'Word Stress' | 'Intonation';
export type MouthShapeType = 'th' | 'r_vs_l' | 'final_stop' | 'vowel_long' | 'vowel_short' | 'stress';

export interface UserProfile {
  id: string;
  name: string;
  targetLevel: CEFRLevel;
  currentLevel: CEFRLevel;
  streakDays: number;
  totalSpeakingMinutes: number;
  avatarColor: string;
  xp: number;
  unlockedBadges: string[];
  lastPracticeDate: string;
}

export interface HintChip {
  phrase: string;
  translation: string;
  example: string;
}

export interface TurnCorrection {
  userSaid: string;
  betterSay: string;
  why: string;
}

export interface TutorTurnResponse {
  reply: string;
  followUpQuestion?: string;
  hintChips: HintChip[];
  difficultyAdjust: DifficultyAdjust;
  correctionOfTheTurn?: TurnCorrection;
  isWrapUp?: boolean;
  quickReplies?: string[];
  source?: 'gemini' | 'scripted';
}

export interface PersonaVoiceConfig {
  name: string;
  role: string;
  avatarColor: string;
  initials: string;
  voiceHint: string;
  pitch: number;
  rate: number;
}

export interface ScenarioNode {
  id: string;
  keywords: string[];
  reply: string;
  followUpQuestion?: string;
  hintChips: HintChip[];
  quickReplies: string[];
  difficultyAdjust: DifficultyAdjust;
  correction?: TurnCorrection;
  nextNodeId?: string;
}

export interface Scenario {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: CEFRLevel;
  category: ScenarioCategory;
  systemPrompt: string;
  estimatedMinutes: number;
  persona: PersonaVoiceConfig;
  openingLine: string;
  openingHints: HintChip[];
  openingQuickReplies: string[];
  silenceFallback: string;
  wrapUpLine: string;
  nodes: ScenarioNode[];
}

export interface Utterance {
  id: string;
  sessionId: string;
  speaker: SpeakerRole;
  speakerName?: string;
  text: string;
  startMs: number;
  endMs: number;
  wpm: number;
  fillers: string[];
  sentiment: SentimentType;
  correction?: TurnCorrection;
}

export interface PracticeSession {
  id: string;
  userId: string;
  mode: SessionMode;
  scenarioId: string;
  scenarioTitle: string;
  startedAt: string;
  endedAt?: string;
  durationSec: number;
  wpmAvg: number;
  fillerCount: number;
  pauseCount: number;
  longestPauseSec: number;
  fluencyScore: number;
  cefrEstimate: CEFRLevel;
  summary?: string;
  bestMoment?: string;
  keyFix?: TurnCorrection;
  timelinePoints?: { sec: number; wpm: number; fillers: number; isPause: boolean }[];
}

export interface PhonemeScore {
  symbol: string;
  exampleWord: string;
  score: number;
  family: PhonemeFamily;
  status: 'good' | 'warn' | 'bad';
  vietnameseHint: string;
}

export interface MinimalPairItem {
  wordA: string;
  ipaA: string;
  wordB: string;
  ipaB: string;
  tip: string;
}

export interface PronunciationTarget {
  id: string;
  sentence: string;
  ipa: string;
  focusFamily: PhonemeFamily;
  difficulty: CEFRLevel;
  expectedPhonemes: {
    symbol: string;
    word: string;
    family: PhonemeFamily;
    vietnameseHint: string;
    mouthType: MouthShapeType;
    guidance: string;
  }[];
  minimalPair: MinimalPairItem;
  tipForVietnamese: string;
}

export interface WorstPhonemeCard {
  symbol: string;
  word: string;
  score: number;
  family: PhonemeFamily;
  vietnameseHint: string;
  mouthType: MouthShapeType;
  guidance: string;
  minimalPair: MinimalPairItem;
}

export interface PronunciationAttempt {
  id: string;
  userId: string;
  targetId: string;
  targetSentence: string;
  recognizedText: string;
  phonemeScores: PhonemeScore[];
  worstPhonemes: WorstPhonemeCard[];
  overallScore: number;
  createdAt: string;
}

export interface ClubParticipant {
  id: string;
  roomId: string;
  name: string;
  flag: string;
  city: string;
  level: CEFRLevel;
  bio: string;
  avatarColor: string;
  isSimulated: boolean;
  personaVoice: string;
  pitch: number;
  rate: number;
  speakingTimeSec: number;
  fluencyScore: number;
  wpm: number;
  silentSec: number;
  silentAlerts: number;
  breakoutGroup?: 'A' | 'B' | null;
  lastLine?: string;
}

export interface PowerCard {
  id: string;
  word: string;
  meaning: string;
  example: string;
  droppedAt: number;
}

export interface ClubMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  role: 'USER' | 'MEMBER' | 'COACH' | 'SYSTEM' | 'NUDGE';
  text: string;
  timestamp: number;
  targetParticipantId?: string;
  powerCard?: PowerCard;
}

export interface HeatmapCell {
  participantId: string;
  bucketIndex: number;
  fluency: number;
  speaking: boolean;
}

export interface ClubRoom {
  id: string;
  topic: string;
  subtitle: string;
  levelRange: string;
  imageUrl: string;
  hostPersona: string;
  status: ClubStatus;
  maxParticipants: number;
  breakoutActive: boolean;
  breakoutPrompts?: { A: string; B: string };
  lightningRoundActive: boolean;
  lightningPrompt?: string;
  participants: ClubParticipant[];
  messages: ClubMessage[];
  activePowerCard?: PowerCard | null;
  heatmap: HeatmapCell[];
}

export interface HomeworkDrill {
  id: string;
  userId: string;
  sessionId?: string;
  title: string;
  type: HomeworkType;
  description: string;
  content: {
    prompt: string;
    durationSec?: number;
    targetPhrases?: string[];
    pairs?: MinimalPairItem[];
  };
  completed: boolean;
  completedAt?: string;
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  color: string;
  icon: 'mic' | 'flame' | 'zap' | 'award' | 'users' | 'sparkles';
}

export interface AppConfig {
  rtcMode: 'SIM' | 'LIVE';
  aiMode: 'gemini' | 'scripted';
  aiModel?: string | null;
  agoraAppId?: string | null;
  agoraConfigured?: boolean;
  rtcDetail?: string;
}

export interface FluencyMetricsSnapshot {
  wpm: number;
  fillerCount: number;
  recentFillers: string[];
  pauseCount: number;
  longestPauseSec: number;
  currentPauseSec: number;
  confidenceScore: number;
  fluencyScore: number;
  cefrEstimate: CEFRLevel;
  uniqueWordRatio: number;
  estimatedFromTap?: boolean;
}

export interface ProgressPayload {
  user: UserProfile;
  sessions: PracticeSession[];
  pronunciationAttempts: PronunciationAttempt[];
  homeworkDrills: HomeworkDrill[];
  soundProfile: { family: PhonemeFamily; score: number; attempts: number }[];
  minutesToNextLevel: number;
  nextLevel: CEFRLevel;
  levelProgressPct: number;
  badges: BadgeDef[];
}
