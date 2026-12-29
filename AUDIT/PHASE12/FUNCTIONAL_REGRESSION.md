# EchoRoom — Phase 12 Functional Regression

| Capability | Status | Notes |
| --- | --- | --- |
| Gemini AI live responses (6 scenarios) | **PASS** | 6/6 verified (`gemini-3.5-flash-lite`, ~1.27s avg warm latency) |
| Agora RTC real channel join + `007...` tokens | **PASS** | Verified live in browser (`LIVE`, `30–68ms` RTT) |
| Two-client Agora signaling (join / leave / rejoin) | **PASS** | Verified across two isolated Chrome contexts (`0 → 1 → 0 → 1 remote`) |
| `DEMO_MODE=mock` fallback override | **PASS** | Verified via automated Vitest suite |
| Mic-denied tap-to-speak fallback | **PASS** | Verified across AI rooms, Pronunciation Lab, and Clubs |
| Live Fluency HUD & turn progress bar | **PASS** | Dynamic WPM, fillers, live pauses, confidence ring, Turn X/6 bar |
| Pronunciation Lab & Sound Profile | **PASS** | 12 targets, dropdown, fixed SVG arrows, honest estimate badge |
| Speaking Clubs + Teacher Cockpit SSE sync | **PASS** | Live nudge, Power Card, breakouts, and reunite across 2 tabs |
| Progress persistence & homework drills | **PASS** | Atomic JSON writes, XP/streak updates, confetti, 3 trend charts |
