import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Lightbulb,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from '../lib/router.tsx';
import { useApp } from '../context/AppContext.tsx';
import { WaveformOrb } from '../components/WaveformOrb.tsx';
import { FluencyHUD } from '../components/FluencyHUD.tsx';
import { AgoraRTCClient, createRTCClient } from '../lib/rtc/agora-engine.ts';
import type { IRTCClient } from '../lib/rtc/IRTCClient.ts';
import { createSttController } from '../lib/voice/stt.ts';
import { speakText, stopSpeaking } from '../lib/voice/tts.ts';
import { detectFillers } from '../lib/fluency/fillers.ts';
import { evaluatePause } from '../lib/fluency/pauses.ts';
import { calculateAverageWpm, countWords } from '../lib/fluency/wpm.ts';
import { computeConfidenceScore } from '../lib/fluency/confidence.ts';
import { createEmptyFluencySnapshot, mapScoreToCefr, scoreFluency } from '../lib/fluency/scorer.ts';
import { fireCelebrationConfetti } from '../lib/gamification.ts';
import type {
  FluencyMetricsSnapshot,
  HintChip,
  HomeworkDrill,
  PracticeSession,
  Scenario,
  TurnCorrection,
  TutorTurnResponse,
  Utterance,
} from '../types/echoroom.ts';

interface ReportState {
  session: PracticeSession;
  newHomework: HomeworkDrill[];
  unlockedBadges: string[];
  prevSession?: PracticeSession | null;
}

export function PracticeRoomPage({ scenarioId }: { scenarioId: string }) {
  const { config, setRtcActiveMode, progress, refreshProgress, pushToast } = useApp();
  const [roomRtcMode, setRoomRtcMode] = useState<'SIM' | 'LIVE'>('SIM');
  const [lastAiSource, setLastAiSource] = useState<'gemini' | 'scripted'>(config.aiMode);

  useEffect(() => {
    setLastAiSource(config.aiMode);
  }, [config.aiMode]);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Utterance[]>([]);
  const [interimText, setInterimText] = useState('');
  const [draftText, setDraftText] = useState('');
  const [hintChips, setHintChips] = useState<HintChip[]>([]);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [correction, setCorrection] = useState<TurnCorrection | null>(null);
  const [correctionGiven, setCorrectionGiven] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const [energy, setEnergy] = useState(0.2);
  const [latencyMs, setLatencyMs] = useState(64);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [metrics, setMetrics] = useState<FluencyMetricsSnapshot>(createEmptyFluencySnapshot());
  const [fillerFlash, setFillerFlash] = useState(false);
  const [report, setReport] = useState<ReportState | null>(null);
  const [ending, setEnding] = useState(false);
  const [canWrapUp, setCanWrapUp] = useState(false);
  const [timeline, setTimeline] = useState<{ sec: number; wpm: number; fillers: number; isPause: boolean }[]>([]);

  const rtcRef = useRef<IRTCClient | null>(null);
  const sttRef = useRef<ReturnType<typeof createSttController> | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const lastTurnRef = useRef<number>(Date.now());
  const totalUserWordsRef = useRef<string>('');
  const totalFillersRef = useRef<string[]>([]);
  const pauseCountRef = useRef<number>(0);
  const longestPauseRef = useRef<number>(0);
  const pauseCountedForTurnRef = useRef<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimText]);

  // Boot scenario + session + RTC client
  useEffect(() => {
    let active = true;
    stopSpeaking();

    async function init() {
      const scenRes = await fetch(`/api/scenarios/${encodeURIComponent(scenarioId)}`);
      if (!scenRes.ok || !active) return;
      const { scenario: loaded } = (await scenRes.json()) as { scenario: Scenario };
      setScenario(loaded);
      setHintChips(loaded.openingHints);
      setQuickReplies(loaded.openingQuickReplies);

      const sessRes = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: loaded.id, mode: 'AI_TUTOR' }),
      });
      if (!sessRes.ok || !active) return;
      const { session } = (await sessRes.json()) as { session: PracticeSession };
      setSessionId(session.id);

      const openingUtt: Utterance = {
        id: `utt-open-${Date.now()}`,
        sessionId: session.id,
        speaker: 'AI',
        speakerName: loaded.persona.name,
        text: loaded.openingLine,
        startMs: 0,
        endMs: 4000,
        wpm: 120,
        fillers: [],
        sentiment: 'CONFIDENT',
      };
      setMessages([openingUtt]);
      sessionStartRef.current = Date.now();
      lastTurnRef.current = Date.now();

      const client = createRTCClient({
        rtcMode: config.rtcMode,
        agoraConfigured: config.agoraConfigured,
        agoraAppId: config.agoraAppId,
        peers: [{ uid: loaded.persona.name.toLowerCase(), name: loaded.persona.name, role: 'coach' }],
      });
      rtcRef.current = client;
      const unsubMode =
        client instanceof AgoraRTCClient
          ? client.onModeChange((mode) => {
              setRoomRtcMode(mode);
              setRtcActiveMode(mode);
            })
          : () => {};
      const unsubVol = client.onVolumeIndicator((levels) => {
        const peak = levels.reduce((m, l) => Math.max(m, l.level), 0.14);
        setEnergy(peak);
        setLatencyMs(client.getLatencyMs());
      });
      await client.join(`room-${loaded.id}`, 'speaker');

      if (voiceEnabled && active) {
        client.setActiveSpeaker(loaded.persona.name.toLowerCase(), 0.72);
        setIsAiSpeaking(true);
        speakText(loaded.openingLine, {
          voiceHint: loaded.persona.voiceHint,
          pitch: loaded.persona.pitch,
          rate: loaded.persona.rate,
          onEnd: () => {
            setIsAiSpeaking(false);
            client.setActiveSpeaker(null);
          },
        });
      }

      return () => {
        unsubMode();
        unsubVol();
        setRtcActiveMode('SIM');
        void client.leave();
      };
    }

    const cleanupPromise = init();
    return () => {
      active = false;
      stopSpeaking();
      sttRef.current?.abort?.();
      setRtcActiveMode('SIM');
      void cleanupPromise.then((fn) => fn?.());
    };
  }, [scenarioId, config.rtcMode, config.agoraConfigured, config.agoraAppId, setRtcActiveMode]);

  // Session clock & live pause timer
  useEffect(() => {
    if (report) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setElapsedSec(Math.floor((now - sessionStartRef.current) / 1000));
      setLatencyMs(rtcRef.current?.getLatencyMs() ?? 64);

      if (!isAiSpeaking && !isThinking && lastTurnRef.current > 0) {
        const paused = evaluatePause(
          lastTurnRef.current,
          now,
          pauseCountRef.current,
          longestPauseRef.current,
          pauseCountedForTurnRef.current,
        );
        if (paused.newlyTriggered) {
          pauseCountRef.current = paused.pauseCount;
          pauseCountedForTurnRef.current = true;
        }
        longestPauseRef.current = Math.max(longestPauseRef.current, paused.longestPauseSec);
        if (paused.inPause) {
          setMetrics((prev) => ({
            ...prev,
            pauseCount: pauseCountRef.current,
            longestPauseSec: longestPauseRef.current,
            currentPauseSec: paused.currentPauseSec,
          }));
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [report, isAiSpeaking, isThinking]);

  const handleEndSession = useCallback(async () => {
    if (!sessionId || ending || report) return;
    setEnding(true);
    stopSpeaking();
    sttRef.current?.stop();
    setIsListening(false);
    try {
      const prevSession = progress?.sessions?.[0] ?? null;
      const durationSec = Math.max(25, Math.floor((Date.now() - sessionStartRef.current) / 1000));
      const res = await fetch(`/api/session/${sessionId}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          durationSec,
          pauseCount: pauseCountRef.current,
          longestPauseSec: longestPauseRef.current,
          timelinePoints: timeline,
          keyFix: correction ?? undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setReport({ ...data, prevSession });
        await refreshProgress();
        fireCelebrationConfetti();
        if (data.unlockedBadges?.length) {
          pushToast({
            title: 'Badge unlocked!',
            subtitle: `You earned: ${data.unlockedBadges.join(', ').replace(/-/g, ' ')}`,
            tone: 'mint',
          });
        }
      } else {
        pushToast({
          title: 'Could not save report',
          subtitle: 'Please check your connection and try ending the session again.',
          tone: 'coral',
        });
      }
    } catch {
      pushToast({
        title: 'Network interrupted',
        subtitle: 'Your session is still open — click End Session once reconnected.',
        tone: 'coral',
      });
    } finally {
      setEnding(false);
    }
  }, [sessionId, ending, report, progress, timeline, correction, refreshProgress, pushToast]);

  const submitUserUtterance = useCallback(
    async (rawText: string, source: 'mic' | 'tap' | 'typed' = 'typed') => {
      const text = rawText.trim();
      if (!text || !scenario || !sessionId || isThinking || report) return;
      setDraftText('');
      setInterimText('');
      setIsListening(false);
      sttRef.current?.stop();
      setIsThinking(true);

      const now = Date.now();
      const gapSec = Math.max(0, (now - lastTurnRef.current) / 1000);
      if (gapSec > 10 && !pauseCountedForTurnRef.current) {
        pauseCountRef.current += 1;
        longestPauseRef.current = Math.max(longestPauseRef.current, Number(Math.min(6, gapSec / 4).toFixed(1)));
      }
      lastTurnRef.current = now;
      pauseCountedForTurnRef.current = false;

      const words = countWords(text);
      const estimatedTurnSec = Math.max(3, Math.round((words / 2.1) * 1));
      const turnWpm = calculateAverageWpm(text, estimatedTurnSec);
      const fillerRes = detectFillers(text, estimatedTurnSec);

      if (fillerRes.count > 0) {
        setFillerFlash(true);
        setTimeout(() => setFillerFlash(false), 750);
      }

      totalUserWordsRef.current = `${totalUserWordsRef.current} ${text}`.trim();
      totalFillersRef.current = [...totalFillersRef.current, ...fillerRes.matches];

      const elapsed = Math.max(12, Math.floor((now - sessionStartRef.current) / 1000));
      const scored = scoreFluency({
        transcript: totalUserWordsRef.current,
        durationSec: Math.max(estimatedTurnSec, Math.round(elapsed * 0.55)),
        pauseCount: pauseCountRef.current,
        longestPauseSec: longestPauseRef.current,
        turnCount: messages.filter((m) => m.speaker === 'USER').length + 1,
      });

      const confidence = computeConfidenceScore({
        energyLevel: 0.78,
        wpm: turnWpm,
        currentPauseSec: 0.5,
        recentFillerCount: fillerRes.count,
      });

      setMetrics({
        wpm: turnWpm,
        fillerCount: totalFillersRef.current.length,
        recentFillers: totalFillersRef.current.slice(-4),
        pauseCount: pauseCountRef.current,
        longestPauseSec: longestPauseRef.current,
        currentPauseSec: 0,
        confidenceScore: confidence,
        fluencyScore: scored.fluencyScore,
        cefrEstimate: mapScoreToCefr(scored.fluencyScore),
        uniqueWordRatio: scored.uniqueWordRatio,
        estimatedFromTap: source !== 'mic',
      });

      setTimeline((prev) => [
        ...prev,
        {
          sec: elapsed,
          wpm: turnWpm,
          fillers: fillerRes.count,
          isPause: gapSec > 10,
        },
      ]);

      // Pulse user speaking energy
      rtcRef.current?.setActiveSpeaker('minh', 0.82);
      setTimeout(() => rtcRef.current?.setActiveSpeaker(null), 900);

      const userUtt: Utterance = {
        id: `utt-u-${now}`,
        sessionId,
        speaker: 'USER',
        speakerName: 'Minh',
        text,
        startMs: Math.max(0, elapsed * 1000 - estimatedTurnSec * 1000),
        endMs: elapsed * 1000,
        wpm: turnWpm,
        fillers: fillerRes.matches,
        sentiment: fillerRes.count >= 2 ? 'HESITANT' : words >= 8 ? 'CONFIDENT' : 'NEUTRAL',
      };
      setMessages((prev) => [...prev, userUtt]);

      // Persist utterance to server
      void fetch(`/api/session/${sessionId}/utterance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userUtt),
      });

      // Request next AI tutor turn
      try {
        const res = await fetch('/api/tutor/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioId: scenario.id,
            history: [...messages, userUtt].map((m) => ({ speaker: m.speaker, text: m.text })),
            userUtterance: text,
            correctionAlreadyGiven: correctionGiven,
            userMetrics: { wpm: turnWpm, fillerCount: totalFillersRef.current.length },
          }),
        });
        if (!res.ok) {
          throw new Error(`Tutor API returned HTTP ${res.status}`);
        }
        const turn = (await res.json()) as TutorTurnResponse;
        if (turn.source) setLastAiSource(turn.source);
        const aiText = [turn.reply, turn.followUpQuestion].filter(Boolean).join(' ');
        const aiUtt: Utterance = {
          id: `utt-a-${Date.now()}`,
          sessionId,
          speaker: 'AI',
          speakerName: scenario.persona.name,
          text: aiText,
          startMs: elapsed * 1000,
          endMs: elapsed * 1000 + 3500,
          wpm: 125,
          fillers: [],
          sentiment: 'CONFIDENT',
          correction: turn.correctionOfTheTurn,
        };
        setMessages((prev) => [...prev, aiUtt]);
        setHintChips(turn.hintChips ?? []);
        setQuickReplies(turn.quickReplies ?? []);

        if (turn.correctionOfTheTurn && !correctionGiven) {
          setCorrection(turn.correctionOfTheTurn);
          setCorrectionGiven(true);
        }

        void fetch(`/api/session/${sessionId}/utterance`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(aiUtt),
        });

        if (turn.isWrapUp) {
          setCanWrapUp(true);
        }

        if (voiceEnabled) {
          rtcRef.current?.setActiveSpeaker(scenario.persona.name.toLowerCase(), 0.72);
          setIsAiSpeaking(true);
          speakText(aiText, {
            voiceHint: scenario.persona.voiceHint,
            pitch: scenario.persona.pitch,
            rate: scenario.persona.rate,
            onEnd: () => {
              setIsAiSpeaking(false);
              rtcRef.current?.setActiveSpeaker(null);
            },
          });
        }
      } catch {
        setMicWarning('Connection interrupted — your last answer is saved. Try speaking again or tap a reply chip.');
        pushToast({
          title: 'Coach reply interrupted',
          subtitle: 'Network or AI timeout occurred. Try sending your turn again.',
          tone: 'coral',
        });
      } finally {
        setIsThinking(false);
      }
    },
    [scenario, sessionId, isThinking, report, messages, correctionGiven, voiceEnabled],
  );

  const toggleMic = () => {
    if (isListening) {
      sttRef.current?.stop();
      setIsListening(false);
      rtcRef.current?.setActiveSpeaker(null);
      return;
    }
    stopSpeaking();
    setMicWarning(null);
    const controller = createSttController({
      onInterim: (t) => {
        setInterimText(t);
        setEnergy(0.75);
      },
      onFinal: (t) => {
        void submitUserUtterance(t, 'mic');
      },
      onError: (msg) => {
        setMicWarning(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
        rtcRef.current?.setActiveSpeaker(null);
      },
    });
    sttRef.current = controller;
    const ok = controller.start();
    if (ok) {
      setIsListening(true);
      rtcRef.current?.setActiveSpeaker('minh', 0.74);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  if (!scenario) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-96 rounded-3xl skeleton" />
      </div>
    );
  }

  // Post-Session Report Card View
  if (report) {
    const { session, prevSession, newHomework } = report;
    const wpmDelta = prevSession ? session.wpmAvg - prevSession.wpmAvg : 0;
    const fillerDelta = prevSession ? session.fillerCount - prevSession.fillerCount : 0;
    const scoreDelta = prevSession ? session.fluencyScore - prevSession.fluencyScore : 0;
    const chartData =
      session.timelinePoints && session.timelinePoints.length > 0
        ? session.timelinePoints
        : [{ sec: 15, wpm: session.wpmAvg, fillers: session.fillerCount, isPause: false }];

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-bold text-[#2EC4B6]">Session complete · {session.cefrEstimate} estimate</p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A2E4A] dark:text-white mt-1">
              {session.scenarioTitle} Report Card
            </h1>
          </div>
          <Link
            href="/progress"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF6B6B] hover:bg-[#E85555] text-white font-bold text-sm"
          >
            View full progress <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Hero Summary */}
        <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex flex-col items-center text-center">
            <div className="w-32 h-32 rounded-full border-8 border-[#2EC4B6] bg-[#FFF9F0] dark:bg-[#101828] flex flex-col items-center justify-center shadow-inner">
              <span className="font-mono text-4xl font-extrabold tabular-nums text-[#1A2E4A] dark:text-white">
                {session.fluencyScore}
              </span>
              <span className="text-xs font-bold text-[#1E9E92] dark:text-[#2EC4B6]">
                {session.cefrEstimate} Fluency
              </span>
            </div>
            {prevSession && (
              <p className="text-xs font-mono tabular-nums mt-3 text-[#4D617D] dark:text-[#A9B8CF]">
                {scoreDelta >= 0 ? '▲' : '▼'} {Math.abs(scoreDelta)} pts vs last session
              </p>
            )}
          </div>
          <div className="md:col-span-8 space-y-5">
            <p className="text-base leading-relaxed text-[#1A2E4A] dark:text-[#F8FAFC]">{session.summary}</p>
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl bg-[#FFF9F0] dark:bg-[#1E2C45]/70 p-4">
                <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">Avg Pace</p>
                <p className="font-mono text-xl font-bold tabular-nums mt-0.5">{session.wpmAvg} WPM</p>
                {prevSession && (
                  <p className="text-[11px] font-mono tabular-nums text-[#1E9E92] dark:text-[#2EC4B6]">
                    {wpmDelta >= 0 ? '▲' : '▼'} {Math.abs(wpmDelta)}
                  </p>
                )}
              </div>
              <div className="rounded-2xl bg-[#FFF9F0] dark:bg-[#1E2C45]/70 p-4">
                <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">Fillers</p>
                <p className="font-mono text-xl font-bold tabular-nums mt-0.5">{session.fillerCount}</p>
                {prevSession && (
                  <p className={`text-[11px] font-mono tabular-nums ${fillerDelta <= 0 ? 'text-[#1E9E92] dark:text-[#2EC4B6]' : 'text-[#E85555]'}`}>
                    {fillerDelta <= 0 ? '▼' : '▲'} {Math.abs(fillerDelta)}
                  </p>
                )}
              </div>
              <div className="rounded-2xl bg-[#FFF9F0] dark:bg-[#1E2C45]/70 p-4">
                <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">Pauses</p>
                <p className="font-mono text-xl font-bold tabular-nums mt-0.5">{session.pauseCount}</p>
                <p className="text-[11px] font-mono tabular-nums text-[#4D617D] dark:text-[#A9B8CF]">
                  max {session.longestPauseSec}s
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recharts Timeline */}
        <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-extrabold text-[#1A2E4A] dark:text-white">Pace timeline (WPM)</h2>
            <span className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">Shaded band = optimal 100–150 WPM</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="sec" tickFormatter={(v) => `${v}s`} stroke="#64748B" fontSize={12} />
                <YAxis domain={[40, 180]} stroke="#64748B" fontSize={12} />
                <Tooltip />
                <ReferenceArea y1={100} y2={150} fill="#2EC4B6" fillOpacity={0.12} />
                <Area type="monotone" dataKey="wpm" stroke="#2EC4B6" strokeWidth={3} fill="#2EC4B6" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Best Moment + Key Fix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6">
            <p className="text-xs font-bold text-[#1E9E92] dark:text-[#2EC4B6]">Best moment</p>
            <p className="text-base font-semibold text-[#1A2E4A] dark:text-white mt-2 leading-relaxed">
              “{session.bestMoment || 'Great opening answer!'}”
            </p>
            <button
              type="button"
              onClick={() => speakText(session.bestMoment || '')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#8B7CF6] hover:underline"
            >
              <Volume2 className="w-3.5 h-3.5" /> Play reconstruction
            </button>
          </div>

          {session.keyFix && (
            <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6">
              <p className="text-xs font-bold text-[#E85555]">One gentle fix for next time</p>
              <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] mt-2 line-through">
                “{session.keyFix.userSaid}”
              </p>
              <p className="text-base font-extrabold text-[#1E9E92] dark:text-[#2EC4B6] mt-1">
                → “{session.keyFix.betterSay}”
              </p>
              <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-2">{session.keyFix.why}</p>
            </div>
          )}
        </div>

        {/* 3 Generated Homework Drills */}
        <div className="space-y-4">
          <h2 className="text-xl font-extrabold text-[#1A2E4A] dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#FFD166]" />
            3 personalized drills added to your Progress tab
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {newHomework.map((hw) => (
              <div
                key={hw.id}
                className="rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-5"
              >
                <p className="text-[11px] font-mono font-bold text-[#8B7CF6]">{hw.type.replace('_', ' ')}</p>
                <h3 className="text-base font-bold text-[#1A2E4A] dark:text-white mt-1">{hw.title}</h3>
                <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-2 leading-relaxed">{hw.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/practice"
            className="px-5 py-2.5 rounded-xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/12 dark:border-white/12 font-bold text-sm"
          >
            Practice another scenario
          </Link>
          <Link
            href="/clubs/tech-ai"
            className="px-5 py-2.5 rounded-xl bg-[#8B7CF6] hover:bg-[#7A6AE6] text-white font-bold text-sm"
          >
            Join Tech & AI Speaking Club
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Live telemetry strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1A2E4A]/10 dark:border-white/10">
        <div className="flex items-center gap-3">
          <Link
            href="/practice"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4D617D] dark:text-[#A9B8CF] hover:text-[#1A2E4A] dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> Scenarios
          </Link>
          <span aria-hidden="true" className="text-[#1A2E4A]/20">·</span>
          <h1 className="text-lg font-extrabold text-[#1A2E4A] dark:text-white">{scenario.title}</h1>
          <span className="text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF]">{scenario.difficulty}</span>
          <div className="hidden sm:flex items-center gap-2 ml-2">
            <div className="w-24 h-1.5 rounded-full bg-[#1A2E4A]/10 dark:bg-white/10 overflow-hidden" aria-hidden="true">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF6B6B] to-[#2EC4B6] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.round((messages.filter((m) => m.speaker === 'USER').length / 6) * 100))}%` }}
              />
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#4D617D] dark:text-[#A9B8CF]">
              Turn {Math.min(6, messages.filter((m) => m.speaker === 'USER').length)}/6
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <span className={`px-2.5 py-1 rounded-lg font-bold ${roomRtcMode === 'LIVE' ? 'bg-[#2EC4B6]/15 text-[#1E9E92] dark:text-[#2EC4B6]' : 'bg-[#FFD166]/20 text-[#92400E] dark:text-[#FFD166]'}`}>
            {roomRtcMode}
          </span>
          <span className={`px-2 py-1 rounded-lg font-bold ${lastAiSource === 'gemini' ? 'bg-[#8B7CF6]/15 text-[#5B4BC4] dark:text-[#C4BCFF]' : 'bg-[#F5EDE0] text-[#4D617D] dark:bg-[#1E2C45] dark:text-[#A9B8CF]'}`}>
            {lastAiSource === 'gemini' ? 'GEMINI' : 'SCRIPTED'}
          </span>
          <span className="text-[#4D617D] dark:text-[#A9B8CF]">{latencyMs}ms</span>
          <span className="text-[#4D617D] dark:text-[#A9B8CF]">{formatTimer(elapsedSec)}</span>
          <button
            type="button"
            onClick={() => {
              if (voiceEnabled) stopSpeaking();
              setVoiceEnabled((v) => !v);
            }}
            aria-label={voiceEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10"
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#FF6B6B]" />}
          </button>
          <button
            type="button"
            onClick={handleEndSession}
            disabled={ending}
            className="px-4 py-1.5 rounded-xl bg-[#1A2E4A] dark:bg-white text-white dark:text-[#101828] font-sans font-bold text-xs hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            {ending ? 'Scoring...' : 'End Session'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Conversation Stage */}
        <div className="lg:col-span-8 space-y-5">
          {/* AI Persona Orb Stage */}
          <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 flex flex-col sm:flex-row items-center gap-6 shadow-sm">
            <WaveformOrb
              size={132}
              state={
                micWarning
                  ? 'error'
                  : isAiSpeaking
                    ? 'speaking'
                    : isListening
                      ? 'listening'
                      : isThinking
                        ? 'processing'
                        : 'idle'
              }
              energy={energy}
              colorA={scenario.persona.avatarColor}
              colorB="#36C9A5"
              colorC="#8B7CF6"
            />
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <p className="text-xs font-mono font-semibold text-[#8B7CF6]">
                  {scenario.persona.name} · {scenario.persona.role}
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                    micWarning
                      ? 'bg-[#EF554F]/15 text-[#EF554F]'
                      : isAiSpeaking
                        ? 'bg-[#FF6B61]/15 text-[#EF554F]'
                        : isListening
                          ? 'bg-[#36C9A5]/15 text-[#24A888]'
                          : isThinking
                            ? 'bg-[#8B7CF6]/15 text-[#5B4BC4] dark:text-[#C4BCFF]'
                            : 'bg-[#F5F0E8] dark:bg-[#1E2C45] text-[#7C8798]'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {micWarning ? 'Fallback' : isAiSpeaking ? 'Speaking' : isListening ? 'Listening' : isThinking ? 'Thinking' : 'Ready'}
                </span>
              </div>
              <p className="text-lg font-bold text-[#1A2E4A] dark:text-white mt-1 leading-snug">
                {messages.filter((m) => m.speaker === 'AI').slice(-1)[0]?.text ?? scenario.openingLine}
              </p>
              <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-2">
                {isAiSpeaking
                  ? 'Speaking live...'
                  : isListening
                    ? 'Listening to your microphone...'
                    : isThinking
                      ? 'Preparing next follow-up...'
                      : 'Your turn — speak into mic or tap a reply chip below.'}
              </p>
            </div>
          </div>

          {/* Gentle Correction Banner (at most once mid-session) */}
          <AnimatePresence>
            {correction && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl bg-[#FFFDF4] dark:bg-[#1E2C45] border border-[#FFD166]/60 p-4 flex items-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-[#D97706] dark:text-[#FFD166] shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold text-[#1A2E4A] dark:text-white">
                    Small tip: instead of “{correction.userSaid}”, try “<span className="text-[#1E9E92] dark:text-[#2EC4B6]">{correction.betterSay}</span>”
                  </p>
                  <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-0.5">{correction.why}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Transcript Stream */}
          <div
            aria-live="polite"
            className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-5 max-h-64 overflow-y-auto space-y-3"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.speaker === 'USER' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[11px] font-mono text-[#4D617D] dark:text-[#A9B8CF] mb-1">
                  {m.speakerName ?? m.speaker}
                  {m.speaker === 'USER' && m.wpm > 0 ? ` · ${m.wpm} WPM` : ''}
                  {m.fillers.length > 0 ? ` · ${m.fillers.length} filler` : ''}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.speaker === 'USER'
                      ? 'bg-[#FF6B6B] text-white'
                      : 'bg-[#F5EDE0] dark:bg-[#1E2C45] text-[#1A2E4A] dark:text-[#F8FAFC]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {interimText && (
              <div className="flex flex-col items-end">
                <div className="max-w-[85%] rounded-2xl px-4 py-2 text-sm italic bg-[#FF6B6B]/20 text-[#1A2E4A] dark:text-white">
                  {interimText}...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {micWarning && (
            <div className="rounded-xl bg-[#FFD166]/20 border border-[#FFD166]/60 px-4 py-2.5 text-xs font-semibold text-[#1A2E4A] dark:text-[#FFE9AE]">
              {micWarning}
            </div>
          )}

          {/* Wrap-up Callout */}
          {canWrapUp && (
            <div className="rounded-2xl bg-[#2EC4B6]/12 border border-[#2EC4B6]/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#1A2E4A] dark:text-white">
                {scenario.persona.name} wrapped up warmly! Ready to see your full fluency report card?
              </p>
              <button
                type="button"
                onClick={handleEndSession}
                className="px-4 py-2 rounded-xl bg-[#2EC4B6] text-white font-bold text-sm hover:bg-[#1E9E92]"
              >
                Open Report Card
              </button>
            </div>
          )}

          {/* Tap-to-speak Chips (Mandatory zero-mic fallback) */}
          {quickReplies.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#4D617D] dark:text-[#A9B8CF]">
                Tap-to-speak replies (works with mic denied)
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                {quickReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    disabled={isThinking}
                    onClick={() => void submitUserUtterance(reply, 'tap')}
                    className="text-left px-4 py-2.5 rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/12 dark:border-white/12 hover:border-[#FF6B6B] dark:hover:border-[#FF6B6B] text-sm font-medium text-[#1A2E4A] dark:text-[#F8FAFC] transition-colors shadow-xs"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mic + Manual Composer */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={isListening ? 'Stop recording' : 'Start speaking with microphone'}
              className={`shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition-all ${
                isListening
                  ? 'bg-[#EF554F] text-white scale-105 ring-4 ring-[#FF6B61]/35'
                  : 'bg-[#FF6B61] hover:bg-[#EF554F] text-white'
              }`}
            >
              {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
            <form
              className="flex-1 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submitUserUtterance(draftText, 'typed');
              }}
            >
              <input
                id="practice-response-input"
                name="practiceResponse"
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Type your response..."
                className="flex-1 h-14 px-4 rounded-2xl bg-white dark:bg-[#182338] border border-[#ECE8E1] dark:border-white/12 text-sm focus:outline-none focus:ring-2 focus:ring-[#36C9A5]"
              />
              <button
                type="submit"
                disabled={!draftText.trim() || isThinking}
                aria-label="Send response"
                className="h-14 px-5 rounded-2xl bg-[#36C9A5] hover:bg-[#2AB391] disabled:opacity-40 text-white font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Rail: Live Fluency HUD + Floating Hint Chips */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <FluencyHUD metrics={metrics} energy={energy} fillerFlash={fillerFlash} />

          {hintChips.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#8B7CF6]">
                <Lightbulb className="w-4 h-4" />
                Vocabulary hint chips
              </div>
              <div className="space-y-2.5">
                {hintChips.map((chip) => (
                  <button
                    key={chip.phrase}
                    type="button"
                    onClick={() => setDraftText((prev) => `${prev ? `${prev} ` : ''}${chip.phrase} `)}
                    className="w-full text-left rounded-xl p-3 bg-[#FFF9F0] dark:bg-[#1E2C45]/70 hover:bg-[#F5EDE0] dark:hover:bg-[#263450] border border-[#1A2E4A]/8 dark:border-white/8 transition-colors"
                  >
                    <p className="text-sm font-bold text-[#1A2E4A] dark:text-white">{chip.phrase}</p>
                    <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-0.5">{chip.translation}</p>
                    <p className="text-[11px] italic text-[#4D617D] dark:text-[#A9B8CF] mt-1">
                      “{chip.example}”
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
