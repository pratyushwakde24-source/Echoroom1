# EchoRoom — Phase 13 Product Quality Audit

**Date:** 2026-12-29

All pages share the Phase 12 unified workspace shell (desktop `240px` left sidebar + mobile slide-over drawer + breadcrumb bar + persistent `GEMINI`/`SCRIPTED` and `LIVE`/`SIM` badges):
- **Landing (`/`):** Warm cream editorial hero, live `WaveformOrb`, 4-column proof band, 6-studio bento grid, 3-step flow, footer.
- **Practice Picker (`/practice`):** Clean 3×2 scenario grid with category filter pills.
- **AI Speaking Room (`/practice/:id`):** 8/4 immersive layout, `Turn X/6` bar, real Gemini replies, `FluencyHUD` (`LOCAL CALC`/`ESTIMATED`), gentle correction banner, tap-to-speak chips.
- **Pronunciation Lab (`/lab`):** 12-target carousel + jump dropdown, IPA, SVG mouth guides, minimal pairs, Sound Profile radar, explicit `TRANSCRIPT-DERIVED ESTIMATE` badge.
- **Clubs Lobby & Live Room (`/clubs`, `/clubs/:id`):** Topic-specific quick replies, live Agora `LIVE`/`SIM`, `SSE connected`, `N remote`, explicit `YOU` / `AI PERSONA` pills.
- **Teacher Cockpit (`/cockpit/:id`):** Executive dark-navy classroom intelligence with silent alerts, nudges, 15s heatmap, breakouts/reunite, AI Co-pilot.
- **Progress Dashboard (`/progress`):** Streak, CEFR progress, 3 Recharts trend charts, badge shelf, homework drills (`Show all` toggle + confetti), clip reel.
- **Loading/Fallback States:** Route-level `Suspense` skeleton loader (`RouteFallback`) prevents blank flashes during lazy chunk loads.
