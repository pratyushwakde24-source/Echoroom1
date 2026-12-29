# EchoRoom — 3-Minute Hackathon Demo Guide (Zero-Key SIM Mode)

## Startup
```bash
npm install
npm run dev
```
Open `http://localhost:3000` (runs in deterministic **SIMULATION** mode with zero API keys or microphone permission required).

## Recommended Live Walkthrough
1. **Landing (`/`):** Point out the persistent `● SIMULATION` badge, warm cream Duolingo × Linear hero, live breathing `WaveformOrb`, and proof metrics strip.
2. **Practice Picker (`/practice`):** Show the 6 scenarios and category filter tabs; enter **Job Interview**.
3. **AI Speaking Room (`/practice/job-interview`):**
   - Tap the chip containing `"Um, I actually worked on..."` to demonstrate filler detection (`um, actually`), WPM gauge, `ESTIMATED` transparency badge, circular confidence ring, and animated waveform canvas.
   - Tap a second reply, then click **End Session**.
4. **Session Report Card:** Highlight the Recharts WPM pace timeline with shaded 100–150 WPM zone, XP delta, best moment reconstruction (TTS), gentle fix, and 3 newly generated homework drills.
5. **Pronunciation Lab (`/lab`):**
   - Jump between the 12 sentences using the dropdown.
   - Click **Listen slowly**, then **Simulate common error** to show `TRANSCRIPT-DERIVED ESTIMATE`, per-phoneme bars (`think`, `test`), SVG mouth guides, minimal pairs (`think` vs `sink`), and Sound Profile radar.
6. **Speaking Club + Teacher Cockpit (2 Tabs):**
   - Open `/clubs/tech-ai` in Tab 1 and `/cockpit/tech-ai` in Tab 2 side by side.
   - Point out `● SSE connected` on both tabs.
   - In Tab 2, click **Nudge Tomas** → whisper banner appears live in Tab 1.
   - Click **Drop Power Card** → flying gold card + toast appear live in Tab 1.
   - Click **Pair into breakouts** → avatars split into Room A & Room B live in Tab 1, then click **Reunite circle**.
7. **Progress Dashboard (`/progress`):**
   - Review streak, speaking mins, XP, CEFR progress bar, all 3 trend charts (Fluency, Fillers, Speaking Time), and badge shelf.
   - Click **Mark complete** on a homework drill for confetti, `+75 XP`, and streak increment (`6 → 7`).
