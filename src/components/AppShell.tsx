import React, { useState } from 'react';
import { Flame, Menu, Moon, Sun, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useRouter } from '../lib/router.tsx';
import { useApp } from '../context/AppContext.tsx';
import { getXpLevel } from '../lib/gamification.ts';

const NAV_ITEMS = [
  { href: '/practice', label: 'Practice' },
  { href: '/lab', label: 'Lab' },
  { href: '/clubs', label: 'Clubs' },
  { href: '/cockpit/tech-ai', label: 'Cockpit' },
  { href: '/progress', label: 'Progress' },
];

export function AppShell({
  children,
  hideChrome = false,
}: {
  children: React.ReactNode;
  hideChrome?: boolean;
}) {
  const { pathname } = useRouter();
  const { config, user, darkMode, toggleDarkMode, toasts, dismissToast } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const xpInfo = user ? getXpLevel(user.xp) : { level: 1, progressPct: 0 };

  const isNavActive = (href: string) => {
    if (href === '/cockpit/tech-ai') return pathname.startsWith('/cockpit');
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F0] dark:bg-[#101828] text-[#1A2E4A] dark:text-[#F8FAFC] transition-colors duration-200">
      {!hideChrome && (
        <header className="sticky top-0 z-40 h-16 border-b border-[#1A2E4A]/10 dark:border-white/10 bg-[#FFF9F0]/90 dark:bg-[#101828]/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
            {/* Zone 1: Brand wordmark */}
            <Link
              href="/"
              className="text-xl font-extrabold tracking-tight text-[#1A2E4A] dark:text-white whitespace-nowrap shrink-0"
            >
              Echo<span className="text-[#FF6B6B]">Room</span>
            </Link>

            {/* Zone 2: Clean single-line navigation links */}
            <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#4D617D] dark:text-[#A9B8CF]">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'text-[#1A2E4A] dark:text-white'
                        : 'hover:text-[#1A2E4A] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <motion.span
                        layoutId="nav-underline"
                        className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-[#FF6B6B]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Zone 3: Single primary action + mobile trigger */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#1A2E4A]/10 dark:border-white/10 bg-white dark:bg-[#182338] text-[#1A2E4A] dark:text-white hover:border-[#1A2E4A]/25 dark:hover:border-white/25 transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <Link
                href="/practice"
                className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#FF6B6B] hover:bg-[#E85555] text-white text-sm font-bold shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                Start Speaking
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Toggle navigation menu"
                className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#1A2E4A]/10 dark:border-white/10 bg-white dark:bg-[#182338]"
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="md:hidden border-b border-[#1A2E4A]/10 dark:border-white/10 bg-white dark:bg-[#182338] px-4 py-4 shadow-lg"
              >
                <div className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`px-3 py-2.5 rounded-xl text-sm font-semibold ${
                        isNavActive(item.href)
                          ? 'bg-[#FF6B6B]/10 text-[#FF6B6B]'
                          : 'text-[#1A2E4A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                  <div className="pt-3 mt-2 border-t border-[#1A2E4A]/10 dark:border-white/10 flex items-center justify-between px-3">
                    <span className="text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF]">
                      {config.rtcMode} mode · Lv {xpInfo.level}
                    </span>
                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5EDE0] dark:bg-[#1E2C45] text-xs font-semibold"
                    >
                      {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                      {darkMode ? 'Light' : 'Dark'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      )}

      {/* Subtle learner status strip below header on inner workspace pages */}
      {!hideChrome && pathname !== '/' && user && (
        <div className="border-b border-[#1A2E4A]/8 dark:border-white/8 bg-[#F6EFE3]/60 dark:bg-[#141E30]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-[#4D617D] dark:text-[#A9B8CF]">
              <span className="font-mono font-semibold text-[#1A2E4A] dark:text-white">
                {config.rtcMode === 'LIVE' ? 'LIVE RTC' : 'SIM RTC'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{config.aiMode === 'gemini' ? 'AI Coach Active' : 'Scripted Coach Ready'}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#E85555] dark:text-[#FF8C8C] font-semibold">
                <Flame className="w-3.5 h-3.5 animate-flame" />
                {user.streakDays}d streak
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono tabular-nums text-[#4D617D] dark:text-[#A9B8CF]">
                Lv {xpInfo.level} · {user.xp.toLocaleString()} XP
              </span>
              <div className="w-24 h-2 rounded-full bg-[#1A2E4A]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2EC4B6] transition-all duration-300"
                  style={{ width: `${xpInfo.progressPct}%` }}
                />
              </div>
              <span className="font-mono font-bold text-[#1A2E4A] dark:text-white">
                {user.currentLevel}
              </span>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-xs w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className="pointer-events-auto rounded-2xl bg-white dark:bg-[#182338] shadow-xl border border-[#1A2E4A]/10 dark:border-white/10 p-4 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-sm font-bold text-[#1A2E4A] dark:text-white">{t.title}</p>
                {t.subtitle && (
                  <p className="text-xs text-[#4D617D] dark:text-[#A9B8CF] mt-0.5">{t.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[#4D617D] hover:text-[#1A2E4A] dark:hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
