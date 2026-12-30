# Phase 17.1 — Performance Report

## Production Build Metrics (`vite build` + `esbuild`)
- Client build time: **693ms** (`2738 modules transformed`)
- Server bundle time: **11ms** (`dist/server.mjs` `177.6kb`)
- Initial CSS: `57.25 kB` (`10.37 kB` gzip)
- Initial JS: `633.05 kB` (`198.84 kB` gzip)
- Route-level lazy chunks:
  - `LandingPage`: `18.91 kB` (`4.78 kB` gzip)
  - `PracticePickerPage`: `6.12 kB` (`2.24 kB` gzip)
  - `PracticeRoomPage`: `64.15 kB` (`17.54 kB` gzip)
  - `PronunciationLabPage`: `68.69 kB` (`18.39 kB` gzip)
  - `ClubsLobbyPage`: `5.69 kB` (`1.77 kB` gzip)
  - `ClubRoomPage`: `18.44 kB` (`5.58 kB` gzip)
  - `TeacherCockpitPage`: `17.47 kB` (`4.31 kB` gzip)
  - `ProgressPage`: `63.95 kB` (`17.01 kB` gzip)
  - `AuthPage`: `20.13 kB` (`4.76 kB` gzip)
  - `AgoraRTC_N-production` (lazy): `1,584.30 kB` (`435.83 kB` gzip)
