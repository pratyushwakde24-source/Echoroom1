import { useState } from 'react';
import { Award, CheckCircle2, Flame, Mic, Sparkles, Users, Volume2, Zap } from 'lucide-react';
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
  const { progress, refreshProgress, pushToast } = useApp();
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [showAllDrills, setShowAllDrills] = useState(false);

  if (!progress) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="h-44 rounded-3xl skeleton" />
        <div className="h-72 rounded-3xl skeleton" />
      </div>
    );
  }

  const { user, sessions, homeworkDrills, badges, minutesToNextLevel, nextLevel, levelProgressPct } = progress;

  const trendData = [...sessions]
    .slice(0, 10)
    .reverse()
    .map((s, idx) => ({
      label: s.scenarioTitle.split(' ')[0] || `S${idx + 1}`,
      fluency: s.fluencyScore,
      fillers: s.fillerCount,
      minutes: Math.max(1, Math.round(s.durationSec / 60)),
    }));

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header CEFR & Streak Card */}
      <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-2">
          <p className="text-xs font-mono font-bold text-[#8B7CF6]">
            Personal Speaking Path · Includes seeded demo profile (Minh) + your live sessions
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A2E4A] dark:text-white">
            Keep rolling, {user.name}!
          </h1>
          <div className="flex flex-wrap items-center gap-5 pt-2">
            <div className="inline-flex items-center gap-2 font-mono text-lg font-bold tabular-nums text-[#E85555] dark:text-[#FF8C8C]">
              <Flame className="w-6 h-6 animate-flame fill-[#FF6B6B]/30" />
              {user.streakDays} day streak
            </div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#1A2E4A] dark:text-white">
              {user.totalSpeakingMinutes} speaking mins
            </div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#2EC4B6]">
              {user.xp.toLocaleString()} XP
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="badge-shine px-3.5 py-1.5 rounded-xl bg-[#1A2E4A] dark:bg-[#2EC4B6] text-white dark:text-[#101828] font-mono text-sm font-extrabold">
              {user.currentLevel} Speaker
            </div>
            <span className="text-xs font-mono font-bold text-[#4D617D] dark:text-[#A9B8CF]">
              {minutesToNextLevel} more mins to {nextLevel}
            </span>
          </div>
          <div className="h-3.5 rounded-full bg-[#F5EDE0] dark:bg-[#1E2C45] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2EC4B6] to-[#8B7CF6] transition-all duration-500"
              style={{ width: `${levelProgressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">
            At your current streak pace, you’ll hit {nextLevel} readiness smoothly.
          </p>
        </div>
      </div>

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
                  className="w-full py-2.5 rounded-xl bg-[#FF6B6B] hover:bg-[#E85555] text-white font-bold text-sm transition-colors"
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
        <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-[#1A2E4A] dark:text-white mb-4">Fluency score trend</h2>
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

        <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-[#1A2E4A] dark:text-white mb-4">Filler trend per session</h2>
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

        <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-[#1A2E4A] dark:text-white mb-4">Speaking time (mins)</h2>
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
