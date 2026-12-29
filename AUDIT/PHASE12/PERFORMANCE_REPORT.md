# EchoRoom — Phase 12 Performance & Build Report

- **TypeScript (`tsc --noEmit`):** **0 errors**
- **Vitest (`vitest run`):** **17/17 passed** in `1.06s`
- **Vite Production Build:** **668ms**
  - `dist/index.html`: `1.76 kB` (`gzip: 0.81 kB`)
  - `dist/assets/index-*.css`: `53.09 kB` (`gzip: 9.29 kB`)
  - `dist/assets/index-*.js`: `1,307.03 kB` (`gzip: 377.27 kB`)
  - `dist/assets/AgoraRTC_N-production-*.js`: `1,584.30 kB` (`gzip: 435.83 kB`, lazy-loaded dynamic chunk)
- **Server Bundle (`esbuild`):** `dist/server.mjs` (`143.9 kB`, built in `8ms`)
- **Secret Leak Check (`dist\assets\*.js`):** **`0` matches** for `GEMINI_API_KEY` or `AGORA_APP_CERTIFICATE`
- **Live API Latency:** Gemini warm turns average **`~1.27s`**; Agora RTC signaling **`30–68ms`** RTT.
