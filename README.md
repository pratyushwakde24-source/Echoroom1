# EchoRoom — Real-Time AI Speaking Academy

![Live](https://img.shields.io/badge/Live-echoroom--dzb4.onrender.com-36C9A5)
![AI](https://img.shields.io/badge/AI-Google%20Gemini-8B7CF6)
![RTC](https://img.shields.io/badge/Voice-Agora%20RTC%20%2F%20SIM-FF6B61)
![Tests](https://img.shields.io/badge/Tests-45%2F45%20Passing-36C9A5)
![Stack](https://img.shields.io/badge/Stack-React%2019%20%2B%20TypeScript%20%2B%20PostgreSQL-182A43)

An AI-powered speaking academy combining real-time conversation practice, fluency intelligence, adaptive learning, pronunciation practice, and collaborative speaking experiences.

**Live Application:** [https://echoroom-dzb4.onrender.com](https://echoroom-dzb4.onrender.com)

---

## Core Features

- **AI Speaking Rooms (6 Scenarios):** Live conversation practice across *Job Interview*, *Coffee Shop*, *Airport Check-in*, *IELTS Speaking Part 2*, *Small Talk at a Party*, and *Salary Negotiation* powered by Google Gemini with deterministic branching fallbacks and zero-mic tap-to-speak chips.
- **Live Fluency Intelligence HUD:** Real-time local calculation of WPM (`100–150` target band), English + Vietnamese transfer filler detection, live silence/pause timers, confidence waveform, and turn-by-turn score deltas.
- **AI Speaking Intelligence & Adaptive Coach:**
  - Speech transcript analyzer (`src/lib/intelligence/analyzer.ts`) separating directly measured metrics from transcript-derived estimates.
  - Structured multi-session CEFR estimator (`src/lib/intelligence/cefr.ts`) with honest confidence levels and non-certification disclosure.
  - Adaptive exercise generator (`src/lib/intelligence/exercises.ts`) targeting recurring grammar fixes, excessive fillers, overly fast (`>150 WPM`) or slow (`<100 WPM`) pace, and weakest pronunciation families.
- **Pronunciation Lab:** 12 targeted sentences with IPA transcriptions, slow audio playback, minimal-pair ear trainer, SVG mouth-shape guides, and a responsive Sound Profile radar chart.
- **Social Speaking Clubs & Teacher Cockpit:** Interactive club rooms backed by Agora RTC (`LIVE` / `SIM`) + real-time Server-Sent Events (SSE) synced with a Teacher Cockpit featuring silent-learner alerts, Vocabulary Power Cards, Lightning Rounds, breakouts, and a live KPI strip.
- **Authentication & Multi-User Persistence:** Native `crypto.scrypt` password hashing, `HttpOnly` / `Secure` / `SameSite=Lax` sessions, CSRF origin checks, RBAC, and tenant-isolated PostgreSQL storage on Neon.

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite UI"] --> RTC["IRTCClient (Agora LIVE / SIM)"]
  UI --> VOICE["Web Speech API (STT / TTS + Tap Chips)"]
  UI --> INTEL["Local Fluency & AI Intelligence Engine"]
  UI --> API["Express Server (server.ts)"]
  API --> AI["Google Gemini (@google/genai) + Scripted Fallback"]
  API --> TOKEN["Server-Signed Agora RTC Tokens"]
  API --> DB["PostgreSQL (Neon) / Local Demo JSON"]
  API --> SSE["SSE Hub (Clubs <-> Teacher Cockpit)"]
```

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript 7, Tailwind CSS v4, Framer Motion, Recharts |
| Backend | Node.js, Express 4, Zod, Server-Sent Events (SSE) |
| Database | PostgreSQL (Neon Free in production) with versioned SQL migrations (`db/migrations/`) |
| AI Coach | Google Gemini (`@google/genai`, default `gemini-3.5-flash-lite`) + scripted fallback |
| Real-Time Voice | `agora-rtc-sdk-ng` + server-side `agora-token` builder |
| Auth & Security | Native `crypto.scrypt`, SHA-256 opaque sessions, `HttpOnly`/`Secure` cookies, CSRF checks |
| Testing | Vitest (`9` test files, `45/45` tests passing) |

## Local Setup

```bash
npm install
cp .env.example .env
npm test
npm run build
npm run dev
```

Open `http://localhost:3000`. Leave API keys blank to run safely in automatic mock/simulation mode (`DEMO_MODE=auto`).

### Environment Variables

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Server | `development` or `production` |
| `PORT` | Server | HTTP server port (default `3000`) |
| `DEMO_MODE` | Server | `auto` detects available keys; `mock` forces scripted AI + SIM RTC |
| `REQUIRE_AUTH` | Server | Enforces authenticated routes in production (`true` on Render) |
| `DATABASE_URL` | **Server-only secret** | PostgreSQL connection string (Neon in production; optional locally) |
| `GEMINI_API_KEY` | **Server-only secret** | Google Gemini API key (optional; falls back to scripted tutor) |
| `GEMINI_MODEL` | Server | Optional model override (default `gemini-3.5-flash-lite`) |
| `AGORA_APP_ID` | Server | Agora App ID for RTC channel joining |
| `AGORA_APP_CERTIFICATE` | **Server-only secret** | Server-side token signing certificate (never sent to browser) |
| `SESSION_SECRET` | **Server-only secret** | Session signing secret |
| `ALLOWED_ORIGIN` / `APP_BASE_URL` | Server | Public HTTPS origin for CORS/CSRF protection |
| `EMAIL_PROVIDER` / `EMAIL_API_KEY` | **Server-only secret** | Optional transactional email (unconfigured on the $0 demo) |

## Production Deployment

- **Hosting:** Render Free Web Service (`srv-dcpm36sipgvc73b8l3lg`, auto-deploys from `main`).
- **Database:** Neon Free PostgreSQL (`ap-southeast-1`, versioned migrations `001`–`003`).
- **Health Endpoints:** `GET /api/health` and `GET /api/ready`.

## Honest Limitations

- **Pronunciation Lab Scoring:** Uses transcript-derived heuristic alignment (`TRANSCRIPT-DERIVED ESTIMATE`), not raw acoustic phoneme alignment.
- **CEFR Estimates:** AI-estimated from recorded practice transcripts and timing — not an official CEFR certification.
- **Speaking Club AI Peers:** Clearly labeled `AI PERSONA` alongside real Agora channel participants.
- **Physical Two-Device Agora Audio:** Token generation, channel allowlist, and browser signaling are verified; physical two-device human-to-human microphone exchange remains unverified.
- **Email Delivery:** Transactional email provider is intentionally unconfigured for the $0/month hackathon demo.
- **Render Free Sleep:** Free web instances spin down after inactivity (~30–50s cold start).
