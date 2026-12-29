# EchoRoom — Phase 15.1 Agora Authorization Validation

- Strict mode requires valid authenticated session (`401` if missing).
- Enforced server-side channel allowlist (`VALID_AGORA_CHANNEL_RE`): rejects arbitrary/injected channel names (`400`).
- Server generates and controls numeric UID (ignores arbitrary client-supplied UIDs).
- Role scoped strictly to `observer` (`SUBSCRIBER`) or `speaker` (`PUBLISHER`), `3600s` TTL.
- Real `007...` token generation verified; zero certificate leakage.
- Two-client isolated Chrome context signaling (`0 → 1 → 0 → 1 remote`) verified in Phase 12/13.
- **Physical two-device mic-to-mic human audio:** **NOT VERIFIED** (single host machine).
