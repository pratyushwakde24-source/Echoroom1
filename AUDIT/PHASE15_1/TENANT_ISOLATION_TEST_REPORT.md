# EchoRoom — Phase 15.1 Tenant Isolation Test Report

New automated suite: [`tests/tenant-isolation.test.ts`](file:///c:/Users/DELL/echoroom/tests/tenant-isolation.test.ts) (**PASS — 2/2 tests**):
- Unauthenticated `/api/progress`, `/api/session`, `/api/agora/token` → **`401`**.
- Forged/invalid session cookie → **`401`**.
- User A registers, logs in, creates session, ends session, reads own progress (`200`).
- User B attempts to post utterance into User A's session → **`403`**.
- User B attempts to end User A's session → **`403`**.
- User B's `/api/progress` strictly excludes User A's session.
- SQL injection strings in login email and Agora channel rejected cleanly (`400`/`401`).
