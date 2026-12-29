import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import { clearDevAuthStoreForTests } from '../src/server/auth/service.ts';

function extractCookie(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

describe('Phase 15.1 — Strict Auth, Two-User Tenant Isolation & Agora Authorization', () => {
  const savedRequireAuth = process.env.REQUIRE_AUTH;
  const savedDemoMode = process.env.DEMO_MODE;

  beforeEach(() => {
    clearDevAuthStoreForTests();
    process.env.REQUIRE_AUTH = 'true';
    process.env.DEMO_MODE = 'mock';
  });

  afterEach(() => {
    if (savedRequireAuth === undefined) delete process.env.REQUIRE_AUTH;
    else process.env.REQUIRE_AUTH = savedRequireAuth;
    if (savedDemoMode === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = savedDemoMode;
  });

  it('blocks unauthenticated access to protected legacy endpoints & rejects invalid cookies', async () => {
    const app = createApp();
    const server = app.listen(0);
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

    try {
      expect((await fetch(`${base}/api/progress`)).status).toBe(401);
      expect((await fetch(`${base}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status).toBe(401);
      expect((await fetch(`${base}/api/agora/token?channel=echoroom-club-tech-ai`)).status).toBe(401);

      // Tampered/invalid session cookie -> 401
      expect((await fetch(`${base}/api/progress`, { headers: { Cookie: 'echoroom_session=forged-token' } })).status).toBe(401);
    } finally {
      server.close();
    }
  });

  it('isolates User A and User B sessions, progress, SQL injection attempts, and Agora channels', async () => {
    const app = createApp();
    const server = app.listen(0);
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

    try {
      // Register & login User A
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'User A', email: 'alice@example.com', password: 'Password123!' }),
      });
      const loginA = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' }),
      });
      const cookieA = extractCookie(loginA);

      // Register & login User B
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'User B', email: 'bob@example.com', password: 'Password123!' }),
      });
      const loginB = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!' }),
      });
      const cookieB = extractCookie(loginB);

      // User A creates and ends a session
      const sessA = await fetch(`${base}/api/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ scenarioId: 'job-interview' }),
      }).then((r) => r.json());
      expect(sessA.session.id).toBeTruthy();

      // User B tries to post utterance into User A's session -> 403
      const hijackUtt = await fetch(`${base}/api/session/${sessA.session.id}/utterance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({ speaker: 'USER', text: 'hijack attempt', startMs: 0, endMs: 2000 }),
      });
      expect(hijackUtt.status).toBe(403);

      // User B tries to end User A's session -> 403
      const hijackEnd = await fetch(`${base}/api/session/${sessA.session.id}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({ durationSec: 30, pauseCount: 0, longestPauseSec: 0 }),
      });
      expect(hijackEnd.status).toBe(403);

      // User A ends own session -> 200
      const endA = await fetch(`${base}/api/session/${sessA.session.id}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ durationSec: 30, pauseCount: 0, longestPauseSec: 0 }),
      });
      expect(endA.status).toBe(200);

      // User B's progress MUST NOT include User A's session
      const progA = await fetch(`${base}/api/progress`, { headers: { Cookie: cookieA } }).then((r) => r.json());
      const progB = await fetch(`${base}/api/progress`, { headers: { Cookie: cookieB } }).then((r) => r.json());
      expect(progA.sessions.some((s: { id: string }) => s.id === sessA.session.id)).toBe(true);
      expect(progB.sessions.some((s: { id: string }) => s.id === sessA.session.id)).toBe(false);

      // Authorized Agora channel succeeds for authenticated user
      const okTok = await fetch(`${base}/api/agora/token?channel=echoroom-club-tech-ai&role=speaker`, {
        headers: { Cookie: cookieA },
      });
      expect(okTok.status).toBe(200);

      // Arbitrary/unauthorized Agora channel rejected -> 400
      const badTok = await fetch(`${base}/api/agora/token?channel=arbitrary-evil-channel!`, {
        headers: { Cookie: cookieA },
      });
      expect(badTok.status).toBe(400);

      // SQL injection string in Agora channel rejected -> 400
      const sqliTok = await fetch(`${base}/api/agora/token?channel=${encodeURIComponent("tech-ai' OR '1'='1")}`, {
        headers: { Cookie: cookieA },
      });
      expect(sqliTok.status).toBe(400);

      // SQL injection in login email fails cleanly -> 400/401
      const sqliLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: "' OR '1'='1", password: 'x' }),
      });
      expect([400, 401]).toContain(sqliLogin.status);
    } finally {
      server.close();
    }
  });
});
