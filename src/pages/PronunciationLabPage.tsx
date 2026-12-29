import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Mic, MicOff, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { PRONUNCIATION_TARGETS } from '../lib/pronunciation/targets.ts';
import { MouthDiagram } from '../components/MouthDiagram.tsx';
import { speakText } from '../lib/voice/tts.ts';
import { createSttController } from '../lib/voice/stt.ts';
import { useApp } from '../context/AppContext.tsx';
import { fireCelebrationConfetti } from '../lib/gamification.ts';
import type { PronunciationAttempt } from '../types/echoroom.ts';

function RadarLabelTick({
  x,
  y,
  textAnchor,
  payload,
}: {
  x?: number | string;
  y?: number | string;
  textAnchor?: string;
  payload?: { value?: string };
}) {
  const raw = String(payload?.value ?? '');
  const lines: string[] = (() => {
    if (raw === 'Interdental /θ/ /ð/') return ['Interdental', '/θ/ /ð/'];
    if (raw === 'Final Consonants') return ['Final', 'Consonants'];
    if (raw === 'Liquids /r/ /l/') return ['Liquids', '/r/ /l/'];
    if (raw === 'Vowel Length') return ['Vowel', 'Length'];
    if (raw === 'Word Stress') return ['Word', 'Stress'];
    return [raw];
  })();
  const numX = Number(x ?? 0);
  const numY = Number(y ?? 0);
  const anchor = (textAnchor === 'start' || textAnchor === 'end' || textAnchor === 'middle'
    ? textAnchor
    : 'middle') as 'start' | 'end' | 'middle';

  return (
    <text
      x={numX}
      y={numY}
      textAnchor={anchor}
      fill="#64748B"
      fontSize={10.5}
      fontWeight={600}
    >
      {lines.map((line, i) => (
        <tspan key={line} x={numX} dy={i === 0 ? (lines.length > 1 ? -4 : 3) : 12}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export function PronunciationLabPage() {
  const { progress, refreshProgress, pushToast } = useApp();
  const [index, setIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recognized, setRecognized] = useState('');
  const [attempt, setAttempt] = useState<PronunciationAttempt | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [scoring, setScoring] = useState(false);
  const sttRef = useRef<ReturnType<typeof createSttController> | null>(null);

  const target = PRONUNCIATION_TARGETS[index];

  const sampleWithTypicalError = useMemo(() => {
    const s = target.sentence;
    return s
      .replace(/\bthink\b/gi, 'sink')
      .replace(/\btest\b/gi, 'tes')
      .replace(/\bship\b/gi, 'sheep')
      .replace(/\breally\b/gi, 'leally')
      .replace(/\bfirst\b/gi, 'firs')
      .replace(/\bchecked\b/gi, 'check')
      .replace(/\bflights\b/gi, 'flight')
      .replace(/\bthis\b/gi, 'dis')
      .replace(/\bpull\b/gi, 'pool')
      .replace(/\bbugs\b/gi, 'bug');
  }, [target.sentence]);

  const submitForScoring = async (spokenText: string) => {
    const text = spokenText.trim();
    if (!text) return;
    setRecognized(text);
    setScoring(true);
    try {
      const res = await fetch('/api/pronunciation/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId: target.id, recognizedText: text }),
      });
      if (res.ok) {
        const data = (await res.json()) as { attempt: PronunciationAttempt; unlockedBadges?: string[] };
        setAttempt(data.attempt);
        await refreshProgress();
        if (data.attempt.overallScore >= 88) {
          fireCelebrationConfetti();
        }
        if (data.unlockedBadges?.length) {
          pushToast({
            title: 'Badge unlocked!',
            subtitle: 'Clear Articulator earned for scoring 88+.',
            tone: 'mint',
          });
        }
      }
    } finally {
      setScoring(false);
    }
  };

  const handleRecord = () => {
    if (recording) {
      sttRef.current?.stop();
      setRecording(false);
      return;
    }
    setMicNote(null);
    const controller = createSttController({
      onInterim: (t) => setRecognized(t),
      onFinal: (t) => void submitForScoring(t),
      onError: (msg) => {
        setMicNote(msg);
        setRecording(false);
      },
      onEnd: () => setRecording(false),
    });
    sttRef.current = controller;
    if (controller.start()) {
      setRecording(true);
    }
  };

  const go = (delta: number) => {
    setIndex((prev) => (prev + delta + PRONUNCIATION_TARGETS.length) % PRONUNCIATION_TARGETS.length);
    setAttempt(null);
    setRecognized('');
    setMicNote(null);
  };

  const radarData = progress?.soundProfile ?? [
    { family: 'Final Consonants', score: 68 },
    { family: 'Interdental /θ/ /ð/', score: 64 },
    { family: 'Liquids /r/ /l/', score: 74 },
    { family: 'Vowel Length', score: 86 },
    { family: 'Word Stress', score: 78 },
    { family: 'Intonation', score: 72 },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#36C9A5] mb-1.5">
            Phoneme &amp; Rhythm Studio
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#182A43] dark:text-white">
            Pronunciation Lab
          </h1>
          <p className="text-[#7C8798] dark:text-[#9FB0C8] mt-2 max-w-2xl">
            Targeted drills for Vietnamese-speaking English learners: interdental /θ/, final consonant clusters, /r/ vs /l/, vowel length, word stress, and sentence melody.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <select
            aria-label="Jump to pronunciation sentence"
            value={index}
            onChange={(e) => {
              setIndex(Number(e.target.value));
              setAttempt(null);
              setRecognized('');
              setMicNote(null);
            }}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/12 dark:border-white/12 text-xs font-semibold text-[#1A2E4A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
          >
            {PRONUNCIATION_TARGETS.map((t, idx) => (
              <option key={t.id} value={idx}>
                {idx + 1}. {t.focusFamily} ({t.difficulty})
              </option>
            ))}
          </select>
          <span className="font-mono text-xs font-bold tabular-nums text-[#4D617D] dark:text-[#A9B8CF] whitespace-nowrap">
            {index + 1} / {PRONUNCIATION_TARGETS.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Practice Carousel & Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous sentence"
                className="w-10 h-10 rounded-xl border border-[#1A2E4A]/12 dark:border-white/12 flex items-center justify-center hover:bg-[#F5EDE0] dark:hover:bg-[#1E2C45]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-xs font-semibold text-[#8B7CF6]">{target.focusFamily}</span>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next sentence"
                className="w-10 h-10 rounded-xl border border-[#1A2E4A]/12 dark:border-white/12 flex items-center justify-center hover:bg-[#F5EDE0] dark:hover:bg-[#1E2C45]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center space-y-3 py-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-[#1A2E4A] dark:text-white leading-snug">
                {target.sentence}
              </p>
              <p className="font-mono text-sm text-[#4D617D] dark:text-[#A9B8CF]">{target.ipa}</p>
              <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] max-w-xl mx-auto">
                {target.tipForVietnamese}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => speakText(target.sentence, { rate: 0.92 })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#F5EDE0] dark:bg-[#1E2C45] hover:bg-[#EDE0CC] dark:hover:bg-[#263450] text-sm font-bold text-[#1A2E4A] dark:text-white transition-colors"
              >
                <Volume2 className="w-4 h-4 text-[#8B7CF6]" />
                Listen slowly
              </button>
              <button
                type="button"
                onClick={handleRecord}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold text-white shadow-sm transition-all ${
                  recording ? 'bg-[#EF554F] ring-4 ring-[#FF6B61]/30' : 'bg-[#FF6B61] hover:bg-[#EF554F]'
                }`}
              >
                {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {recording ? 'Stop recording' : 'Record yourself'}
              </button>
            </div>

            {/* Tap-to-test demo fallback (zero-mic path) */}
            <div className="pt-4 border-t border-[#1A2E4A]/8 dark:border-white/8 space-y-2">
              <p className="text-xs font-bold text-[#4D617D] dark:text-[#A9B8CF] text-center">
                No microphone? Test scoring instantly with tap-to-speak samples:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={scoring}
                  onClick={() => void submitForScoring(sampleWithTypicalError)}
                  className="px-4 py-2 rounded-xl bg-[#FFF9F0] dark:bg-[#1E2C45] border border-[#1A2E4A]/12 dark:border-white/12 hover:border-[#FF6B6B] text-xs font-semibold"
                >
                  Simulate common error
                </button>
                <button
                  type="button"
                  disabled={scoring}
                  onClick={() => void submitForScoring(target.sentence)}
                  className="px-4 py-2 rounded-xl bg-[#2EC4B6]/12 border border-[#2EC4B6]/40 hover:bg-[#2EC4B6]/20 text-xs font-bold text-[#1E9E92] dark:text-[#2EC4B6]"
                >
                  Simulate native-clear reading
                </button>
              </div>
            </div>

            {micNote && (
              <p className="text-xs text-center font-semibold text-[#B45309] dark:text-[#FFD166]">{micNote}</p>
            )}
            {recognized && (
              <p className="text-xs text-center text-[#4D617D] dark:text-[#A9B8CF]">
                Recognized: <span className="font-semibold text-[#1A2E4A] dark:text-white">“{recognized}”</span>
              </p>
            )}
          </div>

          {/* Animated Score Reveal */}
          {attempt && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-[#4D617D] dark:text-[#A9B8CF]">Phoneme alignment score</p>
                    <span className="px-2 py-0.5 rounded bg-[#FFD166]/25 text-[#92400E] dark:text-[#FFD166] text-[10px] font-mono font-bold uppercase">
                      Transcript-derived estimate
                    </span>
                  </div>
                  <p className="font-mono text-4xl font-extrabold tabular-nums text-[#1A2E4A] dark:text-white mt-0.5">
                    {attempt.overallScore}
                    <span className="text-base text-[#4D617D] dark:text-[#A9B8CF] ml-1">/ 100</span>
                  </p>
                </div>
                <div className="text-xs font-semibold text-[#4D617D] dark:text-[#A9B8CF]">
                  {attempt.overallScore >= 88
                    ? 'Crisp articulation — ready for live clubs!'
                    : 'Focus on the highlighted phonemes below.'}
                </div>
              </div>
              <p className="text-[11px] text-[#4D617D] dark:text-[#A9B8CF] -mt-3">
                Note: This demo scores recognized speech text against target words and common substitution patterns rather than raw acoustic phoneme alignment.
              </p>

              {/* Per-phoneme bars */}
              <div className="space-y-3">
                {attempt.phonemeScores.map((ps, i) => {
                  const barColor = ps.status === 'good' ? '#2EC4B6' : ps.status === 'warn' ? '#FFD166' : '#FF6B6B';
                  const statusLabel = ps.status === 'good' ? 'Clear' : ps.status === 'warn' ? 'Refine' : 'Focus';
                  return (
                    <div key={`${ps.symbol}-${ps.exampleWord}-${i}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1A2E4A] dark:text-white">
                          <span className="font-mono font-bold mr-2">{ps.symbol}</span>
                          “{ps.exampleWord}” · {statusLabel}
                        </span>
                        <span className="font-mono font-bold tabular-nums">{ps.score}%</span>
                      </div>
                      <div className="h-3 rounded-full bg-[#F5EDE0] dark:bg-[#1E2C45] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${ps.score}%` }}
                          transition={{ duration: 0.45, delay: i * 0.08 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: barColor }}
                        />
                      </div>
                      <p className="text-[11px] text-[#4D617D] dark:text-[#A9B8CF]">{ps.vietnameseHint}</p>
                    </div>
                  );
                })}
              </div>

              {/* Worst-3 Mouth Guidance Cards */}
              {attempt.worstPhonemes.length > 0 && (
                <div className="pt-4 border-t border-[#1A2E4A]/8 dark:border-white/8 space-y-4">
                  <h2 className="text-base font-extrabold text-[#1A2E4A] dark:text-white">
                    Mouth-shape guidance & minimal pairs
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {attempt.worstPhonemes.map((wp, idx) => (
                      <div
                        key={`${wp.symbol}-${wp.word}-${idx}`}
                        className="rounded-2xl bg-[#FFF9F0] dark:bg-[#1E2C45]/70 border border-[#1A2E4A]/10 dark:border-white/10 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-lg font-extrabold text-[#FF6B6B]">{wp.symbol}</span>
                          <span className="text-xs font-mono tabular-nums font-bold">{wp.score}%</span>
                        </div>
                        <MouthDiagram type={wp.mouthType} />
                        <p className="text-xs text-[#1A2E4A] dark:text-[#F8FAFC] leading-relaxed">{wp.guidance}</p>
                        <div className="pt-2 border-t border-[#1A2E4A]/8 dark:border-white/8 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => speakText(wp.minimalPair.wordA, { rate: 0.85 })}
                            className="flex-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 text-xs font-bold hover:border-[#2EC4B6]"
                          >
                            {wp.minimalPair.wordA}
                          </button>
                          <span className="text-[10px] text-[#4D617D]">vs</span>
                          <button
                            type="button"
                            onClick={() => speakText(wp.minimalPair.wordB, { rate: 0.85 })}
                            className="flex-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 text-xs font-bold hover:border-[#FF6B6B]"
                          >
                            {wp.minimalPair.wordB}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>

        {/* Right: Minimal Pair Quick Drill + Personal Sound Profile Radar */}
        <div className="lg:col-span-4 space-y-6">
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-[#1A2E4A] dark:text-white">
              Minimal pair ear trainer
            </h2>
            <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">{target.minimalPair.tip}</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => speakText(target.minimalPair.wordA, { rate: 0.82 })}
                className="rounded-2xl bg-[#2EC4B6]/12 hover:bg-[#2EC4B6]/20 border border-[#2EC4B6]/35 p-4 text-center transition-colors"
              >
                <p className="text-lg font-extrabold text-[#1A2E4A] dark:text-white">{target.minimalPair.wordA}</p>
                <p className="font-mono text-xs text-[#1E9E92] dark:text-[#2EC4B6] mt-0.5">{target.minimalPair.ipaA}</p>
              </button>
              <button
                type="button"
                onClick={() => speakText(target.minimalPair.wordB, { rate: 0.82 })}
                className="rounded-2xl bg-[#FF6B6B]/12 hover:bg-[#FF6B6B]/20 border border-[#FF6B6B]/35 p-4 text-center transition-colors"
              >
                <p className="text-lg font-extrabold text-[#1A2E4A] dark:text-white">{target.minimalPair.wordB}</p>
                <p className="font-mono text-xs text-[#E85555] dark:text-[#FF8C8C] mt-0.5">{target.minimalPair.ipaB}</p>
              </button>
            </div>
          </div>

          <div className="surface-card rounded-3xl p-6 space-y-3">
            <h2 className="text-base font-extrabold text-[#1A2E4A] dark:text-white">
              Your Sound Profile
            </h2>
            <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">
              Updated automatically from every Pronunciation Lab attempt.
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  data={radarData}
                  outerRadius="60%"
                  margin={{ top: 18, right: 24, bottom: 18, left: 24 }}
                >
                  <PolarGrid stroke="rgba(148,163,184,0.3)" />
                  <PolarAngleAxis dataKey="family" tick={<RadarLabelTick />} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Tooltip />
                  <Radar name="Clarity" dataKey="score" stroke="#8B7CF6" fill="#8B7CF6" fillOpacity={0.28} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
