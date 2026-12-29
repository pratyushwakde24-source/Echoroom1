# EchoRoom — Phase 13 Performance Report

## Measured Bundle Improvement (Route-Level Code Splitting)
Added `React.lazy()` + `<Suspense fallback={<RouteFallback />}>` across all 8 routes in `src/App.tsx`:

| Metric | Before (Phase 12) | After (Phase 13) | Change |
| --- | --- | --- | --- |
| Initial JS chunk (`index-*.js`) | `1,307.03 kB` (`377.27 kB` gzip) | **`631.35 kB` (`198.35 kB` gzip)** | **`-51.7%` raw / `-47.4%` gzip** |
| `LandingPage` chunk | bundled | `16.61 kB` (`4.38 kB` gzip) | lazy |
| `PracticePickerPage` chunk | bundled | `6.03 kB` (`2.18 kB` gzip) | lazy |
| `ClubsLobbyPage` chunk | bundled | `5.56 kB` (`1.71 kB` gzip) | lazy |
| `TeacherCockpitPage` chunk | bundled | `15.01 kB` (`4.02 kB` gzip) | lazy |
| `ClubRoomPage` chunk | bundled | `18.40 kB` (`5.53 kB` gzip) | lazy |
| `ProgressPage` chunk | bundled | `57.09 kB` (`15.61 kB` gzip) | lazy |
| `PracticeRoomPage` chunk | bundled | `63.30 kB` (`17.32 kB` gzip) | lazy |
| `PronunciationLabPage` chunk | bundled | `68.71 kB` (`18.29 kB` gzip) | lazy |
| `CategoricalChart` (Recharts) | bundled | `382.80 kB` (`110.82 kB` gzip) | lazy |
| `AgoraRTC_N-production` | lazy | `1,584.30 kB` (`435.83 kB` gzip) | lazy |
| Vite build time | `668ms` | `720ms` | clean |
| Server bundle (`dist/server.mjs`) | `143.9 kB` | `145.5 kB` (`9ms`) | `+1.6 kB` (health/rate-limit/headers) |

## Runtime Performance
- Live Gemini AI warm turn latency (`gemini-3.5-flash-lite`): **`~1.27s`** average.
- Real Agora RTC signaling latency: **`30–68ms`** RTT.
- All SSE streams, timers, `AudioContext`, speech synthesis, and Agora tracks clean up on component unmount.
