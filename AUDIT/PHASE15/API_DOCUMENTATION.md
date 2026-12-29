# EchoRoom — Phase 15 API Documentation

## Authentication & Account Routes
- `POST /api/auth/register` — `{ name, email, password, role?: 'LEARNER'|'TEACHER' }` (`201` / `400` / `409`)
- `POST /api/auth/login` — `{ email, password }` → sets `echoroom_session` `HttpOnly` cookie (`200` / `401`)
- `POST /api/auth/logout` — revokes server-side session & clears cookie (`200`)
- `GET /api/auth/me` — returns authenticated user from session cookie (`200` / `401`)
- `POST /api/auth/verify-email` — single-use verification token (`200` / `400`)
- `POST /api/auth/forgot-password` — anti-enumeration reset token trigger (`200`)
- `POST /api/auth/reset-password` — `{ token, newPassword }`, revokes all sessions (`200` / `400`)
- `POST /api/auth/change-password` — `requireAuth`, revokes all sessions (`200` / `400` / `401`)

## Protected RBAC Routes
- `GET /api/me/overview` — `requireAuth`
- `GET /api/teacher/students/:studentId/summary` — `requireRole('TEACHER','ADMIN')` + relationship check
- `GET /api/admin/status` — `requireRole('ADMIN')`

## Health & Core Academy Routes
- `GET /api/health` — liveness (`status: "ok"`)
- `GET /api/ready` — dependency readiness (`store`, `auth`, `ai`, `rtc`)
- `GET /api/config`, `GET /api/scenarios`, `POST /api/tutor/turn`, `POST /api/session*`, `POST /api/pronunciation/score`, `GET /api/agora/token`, `GET/POST /api/clubs*`, `GET /api/progress`, `POST /api/homework/:id/complete`
