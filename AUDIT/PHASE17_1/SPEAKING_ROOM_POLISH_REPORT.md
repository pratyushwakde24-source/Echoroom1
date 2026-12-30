# Phase 17.1 — Speaking Room Polish Report

Route: `/practice/:scenarioId`
Component: `src/pages/PracticeRoomPage.tsx`

## Changes Implemented
- Elevated the microphone button to the primary `#FF6B61` visual focal point (`hover:bg-[#EF554F]`, `ring-4 ring-[#FF6B61]/35` when listening) with `shadow-lg`.
- Aligned composer input border (`#ECE8E1`), focus ring (`#36C9A5`), and Send button (`#36C9A5`/`#2AB391`).
- Preserved 5-state `WaveformOrb` (`idle`, `listening`, `processing`, `speaking`, `error`), live turn progress bar (`Turn X/6`), honest `LIVE`/`SIM` and `GEMINI`/`SCRIPTED` badges, tap-to-speak zero-mic fallback chips, and real-time `FluencyHUD`.
