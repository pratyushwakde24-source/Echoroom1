# Phase 17.1 — Authentication & Settings UI Report

Routes: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/settings`
Component: `src/pages/AuthPage.tsx`

## Changes Implemented
- Added `/reset-password` route in `src/App.tsx` and `mode="reset"` in `src/pages/AuthPage.tsx` wired to existing `POST /api/auth/reset-password`.
- Added cross-link `Have a token?` on `/forgot-password` and `Back to sign in` on `/reset-password`.
- Aligned form inputs, borders (`#ECE8E1`), focus rings (`#36C9A5`), primary submit buttons (`#FF6B61`/`#EF554F`), and status banners to the unified Phase 17.1 design system.
- Preserved password visibility toggle, `HttpOnly` cookie sign-in, scrypt password hashing, anti-enumeration notices, dev-only token display when email provider is unconfigured, and `POST /api/auth/change-password`.
