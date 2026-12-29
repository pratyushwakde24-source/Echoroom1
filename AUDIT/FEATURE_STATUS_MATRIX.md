# EchoRoom — Feature Status Matrix

Status legend: **PASS** (verified working), **PARTIAL** (implemented but incomplete/simulated), **FAIL** (not working), **NOT TESTED** (could not be verified).

| Area | Feature | Status | Notes / Honesty Label |
| --- | --- | --- | --- |
| **A. AI Speaking Rooms** | Scenario picker (6 scenarios & filter tabs) | **PASS** | All 6 scenarios load from `/api/scenarios` |
| | Job Interview / Coffee / Airport / IELTS / Party / Salary | **PASS** | All 6 verified via Zod + multi-turn test suite |
| | Conversation branching & follow-up questions | **PASS** | Keyword-scored nodes + wrap-up by turn 6–7 |
| | Vocabulary hint chips (with Vietnamese translations) | **PASS** | Verified in live Job Interview session |
| | Gentle correction cards | **PASS** | Fixed false-positive bug in `tutor.ts` |
| | End session & report card generation | **PASS** | Recharts timeline, deltas, best moment, 3 drills |
| | Tap-to-speak fallback (mic denied safe) | **PASS** | First-class chips verified in browser |
| **B. Live Fluency HUD** | Words per minute & target band (100–150) | **PASS** | Updates per turn; labeled `ESTIMATED` for tap chips |
| | Filler word detection (EN + VI transfer) | **PASS** | Detected `um, actually` live in browser |
| | Pause detection & longest pause | **PASS** | Live 1s ticker wired to `evaluatePause()` |
| | Confidence ring & animated waveform canvas | **PASS** | Reactive to speech/turn energy |
| | Fluency score, CEFR estimate, timer, latency | **PASS** | Updates dynamically throughout session |
| **C. Pronunciation Lab** | 12-sentence carousel & jump dropdown | **PASS** | Added quick-jump selector |
| | IPA display & Listen slowly (TTS) | **PASS** | Uses Web Speech API with graceful fallback |
| | Transcript-based scoring & worst phonemes | **PARTIAL** | Works cleanly; **transcript-derived estimate**, not raw acoustic phoneme alignment |
| | SVG mouth articulation diagrams | **PASS** | Fixed missing `<marker id="mouth-arrow">` |
| | Minimal pairs & Sound Profile radar | **PASS** | Persists attempts and updates radar live |
| **D. Speaking Clubs** | Club lobby (3 clubs) & join/leave | **PASS** | Tech & AI, Travel Stories, Debate Night |
| | Participant avatars & AI Coach Aria | **PASS** | Active speaker rings + simulated peer responses |
| | Call quiet member, Power Card, Lightning Round, Kudos | **PASS** | Verified live via API & browser |
| | Topic-specific quick replies | **PASS** | Added per-club reply banks |
| | Simulated peer voice playback | **PASS** | Uses Web Speech API (`tts.ts`) |
| **E. Teacher Cockpit** | Student grid, talk time, fluency & silent alerts | **PASS** | Tomas silent >60s banner verified live |
| | Nudge student (cross-tab SSE) | **PASS** | Verified live in Tab 1 without refreshing |
| | AI Co-pilot suggestions | **PASS** | Executes nudge / Power Card / kudos |
| | Breakout rooms (A/B) & Reunite circle | **PASS** | Verified live across 2 tabs via SSE |
| | Live SSE transport status badge | **PASS** | Shows `● SSE connected / reconnecting` |
| **F. Progress Dashboard** | Profile, streak, speaking mins, XP, CEFR bar | **PASS** | Seeded Minh demo data disclosed |
| | Fluency, Filler & Speaking-Time charts | **PASS** | Added Speaking Time (mins) chart |
| | Homework drills & Show-all toggle | **PASS** | Verified Mark complete → `+75 XP`, streak `6→7` |
| | Achievements / badge shelf & confetti | **PASS** | Triggers on completion & unlocks |
| **Real-Time / RTC** | `IRTCClient` + `SimRTCClient` | **PASS** | 40–120ms simulated jitter, zero keys |
| | Real Agora Web SDK voice (`agora-rtc-sdk-ng`) | **PARTIAL** | Interface & placeholder token endpoint exist; SDK not installed — honestly reports `SIM` |
| | Gemini live AI upgrade (`@google/genai`) | **NOT TESTED** | No `GEMINI_API_KEY` configured; scripted fallback verified |
| **Responsive & QA** | Desktop (1440×900 / 1521px) | **PASS** | Zero overflow, clean layout |
| | Mobile (~486px min Chrome width) | **PASS** | Zero horizontal overflow (`scrollWidth === clientWidth`) |
| | Automated test suite (`vitest`) | **PASS** | 15/15 passing |
| | Production build (`vite + esbuild`) | **PASS** | Clean build, 0 TS errors, 0 Vite warnings |
