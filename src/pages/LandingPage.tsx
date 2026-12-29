import { ArrowRight, Activity, Headphones, Mic, Radar, Radio, TrendingUp, Users, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from '../lib/router.tsx';
import { WaveformOrb } from '../components/WaveformOrb.tsx';

export function LandingPage() {
  return (
    <div className="bg-[#FFF9F0] dark:bg-[#101828]">
      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex flex-wrap items-center gap-2.5 mb-4"
            >
              <span className="px-2.5 py-0.5 rounded-full bg-[#1A2E4A] dark:bg-white text-white dark:text-[#101828] font-mono text-[10px] font-bold uppercase tracking-wider">
                Hackathon Demo
              </span>
              <span className="text-sm font-bold text-[#E85555] dark:text-[#FF8C8C] tracking-tight">
                A gym for your voice · Real-time fluency coaching
              </span>
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.05 }}
              className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.08] text-[#1A2E4A] dark:text-white"
            >
              Stop freezing when it’s your turn to speak.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="mt-5 text-base sm:text-lg leading-relaxed text-[#4D617D] dark:text-[#A9B8CF] max-w-xl"
            >
              Practice spontaneous English in safe live rooms with instant pace and filler feedback,
              Vietnamese-friendly pronunciation coaching, social clubs hosted by an AI coach, and a
              teacher cockpit that spots quiet learners before they disengage.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="mt-8 flex flex-wrap items-center gap-4"
            >
              <Link
                href="/practice"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF6B6B] hover:bg-[#E85555] text-white font-bold text-base shadow-md shadow-[#FF6B6B]/20 transition-all hover:-translate-y-0.5 whitespace-nowrap"
              >
                Try a live speaking room
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/clubs"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/12 dark:border-white/12 text-[#1A2E4A] dark:text-white font-bold text-base hover:border-[#1A2E4A]/30 dark:hover:border-white/30 transition-colors whitespace-nowrap"
              >
                Explore speaking clubs
              </Link>
            </motion.div>

            <p className="mt-5 text-xs text-[#4D617D] dark:text-[#A9B8CF]">
              Works immediately in your browser — microphone optional with built-in tap-to-speak replies.
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6 relative rounded-3xl overflow-hidden shadow-xl border border-[#1A2E4A]/10 dark:border-white/10 min-h-[340px] lg:min-h-[430px] bg-gradient-to-br from-[#FFE6D8] via-[#FFF9F0] to-[#D6F5F1]"
          >
            <img
              src="/src/assets/images/hero_speaking_studio_1798486993376.jpg"
              alt="Learner speaking confidently with headphones in a sunlit EchoRoom studio"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A2E4A]/80 via-[#1A2E4A]/20 to-transparent" />

            {/* Floating live orb preview */}
            <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="hidden sm:block shrink-0">
                  <WaveformOrb size={86} speaking energy={0.62} />
                </div>
                <div className="text-white">
                  <p className="text-xs font-mono uppercase tracking-wide text-[#FFD166]">
                    Live Fluency HUD
                  </p>
                  <p className="text-lg font-bold leading-snug">
                    Job Interview with Claire
                  </p>
                  <p className="text-xs text-white/85 font-mono tabular-nums mt-0.5">
                    124 WPM · 1 filler · Score 78 · B2
                  </p>
                </div>
              </div>
              <Link
                href="/practice/job-interview"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white text-[#1A2E4A] text-sm font-bold hover:bg-[#FFF9F0] transition-colors whitespace-nowrap self-start sm:self-end"
              >
                Enter Room
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Full-width Proof Metrics Band */}
        <div className="mt-14 pt-8 border-t border-[#1A2E4A]/10 dark:border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { value: '100–150', label: 'Target WPM sweet spot', note: 'Tracked locally every 10s' },
            { value: '12', label: 'Phoneme lab sentences', note: 'Vietnamese-speaker targeted' },
            { value: '40–120ms', label: 'Simulated RTC latency', note: 'Zero-key demo reliability' },
            { value: '6', label: 'Interactive AI scenarios', note: 'Interviews, IELTS & travel' },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#1A2E4A] dark:text-white">
                {stat.value}
              </p>
              <p className="text-sm font-bold text-[#1A2E4A] dark:text-[#F8FAFC] mt-1">{stat.label}</p>
              <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-0.5">{stat.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6-Core-Experiences Bento Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#8B7CF6] mb-2">
            Six connected studios
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A2E4A] dark:text-white">
            Every layer you need to move from hesitation to flow
          </h2>
          <p className="text-[#4D617D] dark:text-[#A9B8CF] mt-2">
            Built around real-time engagement so feedback arrives while you’re speaking — never buried in a worksheet.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              href: '/practice',
              icon: Mic,
              accentBg: 'bg-[#FF6B6B]/12 text-[#FF6B6B]',
              linkColor: 'text-[#E85555] dark:text-[#FF8C8C]',
              title: 'AI Speaking Rooms',
              desc: 'Six real-life scenarios powered by Gemini AI with scripted fallbacks, contextual follow-ups, hint chips, and gentle phrasing upgrades.',
              cta: 'Pick a scenario',
            },
            {
              href: '/practice/job-interview',
              icon: Activity,
              accentBg: 'bg-[#2EC4B6]/14 text-[#1E9E92] dark:text-[#2EC4B6]',
              linkColor: 'text-[#1E9E92] dark:text-[#2EC4B6]',
              title: 'Live Fluency Intelligence',
              desc: 'Real-time local tracking of WPM (100–150 sweet spot), English + Vietnamese fillers, live silence pauses, and animated confidence waveform.',
              cta: 'Try live HUD',
            },
            {
              href: '/lab',
              icon: Radar,
              accentBg: 'bg-[#8B7CF6]/14 text-[#6B5DD3] dark:text-[#A598FF]',
              linkColor: 'text-[#6B5DD3] dark:text-[#A598FF]',
              title: 'Pronunciation Lab',
              desc: 'Twelve targeted sentences with IPA, minimal-pair ear training, SVG mouth-shape articulation guides, and your persistent Sound Profile radar.',
              cta: 'Open the lab',
            },
            {
              href: '/clubs',
              icon: Users,
              accentBg: 'bg-[#FFD166]/25 text-[#B45309] dark:text-[#FFD166]',
              linkColor: 'text-[#B45309] dark:text-[#FFD166]',
              title: 'Social Speaking Clubs',
              desc: 'Live Agora-powered voice rooms hosted by Coach Aria with Power Cards, Lightning Rounds, and clear YOU vs AI Persona badges.',
              cta: 'Join a club',
            },
            {
              href: '/cockpit/tech-ai',
              icon: Radio,
              accentBg: 'bg-[#1A2E4A]/10 text-[#1A2E4A] dark:bg-white/10 dark:text-white',
              linkColor: 'text-[#1A2E4A] dark:text-white',
              title: 'Teacher Cockpit',
              desc: 'Real-time SSE classroom intelligence with silent-student alerts, private nudges, 15s fluency heatmaps, breakouts, and AI Co-pilot actions.',
              cta: 'Open cockpit',
            },
            {
              href: '/progress',
              icon: TrendingUp,
              accentBg: 'bg-[#2EC4B6]/14 text-[#1E9E92] dark:text-[#2EC4B6]',
              linkColor: 'text-[#1E9E92] dark:text-[#2EC4B6]',
              title: 'Personal Progress',
              desc: 'Streak momentum, CEFR B1→B2 progress bar, fluency/filler/time trend charts, badge shelf, and confetti-powered homework drills.',
              cta: 'View progress',
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="group rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all flex flex-col justify-between"
            >
              <div>
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${card.accentBg}`}>
                  <card.icon className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-extrabold text-[#1A2E4A] dark:text-white">{card.title}</h3>
                <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] mt-2 leading-relaxed">{card.desc}</p>
              </div>
              <span className={`mt-6 inline-flex items-center gap-1.5 text-sm font-bold group-hover:translate-x-1 transition-transform ${card.linkColor}`}>
                {card.cta} <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#1A2E4A]/10 dark:border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A2E4A] dark:text-white">
              How EchoRoom builds speaking confidence in 3 steps
            </h2>
            <p className="text-[#4D617D] dark:text-[#A9B8CF] mt-3 leading-relaxed">
              Every speaking minute feeds your local fluency engine, XP level, CEFR progress bar, and personalized homework drills.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <Link
                href="/progress"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#1A2E4A] dark:text-white hover:text-[#FF6B6B] transition-colors"
              >
                Inspect Minh’s progress path <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              { step: '01', icon: Headphones, title: 'Warm up live', text: 'Enter an AI room or social club using your mic or one-tap reply chips.' },
              { step: '02', icon: Volume2, title: 'See your rhythm', text: 'Watch WPM, fillers, pauses, and confidence ring update in real time.' },
              { step: '03', icon: ArrowRight, title: 'Lock it in', text: 'Finish with a report card, trend deltas, and 3 quick speaking drills.' },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-5"
              >
                <span className="font-mono text-xs font-bold text-[#FF6B6B]">{item.step}</span>
                <h3 className="text-base font-bold text-[#1A2E4A] dark:text-white mt-2">{item.title}</h3>
                <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] mt-1.5 leading-relaxed">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 pb-20">
        <div className="rounded-3xl bg-[#1A2E4A] dark:bg-[#182338] text-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 border border-white/10">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ready for your first fearless six-turn conversation?
            </h2>
            <p className="text-white/75 mt-2">
              Jump straight into the Job Interview room or test our teacher cockpit side-by-side with a live speaking club.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/practice/job-interview"
              className="px-6 py-3.5 rounded-2xl bg-[#FF6B6B] hover:bg-[#E85555] text-white font-bold transition-colors whitespace-nowrap"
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

      <footer className="border-t border-[#1A2E4A]/10 dark:border-white/10 bg-[#F6EFE3]/50 dark:bg-[#0D1422]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#4D617D] dark:text-[#A9B8CF]">
          <div>
            <span className="font-extrabold text-[#1A2E4A] dark:text-white">EchoRoom</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>Real-time speaking academy demo</span>
          </div>
          <p>
            Simulation mode active when voice SDK or API keys are unset. All fluency analytics run locally in your browser.
          </p>
        </div>
      </footer>
    </div>
  );
}
