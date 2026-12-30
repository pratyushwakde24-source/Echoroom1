# EchoRoom — Phase 18.2 Global Scrolling & Layout Repair Report

**Date:** 2026-12-30  
**Workspace:** `C:\Users\DELL\echoroom`  
**Scope:** Local global scrolling architecture repair + regression tests. **No commit, push, or deploy performed.**

## 1. Root Cause Confirmed (Live DOM Evidence)
In `src/index.css`, `body { overflow-x: hidden; }` while `html` had `overflow: visible / visible`. Per the CSS Overflow spec, setting `overflow-x: hidden` on `body` promoted `body`'s computed `overflow-y` to `auto`, creating a broken secondary scroll container:
- **BEFORE (`1440×900` `/practice`):** `htmlOverflow: "visible / visible"`, **`bodyOverflow: "hidden / auto"`** (secondary scroll container broke `position: sticky` and scroll handoff).
- **AFTER (`1440×900` `/practice`):** `htmlOverflow: "clip / auto"`, **`bodyOverflow: "clip / visible"`** (single native window scroll container!).

## 2. Files Changed
1. **`src/index.css`:** Replaced `overflow-x: hidden` on `body` with `overflow-x: clip; overflow-y: visible;`, added `overflow-x: clip; overflow-y: auto; min-height: 100%;` on `html`, and `min-height: 100vh; min-height: 100dvh;` on `#root`.
2. **`src/components/AppShell.tsx`:**
   - Added `useEffect` locking `document.body.style.overflow = 'hidden'` only while mobile drawer is open and always restoring `''` on close, route change, or unmount.
   - Added `self-start` and `h-dvh` to desktop sticky `<aside>`.
   - Added `pb-8` breathing room to `<main>`.
3. **`src/lib/router.tsx`:** Changed navigation scroll reset to `window.scrollTo({ top: 0, behavior: 'instant' })`.
4. **`tests/phase18-2-scroll.test.ts`:** Added 4 automated scrolling regression guards.

## 3. Actual Scroll Test Results — **PASS**
- **`/practice` (`1440×900`):** `scrollHeight: 963`, `innerHeight: 900`, `scrolledY: 63`, `cardCount: 6`, `lastCardVisibleAtBottom: true`, `overflowX: false`.
- **`/progress` (`1440×900`):** `scrollHeight: 8921`, `scrolledY: 8021`, `overflowX: false`.
- **Screenshots:**
  - `AUDIT/PHASE18_2/screenshots/01_before_practice_desktop.png`
  - `AUDIT/PHASE18_2/screenshots/02_after_practice_desktop.png` (all 6 cards clearly visible and reachable).

## 4. Quality Gates — **PASS**
- `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
- `npm test` (`vitest run`): **PASS** — **6 files, 33/33 tests passed** (`1.98s`)
- `npm run build`: **PASS** (`vite` `652ms` + `esbuild` `10ms`)
- `npm audit --omit=dev`: **PASS** (`0 vulnerabilities`)
