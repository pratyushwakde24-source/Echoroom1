# EchoRoom — Initial Codebase Audit (Phase 1)

**Date:** 2026-12-29  
**Repository:** `https://github.com/pratyushwakde24-source/Echoroom`  
**Local workspace:** `C:\Users\DELL\echoroom`

---

## 1. Actual Framework & Architecture

This is **not** a Next.js application. It is a clean single-repo full-stack TypeScript app:

| Layer | Actual Implementation |
| --- | --- |
| Frontend framework | **React 19.0.1** + **Vite 8.3.0** + **TypeScript 7.0.2** |
| Styling | **Tailwind CSS v4.3.3** (`@tailwindcss/vite`), Plus Jakarta Sans + JetBrains Mono |
| Routing | Custom lightweight History API router (`src/lib/router.tsx`) |
| Motion & Charts | **Framer Motion 15.0.3**, **Recharts 3.11.3**, custom Canvas waveform |
| Backend server | **Express 4.21.2** (`server.ts`, bundled via `esbuild` to `dist/server.mjs`) |
| Persistence | Local JSON file store (`data/echoroom.db.json`) via `src/server/store.ts` |
| Auth | None (single seeded demo learner: `Minh`, B1 → B2) |
| Real-time transport | **Server-Sent Events (SSE)** hub (`src/server/realtime.ts`) for club ↔ teacher cockpit sync |
| RTC abstraction | `IRTCClient` interface with `SimRTCClient` (`sim-engine.ts`) and `AgoraRTCClient` (`agora-engine.ts`) |
| Voice | Browser Web Speech API wrappers (`src/lib/voice/stt.ts`, `src/lib/voice/tts.ts`) + tap-to-speak chips |
| AI integration | Optional `@google/genai` (`gemini-helium` via `interactions.create`) + deterministic 6-scenario branching trees (`src/lib/ai/tutor.ts`) |
| Fluency engine | 100% local pure TS modules (`wpm.ts`, `fillers.ts`, `pauses.ts`, `confidence.ts`, `scorer.ts`) |
| Pronunciation | Local transcript-comparison heuristic scorer (`src/lib/pronunciation/scorer.ts`) with 12 targets |
| Tests | **Vitest 5.1.2** (`tests/echoroom.test.ts`) |

### Frontend Entry Points & Routes
- `index.html` → `src/main.tsx` → `src/App.tsx`
- Routes:
  - `/` — `LandingPage`
  - `/practice` — `PracticePickerPage`
  - `/practice/:scenarioId` — `PracticeRoomPage` (with post-session report card view)
  - `/lab` — `PronunciationLabPage`
  - `/clubs` — `ClubsLobbyPage`
  - `/clubs/:roomId` — `ClubRoomPage`
  - `/cockpit/:roomId` — `TeacherCockpitPage`
  - `/progress` — `ProgressPage`

### Fixtures
- `fixtures/scenarios.json` — 6 scenarios (Job Interview, Coffee Shop, Airport Check-in, IELTS Speaking, Small Talk at a Party, Salary Negotiation)
- `fixtures/pronunciation-targets.json` — 12 pronunciation drills
- `fixtures/club-scripts.json` — 3 speaking clubs (`tech-ai`, `travel-stories`, `debate-night`)
- `fixtures/homework-templates.json` — 4 drill templates
- `fixtures/transcripts.fixture.json` — 4 test transcripts (`clean`, `fillerHeavy`, `pauseHeavy`, `fastC2`)

---

## 2. Status Against EchoRoom Specification

### Implemented Features
- All 6 core experiences exist and are wired end-to-end against Express APIs.
- Local fluency calculation engine (WPM, English + Vietnamese transfer fillers, pauses, confidence, CEFR mapping).
- Deterministic 6-scenario branching tutor with Zod validation and silence fallback.
- Tap-to-speak fallback chips in AI speaking rooms, pronunciation lab, and speaking clubs.
- Server-Sent Events hub syncing speaking club actions with the teacher cockpit across tabs.
- Persistent JSON store seeded with Minh, 6 scenarios, 3 past sessions, 2 pronunciation attempts, 3 clubs, and 3 homework drills.
- Light & dark theme toggle with `prefers-reduced-motion` support.
- Custom SVG mouth articulation diagrams and Recharts visualizations.

### Partially Implemented / Misleading Features
1. **Agora RTC integration (`src/lib/rtc/agora-engine.ts`):** Reports `readonly mode = 'LIVE'` even though it never imports/attaches an Agora SDK and silently delegates every call to `SimRTCClient`. Also `/api/agora/token` signs an HMAC-SHA256 placeholder instead of a real Agora RTC token (`agora-token`).
2. **Pronunciation acoustic scoring (`src/lib/pronunciation/scorer.ts`):** Uses transcript-to-target text comparison + deterministic substitution heuristics + seeded jitter. It is **not** acoustic phoneme recognition and must be labeled transparently as transcript-derived / simulated.
3. **Tap-to-speak WPM estimation (`PracticeRoomPage.tsx`):** Computes `estimatedTurnSec = Math.max(3, Math.round(words / 2.1))`, which makes every tap-to-speak chip average ~126 WPM. Metrics derived from tap-to-speak should be labeled as estimated.
4. **Live pause detection (`PracticeRoomPage.tsx`):** `pauses.ts` exists and is tested, but `PracticeRoomPage` only updates pauses on turn submission rather than tracking live silence pauses cleanly.
5. **Club quick replies (`ClubRoomPage.tsx`):** Uses a hardcoded `CLUB_QUICK_REPLIES` array tailored to Tech & AI for all 3 clubs.
6. **Progress homework count (`ProgressPage.tsx`):** Renders `homeworkDrills.slice(0, 3)` while displaying the total completed count across all stored drills.
7. **Missing speaking-time chart (`ProgressPage.tsx`):** Has Fluency trend and Filler trend charts, but no dedicated Speaking-Time (minutes) chart per session.

### Missing Features / Small Gaps
- Persistent **SIMULATION / LIVE** status indicator visible on the landing page header (currently hidden on `/`).
- Explicit SSE connection status indicator in `ClubRoomPage` and `TeacherCockpitPage`.
- Topic-specific quick replies for all 3 speaking clubs and a quiet-member callout trigger for Coach Aria.
- Leave-room navigation/confirmation polish and session end confirmation in `PracticeRoomPage`.
- Clear seed/demo data badge on Progress page.
- Input validation (Zod) on key Express POST endpoints (`/api/session/:id/utterance`, `/api/clubs/:roomId/action`).
- Truly atomic JSON file writes (write temp file → rename) in `src/server/store.ts`.

### Bugs Found During Static Inspection
1. **`src/components/MouthDiagram.tsx`:** `final_stop` references `markerEnd="url(#arrow)"`, but no `<defs><marker id="arrow">` is defined in the SVG.
2. **`src/pages/PracticeRoomPage.tsx`:** React StrictMode double-effect could create two sessions on mount if unguarded.
3. **`src/lib/rtc/agora-engine.ts`:** Misreports `mode = 'LIVE'` while actually delegating to `SimRTCClient`.
4. **`src/pages/ClubRoomPage.tsx`:** Uses `Math.random()` for displayed latency instead of the RTC client.

---

## 3. Security Concerns
- No secrets committed; `.env.example` contains empty placeholders.
- No `dangerouslySetInnerHTML`, `eval`, or shell execution in runtime code.
- **Improvement needed:** Express POST handlers lack schema validation (Zod) and rate-limiting/payload sanity caps beyond `express.json({ limit: '2mb' })`.
- **Improvement needed:** `/api/agora/token` should clearly disclose placeholder HMAC status and never expose `AGORA_APP_CERTIFICATE`. (It currently does not expose the certificate, which is good.)

---

## 4. Prioritized Remediation Plan
1. **Build & runtime validation:** Install deps via `npm install`, run `npm run lint`, `npm test`, and `npm run build`.
2. **Honesty & RTC architecture:** Fix `AgoraRTCClient` / `server.ts` `/api/config` & `/api/agora/token` so `LIVE` is never falsely claimed when running simulated RTC; expose persistent `SIM` / `LIVE` badge in `AppShell` across all routes (including `/`).
3. **Bug fixes & core experience completion:**
   - Fix SVG `<marker id="arrow">` in `MouthDiagram.tsx`.
   - Guard session creation and improve live pause tracking in `PracticeRoomPage.tsx`.
   - Add explicit `Estimated` / `Transcript-derived` labels in `FluencyHUD` and `PronunciationLabPage`.
   - Add sentence jump selector and clearer minimal-pair audio controls in `PronunciationLabPage`.
   - Tailor club quick replies per club topic, add SSE connection status badges, quiet-member callout control, and atomic JSON writes + Zod validation on server routes.
   - Add speaking-time chart, show-all homework toggle, and demo-data disclosure in `ProgressPage`.
4. **UI/UX & responsive polish:** Ensure no overflow, clipped text, dead buttons, or dark/light contrast issues across 1920×1080, 1440×900, 1280×800, 1024×768, 390×844, and 360×800.
5. **Testing & E2E verification:** Expand `tests/echoroom.test.ts`, re-run full test suite + build, execute the full 20-step browser demo journey across two tabs, and capture all 10 required screenshots.
