# Bento — Daily Zip & Queens Arcade

A touch-first, portrait-friendly, offline-ready mobile PWA featuring **Zip** and **Queens** logic puzzles — built with zero build-step dependencies so you can host it for free on **GitHub Pages** and install it on **iPhone** for Airplane Mode play.

## Games & Modes

### ⚡ Zip
Connect every numbered checkpoint (`1 → 2 → 3 → …`) with one continuous orthogonal path while filling **100% of tiles** on the grid and respecting dark barrier walls.
- **Daily**: Date-seeded puzzle shared with all friends + full **Daily Archive Calendar**.
- **Classic**: Endless uniquely-solvable puzzles (`5×5` Chill to `8×8` Master).
- **Fortress**: Heavy labyrinth walls with minimal numbered clues.
- **Veiled**: Mystery checkpoints stay hidden (`?`) until you reach the previous checkpoint.
- **Blitz**: 2-minute speedrun with `+12s` bonuses and escalating board sizes.

### 👑 Queens
Place 1 Queen in every row, column, and colored region with no two Queens touching (not even diagonally).
- **Daily**: Date-seeded puzzle synced across friends + weekday variant surprises.
- **Classic**: Authentic LinkedIn-style Queens (`6×6` Mini up to `10×10` Master) with tap-cycle, **drag-to-paint ×**, smart **Auto-X**, and deductive hints.
- **Chess Queens**: Full-diagonal attack twist like classic Chess!
- **Relic**: Permanently sealed stone tiles reshape regions for fresh deductions.
- **Blitz**: 2-minute speedrun with `+15s` bonuses and combo points.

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
