# EchoRoom — Final Hackathon Deployment Report

- **Selected Plan:** Render Free Web Service + Render Free PostgreSQL (`region: singapore`)
- **Estimated Monthly Cost:** **`$0 / month`** *(free tier; DB expires after 30 days, web service sleeps on idle)*
- **Validation:** `tsc --noEmit` (`0`), `vitest run` (`22/22` passed, `1.19s`), `npm run build` (`574ms` + `11ms`), `npm audit --omit=dev` (`0`), secret scan (`0` leaks)
- **Public URL:** Pending your approval to commit/push `main` and import `render.yaml` in Render.
