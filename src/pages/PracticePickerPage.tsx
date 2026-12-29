import { useEffect, useState } from 'react';
import { ArrowRight, Briefcase, Coffee, Globe, MessageCircle, Plane, Sparkles } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import type { Scenario, ScenarioCategory } from '../types/echoroom.ts';

const CATEGORIES: ('ALL' | ScenarioCategory)[] = ['ALL', 'INTERVIEW', 'BUSINESS', 'IELTS', 'TRAVEL', 'CASUAL'];

function getScenarioIcon(category: ScenarioCategory) {
  switch (category) {
    case 'INTERVIEW':
      return Briefcase;
    case 'BUSINESS':
      return Sparkles;
    case 'IELTS':
      return Globe;
    case 'TRAVEL':
      return Plane;
    case 'CASUAL':
      return Coffee;
    default:
      return MessageCircle;
  }
}

export function PracticePickerPage() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [filter, setFilter] = useState<'ALL' | ScenarioCategory>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/scenarios')
      .then((r) => r.json())
      .then((d) => setScenarios(d.scenarios ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const visible = filter === 'ALL' ? scenarios : scenarios.filter((s) => s.category === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#8B7CF6] mb-1.5">
            AI Speaking Studios
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#182A43] dark:text-white">
            Choose a speaking room
          </h1>
          <p className="text-[#7C8798] dark:text-[#9FB0C8] mt-2 max-w-2xl">
            Every room gives you an expressive AI partner, live fluency tracking, vocabulary hint chips, and tap-to-speak replies if your microphone is muted or denied.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#F5F0E8] dark:bg-[#182338] border border-[#ECE8E1] dark:border-white/8">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                filter === cat
                  ? 'bg-white dark:bg-[#263450] text-[#1A2E4A] dark:text-white shadow-sm'
                  : 'text-[#4D617D] dark:text-[#A9B8CF] hover:text-[#1A2E4A] dark:hover:text-white'
              }`}
            >
              {cat === 'ALL' ? 'All' : cat.charAt(0) + cat.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 rounded-3xl skeleton" />
          ))}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((s) => {
            const Icon = getScenarioIcon(s.category);
            return (
              <Link
                key={s.id}
                href={`/practice/${s.id}`}
                className="group surface-card surface-card-hover rounded-3xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold shadow-sm"
                      style={{ backgroundColor: s.persona.avatarColor }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#4D617D] dark:text-[#A9B8CF] tabular-nums">
                      {s.difficulty} · {s.estimatedMinutes} min
                    </div>
                  </div>
                  <h2 className="text-xl font-extrabold text-[#1A2E4A] dark:text-white mt-5">
                    {s.title}
                  </h2>
                  <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-1">
                    with {s.persona.name} · {s.persona.role}
                  </p>
                  <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] mt-3 leading-relaxed">
                    {s.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#ECE8E1] dark:border-white/8 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#7C8798] dark:text-[#9FB0C8]">
                    {s.category.charAt(0) + s.category.slice(1).toLowerCase()}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FF6B61] group-hover:translate-x-1 transition-transform">
                    Enter room <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
