import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AppConfig, ProgressPayload, UserProfile } from '../types/echoroom.ts';
import { getXpLevel } from '../lib/gamification.ts';

interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  tone?: 'mint' | 'coral' | 'violet';
}

interface AppContextValue {
  config: AppConfig;
  rtcActiveMode: 'SIM' | 'LIVE';
  setRtcActiveMode: (mode: 'SIM' | 'LIVE') => void;
  user: UserProfile | null;
  progress: ProgressPayload | null;
  loading: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  refreshProgress: () => Promise<void>;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AppConfig>({ rtcMode: 'SIM', aiMode: 'scripted' });
  const [rtcActiveMode, setRtcActiveMode] = useState<'SIM' | 'LIVE'>('SIM');
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('echoroom-theme') === 'dark';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('echoroom-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('echoroom-theme', 'light');
    }
  }, [darkMode]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast],
  );

  const refreshProgress = useCallback(async () => {
    try {
      const res = await fetch('/api/progress');
      if (!res.ok) return;
      const data = (await res.json()) as ProgressPayload;
      setProgress((prev) => {
        if (prev?.user) {
          const prevLv = getXpLevel(prev.user.xp).level;
          const nextLv = getXpLevel(data.user.xp).level;
          if (nextLv > prevLv) {
            pushToast({
              title: `Level ${nextLv} unlocked!`,
              subtitle: `You crossed ${data.user.xp.toLocaleString()} XP — momentum is flying.`,
              tone: 'violet',
            });
          }
        }
        return data;
      });
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg: AppConfig) => setConfig(cfg))
      .catch(() => {});
    void refreshProgress();
  }, [refreshProgress]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  return (
    <AppContext.Provider
      value={{
        config,
        rtcActiveMode,
        setRtcActiveMode,
        user: progress?.user ?? null,
        progress,
        loading,
        darkMode,
        toggleDarkMode,
        refreshProgress,
        pushToast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
