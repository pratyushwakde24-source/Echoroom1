import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, LogOut, MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useApp } from '../context/AppContext.tsx';

interface AuthMeUser {
  id: string;
  email: string;
  name: string;
  role: 'LEARNER' | 'TEACHER' | 'ADMIN';
  emailVerified: boolean;
  avatarColor: string;
  currentLevel: string;
  targetLevel: string;
}

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'forgot' | 'reset' | 'settings' }) {
  const { navigate } = useRouter();
  const { pushToast, refreshProgress } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [role, setRole] = useState<'LEARNER' | 'TEACHER'>('LEARNER');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<AuthMeUser | null>(null);
  const [storageMode, setStorageMode] = useState<string>('dev_memory');
  const [emailConfigured, setEmailConfigured] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (r) => {
        if (!r.ok) {
          setAuthUser(null);
          return;
        }
        const d = await r.json();
        setAuthUser(d.user);
        setStorageMode(d.authStorageMode ?? 'dev_memory');
        setEmailConfigured(Boolean(d.emailConfigured));
      })
      .catch(() => setAuthUser(null));
  }, [mode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to sign in.');
        return;
      }
      setAuthUser(data.user);
      await refreshProgress();
      pushToast({ title: `Welcome back, ${data.user.name}!`, subtitle: 'Signed in with HttpOnly session cookie.', tone: 'mint' });
      navigate('/progress');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setDevToken(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to register.');
        return;
      }
      setInfo(
        data.emailVerification?.delivered
          ? 'Account created! Check your inbox to verify your email.'
          : 'Account created! Production email provider is not configured (dev verification token shown below).',
      );
      if (data.emailVerification?.devVerifyToken) {
        setDevToken(data.emailVerification.devVerifyToken);
      }
      pushToast({ title: 'Account created!', subtitle: 'Sign in now to start your personal speaking path.', tone: 'mint' });
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setDevToken(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Request failed.');
        return;
      }
      setInfo(data.message);
      if (data.devResetToken) setDevToken(data.devResetToken);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken.trim(), newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to reset password.');
        return;
      }
      setResetToken('');
      setPassword('');
      setInfo('Password reset complete. You can sign in now with your new password.');
      pushToast({ title: 'Password reset!', subtitle: 'All previous sessions were revoked.', tone: 'mint' });
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setAuthUser(null);
    await refreshProgress();
    pushToast({ title: 'Signed out', subtitle: 'Your server-side session was revoked.', tone: 'violet' });
    navigate('/login');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to change password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setAuthUser(null);
      pushToast({ title: 'Password updated', subtitle: 'Please sign in again with your new password.', tone: 'mint' });
      navigate('/login');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'settings') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div>
          <p className="text-xs font-mono font-bold text-[#8B7CF6]">Account & Security</p>
          <h1 className="text-3xl font-extrabold text-[#1A2E4A] dark:text-white mt-1">Account Settings</h1>
        </div>

        {!authUser ? (
          <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-8 text-center space-y-4 shadow-sm">
            <ShieldCheck className="w-10 h-10 text-[#8B7CF6] mx-auto" />
            <h2 className="text-xl font-extrabold">Sign in to manage your account</h2>
            <p className="text-sm text-[#4D617D] dark:text-[#A9B8CF] max-w-md mx-auto">
              Demo mode remains open for testing, and you can create or sign into a real authenticated account stored with scrypt hashing &amp; HttpOnly sessions.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link href="/login" className="px-5 py-2.5 rounded-xl bg-[#FF6B6B] hover:bg-[#E85555] text-white font-bold text-sm">
                Sign in
              </Link>
              <Link href="/register" className="px-5 py-2.5 rounded-xl bg-[#F5EDE0] dark:bg-[#1E2C45] font-bold text-sm">
                Create account
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-2xl font-extrabold"
                  style={{ backgroundColor: authUser.avatarColor }}
                >
                  {authUser.name.slice(0, 1)}
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">{authUser.name}</h2>
                  <p className="text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF]">{authUser.email}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-mono font-bold">
                    <span className="px-2 py-0.5 rounded bg-[#8B7CF6]/15 text-[#5B4BC4] dark:text-[#C4BCFF]">
                      {authUser.role}
                    </span>
                    <span className={`px-2 py-0.5 rounded ${authUser.emailVerified ? 'bg-[#2EC4B6]/15 text-[#1E9E92]' : 'bg-[#FFD166]/25 text-[#92400E]'}`}>
                      {authUser.emailVerified ? 'Verified' : 'Unverified email'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#F5EDE0] dark:bg-[#1E2C45] text-[#4D617D] dark:text-[#A9B8CF]">
                      store: {storageMode}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A2E4A] dark:bg-white text-white dark:text-[#101828] font-bold text-xs"
              >
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>

            <form
              onSubmit={handleChangePassword}
              className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-6 space-y-4 shadow-sm"
            >
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#FF6B6B]" /> Change password
              </h3>
              {error && <p className="text-xs font-semibold text-[#E85555]">{error}</p>}
              {info && <p className="text-xs font-semibold text-[#1E9E92]">{info}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  id="current-password"
                  name="currentPassword"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="h-11 px-3.5 rounded-xl bg-[#FFF9F0] dark:bg-[#101828] border border-[#1A2E4A]/12 dark:border-white/12 text-sm"
                />
                <input
                  id="new-password"
                  name="newPassword"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="h-11 px-3.5 rounded-xl bg-[#FFF9F0] dark:bg-[#101828] border border-[#1A2E4A]/12 dark:border-white/12 text-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-[11px] text-[#4D617D] dark:text-[#A9B8CF]">
                  {emailConfigured ? 'Email delivery active via Resend.' : 'Email provider not configured (dev-only tokens).'}
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#FF6B6B] hover:bg-[#E85555] disabled:opacity-50 text-white font-bold text-xs"
                >
                  {busy ? 'Updating...' : 'Update password'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-8 sm:py-10">
      <div className="rounded-3xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 p-7 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FF6B61]/12 text-[#FF6B61] flex items-center justify-center mx-auto mb-2">
            {mode === 'register' ? <UserPlus className="w-6 h-6" /> : mode === 'forgot' || mode === 'reset' ? <MailCheck className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <h1 className="text-2xl font-extrabold text-[#182A43] dark:text-white tracking-tight">
            {mode === 'register'
              ? 'Create your EchoRoom account'
              : mode === 'forgot'
                ? 'Forgot your password?'
                : mode === 'reset'
                  ? 'Set a new password'
                  : 'Welcome back'}
          </h1>
          <p className="text-xs text-[#7C8798] dark:text-[#9FB0C8]">
            {mode === 'register'
              ? 'Save speaking history, CEFR progress, and club access.'
              : mode === 'forgot'
                ? 'Enter your email to generate a secure reset token.'
                : mode === 'reset'
                  ? 'Paste your reset token and choose a new password.'
                  : 'Sign in with your EchoRoom credentials.'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FF6B61]/12 border border-[#FF6B61]/40 px-3.5 py-2.5 text-xs font-semibold text-[#C93B3B] dark:text-[#FFB3B3]">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl bg-[#36C9A5]/12 border border-[#36C9A5]/40 px-3.5 py-2.5 text-xs font-semibold text-[#1E9E92] dark:text-[#36C9A5]">
            {info}
          </div>
        )}
        {devToken && (
          <div className="rounded-xl bg-[#FFD166]/20 border border-[#FFD166]/60 px-3.5 py-2.5 text-[11px] font-mono break-all text-[#92400E] dark:text-[#FFD166]">
            Dev-only token (no email provider set): {devToken}
          </div>
        )}

        <form onSubmit={mode === 'register' ? handleRegister : mode === 'forgot' ? handleForgot : mode === 'reset' ? handleReset : handleLogin} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-bold mb-1 text-[#202B3C] dark:text-[#F8FAFC]">Full name</label>
              <input
                id="auth-name"
                name="name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Minh Nguyen"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FFF9F2] dark:bg-[#101828] border border-[#ECE8E1] dark:border-white/12 text-sm focus:outline-none focus:ring-2 focus:ring-[#36C9A5]"
              />
            </div>
          )}

          {mode === 'reset' ? (
            <div>
              <label htmlFor="auth-reset-token" className="block text-xs font-bold mb-1 text-[#202B3C] dark:text-[#F8FAFC]">Reset token</label>
              <input
                id="auth-reset-token"
                name="resetToken"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste your one-time token"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FFF9F2] dark:bg-[#101828] border border-[#ECE8E1] dark:border-white/12 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#36C9A5]"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="auth-email" className="block text-xs font-bold mb-1 text-[#202B3C] dark:text-[#F8FAFC]">Email</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FFF9F2] dark:bg-[#101828] border border-[#ECE8E1] dark:border-white/12 text-sm focus:outline-none focus:ring-2 focus:ring-[#36C9A5]"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-bold mb-1 text-[#202B3C] dark:text-[#F8FAFC]">
                {mode === 'reset' ? 'New password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' || mode === 'reset' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' || mode === 'reset' ? 'At least 8 characters' : 'Your password'}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#FFF9F2] dark:bg-[#101828] border border-[#ECE8E1] dark:border-white/12 text-sm focus:outline-none focus:ring-2 focus:ring-[#36C9A5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C8798] hover:text-[#182A43] dark:hover:text-white"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-role" className="block text-xs font-bold mb-1 text-[#202B3C] dark:text-[#F8FAFC]">Account role</label>
              <select
                id="auth-role"
                name="role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'LEARNER' | 'TEACHER')}
                className="w-full h-11 px-3 rounded-xl bg-[#FFF9F2] dark:bg-[#101828] border border-[#ECE8E1] dark:border-white/12 text-sm font-semibold"
              >
                <option value="LEARNER">Learner</option>
                <option value="TEACHER">Teacher</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-[#FF6B61] hover:bg-[#EF554F] disabled:opacity-50 text-white font-bold text-sm shadow-sm transition-colors"
          >
            {busy
              ? 'Please wait...'
              : mode === 'register'
                ? 'Create account'
                : mode === 'forgot'
                  ? 'Send reset token'
                  : mode === 'reset'
                    ? 'Reset password'
                    : 'Sign in'}
          </button>
        </form>

        <div className="pt-2 border-t border-[#ECE8E1] dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#7C8798] dark:text-[#9FB0C8]">
          {mode === 'login' && (
            <>
              <Link href="/register" className="text-[#FF6B61] hover:underline">Create account</Link>
              <Link href="/forgot-password" className="hover:underline">Forgot password?</Link>
            </>
          )}
          {mode === 'register' && (
            <Link href="/login" className="text-[#FF6B61] hover:underline mx-auto">Already have an account? Sign in</Link>
          )}
          {mode === 'forgot' && (
            <>
              <Link href="/reset-password" className="text-[#FF6B61] hover:underline">Have a token?</Link>
              <Link href="/login" className="hover:underline">Back to sign in</Link>
            </>
          )}
          {mode === 'reset' && (
            <Link href="/login" className="text-[#FF6B61] hover:underline mx-auto">Back to sign in</Link>
          )}
        </div>
      </div>
    </div>
  );
}
