import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Gem,
  GitMerge,
  Split,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { playSoftChime } from '../lib/gamification.ts';
import { useApp } from '../context/AppContext.tsx';
import type { ClubRoom } from '../types/echoroom.ts';

export function TeacherCockpitPage({ roomId }: { roomId: string }) {
  const { pushToast } = useApp();
  const [room, setRoom] = useState<ClubRoom | null>(null);
  const [acting, setActing] = useState(false);
  const [sseStatus, setSseStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');

  useEffect(() => {
    fetch(`/api/clubs/${encodeURIComponent(roomId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.room) setRoom(d.room);
      })
      .catch(() => {});

    const es = new EventSource(`/api/clubs/${encodeURIComponent(roomId)}/stream`);
    es.addEventListener('connected', () => setSseStatus('connected'));
    es.onerror = () => setSseStatus('reconnecting');
    es.addEventListener('room:updated', (evt) => {
      try {
        setSseStatus('connected');
        const data = JSON.parse((evt as MessageEvent).data) as { room: ClubRoom };
        setRoom(data.room);
      } catch {
        // ignore
      }
    });

    return () => es.close();
  }, [roomId]);

  const dispatchAction = async (payload: Record<string, unknown>, label: string) => {
    setActing(true);
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(roomId)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { room: ClubRoom };
        setRoom(data.room);
        pushToast({ title: label, subtitle: 'Synced live to club room.', tone: 'mint' });
      }
    } finally {
      setActing(false);
    }
  };

  if (!room) {
    return (
      <div className="min-h-screen bg-[#101828] text-white p-8">
        <div className="max-w-7xl mx-auto h-96 rounded-3xl bg-[#182338] animate-pulse" />
      </div>
    );
  }

  const silentStudents = room.participants.filter((p) => p.silentSec >= 60);
  const avgFluency =
    room.participants.length > 0
      ? Math.round(room.participants.reduce((sum, p) => sum + p.fluencyScore, 0) / room.participants.length)
      : 0;
  const totalTalkSec = room.participants.reduce((sum, p) => sum + p.speakingTimeSec, 0);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#101828] text-[#F8FAFC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Control Room Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <Link
              href={`/clubs/${room.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A9B8CF] hover:text-white mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to {room.topic}
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Teacher Cockpit · {room.topic}
            </h1>
            <p className="text-xs text-[#A9B8CF] font-mono mt-1 flex flex-wrap items-center gap-2">
              <span className={sseStatus === 'connected' ? 'text-[#36C9A5] font-bold' : 'text-[#FFD166]'}>
                ● SSE {sseStatus}
              </span>
              <span>· {room.participants.length} learners (simulated peers)</span>
              <span>· {room.breakoutActive ? 'Breakouts active (A / B)' : 'Main circle'}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {room.breakoutActive ? (
              <button
                type="button"
                disabled={acting}
                onClick={() => void dispatchAction({ type: 'reunite' }, 'Breakouts reunited')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#36C9A5] hover:bg-[#2AB391] text-[#101828] font-bold text-xs transition-colors"
              >
                <GitMerge className="w-4 h-4" /> Reunite circle
              </button>
            ) : (
              <button
                type="button"
                disabled={acting}
                onClick={() => void dispatchAction({ type: 'breakout' }, 'Split into 2 breakouts')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8B7CF6] hover:bg-[#7A6AE6] text-white font-bold text-xs transition-colors"
              >
                <Split className="w-4 h-4" /> Pair into breakouts
              </button>
            )}
            <button
              type="button"
              disabled={acting}
              onClick={() => void dispatchAction({ type: 'power_card' }, 'Power Card sent')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFD166] hover:bg-[#F5C24D] text-[#101828] font-bold text-xs transition-colors"
            >
              <Gem className="w-4 h-4" /> Drop Power Card
            </button>
            <button
              type="button"
              disabled={acting}
              onClick={() => void dispatchAction({ type: 'lightning' }, 'Lightning Round toggled')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors"
            >
              <Zap className="w-4 h-4 text-[#FFD166]" /> Lightning
            </button>
          </div>
        </div>

        {/* Classroom KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#182338] border border-white/10 p-4">
            <p className="text-[11px] font-mono uppercase tracking-wide text-[#A9B8CF]">Active Learners</p>
            <p className="font-mono text-2xl font-extrabold tabular-nums text-white mt-1">
              {room.participants.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#182338] border border-white/10 p-4">
            <p className="text-[11px] font-mono uppercase tracking-wide text-[#A9B8CF]">Avg Fluency</p>
            <p className="font-mono text-2xl font-extrabold tabular-nums text-[#36C9A5] mt-1">
              {avgFluency}
            </p>
          </div>
          <div className="rounded-2xl bg-[#182338] border border-white/10 p-4">
            <p className="text-[11px] font-mono uppercase tracking-wide text-[#A9B8CF]">Silent Alerts (&gt;60s)</p>
            <p className={`font-mono text-2xl font-extrabold tabular-nums mt-1 ${silentStudents.length > 0 ? 'text-[#FF6B61]' : 'text-[#36C9A5]'}`}>
              {silentStudents.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#182338] border border-white/10 p-4">
            <p className="text-[11px] font-mono uppercase tracking-wide text-[#A9B8CF]">Total Talk Time</p>
            <p className="font-mono text-2xl font-extrabold tabular-nums text-white mt-1">
              {Math.floor(totalTalkSec / 60)}m {totalTalkSec % 60}s
            </p>
          </div>
        </div>

        {/* Silent Student Alert Banner */}
        {silentStudents.length > 0 && (
          <div className="rounded-2xl bg-[#FF6B6B]/18 border border-[#FF6B6B]/60 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm font-semibold text-[#FFD6D6]">
              <AlertTriangle className="w-5 h-5 text-[#FF6B6B] shrink-0" />
              <span>
                {silentStudents.map((s) => s.name).join(', ')} has been silent for over 60 seconds.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playSoftChime();
                void dispatchAction(
                  {
                    type: 'nudge',
                    participantId: silentStudents[0].id,
                    text: `Hey ${silentStudents[0].name}, want to share one quick example from your week?`,
                  },
                  `Nudged ${silentStudents[0].name}`,
                );
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6B6B] hover:bg-[#E85555] text-white text-xs font-bold"
            >
              <BellRing className="w-3.5 h-3.5" /> Nudge {silentStudents[0].name}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Student Grid + Heatmap */}
          <div className="lg:col-span-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {room.participants.map((p) => {
                const isSilent = p.silentSec >= 60;
                const talkPct = Math.min(100, Math.round((p.speakingTimeSec / 90) * 100));
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl bg-[#182338] border p-5 space-y-4 ${
                      isSilent ? 'border-[#FF6B6B]/70' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm"
                          style={{ backgroundColor: p.avatarColor }}
                        >
                          {p.name.slice(0, 1)}
                        </div>
                        <div>
                          <p className="font-bold text-sm text-white">
                            {p.name} {p.flag}
                          </p>
                          <p className="text-[11px] font-mono text-[#A9B8CF]">
                            {p.level} {p.breakoutGroup ? `· Room ${p.breakoutGroup}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-lg font-extrabold tabular-nums text-[#2EC4B6]">
                        {p.fluencyScore}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#A9B8CF]">
                        <span>Talk time {p.speakingTimeSec}s</span>
                        <span>{p.wpm} WPM</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full rounded-full bg-[#2EC4B6]" style={{ width: `${talkPct}%` }} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <span
                        className={`text-xs font-mono tabular-nums font-bold ${
                          isSilent ? 'text-[#FF8C8C]' : 'text-[#A9B8CF]'
                        }`}
                      >
                        Silent: {p.silentSec}s
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playSoftChime();
                          void dispatchAction(
                            {
                              type: 'nudge',
                              participantId: p.id,
                              text: `Hi ${p.name}! Try jumping in with: "One thing I noticed is..."`,
                            },
                            `Sent hint to ${p.name}`,
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#FF6B6B] text-white text-xs font-bold transition-colors"
                      >
                        Nudge
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Class Fluency Heatmap (15s blocks) */}
            <div className="rounded-3xl bg-[#182338] border border-white/10 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-white">Class fluency heatmap</h2>
                <span className="text-xs font-mono text-[#A9B8CF]">15-second speaking blocks (0:00 → 2:00)</span>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[500px] space-y-2.5">
                  {room.participants.map((p) => (
                    <div key={p.id} className="grid grid-cols-9 gap-2 items-center">
                      <span className="text-xs font-semibold text-[#F8FAFC] truncate">{p.name}</span>
                      {[0, 1, 2, 3, 4, 5, 6, 7].map((bucket) => {
                        const cell =
                          room.heatmap
                            .filter((h) => h.participantId === p.id && h.bucketIndex === bucket)
                            .slice(-1)[0];
                        const val = cell?.fluency ?? 50;
                        const color =
                          val >= 80
                            ? 'bg-[#2EC4B6]'
                            : val >= 62
                              ? 'bg-[#2EC4B6]/50'
                              : val >= 48
                                ? 'bg-[#FFD166]/65'
                                : 'bg-[#FF6B6B]/70';
                        return (
                          <div
                            key={bucket}
                            title={`${p.name} @ ${bucket * 15}s — Fluency ${val}`}
                            className={`h-8 rounded-lg ${color} flex items-center justify-center font-mono text-[10px] font-bold text-[#101828] tabular-nums`}
                          >
                            {val}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* AI Co-pilot Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-3xl bg-[#182338] border border-[#8B7CF6]/40 p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#A598FF] font-bold text-sm">
                <Sparkles className="w-4 h-4" /> AI Co-pilot suggestions
              </div>

              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-3">
                <p className="text-xs text-[#E2E8F0] leading-relaxed">
                  {silentStudents[0]
                    ? `${silentStudents[0].name} hasn't spoken in ${silentStudents[0].silentSec}s — pair everyone into breakouts or send a gentle hint.`
                    : 'Participation is balanced! Drop a Power Card to stretch vocabulary toward B2/C1.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction(
                      silentStudents[0]
                        ? {
                            type: 'nudge',
                            participantId: silentStudents[0].id,
                            text: `${silentStudents[0].name}, Minh just raised a great point — what's your view?`,
                          }
                        : { type: 'power_card' },
                      'Executed co-pilot action',
                    )
                  }
                  className="w-full py-2 rounded-xl bg-[#8B7CF6] hover:bg-[#7A6AE6] text-white text-xs font-bold"
                >
                  Execute suggestion
                </button>
              </div>

              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-3">
                <p className="text-xs text-[#E2E8F0] leading-relaxed">
                  Vocabulary level dipped slightly in the last 30 seconds — drop a fresh Power Card right onto the live stage.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction(
                      {
                        type: 'power_card',
                        word: 'game-changer',
                        meaning: 'transforms how something works',
                        example: 'Live speaking rooms are a game-changer for fluency.',
                      },
                      'Dropped "game-changer"',
                    )
                  }
                  className="w-full py-2 rounded-xl bg-[#FFD166] text-[#101828] text-xs font-bold"
                >
                  Drop “game-changer”
                </button>
              </div>

              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-3">
                <p className="text-xs text-[#E2E8F0] leading-relaxed">
                  Ready to wrap up this circle? Send Aria’s closing kudos to celebrate everyone.
                </p>
                <button
                  type="button"
                  onClick={() => void dispatchAction({ type: 'kudos' }, 'Sent closing kudos')}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
                >
                  Send closing kudos
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
