import { useEffect, useState } from 'react';
import { ArrowRight, Radio, Users } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import type { ClubRoom } from '../types/echoroom.ts';

export function ClubsLobbyPage() {
  const [rooms, setRooms] = useState<ClubRoom[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/clubs')
      .then((r) => r.json())
      .then((d) => setRooms(d.rooms ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#8B7CF6] mb-1.5">
            Live Social Audio
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#182A43] dark:text-white">
            Social Speaking Clubs
          </h1>
          <p className="text-[#7C8798] dark:text-[#9FB0C8] mt-2 max-w-2xl">
            Join small live circles hosted by AI Coach Aria. Open the Teacher Cockpit in a second browser tab to watch silent-student alerts, nudges, and breakout rooms sync in real time.
          </p>
        </div>
        <Link
          href="/cockpit/tech-ai"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#182A43] dark:bg-white text-white dark:text-[#101828] font-bold text-sm whitespace-nowrap self-start shadow-sm hover:opacity-95 transition-opacity"
        >
          <Radio className="w-4 h-4 text-[#FF6B61]" />
          Open Teacher Cockpit
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 rounded-3xl skeleton" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="surface-card surface-card-hover rounded-3xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-gradient-to-br from-[#F5EDE0] to-[#D6F5F1] overflow-hidden">
                <img
                  src={room.imageUrl}
                  alt={room.topic}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A2E4A]/70 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white font-mono">
                  <span>{room.levelRange}</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {room.participants.length}/{room.maxParticipants}
                  </span>
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div>
                  <h2 className="text-xl font-extrabold text-[#1A2E4A] dark:text-white">{room.topic}</h2>
                  <p className="text-xs text-[#8B7CF6] font-semibold mt-1">Hosted by Coach {room.hostPersona}</p>
                  <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] mt-2 leading-relaxed">{room.subtitle}</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center -space-x-2">
                    {room.participants.map((p) => (
                      <div
                        key={p.id}
                        title={`${p.name} (${p.city}, ${p.level})`}
                        className="w-9 h-9 rounded-full border-2 border-white dark:border-[#182338] flex items-center justify-center text-white text-xs font-bold shadow-xs"
                        style={{ backgroundColor: p.avatarColor }}
                      >
                        {p.name.slice(0, 1)}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/clubs/${room.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold text-sm transition-colors"
                    >
                      Join Room <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/cockpit/${room.id}`}
                      className="px-3.5 py-2.5 rounded-xl bg-[#F5EDE0] dark:bg-[#1E2C45] text-[#1A2E4A] dark:text-white font-bold text-xs hover:bg-[#EDE0CC] dark:hover:bg-[#263450]"
                    >
                      Cockpit
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
