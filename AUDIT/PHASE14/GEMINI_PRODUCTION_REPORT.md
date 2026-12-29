# EchoRoom — Phase 14 Gemini Production Report

- **SDK:** `@google/genai` v2.32.0 (server-side only in `src/server/ai.ts`).
- **Production model:** Auto-routed to **`gemini-3.5-flash-lite`** for low-latency live speaking turns (`~1.27s` warm average across all 6 scenarios verified in Phase 12/13; `gemini-helium` available but slower at 25–79s).
- **Reliability:** Native `responseJsonSchema` structured output, Zod validation, `12s` timeout, single retry on `429`/5xx/timeouts, and transparent fallback to deterministic scripted trees (`source: "gemini"` vs `"scripted"`).
- **Security:** `GEMINI_API_KEY` never leaves server memory; never logged or returned.
- **Production `/api/ready`:** Reports `ai: { ok: true, mode: "gemini" }`.
