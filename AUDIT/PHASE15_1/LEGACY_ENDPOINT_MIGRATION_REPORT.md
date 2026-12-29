# EchoRoom — Phase 15.1 Legacy Endpoint Migration Report

Migrated `/api/progress`, `/api/session`, `/api/session/:id/utterance`, `/api/session/:id/end`, `/api/homework/:id/complete`, and `/api/agora/token` to enforce strict authentication, server-derived user identity (`req.authUser.id`), and resource ownership whenever `REQUIRE_AUTH === 'true'` or `DATABASE_URL` is configured (`isStrictAuthMode()` in `server.ts`).
- Cross-user utterance/end/homework mutations return **`403 Forbidden`**.
- Unauthenticated requests return **`401 Unauthorized`**.
- Zero-key local demo mode (`REQUIRE_AUTH` unset & no `DATABASE_URL`) remains intact for hackathon demos.
