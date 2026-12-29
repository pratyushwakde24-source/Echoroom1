# EchoRoom — Phase 13 Pronunciation Engine Report

## Current Architecture (`src/lib/pronunciation/scorer.ts`)
- **Layer 1 — Speech Recognition Text:** Provided by browser Web Speech API (`src/lib/voice/stt.ts`) or deterministic tap-to-test demo samples.
- **Layer 2 — Text Similarity:** Normalized word match coverage comparing recognized tokens against the target sentence.
- **Layer 3 — Pronunciation Heuristics:** Targeted Vietnamese-learner substitution rules (`think→sink`, `three→tree`, `test→tes`, `first→firs`, `ship→sheep`, `really→leally`, final consonant drops) + deterministic seeded jitter for repeatable demo feedback.
- **Layer 4 — Acoustic Phoneme Alignment:** **Not implemented** in the browser-only/Node stack. Clearly disclosed in both the UI (`TRANSCRIPT-DERIVED ESTIMATE` badge + explanatory note) and `/api/pronunciation/score` JSON (`scoringMethod: 'transcript_heuristic'`).

## Drills Covered (12 Sentences, 6 Families)
1. **Final Consonants** (`/-st/`, `/-ts/`, `/-kt/`)
2. **Interdental `/θ/` / `/ð/`** (`think`, `three`, `this`, `brother`)
3. **Liquids `/r/` / `/l/`** (`really`, `lights`, `road`)
4. **Vowel Length `/ɪ/` vs `/iː/`** (`ship`/`sheep`, `pull`/`pool`)
5. **Word Stress**
6. **Intonation / Sentence Rhythm**

## Recommended Production Upgrade Path
Integrate a server-side acoustic pronunciation assessment API (e.g., Azure Speech Pronunciation Assessment or Wav2Vec2 forced alignment) behind `POST /api/pronunciation/score` while keeping the local transcript heuristic as zero-key fallback.
