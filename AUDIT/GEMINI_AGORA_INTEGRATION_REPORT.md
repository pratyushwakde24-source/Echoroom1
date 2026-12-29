# EchoRoom — Gemini AI & Real Agora RTC Integration Report

**Date:** 2026-12-29  
**Workspace:** `C:\Users\DELL\echoroom`  
**Security note:** No credential values, API keys, certificates, or raw tokens are printed or stored in this report.

---

## 1. Environment Verification
| Variable | Status | Loaded By | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | `server.ts` | Vite middleware in dev |
| `PORT` | `3000` | `server.ts` | Express listener |
| `DEMO_MODE` | `auto` | `server.ts`, `src/server/ai.ts` | `mock` forces deterministic SIM/scripted even with keys |
| `GEMINI_API_KEY` | `[SET]` (53 chars) | `src/server/ai.ts` only | Never exposed to frontend |
| `GEMINI_MODEL` | `gemini-helium` | `src/server/ai.ts` | Auto-routed to `gemini-3.5-flash-lite` for real-time voice turns |
| `AGORA_APP_ID` | `[SET]` (32 chars) | `server.ts` → `/api/config` & `/api/agora/token` | Public App ID |
| `AGORA_APP_CERTIFICATE` | `[SET]` (32 chars) | `server.ts` only | Never exposed to frontend or API responses |
| `.env` Git exclusion | **PASS** | `.gitignore:8:.env` | Confirmed via `git check-ignore -v .env` |

## 2. Gemini AI Integration (`@google/genai` v2.32.0)
- **Model discovery & latency benchmarking (real API key):**
  - `gemini-2.5-flash` / `gemini-2.5-flash-lite`: `404` (deprecated for new users).
  - `gemini-helium`: succeeded (`"OK"`), but JSON tutor turns took **79s** (default thinking) / **25.7s** (`thinkingBudget: 0`) — too slow for live speaking.
  - **`gemini-3.5-flash-lite`**: succeeded in **1.4s** with rich contextual JSON!
- **Implementation (`src/server/ai.ts`):**
  - Uses official `ai.models.generateContent` with `responseMimeType: 'application/json'` and native **`responseJsonSchema`** to prevent malformed JSON responses.
  - Automatically prefers `gemini-3.5-flash-lite` for live real-time turns when `GEMINI_MODEL` is set to the slower `gemini-helium`.
  - Preserves retry-once logic on `429`/5xx/timeouts (12s timeout) and clean fallback to scripted 6-scenario branching trees (`src/lib/ai/tutor.ts`).
  - Added `generateSessionFeedback()` integrated into `POST /api/session/:id/end` for personalized session summaries & 3 homework drills.
  - **Live multi-turn test verified (`POST /api/tutor/turn`):**
    - Turn 1 (`3,224ms`, `source=gemini`): contextual response acknowledging Flutter + 400 active users + follow-up + 2 hint chips + 3 quick replies.
    - Turn 2 (`2,417ms`, `source=gemini`): contextual follow-up acknowledging exam-week Firebase traffic surge.
  - Audio is NOT unnecessarily sent to Gemini; only recognized transcript text is sent.

## 3. Real Agora RTC Integration (`agora-rtc-sdk-ng` + `agora-token`)
- **Packages installed:** `agora-rtc-sdk-ng` (browser WebRTC, dynamically code-split into `dist/assets/AgoraRTC_N-production-*.js`) and `agora-token` (server-side token builder).
- **Server-side token generation (`server.ts`):**
  - Replaced the placeholder HMAC signature with official **`RtcTokenBuilder.buildTokenWithUid`** (`RtcRole.PUBLISHER` / `SUBSCRIBER`, `3600s` TTL).
  - Confirmed `GET /api/agora/token` returns `mode: "LIVE"`, `placeholder: false`, real `007...` token (length `179`), and **never** includes `AGORA_APP_CERTIFICATE`.
- **Client implementation (`src/lib/rtc/agora-engine.ts`):**
  - Dynamically imports `agora-rtc-sdk-ng` only in browser environments (SSR/Node tests safe).
  - Joins real Agora channel, enables audio volume indicators, subscribes/plays remote participant audio, publishes mic track with graceful permission-denial handling, handles reconnection state, and cleans up tracks/listeners on `leave()`.
  - **Honesty contract:** Starts in `SIM` mode; switches to **`LIVE`** **only after** `client.join()` actually succeeds. Falls back cleanly to `SimRTCClient` on failure.

## 4. Honest UI Mode Indicators
- **Global header (`src/components/AppShell.tsx`):** Shows both **`GEMINI` / `SCRIPTED`** and **`LIVE` / `SIM · READY` / `SIM`**.
- **AI Speaking Room (`src/pages/PracticeRoomPage.tsx`):** Verified **`GEMINI`** + **`LIVE`** + live Agora RTT (`30–32ms`).
- **Speaking Club (`src/pages/ClubRoomPage.tsx`):** Verified **`LIVE`** + **`SSE connected`** + **`0 remote`** (explicitly distinguishing real Agora participants from simulated AI club members).
- **Zero browser bundle leaks:** `Select-String dist\assets\*.js "GEMINI_API_KEY|AGORA_APP_CERTIFICATE"` returned **`0` matches**.

## 5. Automated Tests & Build
- `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
- `npm test` (`vitest run`): **PASS** (17/17 tests passing)
  - Includes new tests for `DEMO_MODE=mock` override, real Agora `007` token generation in `DEMO_MODE=auto`, mocked Gemini structured success, `429` retry, malformed JSON fallback, and honest `AgoraRTCClient` Node fallback.
- `npm run build`: **PASS** (`dist/server.mjs` + code-split Agora RTC chunk).

## 6. Browser Verification Summary
- Verified live `/practice/job-interview`: header displayed **`GEMINI`** and **`LIVE`**, Agora WebRTC joined (`30–32ms` RTT), tap-to-speak turn triggered live Fluency HUD update (`120 WPM`, `100/100 C2`, `max 3.5s`).
- Verified live `/clubs/tech-ai`: header displayed **`GEMINI`** and **`LIVE`**, real Agora channel joined (`68ms`, `SSE connected`, `0 remote`).
- No unresolved console errors.

## 7. Remaining Limitations & Multi-User Demo Steps
- **Multi-user audio not tested with a second human device:** Only one browser instance was available (`0 remote`).
- **How to run a real 2-person Agora voice demo:**
  1. Keep `npm run dev` running on `http://localhost:3000`.
  2. Expose locally (e.g., HTTPS tunnel or LAN HTTPS) because browsers require HTTPS for microphone access on non-`localhost` origins.
  3. Open `/clubs/tech-ai` on two devices/browsers, allow microphone permission on both, and click the microphone button — both will join channel `echoroom-club-tech-ai` with real server-signed `007...` Agora tokens and the counter will update to **`1 remote`**.
- **Single-learner JSON store & no auth:** Still intentional for hackathon demo scope (`data/echoroom.db.json`).
