# EchoRoom — Agora Live Validation

- Official `agora-rtc-sdk-ng` + `agora-token` (`RtcTokenBuilder.buildTokenWithUid`, `3600s` TTL).
- Authenticated + allowlisted channels (`VALID_AGORA_CHANNEL_RE`) + server-controlled numeric UIDs when `REQUIRE_AUTH=true` / `DATABASE_URL` is set.
- Verified locally: 2-client isolated Chrome context signaling (`0 → 1 → 0 → 1 remote`).
- Physical 2-device human mic-to-mic audio: unverified (test over Render HTTPS after deploy).
