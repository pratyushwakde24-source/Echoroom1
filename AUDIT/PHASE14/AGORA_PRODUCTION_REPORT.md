# EchoRoom — Phase 14 Agora Production Report

- **SDKs:** `agora-rtc-sdk-ng` (lazy-loaded client chunk `AgoraRTC_N-production-*.js`) + `agora-token` (server-side `RtcTokenBuilder.buildTokenWithUid`).
- **Token endpoint (`GET /api/agora/token`):** Verified against production bundle (`NODE_ENV=production node dist/server.mjs`): returned `mode: "LIVE"`, `placeholder: false`, valid `007...` token, `3600s` TTL, `hasCert: false` (never exposes `AGORA_APP_CERTIFICATE`).
- **Mode honesty:** UI displays `LIVE` strictly after `client.join()` succeeds; simulated AI club personas carry explicit `AI PERSONA` badges.
- **Verified two-client lifecycle:** Two isolated Chrome contexts verified real Agora join (`1 remote`), leave (`0 remote`), and rejoin (`1 remote`) with zero duplicates.
- **Preserved limitation:** Physical **two-device microphone-to-microphone human audio exchange** has NOT yet been verified on separate hardware/HTTPS origins.
