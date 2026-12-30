// Interactive Touch-First Zip Game View (Daily, Classic, Fortress, Veiled & Blitz Modes)

import {
  generateZipPuzzle,
  canZipStep,
  getHighestCheckpointReached,
  isZipSolved,
  getZipHint,
  edgeKey,
  buildZipEmojiGrid,
} from './engine.js';
import { getTodayKey, randomSeedCode, formatDatePretty } from '../../core/prng.js';
import {
  getSettings,
  updateSettings,
  recordSolve,
  recordBlitzRun,
  saveInProgress,
  getInProgress,
  clearInProgress,
} from '../../core/storage.js';
import {
  playStep,
  playRetract,
  playCheckpoint,
  playBump,
  playHint,
  playWin,
  playBonus,
  playErase,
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

export const ZIP_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded daily puzzle shared with friends.' },
  { id: 'classic', label: 'Classic', desc: 'Endless balanced Zip puzzles from 5×5 to 8×8.' },
  { id: 'fortress', label: 'Fortress', desc: 'Heavy wall labyrinths with minimal checkpoints.' },
  { id: 'veiled', label: 'Veiled', desc: 'Future checkpoints stay hidden (?) until unlocked.' },
  { id: 'blitz', label: 'Blitz', desc: '2-minute speedrun! +12s bonus per puzzle.' },
];

const ZIP_SIZES = [
  { size: 5, label: '5×5 Chill' },
  { size: 6, label: '6×6 Std' },
  { size: 7, label: '7×7 Tricky' },
  { size: 8, label: '8×8 Master' },
];

export function mountZipView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let size = options.size || (mode === 'blitz' ? 5 : 6);
  let seedCode = options.seedCode || null;

  let puzzle = null;
  let path = [];
  let history = [];
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let solved = false;

  // Blitz Rush state
  let blitzRemainingMs = 120000;
  let blitzScore = 0;
  let blitzSolved = 0;
  let blitzEnded = false;

  // Visual hints & pointer drag state
  let hintState = null;
  let isDragging = false;
  let activePointerId = null;

  // DOM refs
  let boardWrapEl = null;
  let svgEl = null;
  let cellsEls = [];
  let pinEls = new Map();
  let wallEls = new Map();
  let hintBannerEl = null;
  let hudProgressEl = null;
  let hudTimerEl = null;
  let hudExtraEl = null;
  let undoBtn = null;

  function modeMeta(id) {
    return ZIP_MODES.find((m) => m.id === id) || ZIP_MODES[0];
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function startTimer() {
    stopTimer();
    lastTick = performance.now();
    timerHandle = setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick;
      lastTick = now;

      if (mode === 'blitz') {
        if (blitzEnded || solved) return;
        blitzRemainingMs = Math.max(0, blitzRemainingMs - dt);
        updateHud();
        if (blitzRemainingMs <= 0) {
          finishBlitz();
        }
      } else {
        if (solved) return;
        elapsedMs += dt;
        updateHud();
      }
    }, 200);
  }

  function persistProgress() {
    if (mode === 'blitz' || solved || !puzzle) return;
    if (path.length <= 1) return;
    saveInProgress('zip', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      size: puzzle.size,
      seedCode: puzzle.seedCode,
      path: path.slice(),
      elapsedMs,
      hintsUsed,
      label: mode === 'daily' ? `Daily Zip (${dateKey})` : `Zip ${modeMeta(mode).label} ${puzzle.size}×${puzzle.size}`,
    });
  }

  function loadPuzzle({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    solved = false;
    hintState = null;

    if (mode === 'blitz') {
      size = blitzSolved < 2 ? 5 : blitzSolved < 5 ? 6 : 7;
      seedCode = randomSeedCode(5);
    } else if (mode === 'daily') {
      seedCode = null;
    } else if (freshSeed || !seedCode) {
      seedCode = randomSeedCode(5);
    }

    puzzle = generateZipPuzzle({
      mode,
      size,
      seedCode,
      dateKey: mode === 'daily' ? dateKey : null,
    });

    if (
      resumeData &&
      resumeData.mode === mode &&
      resumeData.size === puzzle.size &&
      (mode !== 'daily' || resumeData.dateKey === dateKey) &&
      (mode === 'daily' || resumeData.seedCode === puzzle.seedCode) &&
      Array.isArray(resumeData.path) &&
      resumeData.path.length > 0
    ) {
      path = resumeData.path.slice();
      elapsedMs = resumeData.elapsedMs || 0;
      hintsUsed = resumeData.hintsUsed || 0;
    } else {
      path = [puzzle.checkpoints[0].cell];
      elapsedMs = 0;
      hintsUsed = 0;
    }

    history = [];
    renderShell();
    renderBoardState();
    startTimer();
  }

  function startNewBlitz() {
    blitzRemainingMs = 120000;
    blitzScore = 0;
    blitzSolved = 0;
    blitzEnded = false;
    loadPuzzle({ freshSeed: true });
  }

  function pushHistory() {
    history.push(path.slice());
    if (history.length > 120) history.shift();
  }

  function triggerWallBump(a, b) {
    const k = edgeKey(a, b);
    const bar = wallEls.get(k);
    if (bar) {
      bar.classList.remove('bump');
      void bar.offsetWidth;
      bar.classList.add('bump');
      setTimeout(() => bar.classList.remove('bump'), 220);
    }
    playBump();
  }

  function tryAdvanceTo(targetCell, { recordUndo = true } = {}) {
    if (solved || blitzEnded) return false;
    if (targetCell < 0 || targetCell >= puzzle.totalCells) return false;

    const head = path[path.length - 1];
    if (targetCell === head) return false;

    // Retract smoothly if dragging onto the immediately previous cell
    if (path.length >= 2 && targetCell === path[path.length - 2]) {
      if (recordUndo) pushHistory();
      path.pop();
      hintState = null;
      playRetract(path.length);
      renderBoardState();
      persistProgress();
      return true;
    }

    // If dragging directly onto an adjacent walled neighbor, give tactile bump feedback
    const r1 = (head / puzzle.size) | 0;
    const c1 = head % puzzle.size;
    const r2 = (targetCell / puzzle.size) | 0;
    const c2 = targetCell % puzzle.size;
    const manhattan = Math.abs(r1 - r2) + Math.abs(c1 - c2);

    if (manhattan === 1) {
      if (puzzle.wallSet.has(edgeKey(head, targetCell))) {
        triggerWallBump(head, targetCell);
        return false;
      }
      if (canZipStep(puzzle, path, targetCell)) {
        if (recordUndo) pushHistory();
        path.push(targetCell);
        hintState = null;
        const hitCk = puzzle.checkpoints.find((ck) => ck.cell === targetCell);
        if (hitCk) playCheckpoint();
        else playStep(path.length);
        renderBoardState();
        persistProgress();
        checkVictory();
        return true;
      }
      return false;
    }

    // Fast-swipe corner interpolation (diagonal 1,1 jump -> step through unique legal corner!)
    if (Math.abs(r1 - r2) === 1 && Math.abs(c1 - c2) === 1) {
      const midA = r1 * puzzle.size + c2;
      const midB = r2 * puzzle.size + c1;
      const validMids = [];
      for (const mid of [midA, midB]) {
        if (canZipStep(puzzle, path, mid)) {
          const temp = path.concat(mid);
          if (canZipStep(puzzle, temp, targetCell)) {
            validMids.push(mid);
          }
        }
      }
      if (validMids.length === 1) {
        if (recordUndo) pushHistory();
        path.push(validMids[0], targetCell);
        hintState = null;
        playStep(path.length);
        renderBoardState();
        persistProgress();
        checkVictory();
        return true;
      }
    }

    return false;
  }

  function cellFromPointer(clientX, clientY) {
    if (!boardWrapEl) return -1;
    const rect = boardWrapEl.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return -1;
    const col = Math.min(puzzle.size - 1, Math.max(0, Math.floor((x / rect.width) * puzzle.size)));
    const row = Math.min(puzzle.size - 1, Math.max(0, Math.floor((y / rect.height) * puzzle.size)));
    return row * puzzle.size + col;
  }

  function onPointerDown(e) {
    if (solved || blitzEnded) return;
    const cell = cellFromPointer(e.clientX, e.clientY);
    if (cell === -1) return;

    e.preventDefault();
    isDragging = true;
    activePointerId = e.pointerId;
    try {
      boardWrapEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event
    }

    const idxInPath = path.indexOf(cell);
    if (idxInPath !== -1) {
      // Tapping/grabbing an earlier cell in the path trims cleanly to it so user can re-branch!
      if (idxInPath < path.length - 1) {
        pushHistory();
        path = path.slice(0, idxInPath + 1);
        hintState = null;
        playRetract(path.length);
        renderBoardState();
        persistProgress();
      }
      return;
    }

    // Or tapping an adjacent cell advances one step
    tryAdvanceTo(cell, { recordUndo: true });
  }

  function onPointerMove(e) {
    if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    e.preventDefault();
    const cell = cellFromPointer(e.clientX, e.clientY);
    if (cell === -1) return;
    tryAdvanceTo(cell, { recordUndo: true });
  }

  function onPointerUp(e) {
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    isDragging = false;
    activePointerId = null;
  }

  function handleUndo() {
    if (solved || blitzEnded) return;
    if (history.length > 0) {
      path = history.pop();
      hintState = null;
      playRetract(path.length);
      renderBoardState();
      persistProgress();
    } else if (path.length > 1) {
      path.pop();
      hintState = null;
      playRetract(path.length);
      renderBoardState();
      persistProgress();
    }
  }

  function handleClear() {
    if (solved || blitzEnded) return;
    if (path.length <= 1) return;
    pushHistory();
    path = [puzzle.checkpoints[0].cell];
    hintState = null;
    playErase();
    renderBoardState();
    clearInProgress('zip');
  }

  function handleHint() {
    if (solved || blitzEnded) return;
    // Two-stage non-spoiling hint (never auto-draws your path!)
    if (hintState && hintState.stage === 1 && hintState.type === 'step') {
      hintState = {
        ...hintState,
        stage: 2,
        activeCells: hintState.cells,
        message: hintState.revealMessage || hintState.message,
      };
      playHint();
      renderBoardState();
      return;
    }

    const hint = getZipHint(puzzle, path);
    if (!hint) return;
    hintsUsed++;
    hintState = {
      ...hint,
      stage: hint.type === 'wrong' ? 2 : 1,
      activeCells: hint.type === 'step' ? hint.nudgeCells || [] : [],
      message:
        hint.type === 'wrong'
          ? hint.message
          : `${hint.nudgeMessage} (Tap Hint again for next 2 steps)`,
    };
    playHint();
    renderBoardState();
  }

  function checkVictory() {
    if (!isZipSolved(puzzle, path)) return;
    solved = true;

    if (mode === 'blitz') {
      blitzSolved++;
      const gained = 100 + puzzle.size * 25 + blitzSolved * 15;
      blitzScore += gained;
      blitzRemainingMs = Math.min(180000, blitzRemainingMs + 12000);
      playBonus();
      showToast(`+${gained} pts • +12s Bonus!`);
      setTimeout(() => {
        if (!blitzEnded) loadPuzzle({ freshSeed: true });
      }, 420);
      return;
    }

    stopTimer();
    playWin();
    launchConfetti(85);

    const unlocked = recordSolve({
      gameId: 'zip',
      mode,
      size: puzzle.size,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildZipEmojiGrid(puzzle);
    const shareText = buildResultText({
      gameName: 'Zip',
      gameId: 'zip',
      mode,
      modeLabel: modeMeta(mode).label,
      size: puzzle.size,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: puzzle.seedCode,
      challengeCode: puzzle.challengeCode,
      emojiGrid,
    });

    setTimeout(() => {
      openModal({
        title: mode === 'daily' ? 'Daily Zip Complete!' : 'Zip Complete!',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">⚡</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text);">
              ${mode === 'daily' ? escapeHtml(formatDatePretty(dateKey)) : `${escapeHtml(modeMeta(mode).label)} • ${puzzle.size}×${puzzle.size}`}
            </div>
            ${puzzle.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(puzzle.challengeCode)}</div>` : ''}
            <div class="victory-stats">
              <div class="victory-stat">
                <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                <div class="victory-stat-lbl">Time</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${puzzle.totalCells}</div>
                <div class="victory-stat-lbl">Cells Filled</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${hintsUsed === 0 ? '✨' : hintsUsed}</div>
                <div class="victory-stat-lbl">${hintsUsed === 0 ? 'Flawless' : 'Hints'}</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="zip-win-share">
                ${ICONS.share} Share Result
              </button>
              <div class="victory-actions-row">
                ${
                  mode === 'daily'
                    ? `<button class="btn btn-secondary" type="button" id="zip-win-queens">Play Daily Queens</button>`
                    : `<button class="btn btn-secondary" type="button" id="zip-win-next">Next Puzzle</button>`
                }
                <button class="btn btn-ghost" type="button" id="zip-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#zip-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#zip-win-next')?.addEventListener('click', () => {
            closeModal();
            loadPuzzle({ freshSeed: true });
          });
          sheet.querySelector('#zip-win-queens')?.addEventListener('click', () => {
            closeModal();
            appActions.launchGame('queens', { mode: 'daily', dateKey });
          });
          sheet.querySelector('#zip-win-hub')?.addEventListener('click', () => {
            closeModal();
            appActions.navigate('hub');
          });
        },
      });
    }, 360);
  }

  function finishBlitz() {
    if (blitzEnded) return;
    blitzEnded = true;
    stopTimer();
    const { isNewBest, unlocked } = recordBlitzRun({
      gameId: 'zip',
      score: blitzScore,
      solvedCount: blitzSolved,
    });
    if (blitzScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Blitz Rush Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">🔥</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzSolved}</div>
              <div class="victory-stat-lbl">Solved</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${size}×${size}</div>
              <div class="victory-stat-lbl">Top Grid</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="zip-blitz-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="zip-blitz-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#zip-blitz-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#zip-blitz-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Zip',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Connect in Order:</strong> Drag from <strong>1</strong> through every numbered dot in ascending sequence (1 → 2 → 3 → …).</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Fill Every Cell:</strong> Your continuous line must visit <strong>100% of tiles</strong> on the board and finish on the highest number.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Respect Walls:</strong> Dark barrier bars block movement between tiles. Drag backward or tap any earlier tile on your line to rewind instantly!</div>
          </div>
        </div>
        <div style="font-size: 13px; margin-top: 10px;">
          <strong>Modes:</strong> <em>Fortress</em> packs extra maze walls, <em>Veiled</em> hides future checkpoint numbers behind <code>?</code> pins until unlocked, and <em>Blitz</em> races the clock!
        </div>
      `,
    });
  }

  function updateHud() {
    if (hudProgressEl) {
      hudProgressEl.textContent = `${path.length} / ${puzzle.totalCells} tiles`;
    }
    if (hudTimerEl) {
      if (mode === 'blitz') {
        hudTimerEl.textContent = `⏱ ${formatTime(blitzRemainingMs)}`;
        hudTimerEl.classList.toggle('urgent', blitzRemainingMs <= 15000);
      } else if (getSettings().showTimer) {
        hudTimerEl.textContent = `⏱ ${formatTime(elapsedMs)}`;
        hudTimerEl.classList.remove('urgent');
      } else {
        hudTimerEl.textContent = 'Zen';
      }
    }
    if (hudExtraEl) {
      if (mode === 'blitz') {
        hudExtraEl.textContent = `★ ${blitzScore} pts (${blitzSolved})`;
      } else {
        const reached = getHighestCheckpointReached(puzzle, path);
        hudExtraEl.textContent = `Pin ${reached} / ${puzzle.checkpoints.length}`;
      }
    }
    if (undoBtn) {
      undoBtn.disabled = path.length <= 1 && history.length === 0;
    }
  }

  function renderBoardState() {
    const N = puzzle.size;
    const visitedSet = new Set(path);
    const highestReached = getHighestCheckpointReached(puzzle, path);

    // Update tile classes
    for (let i = 0; i < cellsEls.length; i++) {
      const el = cellsEls[i];
      el.classList.toggle('visited', visitedSet.has(i));
      el.classList.toggle(
        'hint-cell',
        Boolean(
          hintState?.type === 'step' &&
            hintState.stage === 2 &&
            (hintState.activeCells || hintState.cells).includes(i)
        )
      );
      el.classList.toggle('wrong-cell', Boolean(hintState?.type === 'wrong' && hintState.wrongCell === i));
    }

    // Update pins (supporting Veiled mode where checkpoints > highestReached + 1 show '?')
    for (const ck of puzzle.checkpoints) {
      const pinEl = pinEls.get(ck.cell);
      if (!pinEl) continue;
      const isReached = ck.num <= highestReached;
      const isNext = ck.num === highestReached + 1;
      const isVeiled = mode === 'veiled' && ck.num > highestReached + 1 && ck.num !== 1;

      pinEl.classList.toggle('reached', isReached);
      pinEl.classList.toggle('next-target', isNext && !solved);
      pinEl.classList.toggle('veiled', isVeiled);
      pinEl.textContent = isVeiled ? '?' : String(ck.num);
    }

    // Render continuous smooth SVG ribbon in viewBox 0..1000
    const step = 1000 / N;
    const pts = path.map((cell) => {
      const r = (cell / N) | 0;
      const c = cell % N;
      return `${(c + 0.5) * step},${(r + 0.5) * step}`;
    });

    const strokeWidth = step * 0.54;
    const headCell = path[path.length - 1];
    const headX = ((headCell % N) + 0.5) * step;
    const headY = (((headCell / N) | 0) + 0.5) * step;

    svgEl.innerHTML = `
      <defs>
        <linearGradient id="zip-ribbon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="var(--zip-a)" />
          <stop offset="52%" stop-color="var(--zip-b)" />
          <stop offset="100%" stop-color="var(--zip-c)" />
        </linearGradient>
      </defs>
      ${
        pts.length > 1
          ? `<polyline
               points="${pts.join(' ')}"
               fill="none"
               stroke="url(#zip-ribbon-grad)"
               stroke-width="${strokeWidth}"
               stroke-linecap="round"
               stroke-linejoin="round"
             />`
          : ''
      }
      <circle
        cx="${headX}"
        cy="${headY}"
        r="${strokeWidth * 0.54}"
        fill="var(--zip-b)"
        fill-opacity="0.28"
      />
      <circle
        cx="${headX}"
        cy="${headY}"
        r="${strokeWidth * 0.48}"
        fill="url(#zip-ribbon-grad)"
      />
    `;

    // Hint banner
    if (hintBannerEl) {
      if (hintState?.message) {
        hintBannerEl.textContent = hintState.message;
        hintBannerEl.classList.toggle('error', hintState.type === 'wrong');
      } else {
        hintBannerEl.textContent = '';
        hintBannerEl.classList.remove('error');
      }
    }

    updateHud();
  }

  function renderShell() {
    const N = puzzle.size;
    const settings = getSettings();
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • ${puzzle.dailyLabel || ''} ${N}×${N}`
        : mode === 'blitz'
        ? `Speedrun • ${N}×${N} Grid`
        : `${modeMeta(mode).label} • ${N}×${N}${puzzle.challengeCode ? ` • ${puzzle.challengeCode}` : ''}`;

    const showSizes = mode !== 'daily' && mode !== 'blitz';

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="zip-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">⚡ Zip</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="zip-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="zip-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Zip Modes">
            ${ZIP_MODES.map(
              (m) => `
                <button class="chip-tab ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" type="button">
                  ${escapeHtml(m.label)}
                </button>`
            ).join('')}
          </div>
        </div>

        ${
          showSizes
            ? `<div class="game-strip">
                 <div class="mode-scroll" aria-label="Grid Size">
                   ${ZIP_SIZES.map(
                     (s) => `
                       <button class="chip-tab ${s.size === size ? 'active' : ''}" data-size="${s.size}" type="button">
                         ${escapeHtml(s.label)}
                       </button>`
                   ).join('')}
                 </div>
               </div>`
            : ''
        }

        <div class="hud-bar">
          <div class="hud-stat" id="zip-hud-progress">1 / ${puzzle.totalCells} tiles</div>
          <div class="hud-stat muted" id="zip-hud-extra">Pin 1 / ${puzzle.checkpoints.length}</div>
          <div class="hud-stat" id="zip-hud-timer">⏱ 0:00</div>
        </div>

        <div class="board-stage">
          <div class="hint-banner" id="zip-hint-banner"></div>
          <div class="board-frame">
            <div class="zip-board-wrap" id="zip-board-wrap">
              <div class="zip-grid" id="zip-grid" style="grid-template-columns: repeat(${N}, 1fr); grid-template-rows: repeat(${N}, 1fr);"></div>
              <svg class="zip-svg" id="zip-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none"></svg>
              <div class="zip-wall-layer" id="zip-wall-layer"></div>
              <div class="zip-pins-layer" id="zip-pins-layer" style="grid-template-columns: repeat(${N}, 1fr); grid-template-rows: repeat(${N}, 1fr);"></div>
            </div>
          </div>
        </div>

        <div class="game-controls">
          <div class="action-row">
            <button class="tool-btn" type="button" id="zip-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="zip-clear">${ICONS.clear}<span>Clear</span></button>
            <button class="tool-btn" type="button" id="zip-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="zip-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    // Bind top & mode controls
    container.querySelector('#zip-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#zip-help').addEventListener('click', showHelpModal);
    container.querySelector('#zip-sound').addEventListener('click', (e) => {
      const next = !getSettings().sound;
      updateSettings({ sound: next });
      e.currentTarget.innerHTML = next ? ICONS.soundOn : ICONS.soundOff;
      showToast(next ? 'Sound On' : 'Sound Muted');
    });

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === mode) return;
        mode = nextMode;
        if (mode === 'blitz') {
          startNewBlitz();
        } else {
          if (mode === 'daily') dateKey = getTodayKey();
          loadPuzzle({ freshSeed: true });
        }
      });
    });

    container.querySelectorAll('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextSize = Number(btn.dataset.size);
        if (nextSize === size) return;
        size = nextSize;
        loadPuzzle({ freshSeed: true });
      });
    });

    undoBtn = container.querySelector('#zip-undo');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#zip-clear').addEventListener('click', handleClear);
    container.querySelector('#zip-hint').addEventListener('click', handleHint);
    container.querySelector('#zip-new').addEventListener('click', () => {
      if (mode === 'daily') {
        appActions.navigate('daily');
      } else if (mode === 'blitz') {
        startNewBlitz();
      } else {
        loadPuzzle({ freshSeed: true });
      }
    });

    // Build grid cells
    boardWrapEl = container.querySelector('#zip-board-wrap');
    svgEl = container.querySelector('#zip-svg');
    hintBannerEl = container.querySelector('#zip-hint-banner');
    hudProgressEl = container.querySelector('#zip-hud-progress');
    hudTimerEl = container.querySelector('#zip-hud-timer');
    hudExtraEl = container.querySelector('#zip-hud-extra');

    const gridEl = container.querySelector('#zip-grid');
    cellsEls = [];
    for (let i = 0; i < puzzle.totalCells; i++) {
      const cell = document.createElement('div');
      cell.className = 'zip-cell';
      gridEl.appendChild(cell);
      cellsEls.push(cell);
    }

    // Build checkpoint pins layer
    const pinsLayer = container.querySelector('#zip-pins-layer');
    pinEls = new Map();
    const ckMap = new Map(puzzle.checkpoints.map((ck) => [ck.cell, ck]));
    for (let i = 0; i < puzzle.totalCells; i++) {
      const slot = document.createElement('div');
      slot.className = 'zip-pin-slot';
      const ck = ckMap.get(i);
      if (ck) {
        const pin = document.createElement('div');
        pin.className = 'zip-pin';
        pin.textContent = String(ck.num);
        slot.appendChild(pin);
        pinEls.set(i, pin);
      }
      pinsLayer.appendChild(slot);
    }

    // Build wall bars
    const wallLayer = container.querySelector('#zip-wall-layer');
    wallEls = new Map();
    const cellPct = 100 / N;
    const thicknessPx = N >= 8 ? 5 : 6;

    for (const w of puzzle.walls) {
      const bar = document.createElement('div');
      bar.className = 'zip-wall-bar';
      if (w.orientation === 'v') {
        bar.style.left = `calc(${(w.c + 1) * cellPct}% - ${thicknessPx / 2}px)`;
        bar.style.top = `calc(${w.r * cellPct}% + 2px)`;
        bar.style.width = `${thicknessPx}px`;
        bar.style.height = `calc(${cellPct}% - 4px)`;
      } else {
        bar.style.left = `calc(${w.c * cellPct}% + 2px)`;
        bar.style.top = `calc(${(w.r + 1) * cellPct}% - ${thicknessPx / 2}px)`;
        bar.style.width = `calc(${cellPct}% - 4px)`;
        bar.style.height = `${thicknessPx}px`;
      }
      wallLayer.appendChild(bar);
      wallEls.set(w.key, bar);
    }

    // Touch & pointer gesture bindings
    boardWrapEl.addEventListener('pointerdown', onPointerDown);
    boardWrapEl.addEventListener('pointermove', onPointerMove);
    boardWrapEl.addEventListener('pointerup', onPointerUp);
    boardWrapEl.addEventListener('pointercancel', onPointerUp);
    boardWrapEl.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    boardWrapEl.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    boardWrapEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  // Keyboard support for desktop convenience (arrow keys / WASD + Z undo)
  function onKeyDown(e) {
    if (solved || blitzEnded) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const head = path[path.length - 1];
    const r = (head / puzzle.size) | 0;
    const c = head % puzzle.size;
    let target = -1;
    if (e.key === 'ArrowUp' || e.key === 'w') target = r > 0 ? head - puzzle.size : -1;
    else if (e.key === 'ArrowDown' || e.key === 's') target = r < puzzle.size - 1 ? head + puzzle.size : -1;
    else if (e.key === 'ArrowLeft' || e.key === 'a') target = c > 0 ? head - 1 : -1;
    else if (e.key === 'ArrowRight' || e.key === 'd') target = c < puzzle.size - 1 ? head + 1 : -1;
    else if (e.key === 'Backspace' || (e.key === 'z' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      handleUndo();
      return;
    }
    if (target !== -1) {
      e.preventDefault();
      tryAdvanceTo(target, { recordUndo: true });
    }
  }
  window.addEventListener('keydown', onKeyDown);

  // Check if resuming a saved game
  const saved = options.resume ? getInProgress('zip') : null;
  if (mode === 'blitz') {
    startNewBlitz();
  } else {
    loadPuzzle({ resumeData: saved });
  }

  return function unmount() {
    stopTimer();
    persistProgress();
    window.removeEventListener('keydown', onKeyDown);
  };
}
