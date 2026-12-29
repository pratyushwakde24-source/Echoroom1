# EchoRoom — Gemini Live Validation

- Model: `gemini-3.5-flash-lite` (auto-routed in `src/server/ai.ts`).
- All 6 scenarios verified locally against real `GEMINI_API_KEY` (`~1.27s` avg warm latency, structured `responseJsonSchema`, contextual follow-ups, grammar tips, and scripted fallback on errors/429/timeout).
- Hosted Render validation: pending deployment approval.
