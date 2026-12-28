import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  ExternalLink,
  Gem,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from '../lib/router.tsx';
import { useApp } from '../context/AppContext.tsx';
import { speakText, stopSpeaking } from '../lib/voice/tts.ts';
import { createSttController } from '../lib/voice/stt.ts';
import type { ClubParticipant, ClubRoom } from '../types/echoroom.ts';

const CLUB_QUICK_REPLIES = [
  'I would let AI handle meeting notes, yet I always keep creative talks human!',
  'Real-time feedback is a real game-changer because it removes the fear of making mistakes.',
  'That jump in voice latency feels genuinely breathtaking when talking with friends abroad.',
];

export function ClubRoomPage({ roomId }: { roomId: string }) {
  const { config, pushToast } = useApp();
  const [room, setRoom] = useState<ClubRoom | null>(null);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>('coach-aria');
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const [nudgeBanner, setNudgeBanner] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState(68);
  const sttRef = useRef<ReturnType<typeof createSttController> | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch(`/api/clubs/${encodeURIComponent(roomId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.room) setRoom(d.room);
      })
      .catch(() => {});

    // Real-time SSE sync with Teacher Cockpit tab
    const es = new EventSource(`/api/clubs/${encodeURIComponent(roomId)}/stream`);
    es.addEventListener('room:updated', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as { room: ClubRoom; actionType?: string };
        setRoom(payload.room);
        if (payload.actionType === 'nudge') {
          const latest = payload.room.messages.filter((m) => m.role === 'NUDGE').slice(-1)[0];
          if (latest) {
            setNudgeBanner(latest.text);
            pushToast({ title: 'Teacher nudge received', subtitle: latest.text, tone: 'violet' });
            setTimeout(() => setNudgeBanner(null), 7000);
          }
        }
        if (payload.actionType === 'power_card') {
          pushToast({ title: 'Power Card dropped!', subtitle: 'Try using the new phrase in your next turn.', tone: 'mint' });
        }
      } catch {
        // ignore parse errors
      }
    });

    const jitter = setInterval(() => {
      setLatencyMs(48 + Math.floor(Math.random() * 58));
    }, 2400);

    return () => {
      es.close();
      clearInterval(jitter);
      stopSpeaking();
      sttRef.current?.stop();
    };
  }, [roomId, pushToast]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.messages.length]);

  const sendAction = async (body: Record<string, unknown>) => {
    const res = await fetch(`/api/clubs/${encodeURIComponent(roomId)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const data = (await res.json()) as { room: ClubRoom };
      setRoom(data.room);
    }
  };

  const handleSpeakText = async (text: string) => {
    const cleaned = text.trim();
    if (!cleaned || !room) return;
    setDraft('');
    setActiveSpeakerId('p-minh');
    await sendAction({
      type: 'message',
      senderId: 'p-minh',
      senderName: 'Minh',
      text: cleaned,
    });

    // Trigger one lively simulated peer reply so the room feels genuinely conversational
    const simMembers = room.participants.filter((p) => p.isSimulated);
    const peer = simMembers[room.messages.length % simMembers.length];
    if (peer) {
      setTimeout(() => {
        setActiveSpeakerId(peer.id);
        const peerText = peer.lastLine
          ? `Love that thought, Minh! ${peer.name === 'Tomas' ? 'Thanks for pulling me in — I agree human feedback keeps us motivated.' : peer.lastLine}`
          : 'Great point, Minh! I totally see what you mean.';
        void sendAction({
          type: 'message',
          senderId: peer.id,
          senderName: peer.name,
          text: peerText,
        });
        speakText(peerText, {
          voiceHint: peer.personaVoice,
          pitch: peer.pitch,
          rate: peer.rate,
          onEnd: () => setActiveSpeakerId(null),
        });
      }, 1500);
    }
  };

  const toggleMic = () => {
    if (listening) {
      sttRef.current?.stop();
      setListening(false);
      return;
    }
    const ctrl = createSttController({
      onInterim: (t) => setDraft(t),
      onFinal: (t) => void handleSpeakText(t),
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
    sttRef.current = ctrl;
    if (ctrl.start()) setListening(true);
  };

  if (!room) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-96 rounded-3xl skeleton" />
      </div>
    );
  }

  const renderAvatarCard = (p: ClubParticipant) => {
    const isSpeaking = activeSpeakerId === p.id;
    return (
      <motion.div
        layout
        key={p.id}
        className={`rounded-2xl bg-white dark:bg-[#182338] border p-4 flex flex-col items-center text-center transition-all ${
          isSpeaking
            ? 'border-[#2EC4B6] ring-4 ring-[#2EC4B6]/25 shadow-md'
            : p.silentSec >= 60
              ? 'border-[#FF6B6B]/60'
              : 'border-[#1A2E4A]/10 dark:border-white/10'
        }`}
      >
        <div
          className="relative w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-extrabold shadow-sm"
          style={{ backgroundColor: p.avatarColor }}
        >
          {p.name.slice(0, 1)}
          <span className="absolute -bottom-1 -right-1 text-base" aria-hidden="true">
            {p.flag}
          </span>
        </div>
        <p className="font-bold text-sm text-[#1A2E4A] dark:text-white mt-3">{p.name}</p>
        <p className="text-[11px] text-[#4D617D] dark:text-[#A9B8CF]">
          {p.city} · {p.level}
        </p>
        <div className="mt-2 font-mono text-[11px] tabular-nums text-[#1E9E92] dark:text-[#2EC4B6] font-bold">
          {p.fluencyScore} fluency · {p.speakingTimeSec}s
        </div>
      </motion.div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1A2E4A]/10 dark:border-white/10">
        <div className="flex items-center gap-3">
          <Link href="/clubs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4D617D] dark:text-[#A9B8CF]">
            <ArrowLeft className="w-4 h-4" /> Clubs
          </Link>
          <span aria-hidden="true" className="text-[#1A2E4A]/25">·</span>
          <h1 className="text-xl font-extrabold text-[#1A2E4A] dark:text-white">{room.topic}</h1>
          <span className="font-mono text-xs text-[#4D617D] dark:text-[#A9B8CF]">
            {config.rtcMode} · {latencyMs}ms
          </span>
        </div>
        <Link
          href={`/cockpit/${room.id}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A2E4A] dark:bg-white text-white dark:text-[#101828] text-xs font-bold"
        >
          Open Teacher Cockpit <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Private Nudge Banner from Teacher Cockpit */}
      <AnimatePresence>
        {nudgeBanner && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="rounded-2xl bg-[#8B7CF6] text-white p-4 font-semibold text-sm shadow-lg"
          >
            Coach whisper: {nudgeBanner}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Stage */}
        <div className="lg:col-span-8 space-y-6">
          {/* AI Coach Aria Host Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#8B7CF6] to-[#6B5DD3] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-4">
              <div className="relative w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center font-extrabold text-xl">
                A
                <Crown className="w-4 h-4 text-[#FFD166] absolute -top-2 -right-2 fill-[#FFD166]" />
              </div>
              <div>
                <p className="text-xs font-mono uppercase tracking-wide text-white/80">AI Coach Host</p>
                <p className="text-lg font-extrabold">{room.hostPersona}</p>
                <p className="text-xs text-white/85">
                  {room.lightningRoundActive ? 'Lightning Round LIVE — 2 sentences, zero fillers!' : 'Guiding turns, Power Cards & gentle check-ins'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void sendAction({ type: 'power_card' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold"
              >
                <Gem className="w-3.5 h-3.5 text-[#FFD166]" /> Drop Power Card
              </button>
              <button
                type="button"
                onClick={() => void sendAction({ type: 'lightning' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFD166] text-[#1A2E4A] hover:opacity-95 text-xs font-bold"
              >
                <Zap className="w-3.5 h-3.5" /> {room.lightningRoundActive ? 'End Lightning' : 'Lightning Round'}
              </button>
              <button
                type="button"
                onClick={() => void sendAction({ type: 'kudos' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#1A2E4A] text-xs font-bold"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FF6B6B]" /> Coach Kudos
              </button>
            </div>
          </div>

          {/* Flying Vocabulary Power Card */}
          <AnimatePresence>
            {room.activePowerCard && (
              <motion.div
                key={room.activePowerCard.id}
                initial={{ opacity: 0, y: 24, rotateX: -18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="rounded-2xl bg-[#FFFDF2] dark:bg-[#1E2C45] border-2 border-[#FFD166] p-5 flex items-center justify-between gap-4 shadow-md"
              >
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#B45309] dark:text-[#FFD166] inline-flex items-center gap-1.5">
                    <Gem className="w-4 h-4" /> Vocabulary Power Card — try using this!
                  </p>
                  <p className="text-xl font-extrabold text-[#1A2E4A] dark:text-white">
                    “{room.activePowerCard.word}”
                  </p>
                  <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF]">
                    {room.activePowerCard.meaning} · <em>{room.activePowerCard.example}</em>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraft(`I think "${room.activePowerCard!.word}" really fits here because `)}
                  className="px-4 py-2 rounded-xl bg-[#FFD166] text-[#1A2E4A] font-bold text-xs shrink-0"
                >
                  Use phrase
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Participant Stage (animates into Breakout A / B when triggered!) */}
          {room.breakoutActive ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(['A', 'B'] as const).map((group) => (
                <div
                  key={group}
                  className="rounded-3xl bg-[#F6EFE3]/70 dark:bg-[#141E30] border border-[#2EC4B6]/40 p-5 space-y-4"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[#1E9E92] dark:text-[#2EC4B6]">Breakout Room {group}</p>
                    <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-0.5">
                      {room.breakoutPrompts?.[group]}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {room.participants.filter((p) => p.breakoutGroup === group).map(renderAvatarCard)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {room.participants.map(renderAvatarCard)}
            </div>
          )}

          {/* Quick-tap replies + Composer */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
              {CLUB_QUICK_REPLIES.map((line) => (
                <button
                  key={line}
                  type="button"
                  onClick={() => void handleSpeakText(line)}
                  className="text-left px-3.5 py-2 rounded-xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/12 dark:border-white/12 hover:border-[#FF6B6B] text-xs font-medium"
                >
                  {line}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleMic}
                aria-label="Toggle microphone"
                className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 ${
                  listening ? 'bg-[#E85555] ring-4 ring-[#FF6B6B]/30' : 'bg-[#1A2E4A] dark:bg-[#FF6B6B]'
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <form
                className="flex-1 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSpeakText(draft);
                }}
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Share your take with the circle..."
                  className="flex-1 h-12 px-4 rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/12 dark:border-white/12 text-sm focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="h-12 px-5 rounded-2xl bg-[#2EC4B6] hover:bg-[#1E9E92] disabled:opacity-40 text-white font-bold text-sm inline-flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" /> Send
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Live Transcript Feed */}
        <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-5 shadow-sm flex flex-col max-h-[560px]">
          <h2 className="text-sm font-extrabold text-[#1A2E4A] dark:text-white mb-3">
            Live club transcript
          </h2>
          <div className="flex-1 overflow-y-auto space-y-3 pr-1" aria-live="polite">
            {room.messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl p-3 text-xs leading-relaxed ${
                  m.role === 'COACH'
                    ? 'bg-[#8B7CF6]/12 text-[#1A2E4A] dark:text-[#F8FAFC]'
                    : m.role === 'NUDGE'
                      ? 'bg-[#FFD166]/20 text-[#1A2E4A] dark:text-[#FFE9AE]'
                      : m.role === 'SYSTEM'
                        ? 'bg-[#2EC4B6]/12 text-[#1A2E4A] dark:text-[#B9F2EC]'
                        : m.role === 'USER'
                          ? 'bg-[#FF6B6B] text-white'
                          : 'bg-[#F5EDE0] dark:bg-[#1E2C45] text-[#1A2E4A] dark:text-[#F8FAFC]'
                }`}
              >
                <p className="font-bold mb-0.5">{m.senderName}</p>
                <p>{m.text}</p>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
