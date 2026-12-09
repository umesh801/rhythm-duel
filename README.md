# RHYTHM DUEL

A dark-futuristic interactive music rhythm battle game built with **HTML5**, **CSS3**, **Vanilla JavaScript**, the **Web Audio API**, and **LocalStorage**.

Play solo to sharpen your precision or challenge a friend head-to-head on a single keyboard in **Two-Player Duel** mode.

---

## Features

- **Landing Experience & Branding:** Neon dark-futuristic UI with custom SVG emblem (`assets/images/logo.svg`), animated live lane preview, How-to-Play guide, feature highlights, and top high-score preview.
- **Game Modes:**
  - **Solo Practice** (1 player, 4 lanes: `A S D F`)
  - **Two-Player Duel** (1v1 local split highway with mirrored beat charts and live lead indicator)
- **Difficulty Tiers & Progression:**
  - **Easy** (`104 BPM`), **Medium** (`124 BPM`), and **Hard** (`144 BPM`)
  - Mid-match intensity progression across **GROOVE**, **SURGE**, and **OVERDRIVE** phases
  - Selectable match durations: `30s`, `60s`, `90s`, or `120s`
- **Precision Scoring & Judgment Engine:**
  - **Perfect:** `+100` points
  - **Good:** `+50` points
  - **Miss:** `0` points (resets current combo)
  - Real-time combo counter, max combo tracking, weighted accuracy percentage, and grade ranks (`S`, `A`, `B`, `C`, `D`)
- **Web Audio API Music & SFX:**
  - Procedural BPM-synchronized synthwave music engine (kick, snare, hi-hat, bassline, and arpeggio) with zero external audio dependency
  - Synthesized sound effects for Perfect, Good, Miss, countdown ticks, and post-match fanfare
  - Persistent Mute toggle and Master Volume slider (`localStorage`)
- **Post-Match Results & Leaderboard:**
  - Automated duel winner detection (Score -> Accuracy -> Max Combo tiebreakers)
  - Persistent LocalStorage leaderboard (`rhythm_duel_leaderboard_v1`) with mode and difficulty filters
- **Responsive & Touch-Ready:**
  - Desktop, tablet, and mobile layouts with touch/pointer lane support and `prefers-reduced-motion` accessibility

---

## Controls

| Action | Player 1 | Player 2 (Duel) |
| --- | --- | --- |
| Lane 1 (Cyan / Blue) | `A` | `J` |
| Lane 2 (Purple) | `S` | `K` |
| Lane 3 (Pink) | `D` | `L` |
| Lane 4 (Teal) | `F` | `;` |
| Pause / Resume | `P` or `Esc` | `P` or `Esc` |

Touch/pointer taps directly on the lane receptors are also supported on touchscreens.

---

## Project Structure

```text
rhythm-duel/
├── index.html
├── README.md
├── css/
│   ├── style.css
│   ├── game.css
│   └── responsive.css
├── js/
│   ├── app.js
│   ├── audio.js
│   ├── game.js
│   ├── leaderboard.js
│   └── scoring.js
└── assets/
    ├── audio/
    └── images/
        └── logo.svg
```

---

## Running Locally

Because the app uses modular browser scripts without a bundler or external runtime dependencies, you can run it in either of two ways:

1. **Direct Open:** Open `index.html` directly in any modern browser.
2. **Local HTTP Server (recommended):**
   ```bash
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080`.

---

## GitHub Pages Deployment

Once pushed to `https://github.com/umesh801/rhythm-duel`:
1. Open the repository **Settings -> Pages**.
2. Set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
3. Your live site will be available at `https://umesh801.github.io/rhythm-duel/`.
