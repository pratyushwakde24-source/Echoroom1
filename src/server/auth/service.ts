import crypto from 'crypto';
import { getPool, isPostgresConfigured, withTransaction } from '../db/pool.ts';
import { generateOpaqueToken, hashOpaqueToken, hashPassword, verifyPassword } from './password.ts';

export type UserRole = 'LEARNER' | 'TEACHER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  emailVerified: boolean;
  avatarColor: string;
  currentLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  targetLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  createdAt: string;
}

interface DevUserRecord extends AuthUser {
  passwordHash: string;
}

interface DevSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
  revokedAt: number | null;
}

interface DevAuthTokenRecord {
  userId: string;
  purpose: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
  tokenHash: string;
  expiresAt: number;
  usedAt: number | null;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

// Isolated in-memory store used strictly when DATABASE_URL is absent (dev / tests / demo_only).
// Never used silently when production PostgreSQL is required.
const devUsers = new Map<string, DevUserRecord>();
const devUsersByEmail = new Map<string, string>();
const devSessions = new Map<string, DevSessionRecord>();
const devAuthTokens = new Map<string, DevAuthTokenRecord>();
const devTeacherStudents = new Map<string, Set<string>>();

export function getAuthStorageMode(): 'postgres' | 'dev_memory' {
  return isPostgresConfigured() ? 'postgres' : 'dev_memory';
}

export function clearDevAuthStoreForTests(): void {
  devUsers.clear();
  devUsersByEmail.clear();
  devSessions.clear();
  devAuthTokens.clear();
  devTeacherStudents.clear();
}

export function assignTeacherStudentForDev(teacherId: string, studentId: string): void {
  if (!devTeacherStudents.has(teacherId)) {
    devTeacherStudents.set(teacherId, new Set());
  }
  devTeacherStudents.get(teacherId)!.add(studentId);
}

export async function isTeacherAssignedToStudent(teacherId: string, studentId: string): Promise<boolean> {
  if (isPostgresConfigured()) {
    const res = await getPool().query(
      `SELECT 1 FROM teacher_student_relationships
       WHERE teacher_id = $1 AND student_id = $2 AND status = 'ACTIVE'`,
      [teacherId, studentId],
    );
    return (res.rowCount ?? 0) > 0;
  }
  return Boolean(devTeacherStudents.get(teacherId)?.has(studentId));
}

export async function registerUser(params: {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
}): Promise<{ user: AuthUser; rawVerifyToken: string }> {
  const email = params.email.trim().toLowerCase();
  const name = params.name.trim();
  const role: UserRole = params.role === 'TEACHER' ? 'TEACHER' : 'LEARNER'; // Never allow self-signup as ADMIN
  const passwordHash = await hashPassword(params.password);
  const userId = crypto.randomUUID();
  const rawVerifyToken = generateOpaqueToken(24);
  const verifyHash = hashOpaqueToken(rawVerifyToken);
  const now = new Date();
  const avatarPalette = ['#FF6B6B', '#2EC4B6', '#8B7CF6', '#FFD166', '#1A2E4A'];
  const avatarColor = avatarPalette[email.length % avatarPalette.length];

  if (isPostgresConfigured()) {
    return withTransaction(async (client) => {
      const exists = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
      if ((exists.rowCount ?? 0) > 0) {
        const err = new Error('EMAIL_EXISTS');
        throw err;
      }
      await client.query(
        `INSERT INTO users (id, email, password_hash, role, email_verified, is_demo)
         VALUES ($1,$2,$3,$4,FALSE,FALSE)`,
        [userId, email, passwordHash, role],
      );
      await client.query(
        `INSERT INTO user_profiles (user_id, display_name, avatar_color, current_level, target_level)
         VALUES ($1,$2,$3,'B1','B2')`,
        [userId, name, avatarColor],
      );
      await client.query(
        `INSERT INTO learner_progress (user_id, streak_days, total_speaking_minutes, xp)
         VALUES ($1, 0, 0, 0)`,
        [userId],
      );
      await client.query(
        `INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at)
         VALUES ($1,$2,'EMAIL_VERIFY',$3,$4)`,
        [crypto.randomUUID(), userId, verifyHash, new Date(now.getTime() + VERIFY_TTL_MS)],
      );
      await client.query(
        `INSERT INTO audit_logs (id, actor_user_id, action, resource_type, resource_id)
         VALUES ($1,$2,'USER_REGISTERED','user',$3)`,
        [crypto.randomUUID(), userId, userId],
      );
      return {
        user: {
          id: userId,
          email,
          name,
          role,
          emailVerified: false,
          avatarColor,
          currentLevel: 'B1',
          targetLevel: 'B2',
          createdAt: now.toISOString(),
        },
        rawVerifyToken,
      };
    });
  }

  if (devUsersByEmail.has(email)) {
    throw new Error('EMAIL_EXISTS');
  }
  const user: DevUserRecord = {
    id: userId,
    email,
    name,
    role,
    emailVerified: false,
    avatarColor,
    currentLevel: 'B1',
    targetLevel: 'B2',
    createdAt: now.toISOString(),
    passwordHash,
  };
  devUsers.set(userId, user);
  devUsersByEmail.set(email, userId);
  devAuthTokens.set(verifyHash, {
    userId,
    purpose: 'EMAIL_VERIFY',
    tokenHash: verifyHash,
    expiresAt: Date.now() + VERIFY_TTL_MS,
    usedAt: null,
  });

  const { passwordHash: _omit, ...publicUser } = user;
  return { user: publicUser, rawVerifyToken };
}

export async function createSession(params: {
  userId: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  if (isPostgresConfigured()) {
    await getPool().query(
      `INSERT INTO user_sessions (id, user_id, token_hash, user_agent, ip_address, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        crypto.randomUUID(),
        params.userId,
        tokenHash,
        params.userAgent?.slice(0, 250) ?? null,
        params.ipAddress?.slice(0, 64) ?? null,
        expiresAt,
      ],
    );
    return { rawToken, expiresAt };
  }

  devSessions.set(tokenHash, {
    id: crypto.randomUUID(),
    userId: params.userId,
    tokenHash,
    expiresAt: expiresAt.getTime(),
    revokedAt: null,
  });
  return { rawToken, expiresAt };
}

export async function authenticateUser(params: {
  email: string;
  password: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<{ user: AuthUser; rawSessionToken: string; expiresAt: Date } | null> {
  const email = params.email.trim().toLowerCase();

  if (isPostgresConfigured()) {
    const res = await getPool().query(
      `SELECT u.id, u.email, u.password_hash, u.role, u.email_verified, u.created_at,
              p.display_name, p.avatar_color, p.current_level, p.target_level
       FROM users u
       JOIN user_profiles p ON p.user_id = u.id
       WHERE LOWER(u.email) = $1 AND u.status = 'ACTIVE'`,
      [email],
    );
    const row = res.rows[0];
    if (!row) return null;
    const valid = await verifyPassword(params.password, row.password_hash);
    if (!valid) return null;
    const { rawToken, expiresAt } = await createSession({
      userId: row.id,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
    });
    return {
      user: {
        id: row.id,
        email: row.email,
        name: row.display_name,
        role: row.role,
        emailVerified: row.email_verified,
        avatarColor: row.avatar_color,
        currentLevel: row.current_level,
        targetLevel: row.target_level,
        createdAt: new Date(row.created_at).toISOString(),
      },
      rawSessionToken: rawToken,
      expiresAt,
    };
  }

  const uid = devUsersByEmail.get(email);
  if (!uid) return null;
  const record = devUsers.get(uid);
  if (!record) return null;
  const valid = await verifyPassword(params.password, record.passwordHash);
  if (!valid) return null;
  const { rawToken, expiresAt } = await createSession({
    userId: record.id,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
  });
  const { passwordHash: _omit, ...publicUser } = record;
  return { user: publicUser, rawSessionToken: rawToken, expiresAt };
}

export async function getUserBySessionToken(rawToken: string): Promise<AuthUser | null> {
  if (!rawToken) return null;
  const tokenHash = hashOpaqueToken(rawToken);

  if (isPostgresConfigured()) {
    const res = await getPool().query(
      `SELECT u.id, u.email, u.role, u.email_verified, u.created_at,
              p.display_name, p.avatar_color, p.current_level, p.target_level
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       JOIN user_profiles p ON p.user_id = u.id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW() AND u.status = 'ACTIVE'`,
      [tokenHash],
    );
    const row = res.rows[0];
    if (!row) return null;
    await getPool().query('UPDATE user_sessions SET last_seen_at = NOW() WHERE token_hash = $1', [tokenHash]).catch(() => {});
    return {
      id: row.id,
      email: row.email,
      name: row.display_name,
      role: row.role,
      emailVerified: row.email_verified,
      avatarColor: row.avatar_color,
      currentLevel: row.current_level,
      targetLevel: row.target_level,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  const sess = devSessions.get(tokenHash);
  if (!sess || sess.revokedAt !== null || sess.expiresAt <= Date.now()) {
    return null;
  }
  const user = devUsers.get(sess.userId);
  if (!user) return null;
  const { passwordHash: _omit, ...publicUser } = user;
  return publicUser;
}

export async function revokeSession(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashOpaqueToken(rawToken);

  if (isPostgresConfigured()) {
    await getPool().query('UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1', [tokenHash]);
    return;
  }
  const sess = devSessions.get(tokenHash);
  if (sess) sess.revokedAt = Date.now();
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  if (isPostgresConfigured()) {
    await getPool().query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
    return;
  }
  for (const sess of devSessions.values()) {
    if (sess.userId === userId && sess.revokedAt === null) {
      sess.revokedAt = Date.now();
    }
  }
}

export async function verifyEmailToken(rawToken: string): Promise<boolean> {
  const tokenHash = hashOpaqueToken(rawToken);
  if (isPostgresConfigured()) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE auth_tokens SET used_at = NOW()
         WHERE token_hash = $1 AND purpose = 'EMAIL_VERIFY' AND used_at IS NULL AND expires_at > NOW()
         RETURNING user_id`,
        [tokenHash],
      );
      if (!res.rowCount) return false;
      await client.query('UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = $1', [res.rows[0].user_id]);
      return true;
    });
  }
  const tok = devAuthTokens.get(tokenHash);
  if (!tok || tok.purpose !== 'EMAIL_VERIFY' || tok.usedAt !== null || tok.expiresAt <= Date.now()) {
    return false;
  }
  tok.usedAt = Date.now();
  const user = devUsers.get(tok.userId);
  if (user) user.emailVerified = true;
  return true;
}

export async function createPasswordResetToken(emailInput: string): Promise<string | null> {
  const email = emailInput.trim().toLowerCase();
  const rawToken = generateOpaqueToken(24);
  const tokenHash = hashOpaqueToken(rawToken);

  if (isPostgresConfigured()) {
    const u = await getPool().query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (!u.rowCount) return null;
    await getPool().query(
      `INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at)
       VALUES ($1,$2,'PASSWORD_RESET',$3,$4)`,
      [crypto.randomUUID(), u.rows[0].id, tokenHash, new Date(Date.now() + RESET_TTL_MS)],
    );
    return rawToken;
  }

  const uid = devUsersByEmail.get(email);
  if (!uid) return null;
  devAuthTokens.set(tokenHash, {
    userId: uid,
    purpose: 'PASSWORD_RESET',
    tokenHash,
    expiresAt: Date.now() + RESET_TTL_MS,
    usedAt: null,
  });
  return rawToken;
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<boolean> {
  const tokenHash = hashOpaqueToken(rawToken);
  const passwordHash = await hashPassword(newPassword);

  if (isPostgresConfigured()) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE auth_tokens SET used_at = NOW()
         WHERE token_hash = $1 AND purpose = 'PASSWORD_RESET' AND used_at IS NULL AND expires_at > NOW()
         RETURNING user_id`,
        [tokenHash],
      );
      if (!res.rowCount) return false;
      const userId = res.rows[0].user_id;
      await client.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [passwordHash, userId]);
      await client.query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
      return true;
    });
  }

  const tok = devAuthTokens.get(tokenHash);
  if (!tok || tok.purpose !== 'PASSWORD_RESET' || tok.usedAt !== null || tok.expiresAt <= Date.now()) {
    return false;
  }
  tok.usedAt = Date.now();
  const user = devUsers.get(tok.userId);
  if (!user) return false;
  user.passwordHash = passwordHash;
  await revokeAllUserSessions(user.id);
  return true;
}

export async function changeUserPassword(userId: string, currentPassword: string, newPassword: string): Promise<boolean> {
  if (isPostgresConfigured()) {
    const res = await getPool().query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!res.rowCount) return false;
    const ok = await verifyPassword(currentPassword, res.rows[0].password_hash);
    if (!ok) return false;
    const nextHash = await hashPassword(newPassword);
    await getPool().query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [nextHash, userId]);
    await revokeAllUserSessions(userId);
    return true;
  }
  const user = devUsers.get(userId);
  if (!user) return false;
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) return false;
  user.passwordHash = await hashPassword(newPassword);
  await revokeAllUserSessions(userId);
  return true;
}
