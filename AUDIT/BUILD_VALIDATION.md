# EchoRoom — Build & Runtime Validation (Phase 2)

**Date:** 2026-12-29  
**Runtime:** Node.js `v26.15.0`, npm `11.21.3` (`bun` not installed; npm used with `package.json`).

---

## 1. Dependency Installation
- **First attempt:** `npm install --no-audit --no-fund`
  - **Result:** Failed (`ERESOLVE`) due to peer conflict: root `devDependencies.esbuild` was `^0.25.0`, while `vite@8.4.6` declares `peerOptional esbuild: "^0.27.0 || ^0.28.0"`.
- **Fix applied:** Updated `esbuild` in `package.json` from `^0.25.0` to `^0.28.0` (matching `tsx`'s resolved `esbuild@0.28.2`).
- **Second attempt:** `npm install --no-audit --no-fund`
  - **Result:** **PASS** — `added 238 packages in 23s`.
  - **Note:** Minor warning about deprecated `node-domexception@1.0.0` (transitive) and npm `allowScripts` notice for `@google/genai`, `esbuild`, `protobufjs`.

## 2. Baseline Validation Commands

| Check | Command | Exit Code | Result |
| --- | --- | --- | --- |
| TypeScript | `npm run lint` (`tsc --noEmit`) | `0` | **PASS** — 0 errors |
| Unit/API Tests | `npm test` (`vitest run`) | `0` | **PASS** — 1 file, 11/11 tests passed (1.21s) |
| Production Build | `npm run build` (`vite build && esbuild server.ts ...`) | `0` | **PASS** — `dist/index.html`, `dist/assets/*`, `dist/server.mjs` (131.5kb) |

## 3. Warnings Observed (to address)
1. `vite.config.ts:22:40`: Uses `__dirname` instead of `import.meta.dirname` (triggers Vite 8 future native config loader warning).
2. `dist/assets/index-*.js` is `998.36 kB` (single chunk > 500 kB warning due to bundled Recharts + Framer Motion + app code).

## 4. Planned Build Polish
- Switch `vite.config.ts` from `__dirname` to `import.meta.dirname` and add `build.rolldownOptions.output.codeSplitting` (or vendor chunking) if supported by Vite 8/Rolldown.
- Verify no new TypeScript errors or warnings after all Phase 3–6 fixes.
