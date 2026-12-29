import React, { useEffect, useState } from 'react';
import {
  ChevronRight,
  Flame,
  LayoutDashboard,
  Menu,
  Mic,
  Moon,
  Radio,
  Radar,
  Settings,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useRouter } from '../lib/router.tsx';
import { useApp } from '../context/AppContext.tsx';
import { getXpLevel } from '../lib/gamification.ts';

const NAV_ITEMS = [
  { href: '/progress', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { href: '/practice', label: 'AI Rooms', shortLabel: 'Practice', icon: Mic, group: 'Practice' },
  { href: '/lab', label: 'Pronunciation Lab', shortLabel: 'Lab', icon: Radar, group: 'Practice' },
  { href: '/clubs', label: 'Speaking Clubs', shortLabel: 'Clubs', icon: Users, group: 'Community' },
  { href: '/cockpit/tech-ai', label: 'Teacher Cockpit', shortLabel: 'Cockpit', icon: Radio, group: 'Community' },
  { href: '/settings', label: 'Account Settings', shortLabel: 'Account', icon: Settings, group: 'Growth' },
];

function getBreadcrumbs(pathname: string): { label: string; href?: string }[] {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return [{ label: 'Home' }];
  if (parts[0] === 'practice') {
    if (parts[1]) {
      return [
        { label: 'AI Rooms', href: '/practice' },
        { label: parts[1].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) },
      ];
    }
    return [{ label: 'AI Speaking Rooms' }];
  }
  if (parts[0] === 'lab') return [{ label: 'Pronunciation Lab' }];
  if (parts[0] === 'clubs') {
    if (parts[1]) {
      return [
        { label: 'Speaking Clubs', href: '/clubs' },
        { label: parts[1].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) },
      ];
    }
    return [{ label: 'Speaking Clubs' }];
  }
  if (parts[0] === 'cockpit') {
    return [
      { label: 'Clubs', href: '/clubs' },
      { label: 'Teacher Cockpit' },
    ];
  }
  if (parts[0] === 'progress') return [{ label: 'Dashboard & Progress' }];
  if (parts[0] === 'login') return [{ label: 'Sign In' }];
  if (parts[0] === 'register') return [{ label: 'Create Account' }];
  if (parts[0] === 'forgot-password') return [{ label: 'Forgot Password' }];
  if (parts[0] === 'reset-password') return [{ label: 'Reset Password' }];
  if (parts[0] === 'settings') return [{ label: 'Account Settings' }];
  return [{ label: 'Workspace' }];
}

export function AppShell({
  children,
  hideChrome = false,
}: {
  children: React.ReactNode;
  hideChrome?: boolean;
}) {
  const { pathname } = useRouter();
  const { config, rtcActiveMode, user, darkMode, toggleDarkMode, toasts, dismissToast } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Lock background scroll only while mobile drawer is open, and always restore cleanly
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const xpInfo = user ? getXpLevel(user.xp) : { level: 1, progressPct: 0 };
  const isLanding = pathname === '/';
  const isCockpit = pathname.startsWith('/cockpit');
  const breadcrumbs = getBreadcrumbs(pathname);

  const isNavActive = (href: string) => {
    if (href === '/cockpit/tech-ai') return pathname.startsWith('/cockpit');
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const statusPills = (
    <div className="flex items-center gap-2 shrink-0">
      <span
        title={
          config.aiMode === 'gemini'
            ? `Gemini AI active (${config.aiModel ?? 'gemini-3.5-flash-lite'}) with scripted fallback.`
            : 'Scripted branching tutor active (no Gemini key required).'
        }
        className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold tracking-wide border whitespace-nowrap ${
          config.aiMode === 'gemini'
            ? 'bg-[#8B7CF6]/15 border-[#8B7CF6]/40 text-[#5B4BC4] dark:text-[#C4BCFF]'
            : 'bg-[#F5EDE0] border-[#1A2E4A]/12 text-[#4D617D] dark:bg-[#1E2C45] dark:border-white/12 dark:text-[#A9B8CF]'
        }`}
      >
        {config.aiMode === 'gemini' ? 'GEMINI' : 'SCRIPTED'}
      </span>
      <span
        title={
          rtcActiveMode === 'LIVE'
            ? 'Connected to live Agora RTC voice channel.'
            : config.agoraConfigured
              ? 'Agora configured & ready — switches to LIVE once a room connects.'
              : config.rtcDetail ?? 'Simulation mode: no API keys required; all fluency metrics run locally.'
        }
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold tracking-wide border whitespace-nowrap ${
          rtcActiveMode === 'LIVE'
            ? 'bg-[#2EC4B6]/15 border-[#2EC4B6]/40 text-[#1E9E92] dark:text-[#2EC4B6]'
            : 'bg-[#FFD166]/20 border-[#FFD166]/60 text-[#92400E] dark:text-[#FFD166]'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            rtcActiveMode === 'LIVE' ? 'bg-[#2EC4B6]' : 'bg-[#D97706] dark:bg-[#FFD166]'
          }`}
        />
        {rtcActiveMode === 'LIVE' ? 'LIVE' : config.agoraConfigured ? 'SIM · READY' : 'SIM'}
      </span>
    </div>
  );

  // Full-bleed marketing top bar on landing page
  if (isLanding || hideChrome) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFF9F0] dark:bg-[#101828] text-[#1A2E4A] dark:text-[#F8FAFC] transition-colors duration-200">
        {!hideChrome && (
          <header className="sticky top-0 z-40 h-16 border-b border-[#1A2E4A]/10 dark:border-white/10 bg-[#FFF9F0]/90 dark:bg-[#101828]/90 backdrop-blur-md">
            <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
              <Link
                href="/"
                className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#1A2E4A] dark:text-white whitespace-nowrap shrink-0"
              >
                <span className="w-8 h-8 rounded-xl bg-[#FF6B6B] text-white flex items-center justify-center shadow-sm">
                  <Mic className="w-4 h-4" />
                </span>
                <span>
                  Echo<span className="text-[#FF6B6B]">Room</span>
                </span>
              </Link>

              <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#4D617D] dark:text-[#A9B8CF]">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="relative py-1 whitespace-nowrap shrink-0 hover:text-[#1A2E4A] dark:hover:text-white transition-colors"
                  >
                    {item.shortLabel}
                  </Link>
                ))}
              </nav>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden sm:flex">{statusPills}</div>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#1A2E4A]/10 dark:border-white/10 bg-white dark:bg-[#182338] text-[#1A2E4A] dark:text-white hover:border-[#1A2E4A]/25 transition-colors"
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
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#1A2E4A] dark:text-[#F8FAFC] hover:bg-[#F5EDE0] dark:hover:bg-[#1E2C45]"
                      >
                        <item.icon className="w-4 h-4 text-[#FF6B6B]" />
                        {item.label}
                      </Link>
                    ))}
                    <div className="pt-3 mt-2 border-t border-[#1A2E4A]/10 dark:border-white/10 flex items-center justify-between px-2">
                      {statusPills}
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
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  // Unified SaaS Workspace Shell with responsive Sidebar + Top Bar
  return (
    <div
      className={`min-h-screen flex ${
        isCockpit ? 'bg-[#101828] text-[#F8FAFC]' : 'bg-[#FFF9F0] dark:bg-[#101828] text-[#1A2E4A] dark:text-[#F8FAFC]'
      } transition-colors duration-200`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col w-64 shrink-0 border-r sticky top-0 self-start h-screen h-dvh ${
          isCockpit
            ? 'bg-[#0D1422] border-white/10'
            : 'bg-white dark:bg-[#0D1422] border-[#ECE8E1] dark:border-white/10'
        }`}
      >
        <div className="h-16 px-5 flex items-center border-b border-inherit">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight whitespace-nowrap text-[#182A43] dark:text-white">
            <span className="w-8 h-8 rounded-xl bg-[#FF6B61] text-white flex items-center justify-center shadow-sm">
              <Mic className="w-4 h-4" />
            </span>
            <span className={isCockpit ? 'text-white' : ''}>
              Echo<span className="text-[#FF6B61]">Room</span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          <p className="px-3 pb-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#7C8798]">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? isCockpit
                      ? 'bg-[#FF6B61]/18 text-white'
                      : 'bg-[#FF6B61]/12 text-[#EF554F] dark:text-[#FF8C8C]'
                    : isCockpit
                      ? 'text-[#A9B8CF] hover:text-white hover:bg-white/5'
                      : 'text-[#4D617D] dark:text-[#A9B8CF] hover:bg-[#F5F0E8]/80 dark:hover:bg-white/5 hover:text-[#182A43] dark:hover:text-white'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#FF6B61]"
                  />
                )}
                <item.icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FF6B61]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <Link
            href="/"
            className={`flex items-center gap-3 px-3 py-2.5 mt-2 rounded-xl text-sm font-semibold transition-colors ${
              isCockpit
                ? 'text-[#A9B8CF] hover:text-white hover:bg-white/5'
                : 'text-[#7C8798] dark:text-[#9FB0C8] hover:bg-[#F5F0E8]/80 dark:hover:bg-white/5 hover:text-[#182A43] dark:hover:text-white'
            }`}
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            Academy Home
          </Link>
        </nav>

        {/* Bottom Learner Profile & XP card */}
        {user && (
          <div className="p-3 border-t border-inherit space-y-2.5">
            <Link
              href="/progress"
              className={`block rounded-2xl p-3 border transition-colors ${
                isCockpit
                  ? 'bg-[#182338] border-white/10 hover:border-white/20'
                  : 'bg-[#FFF9F0] dark:bg-[#182338] border-[#1A2E4A]/8 dark:border-white/10 hover:border-[#2EC4B6]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-extrabold shrink-0"
                    style={{ backgroundColor: user.avatarColor }}
                  >
                    {user.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{user.name}</p>
                    <p className="text-[10px] font-mono text-[#4D617D] dark:text-[#A9B8CF]">
                      {user.currentLevel} · Lv {xpInfo.level}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-[#E85555] dark:text-[#FF8C8C] shrink-0">
                  <Flame className="w-3.5 h-3.5 animate-flame" />
                  {user.streakDays}d
                </span>
              </div>
              <div className="mt-2.5 h-1.5 rounded-full bg-[#1A2E4A]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2EC4B6] to-[#8B7CF6] transition-all duration-300"
                  style={{ width: `${xpInfo.progressPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[10px] font-mono tabular-nums text-[#4D617D] dark:text-[#A9B8CF]">
                {user.xp.toLocaleString()} XP · {user.totalSpeakingMinutes} mins
              </p>
            </Link>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header
          className={`sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 border-b backdrop-blur-md ${
            isCockpit
              ? 'bg-[#101828]/90 border-white/10'
              : 'bg-[#FFF9F0]/90 dark:bg-[#101828]/90 border-[#1A2E4A]/8 dark:border-white/10'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#1A2E4A]/12 dark:border-white/12 bg-white dark:bg-[#182338] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm font-semibold min-w-0">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.label}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="text-[#4D617D] dark:text-[#A9B8CF] hover:text-[#1A2E4A] dark:hover:text-white truncate"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="truncate font-extrabold">{crumb.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {statusPills}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors ${
                isCockpit
                  ? 'bg-[#182338] border-white/10 text-white hover:border-white/25'
                  : 'bg-white dark:bg-[#182338] border-[#1A2E4A]/10 dark:border-white/10 hover:border-[#1A2E4A]/25'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Slide-over Drawer */}
        <AnimatePresence>
          {menuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-50 bg-[#101828]/50 backdrop-blur-xs lg:hidden"
              />
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                className="fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#0D1422] border-r border-[#1A2E4A]/10 dark:border-white/10 flex flex-col lg:hidden shadow-2xl"
              >
                <div className="h-16 px-4 flex items-center justify-between border-b border-inherit">
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 text-lg font-extrabold text-[#182A43] dark:text-white"
                  >
                    <span className="w-8 h-8 rounded-xl bg-[#FF6B61] text-white flex items-center justify-center">
                      <Mic className="w-4 h-4" />
                    </span>
                    <span>
                      Echo<span className="text-[#FF6B61]">Room</span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F5EDE0] dark:hover:bg-white/10"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="flex-1 p-3 space-y-1">
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#4D617D] dark:text-[#A9B8CF]"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Home
                  </Link>
                  {NAV_ITEMS.map((item) => {
                    const active = isNavActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold ${
                          active
                            ? 'bg-[#FF6B6B]/12 text-[#E85555] dark:text-[#FF8C8C]'
                            : 'text-[#1A2E4A] dark:text-[#F8FAFC]'
                        }`}
                      >
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
                {user && (
                  <div className="p-4 border-t border-inherit text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF]">
                    {user.name} · {user.currentLevel} · {user.streakDays}d streak · {user.xp.toLocaleString()} XP
                  </div>
                )}
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <main className="flex-1 min-w-0 pb-8">{children}</main>
      </div>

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
