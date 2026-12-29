# EchoRoom — Phase 15 Agora Authorization Report

- `/api/agora/token` continues using official server-side `RtcTokenBuilder.buildTokenWithUid` (`3600s` TTL, `PUBLISHER`/`SUBSCRIBER` scoping, zero certificate exposure).
- Two-client live signaling verified in earlier phases (`0 → 1 → 0 → 1 remote`).
- **Remaining hardening before multi-user launch:** Enforce `requireAuth` + `club_memberships` lookup on `/api/agora/token` once PostgreSQL club membership records are live (intentionally kept open while single-learner demo mode is active).
