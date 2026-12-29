# EchoRoom — Hackathon Deployment Plan ($0 / Free Tier)

- **Target:** Public hackathon demo URL for judges (zero paid infrastructure).
- **Recommended stack:** Render Free Web Service (`echoroom`) + Render Free PostgreSQL (`echoroom-postgres`), both in `region: singapore`.
- **Auto-migration:** `server.ts` now automatically calls `runMigrations()` on startup when `DATABASE_URL` is configured (no interactive SSH shell required on Free tier!).
- **Tasteful badge:** Added `HACKATHON DEMO` pill in the landing hero ([LandingPage.tsx](file:///c:/Users/DELL/echoroom/src/pages/LandingPage.tsx)).
- **Trade-offs acknowledged:** Free web service sleeps after 15m inactivity (first visit ~30–50s cold start); Free PostgreSQL expires after 30 days (ideal for a hackathon window).
