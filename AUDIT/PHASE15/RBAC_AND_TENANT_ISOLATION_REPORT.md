# EchoRoom — Phase 15 RBAC & Tenant Isolation Report

- Implemented roles: `LEARNER`, `TEACHER`, `ADMIN`.
- Self-registration strictly rejects `role: "ADMIN"` (`400 Bad Request`).
- Server derives identity exclusively from validated `HttpOnly` session cookie (`req.authUser`).
- Middleware: `requireAuth`, `requireRole(...)`, and `isTeacherAssignedToStudent(teacherId, studentId)`.
- **Verified in `tests/auth-rbac.test.ts`:**
  - Unauthenticated teacher endpoint → `401`
  - `LEARNER` calling teacher endpoint → `403`
  - `TEACHER` calling **unassigned** student → `403`
  - `TEACHER` calling **assigned** student → `200`
  - `TEACHER` calling `/api/admin/status` → `403`
- **Remaining gap:** Existing legacy demo routes (`/api/progress`, `/api/session*`, `/api/clubs/:roomId/action`) remain open in demo mode until `DATABASE_URL` PostgreSQL repositories are switched on for multi-user hosting.
