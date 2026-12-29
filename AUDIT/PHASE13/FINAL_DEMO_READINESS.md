# EchoRoom — Phase 13 Final Demo Readiness

**Status:** **DEMO-READY FOR HACKATHON JUDGING**  
**Server:** `npm run dev` (dev) or `npm run build && npm start` (prod) on `http://localhost:3000`

## Live vs Simulated Matrix
| Component | Current Live Mode | Zero-Key Fallback |
| --- | --- | --- |
| AI Tutor (6 scenarios) | **GEMINI** (`gemini-3.5-flash-lite`, ~1.27s avg) | **SCRIPTED** 6-scenario branching trees |
| Speaking Club Voice Rooms | **LIVE** Agora RTC (`007...` tokens, 2-client signaling verified) | **SIM** `SimRTCClient` (40–120ms jitter) |
| Teacher Cockpit ↔ Club Sync | **REAL** Server-Sent Events (SSE) across tabs | Same local Express SSE hub |
| Fluency HUD | **LOCAL CALC** (WPM, EN+VI fillers, live pauses, confidence) | Same (labeled `ESTIMATED` for tap chips) |
| Pronunciation Lab | **TRANSCRIPT-DERIVED ESTIMATE** (heuristics + mouth SVGs) | Same with sample buttons |
| Club Peer Personas | **SIMULATED** (`AI PERSONA` badge clearly shown) | Same |
| User Persistence | Local atomic JSON store (`data/echoroom.db.json`) | Seeded demo learner `Minh` |

## Pre-Demo 30-Second Checklist
1. Confirm `GET /api/health` returns `{"status":"ok","aiMode":"gemini","agoraConfigured":true}`.
2. Open `/clubs/tech-ai` in Tab 1 and `/cockpit/tech-ai` in Tab 2 side by side.
3. Confirm `● SSE connected` on both tabs.
4. Keep tap-to-speak chips handy in case conference Wi-Fi blocks microphone permissions.
5. Follow [HACKATHON_DEMO_SCRIPT.md](file:///c:/Users/DELL/echoroom/AUDIT/PHASE12/HACKATHON_DEMO_SCRIPT.md).
