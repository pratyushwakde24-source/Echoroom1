# EchoRoom — Phase 18.4 Release Report (Global Scrolling & Dashboard Loading Repair)

**Date:** 2026-12-30 (deployed `2026-12-29T19:09Z`)  
**Production URL:** https://echoroom-dzb4.onrender.com  
**GitHub Repository:** https://github.com/pratyushwakde24-source/Echoroom  
**Branch:** `main`  
**Render Service ID:** `srv-dcpm36sipgvc73b8l3lg` (Node Free Plan, $0/month)  
**Previous Production Commit:** `a0e5fc9`

## 1. Release Summary
- **Commit Hash:** `eac468b` (`eac468b8b378c803f920605d6a362bdc76bf6b6d`)
- **Commit Message:** `Fix global scrolling and dashboard loading states`
- **Files Changed (`8` files, `297 insertions(+)`, `48 deletions(-)`):**
  - `src/components/AppShell.tsx`
  - `src/context/AppContext.tsx`
  - `src/index.css`
  - `src/lib/router.tsx`
  - `src/pages/AuthPage.tsx`
  - `src/pages/ProgressPage.tsx`
  - `tests/phase18-2-scroll.test.ts` (new)
  - `tests/phase18-3-dashboard.test.ts` (new)
- **GitHub Push:** **PASS** (`a0e5fc9..eac468b main -> main`, `origin/main` in sync)
- **Render Deploy:** **PASS** — Auto-Deploy **Live** in `35.6s`
- **Infrastructure Preserved:** Existing Neon Free PostgreSQL (`DATABASE_URL`), `GEMINI_API_KEY`, `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`, auth/session settings, and `nexusresilience-db` completely untouched.

## 2. Quality Gates & Security — **PASS**
- `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
- `npm test` (`vitest run`): **PASS** — **6 files, 33/33 tests passed** (`1.24s`)
- `npm run build`: **PASS** (`vite` `611ms` + `esbuild` `11ms`)
- `npm audit --omit=dev`: **PASS** (`0 vulnerabilities`)
- Frontend bundle secret scan (`dist\assets\*.js`): **PASS** (`0` matches)
- Git diff secret scan: **PASS** (`0` matches)
- `.env` and `data/echoroom.db.json`: ignored by `.gitignore`, never staged or pushed.

## 3. Live Production Backend Verification — **PASS**
- `GET /api/health`: **HTTP 200** `{"status":"ok","uptimeSec":39,"aiMode":"gemini","agoraConfigured":true}`
- `GET /api/ready`: **HTTP 200** `deploymentTier: "production_db_ready"`
  - `store`: `ok: true`, `mode: "postgresql"`, `durable: true`, `latencyMs: 26`
  - `auth`: `ok: true`, `implemented: true`, `storageMode: "postgres"`, `emailConfigured: false`
  - `ai`: `ok: true`, `mode: "gemini"`
  - `rtc`: `ok: true`, `mode: "agora_token_ready"`
- Unauthenticated guards: `/api/progress`, `/api/agora/token`, `/api/auth/me` → **all HTTP 401**.
- Live SPA routes: **13/13 HTTP 200**.

## 4. Live Production Scrolling Verification — **PASS**
Verified via `chrome-devtools` MCP on `https://echoroom-dzb4.onrender.com/practice`:
- Computed overflow: `htmlOverflow: "clip / auto"`, **`bodyOverflow: "clip / visible"`** (nested scroll container eliminated).
- `1440×900`: `scrollH: 963`, `scrolledY: 63`, `cards: 6`, `lastVisible: true`, `overflowX: false`.
- `1366×768`: `scrollH: 963`, `scrolledY: 195`, `cards: 6`, `lastVisible: true`, `overflowX: false`.
- `360×800` @ 2x mobile: `scrollH: 2459`, `scrolledY: 1659`, `cards: 6`, `lastVisible: true`, `overflowX: false`.
- Mobile drawer scroll lock: `whileOpen: "hidden"`, `afterClose: ""` (cleanly restored), `scrolledY: 1659`, `overflowX: false`.

## 5. Live Dashboard Behavior
- **Signed-out (`/progress`):** **PASS** — Zero skeleton blocks (`hasSkeleton: 0`), displays polished **"Sign in to view your Dashboard"** card with links to Sign in, Create account, and Explore speaking rooms. Screenshot: `AUDIT/PHASE18_4/live_dashboard_signed_out.png`.
- **Authenticated (`/progress`):** **PASS (local verified, production write skipped to keep Neon clean)** — `apiMs: 3ms` locally with `hasGreeting: true`, `scrolledY: 8021`, `overflowX: false`. Full login → `/progress` flow wired with immediate `await refreshProgress()`.

## 6. Browser Console & Evidence
- Console: zero unexpected JavaScript runtime errors (only expected `401` on `/api/progress` / `/api/auth/me` while logged out).
- Evidence:
  - `AUDIT/PHASE18_4/live_dashboard_signed_out.png`
  - `AUDIT/PHASE18_2/screenshots/01_before_practice_desktop.png`
  - `AUDIT/PHASE18_2/screenshots/02_after_practice_desktop.png`

## 7. Known Limitations
- Physical two-device Agora mic-to-mic audio: **NOT VERIFIED**.
- Pronunciation Lab scoring: transcript-derived heuristic estimate (`TRANSCRIPT-DERIVED ESTIMATE`).
- Club AI peers: simulated personas (`AI PERSONA`).
- Email provider: unconfigured for the $0 hackathon demo.
- Render Free Web Service sleeps after ~15 minutes idle (~30–50s wake).
