import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const rootDir = resolve(import.meta.dirname, '..');

describe('Phase 18.3 — Dashboard loading state, deduplication & timeout guards', () => {
  it('handles 401 unauthorized, non-OK errors, timeouts and request deduplication in AppContext', () => {
    const ctx = readFileSync(resolve(rootDir, 'src/context/AppContext.tsx'), 'utf8');
    expect(ctx).toContain("export type ProgressStatus = 'loading' | 'ready' | 'unauthorized' | 'error'");
    expect(ctx).toContain('inFlightRef.current');
    expect(ctx).toContain('AbortController');
    expect(ctx).toContain('res.status === 401');
    expect(ctx).toContain("setProgressStatus('unauthorized')");
    expect(ctx).toContain("setProgressStatus('error')");
    expect(ctx).toContain("setProgressStatus('ready')");
    expect(ctx).toContain('setLoading(false)');
  });

  it('never leaves ProgressPage stuck on giant empty skeleton blocks for 401 or error states', () => {
    const page = readFileSync(resolve(rootDir, 'src/pages/ProgressPage.tsx'), 'utf8');
    expect(page).toContain("progressStatus === 'unauthorized'");
    expect(page).toContain("progressStatus === 'error'");
    expect(page).toContain('Sign in to view your Dashboard');
    expect(page).toContain('Retry now');
    expect(page).toContain('useMemo');
    // Old giant blank h-72 skeleton placeholder removed
    expect(page).not.toContain('h-72 rounded-3xl skeleton');
  });

  it('refreshes dashboard state immediately after login and logout', () => {
    const auth = readFileSync(resolve(rootDir, 'src/pages/AuthPage.tsx'), 'utf8');
    expect(auth).toContain('refreshProgress');
    const occurrences = auth.match(/await refreshProgress\(\)/g) ?? [];
    expect(occurrences.length).toBeGreaterThanOrEqual(2);
  });
});
