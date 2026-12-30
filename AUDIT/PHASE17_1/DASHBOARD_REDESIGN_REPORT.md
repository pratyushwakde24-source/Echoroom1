# Phase 17.1 — Dashboard Redesign Report

Route: `/progress` (labeled **Dashboard** in sidebar and **Dashboard & Progress** in breadcrumbs)
Component: `src/pages/ProgressPage.tsx`

## Changes Implemented
- Upgraded header card with `Personal Workspace` badge, honest demo-profile disclosure, streak/speaking-minutes/XP chips, and framed CEFR progress card.
- Added **Continue Practicing** dark-navy hero card dynamically driven by `sessions[0]` (scenario title, last fluency score, CEFR estimate, WPM, and filler count).
- Added **Daily Challenge** card (`Zero-Filler 60-Second Sprint`, `+75 XP`) linking to `/lab`.
- Added **Recommended next scenarios** 3-card strip linking directly to `/practice/job-interview`, `/practice/salary-negotiation`, and `/practice/ielts-part-2`.
- Preserved existing Recharts visualizations (Fluency trend, Filler trend, Speaking time), Homework drills, Badge shelf, and Past sessions clip reel.

## Data Integrity
- All displayed KPIs and session details come from `/api/progress`.
- Seeded demo learner disclosure remains clearly visible.
