import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Headphones,
  Mic,
  Radar,
  Radio,
  Sparkles,
  TrendingUp,
  Users,
  Volume2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from '../lib/router.tsx';
import { WaveformOrb } from '../components/WaveformOrb.tsx';
import { useApp } from '../context/AppContext.tsx';

export function LandingPage() {
  const { config } = useApp();

  return (
    <div className="bg-[#FFF9F2] dark:bg-[#101828]">
      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-18 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex flex-wrap items-center gap-2.5 mb-5"
            >
              <span className="px-2.5 py-1 rounded-full bg-[#182A43] dark:bg-white text-white dark:text-[#101828] font-mono text-[10px] font-bold uppercase tracking-wider">
                Hackathon Demo
              </span>
              <span className="text-xs font-bold text-[#EF554F] dark:text-[#FF8E88] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {config.aiMode === 'gemini' ? 'Live Gemini AI active' : 'Zero-key demo ready'}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.04 }}
              className="text-4xl sm:text-5xl lg:text-[3.6rem] font-extrabold tracking-tight leading-[1.06] text-[#182A43] dark:text-white"
            >
              Speak with confidence.{' '}
              <span className="text-[#FF6B61]">Think without translating.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.08 }}
              className="mt-5 text-base sm:text-lg leading-relaxed text-[#5A677A] dark:text-[#9FB0C8] max-w-xl"
            >
              EchoRoom is an AI speaking academy that turns passive grammar knowledge into spontaneous fluency — with live pace &amp; filler coaching, Vietnamese-friendly pronunciation drills, Agora-powered social clubs, and a real-time teacher cockpit.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.14 }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link
                href="/practice"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold text-base shadow-lg shadow-[#FF6B61]/22 transition-all hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
              >
                Start Speaking
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#experiences"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white dark:bg-[#182338] border border-[#ECE8E1] dark:border-white/12 text-[#182A43] dark:text-white font-bold text-base hover:border-[#182A43]/25 dark:hover:border-white/25 transition-colors whitespace-nowrap"
              >
                Explore the Academy
              </a>
            </motion.div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#7C8798] dark:text-[#9FB0C8]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#36C9A5]" />
                No microphone required (tap-to-speak)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#36C9A5]" />
                {config.agoraConfigured ? 'Real Agora RTC ready' : 'SIM fallback ready'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#36C9A5]" />
                PostgreSQL-backed auth
              </span>
            </div>
          </div>

          {/* Right Layered Studio Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6 relative"
          >
            <div className="relative rounded-[28px] overflow-hidden border border-[#ECE8E1] dark:border-white/10 shadow-2xl bg-[#F5F0E8] dark:bg-[#182338] min-h-[360px] lg:min-h-[450px]">
              <img
                src="/src/assets/images/hero_speaking_studio_1798486993376.jpg"
                alt="Learner practicing spoken English inside a sunlit EchoRoom studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center absolute inset-0"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#182A43]/85 via-[#182A43]/20 to-transparent" />

              {/* Top-left floating conversation preview pill */}
              <div className="absolute top-5 left-5 max-w-[260px] rounded-2xl bg-white/95 dark:bg-[#182338]/95 backdrop-blur-md border border-white/60 dark:border-white/10 p-3.5 shadow-lg">
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8B7CF6]">
                  Claire · Hiring Manager
                </p>
                <p className="text-xs font-semibold text-[#202B3C] dark:text-white mt-1 leading-snug">
                  “Tell me about a project you’re proud of — and the hardest trade-off you made.”
                </p>
              </div>

              {/* Bottom interactive orb + metric bar */}
              <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="hidden sm:block shrink-0">
                    <WaveformOrb size={84} state="speaking" energy={0.62} />
                  </div>
                  <div className="text-white">
                    <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#FFD166]">
                      Sample HUD Preview
                    </p>
                    <p className="text-lg font-extrabold leading-snug">Job Interview Studio</p>
                    <p className="text-xs text-white/85 font-mono tabular-nums mt-0.5">
                      124 WPM · 1 filler · Score 78 · B2
                    </p>
                  </div>
                </div>
                <Link
                  href="/practice/job-interview"
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white text-[#182A43] text-sm font-bold hover:bg-[#FFF9F2] shadow-md transition-colors whitespace-nowrap self-start sm:self-end"
                >
                  Enter Room
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-width Proof Band */}
        <div className="mt-14 pt-8 border-t border-[#ECE8E1] dark:border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { value: '100–150', label: 'Target WPM sweet spot', note: 'Tracked locally every turn' },
            { value: '12', label: 'Phoneme lab drills', note: 'Vietnamese-speaker targeted' },
            { value: '6', label: 'Live AI scenarios', note: 'Gemini + scripted fallback' },
            { value: '3', label: 'Social speaking clubs', note: 'Agora RTC + SSE cockpit' },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#182A43] dark:text-white">
                {stat.value}
              </p>
              <p className="text-sm font-bold text-[#202B3C] dark:text-[#F8FAFC] mt-1">{stat.label}</p>
              <p className="text-xs text-[#7C8798] dark:text-[#9FB0C8] mt-0.5">{stat.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Speaking Experiences Grid */}
      <section id="experiences" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[#ECE8E1] dark:border-white/10">
        <div className="max-w-2xl">
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#8B7CF6] mb-2">
            Six connected studios
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#182A43] dark:text-white">
            Every layer you need to move from hesitation to flow
          </h2>
          <p className="text-[#7C8798] dark:text-[#9FB0C8] mt-2">
            Designed so feedback arrives calmly while you speak — never buried in a grammar worksheet.
          </p>
        </div>

        <div className="mt-9 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              href: '/practice',
              icon: Mic,
              accentBg: 'bg-[#FF6B61]/12 text-[#EF554F]',
              linkColor: 'text-[#EF554F] dark:text-[#FF8E88]',
              title: 'AI Speaking Rooms',
              desc: 'Six real-life scenarios powered by Gemini AI with scripted fallbacks, contextual follow-ups, hint chips, and gentle phrasing upgrades.',
              cta: 'Pick a scenario',
            },
            {
              href: '/practice/job-interview',
              icon: Activity,
              accentBg: 'bg-[#36C9A5]/14 text-[#24A888] dark:text-[#36C9A5]',
              linkColor: 'text-[#24A888] dark:text-[#36C9A5]',
              title: 'Live Fluency Intelligence',
              desc: 'Real-time local tracking of WPM (100–150 sweet spot), English + Vietnamese fillers, live silence pauses, and animated confidence waveform.',
              cta: 'Try live HUD',
            },
            {
              href: '/lab',
              icon: Radar,
              accentBg: 'bg-[#8B7CF6]/14 text-[#6B5DD3] dark:text-[#A598FF]',
              linkColor: 'text-[#6B5DD3] dark:text-[#A598FF]',
              title: 'AI Pronunciation Lab',
              desc: 'Twelve targeted sentences with IPA, minimal-pair ear training, SVG mouth-shape guides, and transparent transcript-derived estimates.',
              cta: 'Open the lab',
            },
            {
              href: '/clubs',
              icon: Users,
              accentBg: 'bg-[#FFD166]/25 text-[#9A6300] dark:text-[#FFD166]',
              linkColor: 'text-[#9A6300] dark:text-[#FFD166]',
              title: 'Interactive Speaking Clubs',
              desc: 'Agora-powered social audio rooms hosted by Coach Aria with Power Cards, Lightning Rounds, and clear YOU vs AI Persona badges.',
              cta: 'Join a club',
            },
            {
              href: '/cockpit/tech-ai',
              icon: Radio,
              accentBg: 'bg-[#182A43]/8 text-[#182A43] dark:bg-white/10 dark:text-white',
              linkColor: 'text-[#182A43] dark:text-white',
              title: 'Teacher Cockpit',
              desc: 'Real-time SSE classroom intelligence with silent-student alerts, private nudges, 15s fluency heatmaps, breakouts, and AI Co-pilot actions.',
              cta: 'Open cockpit',
            },
            {
              href: '/progress',
              icon: TrendingUp,
              accentBg: 'bg-[#36C9A5]/14 text-[#24A888] dark:text-[#36C9A5]',
              linkColor: 'text-[#24A888] dark:text-[#36C9A5]',
              title: 'Personal Progress',
              desc: 'Streak momentum, CEFR B1→B2 progress bar, fluency/filler/time trend charts, badge shelf, and confetti-powered homework drills.',
              cta: 'View progress',
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="group surface-card surface-card-hover rounded-3xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${card.accentBg}`}>
                  <card.icon className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-extrabold text-[#182A43] dark:text-white">{card.title}</h3>
                <p className="text-sm text-[#5A677A] dark:text-[#9FB0C8] mt-2 leading-relaxed">{card.desc}</p>
              </div>
              <span className={`mt-6 inline-flex items-center gap-1.5 text-sm font-bold group-hover:translate-x-1 transition-transform ${card.linkColor}`}>
                {card.cta} <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[#ECE8E1] dark:border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#182A43] dark:text-white">
              From shy pause to natural rhythm in three steps
            </h2>
            <p className="text-[#7C8798] dark:text-[#9FB0C8] mt-3 leading-relaxed">
              Every speaking minute feeds your fluency engine, CEFR progress bar, XP level, and personalized homework drills.
            </p>
            <div className="mt-6">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#182A43] dark:text-white hover:text-[#FF6B61] transition-colors"
              >
                Create a free learner account <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              { step: '01', icon: Headphones, title: 'Warm up live', text: 'Enter an AI room or social club using your mic or one-tap reply chips.' },
              { step: '02', icon: Volume2, title: 'See your rhythm', text: 'Watch WPM, fillers, pauses, and confidence ring update in real time.' },
              { step: '03', icon: ArrowRight, title: 'Lock it in', text: 'Finish with a report card, trend deltas, and 3 quick speaking drills.' },
            ].map((item) => (
              <div key={item.step} className="surface-card rounded-2xl p-5">
                <span className="font-mono text-xs font-bold text-[#FF6B61]">{item.step}</span>
                <h3 className="text-base font-extrabold text-[#182A43] dark:text-white mt-2">{item.title}</h3>
                <p className="text-sm text-[#7C8798] dark:text-[#9FB0C8] mt-1.5 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 pb-20">
        <div className="rounded-[28px] bg-[#182A43] dark:bg-[#182338] text-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 border border-white/10 shadow-xl">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ready for your first fearless six-turn conversation?
            </h2>
            <p className="text-white/75 mt-2">
              Jump straight into the Job Interview studio or open the Teacher Cockpit side-by-side with a live speaking club.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/practice/job-interview"
              className="px-6 py-3.5 rounded-2xl bg-[#FF6B61] hover:bg-[#EF554F] text-white font-bold transition-colors whitespace-nowrap"
            >
              Start Job Interview
            </Link>
            <Link
              href="/cockpit/tech-ai"
              className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold transition-colors whitespace-nowrap"
            >
              Open Teacher Cockpit
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#ECE8E1] dark:border-white/10 bg-[#F5F0E8]/60 dark:bg-[#0D1422]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#7C8798] dark:text-[#9FB0C8]">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#182A43] dark:text-white">EchoRoom</span>
            <span aria-hidden="true">·</span>
            <span>Real-time AI speaking academy (Hackathon Demo)</span>
          </div>
          <p>
            Gemini AI, Agora RTC &amp; Neon PostgreSQL backed. Pronunciation scores are transcript-derived estimates.
          </p>
        </div>
      </footer>
    </div>
  );
}
