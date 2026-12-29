import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import { assignTeacherStudentForDev, clearDevAuthStoreForTests } from '../src/server/auth/service.ts';
import { hashPassword, verifyPassword } from '../src/server/auth/password.ts';

function extractCookie(res: Response): string {
  const header = res.headers.get('set-cookie') ?? '';
  return header.split(';')[0] ?? '';
}

describe('Phase 15 — Password Hashing (native scrypt)', () => {
  it('hashes with unique random salts and verifies in constant time', async () => {
    const h1 = await hashPassword('SuperSecure!123');
    const h2 = await hashPassword('SuperSecure!123');
    expect(h1).not.toBe('SuperSecure!123');
    expect(h1).not.toBe(h2);
    expect(h1.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('SuperSecure!123', h1)).toBe(true);
    expect(await verifyPassword('WrongPassword', h1)).toBe(false);
  });
});

describe('Phase 15 — Auth, Sessions, CSRF, RBAC & Tenant Isolation', () => {
  beforeEach(() => {
    clearDevAuthStoreForTests();
  });

  it('supports register, duplicate rejection, email verify, login, me, logout, and revocation', async () => {
    const app = createApp();
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;

    try {
      // Attempting ADMIN self-registration must be rejected with 400
      const adminAttempt = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Lan Tran',
          email: 'lan@example.com',
          password: 'Password123!',
          role: 'ADMIN',
        }),
      });
      expect(adminAttempt.status).toBe(400);

      // Register learner normally
      const regRes = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Lan Tran',
          email: 'lan@example.com',
          password: 'Password123!',
          role: 'LEARNER',
        }),
      });
      expect(regRes.status).toBe(201);
      const reg = await regRes.json();
      expect(reg.user.role).toBe('LEARNER');
      expect(reg.user.emailVerified).toBe(false);
      expect(reg.emailVerification.delivered).toBe(false);
      expect(reg.emailVerification.devVerifyToken).toBeTruthy();

      // Duplicate email rejected
      const dupRes = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Lan', email: 'lan@example.com', password: 'Password123!' }),
      });
      expect(dupRes.status).toBe(409);

      // Email verify succeeds once, then replay rejected
      const v1 = await fetch(`${base}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: reg.emailVerification.devVerifyToken }),
      });
      expect(v1.status).toBe(200);
      const v2 = await fetch(`${base}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: reg.emailVerification.devVerifyToken }),
      });
      expect(v2.status).toBe(400);

      // Wrong password rejected
      const badLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'lan@example.com', password: 'wrong!' }),
      });
      expect(badLogin.status).toBe(401);

      // Valid login issues HttpOnly SameSite=Lax cookie
      const loginRes = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'lan@example.com', password: 'Password123!' }),
      });
      expect(loginRes.status).toBe(200);
      const setCookie = loginRes.headers.get('set-cookie') ?? '';
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('SameSite=Lax');
      const cookie = extractCookie(loginRes);

      // /api/auth/me works with session cookie
      const meRes = await fetch(`${base}/api/auth/me`, { headers: { Cookie: cookie } });
      expect(meRes.status).toBe(200);
      const me = await meRes.json();
      expect(me.user.email).toBe('lan@example.com');
      expect(me.user.emailVerified).toBe(true);

      // Logout revokes server-side session
      const outRes = await fetch(`${base}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: cookie },
      });
      expect(outRes.status).toBe(200);
      const meAfter = await fetch(`${base}/api/auth/me`, { headers: { Cookie: cookie } });
      expect(meAfter.status).toBe(401);
    } finally {
      server.close();
    }
  });

  it('enforces CSRF protection, password reset revocation, RBAC, and teacher-student isolation', async () => {
    const app = createApp();
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;

    try {
      // Cross-origin POST blocked by CSRF middleware
      const csrfRes = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
        body: JSON.stringify({ email: 'x@example.com', password: 'secret' }),
      });
      expect(csrfRes.status).toBe(403);

      // Register student + unassigned student + teacher
      const s1 = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Student One', email: 's1@example.com', password: 'Password123!', role: 'LEARNER' }),
      }).then((r) => r.json());
      const s2 = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Student Two', email: 's2@example.com', password: 'Password123!', role: 'LEARNER' }),
      }).then((r) => r.json());
      const teacher = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teacher Mai', email: 'mai@example.com', password: 'Password123!', role: 'TEACHER' }),
      }).then((r) => r.json());

      assignTeacherStudentForDev(teacher.user.id, s1.user.id);

      const s1Login = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 's1@example.com', password: 'Password123!' }),
      });
      const s1Cookie = extractCookie(s1Login);

      const tLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'mai@example.com', password: 'Password123!' }),
      });
      const tCookie = extractCookie(tLogin);

      // Unauthenticated -> 401
      expect((await fetch(`${base}/api/teacher/students/${s1.user.id}/summary`)).status).toBe(401);
      // Learner -> 403
      expect((await fetch(`${base}/api/teacher/students/${s1.user.id}/summary`, { headers: { Cookie: s1Cookie } })).status).toBe(403);
      // Teacher -> unassigned student -> 403
      expect((await fetch(`${base}/api/teacher/students/${s2.user.id}/summary`, { headers: { Cookie: tCookie } })).status).toBe(403);
      // Teacher -> assigned student -> 200
      expect((await fetch(`${base}/api/teacher/students/${s1.user.id}/summary`, { headers: { Cookie: tCookie } })).status).toBe(200);
      // Teacher -> admin route -> 403
      expect((await fetch(`${base}/api/admin/status`, { headers: { Cookie: tCookie } })).status).toBe(403);

      // Forgot password anti-enumeration check
      const unknownForgot = await fetch(`${base}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@example.com' }),
      });
      expect(unknownForgot.status).toBe(200);
      const unknownJson = await unknownForgot.json();
      expect(unknownJson.devResetToken).toBeUndefined();

      // Forgot + reset revokes old session
      const forgotJson = await fetch(`${base}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 's1@example.com' }),
      }).then((r) => r.json());
      expect(forgotJson.devResetToken).toBeTruthy();

      const resetRes = await fetch(`${base}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: forgotJson.devResetToken, newPassword: 'NewPassword456!' }),
      });
      expect(resetRes.status).toBe(200);

      // Old session cookie revoked
      expect((await fetch(`${base}/api/auth/me`, { headers: { Cookie: s1Cookie } })).status).toBe(401);

      // New password works
      const newLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 's1@example.com', password: 'NewPassword456!' }),
      });
      expect(newLogin.status).toBe(200);
    } finally {
      server.close();
    }
  });
});
