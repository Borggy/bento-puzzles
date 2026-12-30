# Bento — Daily Zip, Queens, Tango & Bridges Arcade

A touch-first, portrait-friendly, offline-ready mobile PWA featuring **Zip**, **Queens**, **Tango**, and **Bridges** logic puzzles — built with zero build-step dependencies so you can host it for free on **GitHub Pages** and install it on **iPhone** for Airplane Mode play.

## Games & Modes

### ⚡ Zip
Connect every numbered checkpoint (`1 → 2 → 3 → …`) with one continuous orthogonal path while filling **100% of tiles** on the grid and respecting dark barrier walls.
- **Daily**, **Classic** (`5×5`–`8×8`), **Fortress** (heavy walls), **Veiled** (`?` hidden future pins), and **Blitz** (2-minute speedrun).

### 👑 Queens
Place 1 Queen in every row, column, and colored region with no two Queens touching (not even diagonally).
- **Daily**, **Classic** (`6×6`–`10×10`), **Chess Queens** (full-diagonal attacks), **Relic** (sealed stone tiles), and **Blitz**.

### ☀️ Tango
Balance Suns ☀️ and Moons 🌙 equally in every row & column with never 3 in a row, while obeying `=` (match) and `×` (opposite) edge signs.
- **Daily**, **Classic** (`4×4`–`10×10`), **Signs Only** (1 anchor tile + pure `=`/`×` logic), **No Signs** (classic Binairo), and **Blitz**.

### 🌉 Bridges
Connect every numbered island with horizontal/vertical bridges into a single crossing-free network matching each island's exact bridge count.
- **Daily**, **Classic** (`7×7`–`10×10`), **Triple Span** (up to 3 parallel bridges!), **Mystery Isles** (hidden `?` islands), and **Blitz**.

### 🏹 Arrows *(Vectra Labyrinth)*
Untangle dense interlocking snake-arrows that slither off the board when their exit ray is clear.
- **Daily**, **Campaign (200+ Levels across 8 Chapters + Endless 201+)**, **Rush (90s Arcade)**, **Zen (∞ Hearts)**, and **Custom Lab** (10 board silhouettes, sizes up to `26×32` Colossal, Ink/Spectrum/Length styles, Sightline Peek, and pinch-to-zoom).

### 🃏 Solitaire *(Klondike)*
Classic Klondike Solitaire with smart one-tap auto-move, Auto-Finish cascade, and guaranteed-winnable deals.
- Defaults to **1-Card Draw** and **4 Ace spots on the Top-Left**, both adjustable in Settings or in-game (**Draw 1 / Draw 3**, **Top Left / Top Right**).
- **Daily (Winnable)**, **Winnable**, **Classic**, **Vegas**, and **3m Blitz**.

### 🧪 Ball Sort
Sort vibrant color spheres into matching test tubes with a real Best-First hint solver.
- **Daily**, **Classic** (5–11 colors), **Mystery ?** (hidden lower balls), **Tight** (1 empty tube — guaranteed solvable), and **Blitz**.

### 🧱 Tetris
Modern Guideline Tetris with seeded 7-bag piece queues, SRS wall kicks, Ghost Piece, Hold slot, and dual swipe + ergonomic mobile thumb pad controls.
- **Daily (Seeded Bag)**, **Marathon**, **Sprint 40**, **2m Ultra**, and **Cheese** (garbage digging).

## Hosting Free on GitHub Pages

1. Push this folder to a new GitHub repository (e.g. `bento-puzzles`).
2. Go to **Settings → Pages**:
   - **Option A (Instant)**: Under *Build and deployment → Source*, choose **Deploy from a branch**, pick `main` and `/ (root)`, then click **Save**.
   - **Option B (GitHub Actions)**: Choose **GitHub Actions** — the included `.github/workflows/deploy.yml` deploys automatically on every push.
3. Share your `https://<your-username>.github.io/<repo-name>/` URL with friends!

## Installing Offline on iPhone (Airplane Mode)

1. Open your GitHub Pages link in **Safari** on iPhone.
2. Tap the **Share** button (`↑` in a square) at the bottom of Safari.
3. Tap **Add to Home Screen** → **Add**.
4. Open **Bento** from your Home Screen — all code, icons, synthesized sounds, Daily Archive, and procedural puzzle generators work **100% offline**!

## Adding Future Games

Bento uses a modular game registry (`js/games/registry.js`). To add a new game (e.g. Tango or Mini Sudoku):
1. Create `js/games/<your-game>/engine.js`, `view.js`, and `index.js` calling `registerGame({ id, name, tagline, modes, mount })`.
2. Import `./games/<your-game>/index.js` in `js/main.js`.
3. Add the new files to `PRECACHE_URLS` in `sw.js`.

## Running Automated Tests

```bash
node --test tests/engines.test.mjs
```
