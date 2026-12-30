# EchoRoom — Phase 17 Performance Report

- **Vite production build:** **`594ms`** | **Server bundle (`esbuild`):** **`12ms`** (`177.6 kB`)
- **Route-level code splitting preserved:**
  - Initial chunk `index-*.js`: `632.61 kB` (`198.68 kB` gzip)
  - `LandingPage`: `18.91 kB` (`4.78 kB` gzip)
  - `WaveformOrb`: `3.20 kB` (`1.45 kB` gzip)
  - `PracticeRoomPage`: `64.15 kB` (`17.52 kB` gzip)
  - `AgoraRTC_N-production`: lazy `1,584.30 kB` (`435.83 kB` gzip)
- **Zero new dependencies added.**
