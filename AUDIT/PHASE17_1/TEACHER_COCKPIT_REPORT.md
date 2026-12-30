# Phase 17.1 — Teacher Cockpit Report

Route: `/cockpit/:roomId`
Component: `src/pages/TeacherCockpitPage.tsx`

## Changes Implemented
- Refined header hierarchy and aligned action buttons (`Pair into breakouts`, `Reunite circle`, `Drop Power Card`, `Lightning`) to exact Phase 17.1 palette (`#36C9A5`, `#8B7CF6`, `#FFD166`).
- Added 4-tile live **Classroom KPI Strip**:
  1. Active Learners (`room.participants.length`)
  2. Avg Fluency (computed live from participant scores)
  3. Silent Alerts `>60s` (turns `#FF6B61` when >0, `#36C9A5` when 0)
  4. Total Talk Time (formatted `Xm Ys`)
- Preserved simulated-peer honesty label, SSE connection status indicator, silent student alert banner, 15s class fluency heatmap, and AI Co-pilot action panel.
- All backend authorization and SSE/action endpoints remain untouched.
