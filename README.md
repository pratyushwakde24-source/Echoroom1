# EchoRoom — Real-Time AI Speaking Academy

![Mode](https://img.shields.io/badge/RTC-SIM%20%2F%20LIVE-2EC4B6)
![Fluency](https://img.shields.io/badge/Fluency%20Engine-100%25%20Local-FF6B6B)
![Tests](https://img.shields.io/badge/Tests-Vitest%20Green-8B7CF6)
![Stack](https://img.shields.io/badge/Stack-React%20%2B%20Vite%20%2B%20Express-1A2E4A)

Hundreds of millions of learners study English for 10+ years — then freeze when someone asks a simple question. The problem was never grammar. It is that nobody gave them a safe, live place to speak spontaneously with instant feedback and zero embarrassment. **EchoRoom** is a gym for your voice: live AI conversation rooms with a real-time fluency HUD, per-phoneme pronunciation coaching tailored for Vietnamese learners, social speaking clubs hosted by AI Coach Aria, and a real-time teacher cockpit that makes silent learners visible.

## Architecture

```mermaid
flowchart LR
  UI["React UI (Rooms, HUD, Lab, Clubs, Cockpit, Progress)"] --> RTC["IRTCClient Interface"]
  RTC --> SIM["SimRTCClient (Zero-key SIM mode · 40–120ms jitter)"]
  RTC --> AGORA["AgoraRTCClient (LIVE mode via /api/agora/token)"]
  UI --> VOICE["Web Speech API (STT/TTS + tap-to-speak chips)"]
  UI --> FLUENCY["Local Fluency Engine (WPM, Fillers, Pauses, Confidence)"]
  UI --> API["Express Server (server.ts)"]
  API --> AI["Tutor Brain (Scripted Trees ⇄ Optional Gemini API)"]
  API --> SSE["SSE Realtime Hub (Clubs ⇄ Teacher Cockpit)"]
  API --> STORE["Persistent JSON Store (data/echoroom.db.json)"]
```

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS v4, Framer Motion |
| Charts & Audio | Recharts, Custom Canvas Waveform, Web Speech API |
| Real-Time | `IRTCClient` (`SimRTCClient` / `AgoraRTCClient`), Server-Sent Events (SSE) |
| AI Upgrade | `@google/genai` (`gemini-helium` via Interactions API) + deterministic branching trees |
| Persistence | Server-authoritative atomic JSON store seeded with Minh, 6 scenarios, 3 sessions, 3 clubs |
| Testing | Vitest |
| Typography | Plus Jakarta Sans (UI) + JetBrains Mono (metrics/telemetry) |

## Quickstart

```bash
npm install
npm test
npm run build
npm run dev
```

Open `http://localhost:3000`. All API keys in `.env.example` are **completely optional** — copy `.env.example` to `.env` to customize:

### Environment Variables & Mock / Live Modes

| Variable | Default | Scope | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | Server | `development` uses Vite middleware; `production` serves `dist/` |
| `PORT` | `3000` | Server | Express HTTP server port |
| `DEMO_MODE` | `auto` | Server | `auto` detects configured keys safely; `mock` forces scripted AI + SIM RTC |
| `GEMINI_API_KEY` | *(empty)* | **Server-only secret** | Upgrades AI tutor (`src/server/ai.ts`); falls back to scripted branching trees when empty |
| `GEMINI_MODEL` | `gemini-helium` | Server | Optional Gemini model override |
| `AGORA_APP_ID` | *(empty)* | Server | Optional Agora App ID for token endpoint config |
| `AGORA_APP_CERTIFICATE` | *(empty)* | **Server-only secret** | Used server-side only to sign tokens; never exposed to the browser |
| `APP_URL` | *(empty)* | Optional | Hosted application URL |

- **Running with no API keys:** Leave `GEMINI_API_KEY`, `AGORA_APP_ID`, and `AGORA_APP_CERTIFICATE` blank. EchoRoom automatically boots in deterministic **SIMULATION** mode (`DEMO_MODE=auto` or `mock`).
- **Configuring Gemini:** Paste your key into `GEMINI_API_KEY=` in `.env` and restart the server. `DEMO_MODE=auto` automatically switches `aiMode` from `scripted` to `gemini`.
- **Configuring Agora:** Paste `AGORA_APP_ID=` and `AGORA_APP_CERTIFICATE=` in `.env`. Keep `AGORA_APP_CERTIFICATE` strictly server-side. *(Note: `agora-rtc-sdk-ng` and `agora-token` are not yet bundled in this repo, so rooms honestly remain in `SIM` mode until the real SDK is attached.)*
- **Persistence:** EchoRoom stores data locally in `data/echoroom.db.json` (no `DATABASE_URL` required).

## 3-Minute Demo Script

1. **Landing (`/`)**: Admire the warm cream hero, live breathing waveform orb, proof band, and 3-feature bento grid.
2. **AI 1-on-1 Room (`/practice/job-interview`)**: Click **Start Job Interview**. Speak with your mic **or** tap the quick-reply chips (works even when microphone permission is denied). Watch the **Live Fluency HUD** update WPM, filler flashes (try the chip containing `"Um"` or `"I am agree"`), pauses, confidence waveform, and circular score ring.
3. **Report Card**: Click **End Session** to inspect your Recharts WPM timeline, score deltas vs. Minh's prior session, TTS clip highlight, gentle correction card, and 3 newly generated homework drills.
4. **Pronunciation Lab (`/lab`)**: Click **Listen slowly**, then test **Simulate common error** vs. **Simulate native-clear reading** to inspect per-phoneme bars, SVG mouth diagrams, minimal pairs (`think/sink`, `ship/sheep`), and your persistent Sound Profile radar chart.
5. **Social Speaking Club (`/clubs/tech-ai`)**: Watch Coach Aria drop a flying **Vocabulary Power Card**, trigger a **Lightning Round**, and speak or tap replies to hear simulated club members respond.
6. **Teacher Cockpit (`/cockpit/tech-ai`)**: Open alongside the club room in a **second tab**. Click **Nudge Tomas** to send a private hint banner live via SSE, inspect the 15-second class fluency heatmap, execute an **AI Co-pilot** suggestion, and click **Pair into breakouts** → **Reunite circle**.
7. **Progress & Gamification (`/progress`)**: Review Minh's 6-day streak flame, CEFR B1→B2 progress bar, trend charts, badge shelf, and click **Mark complete** on a homework drill for a confetti burst and streak increment.

## Engineering Notes

- **Local-First Fluency Math**: WPM, filler detection (English + Vietnamese transfer fillers `"à"`, `"ừm"`, `"kiểu"`), pause timing (>1.5s), and CEFR estimation run locally with zero LLM latency so feedback updates immediately while speaking.
- **RTC Abstraction**: UI rooms consume only `IRTCClient` (`join`, `leave`, `onVolumeIndicator`, `onMessage`, `sendMessage`, `getLatencyMs`), letting SIM and LIVE modes swap without touching component code.
- **Demo Reliability**: Every speaking mode provides first-class **tap-to-speak chips** so the entire academy works with microphone permissions denied.
- **Accessibility**: Keyboard-navigable controls, `aria-live="polite"` transcript streams, captions always visible, WCAG AA contrast across light & dark themes, and full `prefers-reduced-motion` support.
