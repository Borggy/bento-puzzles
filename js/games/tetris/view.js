// Portrait Mobile-First 60fps Tetris View — Swipe + Tactile Thumb Pad + Hold + Ghost + SRS

import {
  COLS,
  VISIBLE_ROWS,
  HIDDEN_ROWS,
  PIECE_COLORS,
  PIECE_ROTATIONS,
  createTetrisGame,
  getPieceCells,
  getGhostY,
  movePiece,
  rotatePiece,
  holdCurrentPiece,
  hardDropPiece,
  lockActivePiece,
  getGravityMs,
  buildTetrisEmojiGrid,
} from './engine.js';
import { getTodayKey, randomSeedCode, formatDatePretty } from '../../core/prng.js';
import {
  getSettings,
  updateSettings,
  recordSolve,
  recordBlitzRun,
} from '../../core/storage.js';
import {
  playStep,
  playPlaceQueen,
  playErase,
  playBump,
  playWin,
  playBonus,
  haptic,
} from '../../core/audio.js';
import { launchConfetti } from '../../core/confetti.js';
import { buildResultText, shareResult } from '../../core/share.js';
import {
  ICONS,
  formatTime,
  openModal,
  closeModal,
  showToast,
  showAchievementToasts,
  escapeHtml,
} from '../../core/ui.js';

export const TETRIS_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded piece bag synced for all friends!' },
  { id: 'marathon', label: 'Marathon', desc: 'Endless leveling classic Tetris.' },
  { id: 'sprint', label: 'Sprint 40', desc: 'Clear 40 lines as fast as possible!' },
  { id: 'ultra', label: '2m Ultra', desc: '2-minute high-score blitz!' },
  { id: 'cheese', label: 'Cheese', desc: 'Dig through 8 rising garbage lines to clear 20!' },
];

export function mountTetrisView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let seedCode = options.seedCode || null;

  let game = null;
  let paused = false;
  let elapsedMs = 0;
  let gravityAccum = 0;
  let lockAccum = 0;
  let flashAlpha = 0;
  let bannerMsg = '';
  let bannerUntil = 0;

  let rafId = null;
  let lastFrame = performance.now();
  let repeatTimers = [];

  // DOM refs
  let canvas = null;
  let ctx = null;
  let holdCanvas = null;
  let nextCanvas = null;
  let hudScoreEl = null;
  let hudLinesEl = null;
  let hudTimerEl = null;
  let pauseBtn = null;

  function modeMeta(id) {
    return TETRIS_MODES.find((m) => m.id === id) || TETRIS_MODES[0];
  }

  function clearRepeats() {
    repeatTimers.forEach((id) => clearTimeout(id));
    repeatTimers = [];
  }

  function startGame({ freshSeed = false } = {}) {
    clearRepeats();
    paused = false;
    elapsedMs = 0;
    gravityAccum = 0;
    lockAccum = 0;
    flashAlpha = 0;
    bannerMsg = '';

    if (mode === 'daily') seedCode = null;
    else if (freshSeed || !seedCode) seedCode = randomSeedCode(5);

    game = createTetrisGame({
      mode,
      seedCode,
      dateKey: mode === 'daily' ? dateKey : null,
    });

    renderShell();
    drawPreviews();
    updateHud();
  }

  function showCallout(text) {
    bannerMsg = text;
    bannerUntil = performance.now() + 1100;
  }

  function handleClearFeedback(res) {
    if (res.cleared > 0) {
      flashAlpha = 0.7;
      if (res.cleared === 4) {
        playBonus();
        showCallout(game.b2b ? 'BACK-TO-BACK TETRIS!' : 'TETRIS! ×4');
      } else if (res.cleared === 3) {
        playPlaceQueen();
        showCallout('TRIPLE!');
      } else if (res.cleared === 2) {
        playPlaceQueen();
        showCallout('DOUBLE!');
      } else {
        playStep(8);
      }
    } else {
      playStep(1);
    }

    drawPreviews();
    updateHud();

    if (game.isOver) {
      finishGame();
    }
  }

  function doMove(dx, dy) {
    if (paused || game.isOver) return false;
    const moved = movePiece(game, dx, dy);
    if (moved) {
      if (dy > 0) {
        game.score += 1;
        gravityAccum = 0;
      } else {
        lockAccum = Math.max(0, lockAccum - 160);
      }
      playStep(dx !== 0 ? 3 : 1);
      updateHud();
    }
    return moved;
  }

  function doRotate(dir = 1) {
    if (paused || game.isOver) return;
    if (rotatePiece(game, dir)) {
      lockAccum = Math.max(0, lockAccum - 180);
      playStep(6);
    } else {
      playBump();
    }
  }

  function doHardDrop() {
    if (paused || game.isOver) return;
    const res = hardDropPiece(game);
    gravityAccum = 0;
    lockAccum = 0;
    haptic(14);
    handleClearFeedback(res);
  }

  function doHold() {
    if (paused || game.isOver) return;
    if (holdCurrentPiece(game)) {
      gravityAccum = 0;
      lockAccum = 0;
      playErase();
      drawPreviews();
    } else {
      playBump();
    }
  }

  function finishGame() {
    clearRepeats();
    const isUltra = game.durationMs > 0;
    const won = game.isWon || (isUltra && elapsedMs >= game.durationMs);

    if (won) {
      playWin();
      launchConfetti(90);
    } else {
      playBump();
    }

    let unlocked = [];
    if (won || game.lines >= 10 || game.score >= 500) {
      if (mode === 'ultra' || mode === 'marathon') {
        const res = recordBlitzRun({
          gameId: 'tetris',
          score: game.score,
          solvedCount: game.lines,
        });
        unlocked = unlocked.concat(res.unlocked);
      }
      if (won) {
        const u2 = recordSolve({
          gameId: 'tetris',
          mode,
          size: game.targetLines || Math.round(game.durationMs / 60000) || 10,
          timeMs: elapsedMs,
          hints: 0,
          dateKey: mode === 'daily' ? dateKey : null,
          extra: { score: game.score, lines: game.lines },
        });
        unlocked = unlocked.concat(u2);
      }
    }
    showAchievementToasts(unlocked);

    const emojiGrid = buildTetrisEmojiGrid(game);
    const shareText = buildResultText({
      gameName: 'Tetris',
      gameId: 'tetris',
      mode,
      modeLabel: game.dailyLabel || modeMeta(mode).label,
      size: game.lines,
      timeMs: elapsedMs,
      hints: 0,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: game.seedCode,
      challengeCode: game.challengeCode,
      emojiGrid: `Score: ${game.score} • ${game.lines} lines\n${emojiGrid}`,
    });

    setTimeout(() => {
      openModal({
        title: won
          ? mode === 'daily'
            ? 'Daily Tetris Complete!'
            : 'Target Cleared!'
          : 'Game Over',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">${won ? '🏆' : '🧱'}</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text);">
              ${mode === 'daily' ? escapeHtml(formatDatePretty(dateKey)) : escapeHtml(modeMeta(mode).label)}
            </div>
            ${game.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(game.challengeCode)}</div>` : ''}
            <div class="victory-stats">
              <div class="victory-stat">
                <div class="victory-stat-val">${game.score}</div>
                <div class="victory-stat-lbl">Score</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${game.lines}</div>
                <div class="victory-stat-lbl">Lines</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                <div class="victory-stat-lbl">Time</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="tet-win-share">${ICONS.share} Share Score</button>
              <div class="victory-actions-row">
                <button class="btn btn-secondary" type="button" id="tet-win-again">Play Again</button>
                <button class="btn btn-ghost" type="button" id="tet-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#tet-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#tet-win-again')?.addEventListener('click', () => {
            closeModal();
            startGame({ freshSeed: mode !== 'daily' });
          });
          sheet.querySelector('#tet-win-hub')?.addEventListener('click', () => {
            closeModal();
            appActions.navigate('hub');
          });
        },
      });
    }, 300);
  }

  function showHelpModal() {
    paused = true;
    openModal({
      title: 'How to Play Tetris',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Touch Pad or Swipes:</strong> Use the buttons below for precision (hold ◀ ▶ ▼ to slide smoothly), OR <strong>tap</strong> the board to rotate, <strong>swipe left/right</strong> to shift, and <strong>swipe down</strong> to Hard Drop!</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Hold &amp; Ghost:</strong> Tap the <strong>HOLD</strong> box anytime to stash a piece for later. The translucent outline shows your exact drop spot.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Daily Seeded Bag:</strong> Daily Tetris deals the <strong>exact same piece order</strong> to all friends so you can race times &amp; scores fairly!</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud() {
    if (hudScoreEl) hudScoreEl.textContent = `★ ${game.score}`;
    if (hudLinesEl) {
      hudLinesEl.textContent =
        game.targetLines > 0
          ? `${game.lines} / ${game.targetLines} lines`
          : `Lv ${game.level} • ${game.lines}L`;
    }
    if (hudTimerEl) {
      if (game.durationMs > 0) {
        const rem = Math.max(0, game.durationMs - elapsedMs);
        hudTimerEl.textContent = `⏱ ${formatTime(rem)}`;
        hudTimerEl.classList.toggle('urgent', rem <= 15000);
      } else {
        hudTimerEl.textContent = `⏱ ${formatTime(elapsedMs)}`;
        hudTimerEl.classList.remove('urgent');
      }
    }
    if (pauseBtn) {
      pauseBtn.textContent = paused ? '▶' : '❚❚';
    }
  }

  function drawMiniPiece(cCtx, type, boxW, boxH, offsetY = 0) {
    if (!type) return;
    const coords = PIECE_ROTATIONS[type][0];
    let minR = 9, maxR = -1, minC = 9, maxC = -1;
    for (const [r, c] of coords) {
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
    const pw = maxC - minC + 1;
    const ph = maxR - minR + 1;
    const cell = Math.min((boxW - 10) / 4, (boxH - 10) / 3);
    const ox = (boxW - pw * cell) / 2;
    const oy = offsetY + (boxH - ph * cell) / 2;
    const col = PIECE_COLORS[type];
    for (const [r, c] of coords) {
      const x = ox + (c - minC) * cell;
      const y = oy + (r - minR) * cell;
      cCtx.fillStyle = col.fill;
      cCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      cCtx.fillStyle = col.light;
      cCtx.fillRect(x + 1, y + 1, cell - 2, 2.5);
    }
  }

  function drawPreviews() {
    if (holdCanvas) {
      const hCtx = holdCanvas.getContext('2d');
      hCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
      if (game.hold) {
        hCtx.save();
        if (game.holdUsed) hCtx.globalAlpha = 0.4;
        drawMiniPiece(hCtx, game.hold, holdCanvas.width, holdCanvas.height, 0);
        hCtx.restore();
      }
    }
    if (nextCanvas) {
      const nCtx = nextCanvas.getContext('2d');
      nCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
      const slotH = nextCanvas.height / 3;
      for (let i = 0; i < 3; i++) {
        drawMiniPiece(nCtx, game.queue[i], nextCanvas.width, slotH, i * slotH);
      }
    }
  }

  function drawBlock(x, y, size, type, alpha = 1) {
    const col = PIECE_COLORS[type] || PIECE_COLORS.G;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col.fill;
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    ctx.fillStyle = col.light;
    ctx.fillRect(x + 1, y + 1, size - 2, Math.max(2, size * 0.16));
    ctx.fillRect(x + 1, y + 1, Math.max(2, size * 0.14), size - 2);
    ctx.fillStyle = col.dark;
    ctx.fillRect(x + 1, y + size - Math.max(2, size * 0.16) - 1, size - 2, Math.max(2, size * 0.16));
    ctx.restore();
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    if (!ctx || !game) return;

    const dt = Math.min(50, now - lastFrame);
    lastFrame = now;

    if (!paused && !game.isOver) {
      elapsedMs += dt;
      if (game.durationMs > 0 && elapsedMs >= game.durationMs) {
        game.isOver = true;
        finishGame();
      } else {
        const gravMs = getGravityMs(game.level);
        gravityAccum += dt;
        const canFall = game.active && getGhostY(game) > game.active.y;
        if (canFall) {
          lockAccum = 0;
          if (gravityAccum >= gravMs) {
            gravityAccum -= gravMs;
            movePiece(game, 0, 1);
          }
        } else {
          lockAccum += dt;
          if (lockAccum >= 520) {
            lockAccum = 0;
            gravityAccum = 0;
            const res = lockActivePiece(game);
            handleClearFeedback(res);
          }
        }
      }
      updateHud();
    }

    // Render Playfield
    const w = canvas.width;
    const h = canvas.height;
    const cell = w / COLS;
    const isDark = document.documentElement.dataset.mode === 'dark';

    ctx.fillStyle = isDark ? '#0B0F1A' : '#111827';
    ctx.fillRect(0, 0, w, h);

    // Subtle gridlines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(c * cell, 0);
      ctx.lineTo(c * cell, h);
    }
    for (let r = 1; r < VISIBLE_ROWS; r++) {
      ctx.moveTo(0, r * cell);
      ctx.lineTo(w, r * cell);
    }
    ctx.stroke();

    // Locked blocks
    for (let r = HIDDEN_ROWS; r < VISIBLE_ROWS + HIDDEN_ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = game.grid[r][c];
        if (t) drawBlock(c * cell, (r - HIDDEN_ROWS) * cell, cell, t, 1);
      }
    }

    // Ghost & Active piece
    if (game.active && !game.isOver) {
      const gy = getGhostY(game);
      const ghostCells = PIECE_ROTATIONS[game.active.type][game.active.rot].map(([dr, dc]) => [
        gy + dr,
        game.active.x + dc,
      ]);
      const col = PIECE_COLORS[game.active.type];
      for (const [r, c] of ghostCells) {
        if (r < HIDDEN_ROWS) continue;
        ctx.save();
        ctx.strokeStyle = col.light;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 2;
        ctx.strokeRect(c * cell + 2, (r - HIDDEN_ROWS) * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }

      for (const [r, c] of getPieceCells(game.active)) {
        if (r < HIDDEN_ROWS) continue;
        drawBlock(c * cell, (r - HIDDEN_ROWS) * cell, cell, game.active.type, 1);
      }
    }

    // Line-clear flash
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255,255,255,${flashAlpha * 0.35})`;
      ctx.fillRect(0, 0, w, h);
      flashAlpha = Math.max(0, flashAlpha - dt * 0.003);
    }

    // Callout toast on canvas
    if (bannerMsg && now < bannerUntil) {
      ctx.save();
      ctx.font = `800 ${Math.round(cell * 0.72)}px -apple-system, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FACC15';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 8;
      ctx.fillText(bannerMsg, w / 2, h * 0.42);
      ctx.restore();
    }

    if (paused && !game.isOver) {
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(cell * 0.9)}px -apple-system, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', w / 2, h / 2);
    }
  }

  function bindRepeatButton(btn, fn, initialDelay = 165, repeatMs = 55) {
    let tid = null;
    let iid = null;
    const stop = () => {
      if (tid) clearTimeout(tid);
      if (iid) clearInterval(iid);
      tid = null;
      iid = null;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stop();
      fn();
      tid = setTimeout(() => {
        iid = setInterval(fn, repeatMs);
      }, initialDelay);
    });
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
  }

  function renderShell() {
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • ${game.dailyLabel || ''}`
        : `${modeMeta(mode).label}${game.challengeCode ? ` • ${game.challengeCode}` : ''}`;

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="tet-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">🧱 Tetris</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="tet-pause" aria-label="Pause" style="font-size:13px;font-weight:800;">❚❚</button>
            <button class="icon-btn" type="button" id="tet-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Tetris Modes">
            ${TETRIS_MODES.map(
              (m) => `
                <button class="chip-tab ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" type="button">
                  ${escapeHtml(m.label)}
                </button>`
            ).join('')}
          </div>
        </div>

        <div class="hud-bar">
          <div class="hud-stat" id="tet-hud-score">★ 0</div>
          <div class="hud-stat muted" id="tet-hud-lines">0 lines</div>
          <div class="hud-stat" id="tet-hud-timer">⏱ 0:00</div>
        </div>

        <div class="tet-arena">
          <div class="tet-side">
            <button class="tet-mini-box" type="button" id="tet-hold-box" title="Hold Piece">
              <span class="tet-mini-lbl">HOLD</span>
              <canvas id="tet-hold-canvas" width="64" height="54"></canvas>
            </button>
            <button class="tet-mini-btn" type="button" id="tet-restart">↻ Reset</button>
          </div>

          <div class="tet-board-wrap">
            <canvas class="tet-canvas" id="tet-canvas" width="240" height="480"></canvas>
          </div>

          <div class="tet-side">
            <div class="tet-mini-box">
              <span class="tet-mini-lbl">NEXT</span>
              <canvas id="tet-next-canvas" width="64" height="156"></canvas>
            </div>
          </div>
        </div>

        <div class="tet-pad">
          <div class="tet-pad-left">
            <button class="tet-key" type="button" id="tet-left" aria-label="Move Left">◀</button>
            <button class="tet-key" type="button" id="tet-down" aria-label="Soft Drop">▼</button>
            <button class="tet-key" type="button" id="tet-right" aria-label="Move Right">▶</button>
          </div>
          <div class="tet-pad-right">
            <button class="tet-key" type="button" id="tet-rot-ccw" aria-label="Rotate Left">↺</button>
            <button class="tet-key accent" type="button" id="tet-rot-cw" aria-label="Rotate Right">↻</button>
            <button class="tet-key drop" type="button" id="tet-drop" aria-label="Hard Drop">⤓</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#tet-back').addEventListener('click', () => appActions.navigate('hub'));
    pauseBtn = container.querySelector('#tet-pause');
    pauseBtn.addEventListener('click', () => {
      if (game.isOver) return;
      paused = !paused;
      updateHud();
    });
    container.querySelector('#tet-help').addEventListener('click', showHelpModal);

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.mode;
        if (next === mode) return;
        mode = next;
        if (mode === 'daily') dateKey = getTodayKey();
        startGame({ freshSeed: true });
      });
    });

    container.querySelector('#tet-hold-box').addEventListener('click', doHold);
    container.querySelector('#tet-restart').addEventListener('click', () => startGame({ freshSeed: mode !== 'daily' }));

    canvas = container.querySelector('#tet-canvas');
    ctx = canvas.getContext('2d');
    holdCanvas = container.querySelector('#tet-hold-canvas');
    nextCanvas = container.querySelector('#tet-next-canvas');
    hudScoreEl = container.querySelector('#tet-hud-score');
    hudLinesEl = container.querySelector('#tet-hud-lines');
    hudTimerEl = container.querySelector('#tet-hud-timer');

    // Thumb Pad with smooth auto-repeat on directional controls
    bindRepeatButton(container.querySelector('#tet-left'), () => doMove(-1, 0));
    bindRepeatButton(container.querySelector('#tet-right'), () => doMove(1, 0));
    bindRepeatButton(container.querySelector('#tet-down'), () => doMove(0, 1), 100, 45);

    const rotCcw = container.querySelector('#tet-rot-ccw');
    const rotCw = container.querySelector('#tet-rot-cw');
    const dropBtn = container.querySelector('#tet-drop');

    rotCcw.addEventListener('pointerdown', (e) => { e.preventDefault(); doRotate(-1); });
    rotCw.addEventListener('pointerdown', (e) => { e.preventDefault(); doRotate(1); });
    dropBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); doHardDrop(); });
    [rotCcw, rotCw, dropBtn].forEach((b) =>
      b.addEventListener('touchend', (e) => e.preventDefault(), { passive: false })
    );

    // Direct Canvas Touch Gestures (Tap = Rotate, Swipe L/R = Shift, Swipe Down = Hard Drop)
    let sx = 0, sy = 0, swiped = false;
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sx = e.clientX;
      sy = e.clientY;
      swiped = false;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.buttons === 0 && e.pointerType === 'mouse') return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) >= 24 && Math.abs(dx) > Math.abs(dy)) {
        doMove(dx > 0 ? 1 : -1, 0);
        sx = e.clientX;
        sy = e.clientY;
        swiped = true;
      } else if (dy >= 46 && dy > Math.abs(dx) * 1.4 && !swiped) {
        doHardDrop();
        swiped = true;
      }
    });
    canvas.addEventListener('pointerup', () => {
      if (!swiped) doRotate(1);
    });
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  function onKeyDown(e) {
    if (!game || game.isOver) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); doMove(-1, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); doMove(1, 0); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); doMove(0, 1); }
    else if (e.key === 'ArrowUp' || e.key === 'x' || e.key === 'X') { e.preventDefault(); doRotate(1); }
    else if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); doRotate(-1); }
    else if (e.key === ' ') { e.preventDefault(); doHardDrop(); }
    else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') { e.preventDefault(); doHold(); }
    else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); paused = !paused; updateHud(); }
  }
  window.addEventListener('keydown', onKeyDown);

  startGame();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(tick);

  return function unmount() {
    clearRepeats();
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
  };
}
