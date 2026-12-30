# Phase 17.1 — Accessibility Report

## Verified Controls & Semantics
- `MotionConfig reducedMotion="user"` wraps the entire app in `src/App.tsx`.
- Focus-visible rings (`2px solid #36C9A5`) defined globally in `src/index.css`.
- `aria-label` present on navigation menu open/close, theme toggle, password visibility toggle, microphone buttons, send button, and jump-to-sentence select.
- `aria-live="polite"` preserved on Speaking Room and Club Room live transcripts.
- Form labels explicitly paired via `htmlFor` / `id` across `AuthPage.tsx` (including new `auth-reset-token` input).
- Touch target sizes maintained at `44px–56px` (`h-11`, `h-12`, `w-14 h-14`) for primary inputs, mic buttons, and CTAs.
