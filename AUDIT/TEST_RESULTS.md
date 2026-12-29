# EchoRoom — Automated & Browser Test Results

**Date:** 2026-12-29

---

## 1. TypeScript Validation
- Command: `npm run lint` (`tsc --noEmit`)
- Result: **PASS** (Exit code `0`, 0 errors)

## 2. Automated Test Suite (Vitest)
- Command: `npm test` (`vitest run`)
- Framework: `Vitest v5.1.2`
- Result: **PASS** — 1 test file, **15/15 tests passed** in `1.38s`

### Tests Executed
1. Computes accurate average and rolling WPM
2. Detects English and Vietnamese transfer fillers (`um`, `à`, `kiểu`, `you know`)
3. Flags pauses exceeding 1.5s threshold
4. Maps clean vs filler-heavy transcripts into accurate CEFR bands
5. Reaches wrap-up within 8 turns for all 6 scenarios and validates Zod schema
6. Triggers graceful silence fallback when silence exceeds 12s
7. Awards ≥ 95 for exact matching pronunciation reading
8. Flags known Vietnamese-speaker substitution patterns (`think`→`sink`, `test`→`tes`)
9. `SimRTCClient` emits join/leave/volume events and keeps latency within 40–120ms
10. Seeds Minh, 6 scenarios, 3 past sessions, 2 pronunciation attempts, and 3 drills
11. Serves live session lifecycle and API endpoints cleanly
12. Validates invalid payloads (400), handles 404s, clubs lifecycle (power card / breakout / reunite / nudge), homework completion, and SSE headers (`text/event-stream` + `event: connected`)
13. Does not double-count an already-counted pause
14. Classifies utterance sentiment (`HESITANT` / `CONFIDENT`) and vocabulary uniqueness ratio
15. Keeps `AgoraRTCClient` honestly in `SIM` mode when Web SDK is absent

## 3. Production Build
- Command: `npm run build` (`vite build && esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=dist/server.mjs`)
- Result: **PASS** (Exit code `0`, Vite `1.11s`, esbuild `17ms`, 0 Vite config warnings)
- Output: `dist/index.html` (`1.76 kB`), `dist/assets/index-*.css` (`50.04 kB`), `dist/assets/index-*.js` (`1,004.22 kB`), `dist/server.mjs` (`135.1 kB`)

## 4. Browser E2E Verification (Chrome DevTools MCP)
- Landing (`/`) loaded cleanly with persistent `● SIMULATION` badge.
- Practice picker (`/practice`) loaded all 6 scenarios.
- Job Interview room (`/practice/job-interview`): clicked tap-to-speak chip (`Um, I actually worked on...`) → HUD updated live to `129 WPM`, `2 fillers (um, actually)`, `ESTIMATED`, `85 / 100 C1`, followed by second turn and **End Session**.
- Report card rendered with score `65 B1`, Recharts WPM timeline, `1,330 XP`, best moment, gentle fix, and 3 new homework drills.
- Pronunciation Lab (`/lab`): clicked **Simulate common error** → `70 / 100` (`TRANSCRIPT-DERIVED ESTIMATE`), `think 59%`, `test 51%`, fixed SVG mouth diagrams, `1,365 XP`.
- Speaking Club (`/clubs/tech-ai`) + Teacher Cockpit (`/cockpit/tech-ai`) in **two simultaneous tabs**:
  - Both displayed `SSE connected`.
  - Clicked **Nudge Tomas**, **Drop Power Card**, and **Pair into breakouts** in Cockpit → Tab 1 updated **live without refresh** (whisper banner, `"game-changer"` Power Card toast, Breakout Room A/B split).
  - Clicked **Reunite circle** in Cockpit.
- Progress (`/progress`): verified `7 day streak`, `249 speaking mins`, `1,440 XP`, `1 / 6 completed` after clicking **Mark complete**, all 3 Recharts trend charts, badge shelf, and session clip reel.
- Console errors after favicon fix: **0 errors**.
