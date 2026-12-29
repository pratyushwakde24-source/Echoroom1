# EchoRoom — Phase 12 Design System

**Visual Direction:** Duolingo playfulness × Linear sophistication × modern social audio warmth.

## 1. Color Tokens
| Role | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| Background | `#FFF9F0` (Warm Cream) | `#101828` (Deep Navy) | Page canvas |
| Surface | `#FFFFFF` | `#182338` | Cards, HUD, sidebar |
| Surface Muted | `#F6EFE3` | `#1E2C45` | Secondary containers, pills |
| Ink Primary | `#1A2E4A` | `#F8FAFC` | Headings & primary body |
| Ink Secondary | `#4D617D` | `#A9B8CF` | Supporting text & metadata |
| Primary Coral | `#FF6B6B` / `#E85555` | `#FF6B6B` | Primary CTAs, mic active, filler alert |
| Mint Success | `#2EC4B6` / `#1E9E92` | `#2EC4B6` | Optimal WPM, LIVE RTC, completions |
| Sunflower Accent | `#FFD166` | `#FFD166` | Power Cards, streaks, SIM badge |
| Violet AI Coach | `#8B7CF6` / `#5B4BC4` | `#A598FF` | Gemini AI, Coach Aria, Co-pilot |

## 2. Typography
- **UI & Headings:** `Plus Jakarta Sans` (weights 400–800), tight tracking on display headings, `text-wrap: balance`.
- **Telemetry & Metrics:** `JetBrains Mono` with `tabular-nums` for WPM, latency, timers, scores, XP, and IPA.

## 3. Geometry & Elevation
- **Cards:** `rounded-3xl` (`24px`) for primary stages/panels, `rounded-2xl` (`16px`) for inner tiles/controls, `rounded-xl` (`12px`) for compact inputs/buttons.
- **Borders:** Subtle `1px` structural borders (`#1A2E4A/10` light, `white/10` dark).
- **Shadows:** Restrained soft elevation (`shadow-sm` default, `shadow-lg` on hover/drawers).

## 4. Navigation Architecture
- **Marketing Homepage (`/`):** Full-bleed responsive top navigation bar with brand wordmark, single-line section links, honest `GEMINI`/`SCRIPTED` + `LIVE`/`SIM` pills, theme toggle, and `Start Speaking` CTA.
- **Workspace Shell (all inner routes):** Unified persistent **left sidebar** (`240px` desktop, slide-over drawer on mobile) paired with a crisp **top bar** containing dynamic breadcrumbs, live integration badges, theme toggle, and learner profile link.

## 5. Motion & Accessibility
- Framer Motion wrapped in `<MotionConfig reducedMotion="user">`.
- Spring entrances, audio-reactive `WaveformOrb`, breathing animations, animated progress rings, and confetti disabled cleanly when `prefers-reduced-motion: reduce` is active.
- `aria-live="polite"` on live transcripts, visible focus rings, `id`/`name` on form controls, and generous touch targets (`>= 40px`).
