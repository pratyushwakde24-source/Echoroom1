import { useMemo, useState } from 'react';
import { Award, ArrowRight, CheckCircle2, Flame, Mic, RefreshCw, ShieldCheck, Sparkles, Target, Users, Volume2, Zap } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext.tsx';
import { Link } from '../lib/router.tsx';
import { fireCelebrationConfetti } from '../lib/gamification.ts';
import { speakText } from '../lib/voice/tts.ts';
import { buildLearnerProfile } from '../lib/intelligence/analyzer.ts';
import { estimateCefrFromSessions } from '../lib/intelligence/cefr.ts';
import { generateAdaptiveExercises } from '../lib/intelligence/exercises.ts';
import type { BadgeDef } from '../types/echoroom.ts';

function BadgeIcon({ icon }: { icon: BadgeDef['icon'] }) {
  switch (icon) {
    case 'flame':
      return <Flame className="w-5 h-5" />;
    case 'zap':
      return <Zap className="w-5 h-5" />;
    case 'award':
      return <Award className="w-5 h-5" />;
    case 'users':
      return <Users className="w-5 h-5" />;
    case 'sparkles':
      return <Sparkles className="w-5 h-5" />;
    default:
      return <Mic className="w-5 h-5" />;
  }
}

export function ProgressPage() {
  const { progress, progressStatus, progressError, refreshProgress, pushToast } = useApp();
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [showAllDrills, setShowAllDrills] = useState(false);

  const trendData = useMemo(() => {
    if (!progress) return [];
    return [...progress.sessions]
      .slice(0, 10)
      .reverse()
      .map((s, idx) => ({
        label: s.scenarioTitle.split(' ')[0] || `S${idx + 1}`,
        fluency: s.fluencyScore,
        fillers: s.fillerCount,
        minutes: Math.max(1, Math.round(s.durationSec / 60)),
      }));
  }, [progress]);

  const intelligence = useMemo(() => {
    if (!progress) return null;
    const cefr = estimateCefrFromSessions(progress.sessions);
    const profile = buildLearnerProfile(
      progress.sessions,
      progress.pronunciationAttempts ?? [],
      cefr.estimatedLevel,
    );
    const exercises = generateAdaptiveExercises(profile);
    return { cefr, profile, exercises };
  }, [progress]);

  if (!progress && progressStatus === 'unauthorized') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="surface-card rounded-3xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#8B7CF6]/12 text-[#8B7CF6] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#182A43] dark:text-white tracking-tight">
              Sign in to view your Dashboard
            </h1>
            <p className="text-sm text-[#7C8798] dark:text-[#9FB0C8] max-w-md mx-auto leading-relaxed">
              Your speaking history, CEFR readiness, streak, and personalized homework drills are saved privately to your account.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="px-6 py-3 rounded-2xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold text-sm shadow-sm transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-6 py-3 rounded-2xl bg-[#F5F0E8] dark:bg-[#1E2C45] hover:bg-[#ECE8E1] dark:hover:bg-[#263450] text-[#182A43] dark:text-white font-bold text-sm transition-colors"
            >
              Create account
            </Link>
            <Link
              href="/practice"
              className="px-5 py-3 rounded-2xl text-[#36C9A5] hover:underline font-bold text-sm"
            >
              Explore speaking rooms →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!progress && progressStatus === 'error') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="surface-card rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FF6B61]/12 text-[#FF6B61] flex items-center justify-center mx-auto">
            <RefreshCw className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#182A43] dark:text-white">
            Dashboard couldn’t load yet
          </h1>
          <p className="text-sm text-[#7C8798] dark:text-[#9FB0C8] max-w-md mx-auto leading-relaxed">
            {progressError || 'Please check your connection and try again.'}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProgress()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold text-sm transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Retry now
            </button>
            <Link
              href="/practice"
              className="px-5 py-2.5 rounded-xl bg-[#F5F0E8] dark:bg-[#1E2C45] text-[#182A43] dark:text-white font-bold text-sm"
            >
              Go to AI Rooms
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!progress) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="surface-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="h-4 w-36 rounded-full skeleton" />
            <div className="h-9 w-64 max-w-full rounded-xl skeleton" />
            <div className="flex flex-wrap gap-3 pt-1">
              <div className="h-8 w-28 rounded-xl skeleton" />
              <div className="h-8 w-32 rounded-xl skeleton" />
              <div className="h-8 w-24 rounded-xl skeleton" />
            </div>
          </div>
          <div className="lg:w-80 space-y-3">
            <div className="h-5 w-full rounded-lg skeleton" />
            <div className="h-3 w-full rounded-full skeleton" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-40 rounded-3xl skeleton" />
          <div className="lg:col-span-5 h-40 rounded-3xl skeleton" />
        </div>
      </div>
    );
  }

  const { user, sessions, homeworkDrills, badges, minutesToNextLevel, nextLevel, levelProgressPct } = progress;

  const completeDrill = async (drillId: string, title: string) => {
    setCompletingId(drillId);
    try {
      const res = await fetch(`/api/homework/${encodeURIComponent(drillId)}/complete`, { method: 'POST' });
      if (res.ok) {
        await refreshProgress();
        fireCelebrationConfetti();
        pushToast({
          title: 'Drill complete! +75 XP',
          subtitle: `${title} finished — streak incremented!`,
          tone: 'mint',
        });
      }
    } finally {
      setCompletingId(null);
    }
  };

  const latestSession = sessions[0] ?? null;
  const recommendedScenarios = [
    { id: 'job-interview', title: 'Job Interview', level: 'B2', desc: 'Answer STAR behavioral prompts with calm pace.' },
    { id: 'salary-negotiation', title: 'Salary Negotiation', level: 'C1', desc: 'Hold firm on value without filler words.' },
    { id: 'ielts-part-2', title: 'IELTS Part 2', level: 'B2', desc: 'Speak for two uninterrupted minutes smoothly.' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Header CEFR & Streak Card */}
      <div className="surface-card rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#36C9A5]/15 text-[#1E9E92] dark:text-[#36C9A5] font-mono text-[11px] font-bold uppercase tracking-wide">
              Personal Workspace
            </span>
            <span className="text-[11px] font-mono text-[#7C8798] dark:text-[#9FB0C8]">
              Includes seeded demo profile + your live sessions
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#182A43] dark:text-white tracking-tight">
            Keep rolling, {user.name}!
          </h1>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF6B61]/10 font-mono text-sm font-bold tabular-nums text-[#EF554F] dark:text-[#FF8C8C]">
              <Flame className="w-4 h-4 animate-flame fill-[#FF6B61]/30" />
              {user.streakDays} day streak
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F0E8] dark:bg-[#1E2C45] font-mono text-sm font-bold tabular-nums text-[#182A43] dark:text-white">
              {user.totalSpeakingMinutes} speaking mins
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#36C9A5]/12 font-mono text-sm font-bold tabular-nums text-[#1E9E92] dark:text-[#36C9A5]">
              {user.xp.toLocaleString()} XP
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-3 rounded-2xl bg-[#FFF9F2] dark:bg-[#141E30] border border-[#ECE8E1] dark:border-white/10 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="badge-shine px-3 py-1 rounded-lg bg-[#182A43] dark:bg-[#36C9A5] text-white dark:text-[#101828] font-mono text-xs font-extrabold">
              {user.currentLevel} Speaker
            </div>
            <span className="text-xs font-mono font-bold text-[#7C8798] dark:text-[#9FB0C8]">
              {minutesToNextLevel} mins to {nextLevel}
            </span>
          </div>
          <div className="h-3 rounded-full bg-[#ECE8E1] dark:bg-[#1E2C45] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#36C9A5] to-[#8B7CF6] transition-all duration-500"
              style={{ width: `${levelProgressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#7C8798] dark:text-[#9FB0C8]">
            Goal: keep 100–150 WPM steady with fewer than 2 fillers per turn to reach {nextLevel}.
          </p>
        </div>
      </div>

      {/* Continue Practicing + Daily Challenge */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-3xl bg-[#182A43] text-white p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-md">
          <div className="space-y-2">
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#36C9A5]">
              Continue Practicing
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {latestSession ? latestSession.scenarioTitle : 'Jump into your next speaking room'}
            </h2>
            <p className="text-sm text-white/75 max-w-xl leading-relaxed">
              {latestSession
                ? `Last session fluency: ${latestSession.fluencyScore} (${latestSession.cefrEstimate}) · ${latestSession.wpmAvg} WPM · ${latestSession.fillerCount} fillers. Run another quick round to beat your personal best.`
                : 'Practice real-world English with instant WPM, pause, and filler feedback powered by Gemini AI.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={latestSession ? `/practice/${latestSession.scenarioId}` : '/practice'}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold text-sm shadow-sm transition-colors"
            >
              <Mic className="w-4 h-4" />
              {latestSession ? 'Resume scenario' : 'Start speaking'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/practice"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/18 text-white font-semibold text-sm transition-colors"
            >
              Browse all 6 rooms
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#FF6B61]">
              <Target className="w-4 h-4" /> Daily Challenge
            </div>
            <h2 className="text-xl font-extrabold text-[#182A43] dark:text-white">
              Zero-Filler 60-Second Sprint
            </h2>
            <p className="text-sm text-[#7C8798] dark:text-[#9FB0C8] leading-relaxed">
              Answer one interview or club prompt between 100–150 WPM with zero “um” or “uh” fillers to earn +75 XP.
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#ECE8E1] dark:border-white/10">
            <span className="font-mono text-xs font-bold text-[#36C9A5]">+75 XP · ~2 mins</span>
            <Link
              href="/lab"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5F0E8] dark:bg-[#1E2C45] hover:bg-[#ECE8E1] dark:hover:bg-[#263450] text-[#182A43] dark:text-white font-bold text-xs transition-colors"
            >
              Warm up in Lab <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Recommended Scenarios */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-[#182A43] dark:text-white">Recommended next scenarios</h2>
          <Link href="/practice" className="text-xs font-bold text-[#FF6B61] hover:underline">
            View all
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {recommendedScenarios.map((sc) => (
            <Link
              key={sc.id}
              href={`/practice/${sc.id}`}
              className="surface-card surface-card-hover rounded-2xl p-5 flex items-center justify-between gap-4"
            >
              <div>
                <span className="font-mono text-[10px] font-bold uppercase text-[#8B7CF6]">{sc.level}</span>
                <h3 className="text-base font-extrabold text-[#182A43] dark:text-white mt-0.5">{sc.title}</h3>
                <p className="text-xs text-[#7C8798] dark:text-[#9FB0C8] mt-1">{sc.desc}</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#F5F0E8] dark:bg-[#1E2C45] flex items-center justify-center shrink-0 text-[#182A43] dark:text-white">
                <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Phase 19: AI Fluency Intelligence & Adaptive Exercises */}
      {intelligence && (
        <section className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#8B7CF6]/15 text-[#5B4BC4] dark:text-[#C4BCFF] font-mono text-[10px] font-bold uppercase">
                  <Sparkles className="w-3 h-3" /> Weekly Coach Summary
                </span>
                <span className="px-2 py-0.5 rounded bg-[#FFD166]/20 text-[#92400E] dark:text-[#FFD166] font-mono text-[10px] font-bold uppercase">
                  AI-estimated CEFR · {intelligence.cefr.confidence} confidence
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#182A43] dark:text-white">
                Your speaking intelligence
              </h2>
              <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] leading-relaxed">
                {intelligence.profile.weeklySummary}
              </p>
              <p className="text-[11px] text-[#7C8798] dark:text-[#9FB0C8]">
                {intelligence.cefr.disclaimer} ({intelligence.cefr.sampleCount} session{intelligence.cefr.sampleCount === 1 ? '' : 's'} analyzed)
              </p>
            </div>
            <div className="shrink-0 rounded-2xl bg-[#FFF9F2] dark:bg-[#141E30] border border-[#ECE8E1] dark:border-white/10 px-5 py-4 text-center">
              <p className="text-[10px] font-mono font-bold uppercase text-[#7C8798]">Est. Band</p>
              <p className="font-mono text-3xl font-extrabold text-[#182A43] dark:text-white mt-0.5">
                {intelligence.cefr.estimatedLevel}
              </p>
              <p className="text-[11px] font-mono text-[#36C9A5] font-bold">
                {intelligence.cefr.overallScore}/100
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#ECE8E1] dark:border-white/10">
            {intelligence.exercises.map((ex) => (
              <Link
                key={ex.id}
                href={ex.href}
                className="rounded-2xl bg-[#FFF9F2] dark:bg-[#141E30] border border-[#ECE8E1] dark:border-white/10 hover:border-[#36C9A5] p-5 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold uppercase">
                    <span className="text-[#FF6B61]">{ex.type.replace('_', ' ')}</span>
                    <span className="text-[#7C8798]">{ex.expectedDurationMin} min · {ex.difficulty}</span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#182A43] dark:text-white">{ex.title}</h3>
                  <p className="text-xs text-[#7C8798] dark:text-[#9FB0C8] leading-relaxed">{ex.objective}</p>
                </div>
                <p className="text-[11px] font-medium text-[#36C9A5]">{ex.reason} →</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Homework Drills */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-extrabold text-[#1A2E4A] dark:text-white">Homework drills</h2>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF]">
              {homeworkDrills.filter((d) => d.completed).length} / {homeworkDrills.length} completed
            </span>
            {homeworkDrills.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllDrills((v) => !v)}
                className="text-xs font-bold text-[#8B7CF6] hover:underline"
              >
                {showAllDrills ? 'Show latest 3' : `Show all (${homeworkDrills.length})`}
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(showAllDrills ? homeworkDrills : homeworkDrills.slice(0, 3)).map((drill) => (
            <div
              key={drill.id}
              className={`rounded-3xl border p-6 flex flex-col justify-between gap-4 shadow-sm ${
                drill.completed
                  ? 'bg-[#2EC4B6]/10 border-[#2EC4B6]/40'
                  : 'bg-white dark:bg-[#182338] border-[#1A2E4A]/10 dark:border-white/10'
              }`}
            >
              <div>
                <p className="font-mono text-[11px] font-bold text-[#8B7CF6]">
                  {drill.type.replace('_', ' ')}
                </p>
                <h3 className="text-lg font-extrabold text-[#1A2E4A] dark:text-white mt-1">{drill.title}</h3>
                <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] mt-2 leading-relaxed">{drill.description}</p>
                {drill.content.prompt && (
                  <p className="text-xs italic text-[#4D617D] dark:text-[#A9B8CF] mt-3">
                    Tip: {drill.content.prompt}
                  </p>
                )}
              </div>

              {drill.completed ? (
                <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1E9E92] dark:text-[#2EC4B6]">
                  <CheckCircle2 className="w-5 h-5" /> Completed
                </div>
              ) : (
                <button
                  type="button"
                  disabled={completingId === drill.id}
                  onClick={() => void completeDrill(drill.id, drill.title)}
                  className="w-full py-2.5 rounded-xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold text-sm transition-colors"
                >
                  {completingId === drill.id ? 'Saving...' : 'Mark complete'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Trend Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="surface-card rounded-3xl p-6">
          <h2 className="text-lg font-extrabold text-[#182A43] dark:text-white mb-4">Fluency score trend</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={12} />
                <YAxis domain={[40, 100]} stroke="#64748B" fontSize={12} />
                <Tooltip />
                <Line type="monotone" dataKey="fluency" stroke="#2EC4B6" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card rounded-3xl p-6">
          <h2 className="text-lg font-extrabold text-[#182A43] dark:text-white mb-4">Filler trend per session</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={12} />
                <YAxis stroke="#64748B" fontSize={12} />
                <Tooltip />
                <Bar dataKey="fillers" fill="#FF6B6B" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card rounded-3xl p-6">
          <h2 className="text-lg font-extrabold text-[#182A43] dark:text-white mb-4">Speaking time (mins)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={12} />
                <YAxis stroke="#64748B" fontSize={12} />
                <Tooltip />
                <Bar dataKey="minutes" fill="#8B7CF6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Badge Shelf */}
      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold text-[#1A2E4A] dark:text-white">Badge shelf</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {badges.map((b) => {
            const unlocked = user.unlockedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-2xl border p-4 text-center transition-all ${
                  unlocked
                    ? 'bg-white dark:bg-[#182338] border-[#1A2E4A]/12 dark:border-white/12 shadow-xs'
                    : 'bg-[#F5EDE0]/60 dark:bg-[#141E30] border-dashed border-[#1A2E4A]/15 dark:border-white/10 opacity-55'
                }`}
              >
                <div
                  className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center text-white"
                  style={{ backgroundColor: unlocked ? b.color : '#94A3B8' }}
                >
                  <BadgeIcon icon={b.icon} />
                </div>
                <p className="text-xs font-extrabold text-[#1A2E4A] dark:text-white mt-3">{b.title}</p>
                <p className="text-[11px] text-[#4D617D] dark:text-[#A9B8CF] mt-1">{b.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Session Report Cards & Clip Reel */}
      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold text-[#1A2E4A] dark:text-white">Past sessions & clip reel</h2>
        <div className="space-y-4">
          {sessions.map((s, idx) => {
            const prev = sessions[idx + 1];
            const scoreDelta = prev ? s.fluencyScore - prev.fluencyScore : null;
            return (
              <div
                key={s.id}
                className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-extrabold text-[#1A2E4A] dark:text-white">{s.scenarioTitle}</h3>
                    <p className="text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF] mt-0.5 tabular-nums">
                      {s.wpmAvg} WPM · {s.fillerCount} fillers · {s.pauseCount} pauses · {s.cefrEstimate}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {scoreDelta !== null && (
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          scoreDelta >= 0 ? 'text-[#1E9E92] dark:text-[#2EC4B6]' : 'text-[#E85555]'
                        }`}
                      >
                        {scoreDelta >= 0 ? '▲' : '▼'} {Math.abs(scoreDelta)}
                      </span>
                    )}
                    <span className="font-mono text-2xl font-extrabold tabular-nums text-[#1A2E4A] dark:text-white">
                      {s.fluencyScore}
                    </span>
                  </div>
                </div>
                {s.summary && <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] leading-relaxed">{s.summary}</p>}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {s.bestMoment && (
                    <div className="rounded-2xl bg-[#FFF9F0] dark:bg-[#1E2C45]/60 p-4 space-y-2">
                      <p className="text-[11px] font-bold text-[#1E9E92] dark:text-[#2EC4B6]">Best moment reconstruction</p>
                      <p className="text-sm text-[#1A2E4A] dark:text-white">“{s.bestMoment}”</p>
                      <button
                        type="button"
                        onClick={() => speakText(s.bestMoment!)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B7CF6] hover:underline"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Play clip
                      </button>
                    </div>
                  )}
                  {s.keyFix && (
                    <div className="rounded-2xl bg-[#FFF9F0] dark:bg-[#1E2C45]/60 p-4 space-y-1">
                      <p className="text-[11px] font-bold text-[#E85555]">One thing to fix</p>
                      <p className="text-xs line-through text-[#4D617D] dark:text-[#A9B8CF]">“{s.keyFix.userSaid}”</p>
                      <p className="text-sm font-bold text-[#1E9E92] dark:text-[#2EC4B6]">→ “{s.keyFix.betterSay}”</p>
                      <p className="text-[11px] text-[#4D617D] dark:text-[#A9B8CF]">{s.keyFix.why}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2">
          <Link
            href="/practice"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#1A2E4A] dark:bg-white text-white dark:text-[#101828] font-bold text-sm"
          >
            Start another session
          </Link>
        </div>
      </section>
    </div>
  );
}
