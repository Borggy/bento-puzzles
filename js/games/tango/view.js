// Interactive Touch-First Tango (Sun & Moon) Game View

import {
  generateTangoPuzzle,
  evaluateTangoBoard,
  getTangoHint,
  buildTangoEmojiGrid,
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
  playMarkX,
  playPlaceQueen,
  playErase,
  playBump,
  playHint,
  playWin,
  playBonus,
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

export const TANGO_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded Sun & Moon puzzle shared with friends.' },
  { id: 'classic', label: 'Classic', desc: 'Authentic LinkedIn Tango with = and × clues.' },
  { id: 'signs', label: 'Signs Only', desc: 'Just 1 anchor tile + pure = and × edge logic!' },
  { id: 'nosigns', label: 'No Signs', desc: 'Classic Binairo — zero edge signs, pure grid balance.' },
  { id: 'blitz', label: 'Blitz', desc: '2-minute speedrun! +12s bonus per puzzle solved.' },
];

const TANGO_SIZES = [
  { size: 4, label: '4×4 Quick' },
  { size: 6, label: '6×6 Classic' },
  { size: 8, label: '8×8 Grand' },
  { size: 10, label: '10×10 Master' },
];

export function mountTangoView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let size = options.size || (mode === 'blitz' ? 4 : 6);
  let seedCode = options.seedCode || null;

  let puzzle = null;
  let board = [];
  let history = [];
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let solved = false;
  let hintState = null;

  // Blitz state
  let blitzRemainingMs = 120000;
  let blitzScore = 0;
  let blitzSolved = 0;
  let blitzEnded = false;

  // DOM refs
  let gridEl = null;
  let cellsEls = [];
  let clueEls = new Map();
  let hintBannerEl = null;
  let hudFillEl = null;
  let hudExtraEl = null;
  let hudTimerEl = null;
  let undoBtn = null;

  function modeMeta(id) {
    return TANGO_MODES.find((m) => m.id === id) || TANGO_MODES[0];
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
        if (blitzRemainingMs <= 0) finishBlitz();
      } else {
        if (solved) return;
        elapsedMs += dt;
        updateHud();
      }
    }, 200);
  }

  function persistProgress() {
    if (mode === 'blitz' || solved || !puzzle) return;
    let playerMoves = 0;
    for (let i = 0; i < puzzle.totalCells; i++) {
      if (puzzle.givens[i] === 0 && board[i] !== 0) playerMoves++;
    }
    if (playerMoves === 0) return;
    saveInProgress('tango', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      size: puzzle.size,
      seedCode: puzzle.seedCode,
      board: board.slice(),
      elapsedMs,
      hintsUsed,
      label: mode === 'daily' ? `Daily Tango (${dateKey})` : `Tango ${modeMeta(mode).label} ${puzzle.size}×${puzzle.size}`,
    });
  }

  function loadPuzzle({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    solved = false;
    hintState = null;

    if (mode === 'blitz') {
      size = blitzSolved < 2 ? 4 : blitzSolved < 6 ? 6 : 8;
      seedCode = randomSeedCode(5);
    } else if (mode === 'daily') {
      seedCode = null;
    } else if (freshSeed || !seedCode) {
      seedCode = randomSeedCode(5);
    }

    puzzle = generateTangoPuzzle({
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
      Array.isArray(resumeData.board) &&
      resumeData.board.length === puzzle.totalCells
    ) {
      board = resumeData.board.slice();
      elapsedMs = resumeData.elapsedMs || 0;
      hintsUsed = resumeData.hintsUsed || 0;
    } else {
      board = puzzle.givens.slice();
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
    history.push(board.slice());
    if (history.length > 120) history.shift();
  }

  function tapCell(idx) {
    if (solved || blitzEnded) return;
    if (puzzle.givens[idx] !== 0) {
      playBump();
      return;
    }

    pushHistory();
    hintState = null;

    // Cycle: Empty (0) -> Sun (1) -> Moon (2) -> Empty (0)
    const next = (board[idx] + 1) % 3;
    board[idx] = next;

    if (next === 1) playPlaceQueen();
    else if (next === 2) playMarkX();
    else playErase();

    const ev = renderBoardState();
    if (next !== 0 && ev.conflictCells.has(idx)) {
      playBump();
    }
    persistProgress();
    if (ev.isSolved) handleVictory();
  }

  function handleUndo() {
    if (solved || blitzEnded || history.length === 0) return;
    board = history.pop();
    hintState = null;
    playErase();
    renderBoardState();
    persistProgress();
  }

  function handleClear() {
    if (solved || blitzEnded) return;
    let changed = false;
    for (let i = 0; i < puzzle.totalCells; i++) {
      if (puzzle.givens[i] === 0 && board[i] !== 0) changed = true;
    }
    if (!changed) return;
    pushHistory();
    board = puzzle.givens.slice();
    hintState = null;
    playErase();
    renderBoardState();
    clearInProgress('tango');
  }

  function handleHint() {
    if (solved || blitzEnded) return;
    // Two-stage hint: 1st tap nudges the zone/rule; 2nd tap reveals the exact symbol & full proof!
    if (hintState && hintState.stage === 1) {
      hintState = {
        ...hintState,
        stage: 2,
        message: hintState.revealMessage || hintState.message,
      };
      playHint();
      renderBoardState();
      return;
    }
    const hint = getTangoHint(puzzle, board);
    if (!hint) return;
    hintsUsed++;
    hintState = {
      ...hint,
      stage: 1,
      message: `${hint.nudgeMessage || hint.message} (Tap Hint again to reveal)`,
    };
    playHint();
    renderBoardState();
  }

  function handleVictory() {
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
      gameId: 'tango',
      mode,
      size: puzzle.size,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildTangoEmojiGrid(puzzle);
    const shareText = buildResultText({
      gameName: 'Tango',
      gameId: 'tango',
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
        title: mode === 'daily' ? 'Daily Tango Complete!' : 'Tango Complete!',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">☀️🌙</div>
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
                <div class="victory-stat-val">${puzzle.size}×${puzzle.size}</div>
                <div class="victory-stat-lbl">Balanced</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${hintsUsed === 0 ? '✨' : hintsUsed}</div>
                <div class="victory-stat-lbl">${hintsUsed === 0 ? 'Flawless' : 'Hints'}</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="t-win-share">
                ${ICONS.share} Share Result
              </button>
              <div class="victory-actions-row">
                ${
                  mode === 'daily'
                    ? `<button class="btn btn-secondary" type="button" id="t-win-next-daily">Play Daily Bridges</button>`
                    : `<button class="btn btn-secondary" type="button" id="t-win-next">Next Puzzle</button>`
                }
                <button class="btn btn-ghost" type="button" id="t-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#t-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#t-win-next')?.addEventListener('click', () => {
            closeModal();
            loadPuzzle({ freshSeed: true });
          });
          sheet.querySelector('#t-win-next-daily')?.addEventListener('click', () => {
            closeModal();
            appActions.launchGame('bridges', { mode: 'daily', dateKey });
          });
          sheet.querySelector('#t-win-hub')?.addEventListener('click', () => {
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
      gameId: 'tango',
      score: blitzScore,
      solvedCount: blitzSolved,
    });
    if (blitzScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Tango Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">☀️</div>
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
            <button class="btn btn-primary btn-full" type="button" id="t-blitz-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="t-blitz-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#t-blitz-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#t-blitz-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Tango',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Equal Balance:</strong> Fill every row and column with an equal number of <strong>Suns ☀️</strong> and <strong>Moons 🌙</strong>.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>No 3 in a Row:</strong> Never place 3 Suns or 3 Moons next to each other horizontally or vertically.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Follow the Signs:</strong> <strong>=</strong> means the two adjacent tiles must be the <em>same</em>; <strong>×</strong> means they must be <em>opposite</em>. Tap once for Sun, twice for Moon, third to clear.</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud(ev = null) {
    if (hudFillEl && ev) {
      hudFillEl.textContent = `${ev.filled} / ${puzzle.totalCells} tiles`;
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
        hudExtraEl.textContent = `${puzzle.size / 2}☀️ / ${puzzle.size / 2}🌙 per line`;
      }
    }
    if (undoBtn) {
      undoBtn.disabled = history.length === 0;
    }
  }

  function renderBoardState() {
    const ev = evaluateTangoBoard(puzzle, board);

    for (let i = 0; i < cellsEls.length; i++) {
      const cellEl = cellsEls[i];
      const val = board[i];
      cellEl.classList.toggle('conflict', ev.conflictCells.has(i));
      const inFocus = Boolean(hintState?.focusCells?.includes(i));
      const isExactTarget = Boolean(hintState && hintState.stage === 2 && hintState.cell === i);
      cellEl.classList.toggle('hint-focus', inFocus && !isExactTarget);
      cellEl.classList.toggle('hint-highlight', isExactTarget || (hintState?.focusCells?.length === 1 && hintState.cell === i));

      const slot = cellEl.querySelector('.t-slot');
      const tag = String(val);
      if (slot.dataset.state !== tag) {
        slot.dataset.state = tag;
        if (val === 1) {
          slot.innerHTML = `<span class="tango-icon sun">${ICONS.sun}</span>`;
        } else if (val === 2) {
          slot.innerHTML = `<span class="tango-icon moon">${ICONS.moon}</span>`;
        } else {
          slot.innerHTML = '';
        }
      }
    }

    for (const cl of puzzle.clues) {
      const badge = clueEls.get(cl.key);
      if (!badge) continue;
      badge.classList.toggle('satisfied', ev.satisfiedClues.has(cl.key));
      badge.classList.toggle('violated', ev.violatedClues.has(cl.key));
    }

    if (hintBannerEl) {
      if (ev.conflictCells.size > 0) {
        const uniqueReasons = [...new Set(ev.reasons)].slice(0, 2).join(' • ');
        hintBannerEl.textContent = uniqueReasons;
        hintBannerEl.classList.add('error');
      } else if (hintState?.message) {
        hintBannerEl.textContent = hintState.message;
        hintBannerEl.classList.toggle('error', hintState.type === 'error');
      } else {
        hintBannerEl.textContent = '';
        hintBannerEl.classList.remove('error');
      }
    }

    updateHud(ev);
    return ev;
  }

  function cellFromPointer(clientX, clientY) {
    if (!gridEl) return -1;
    const rect = gridEl.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return -1;
    const col = Math.min(puzzle.size - 1, Math.max(0, Math.floor((x / rect.width) * puzzle.size)));
    const row = Math.min(puzzle.size - 1, Math.max(0, Math.floor((y / rect.height) * puzzle.size)));
    return row * puzzle.size + col;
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
          <button class="icon-btn" type="button" id="t-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">☀️ Tango</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="t-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="t-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Tango Modes">
            ${TANGO_MODES.map(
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
                   ${TANGO_SIZES.map(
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
          <div class="hud-stat" id="t-hud-fill">0 / ${puzzle.totalCells} tiles</div>
          <div class="hud-stat muted" id="t-hud-extra">${N / 2}☀️ / ${N / 2}🌙 per line</div>
          <div class="hud-stat" id="t-hud-timer">⏱ 0:00</div>
        </div>

        <div class="board-stage">
          <div class="hint-banner" id="t-hint-banner"></div>
          <div class="board-frame">
            <div class="tango-board-wrap">
              <div class="tango-grid" id="tango-grid" style="grid-template-columns: repeat(${N}, 1fr); grid-template-rows: repeat(${N}, 1fr);"></div>
              <div class="tango-clues-layer" id="tango-clues-layer"></div>
            </div>
          </div>
        </div>

        <div class="game-controls">
          <div class="action-row">
            <button class="tool-btn" type="button" id="t-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="t-clear">${ICONS.clear}<span>Clear</span></button>
            <button class="tool-btn" type="button" id="t-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="t-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#t-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#t-help').addEventListener('click', showHelpModal);
    container.querySelector('#t-sound').addEventListener('click', (e) => {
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
        if (mode === 'blitz') startNewBlitz();
        else {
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

    undoBtn = container.querySelector('#t-undo');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#t-clear').addEventListener('click', handleClear);
    container.querySelector('#t-hint').addEventListener('click', handleHint);
    container.querySelector('#t-new').addEventListener('click', () => {
      if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'blitz') startNewBlitz();
      else loadPuzzle({ freshSeed: true });
    });

    gridEl = container.querySelector('#tango-grid');
    hintBannerEl = container.querySelector('#t-hint-banner');
    hudFillEl = container.querySelector('#t-hud-fill');
    hudExtraEl = container.querySelector('#t-hud-extra');
    hudTimerEl = container.querySelector('#t-hud-timer');

    cellsEls = [];
    for (let i = 0; i < puzzle.totalCells; i++) {
      const cell = document.createElement('div');
      cell.className = `tango-cell ${puzzle.givens[i] !== 0 ? 'locked' : ''}`;
      cell.innerHTML = `<div class="t-slot" data-state="" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;"></div>`;
      gridEl.appendChild(cell);
      cellsEls.push(cell);
    }

    // Floating '=' and 'x' edge signs
    const cluesLayer = container.querySelector('#tango-clues-layer');
    clueEls = new Map();
    const cellPct = 100 / N;
    for (const cl of puzzle.clues) {
      const badge = document.createElement('div');
      badge.className = 'tango-clue';
      badge.textContent = cl.type === '=' ? '=' : '×';
      if (cl.orientation === 'v') {
        badge.style.left = `${(cl.c + 1) * cellPct}%`;
        badge.style.top = `${(cl.r + 0.5) * cellPct}%`;
      } else {
        badge.style.left = `${(cl.c + 0.5) * cellPct}%`;
        badge.style.top = `${(cl.r + 1) * cellPct}%`;
      }
      cluesLayer.appendChild(badge);
      clueEls.set(cl.key, badge);
    }

    // Pointer tap handling + full iOS double-tap zoom suppression
    let downCell = -1;
    gridEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      downCell = cellFromPointer(e.clientX, e.clientY);
    });
    gridEl.addEventListener('pointerup', (e) => {
      const upCell = cellFromPointer(e.clientX, e.clientY);
      if (downCell !== -1 && upCell === downCell) {
        tapCell(upCell);
      }
      downCell = -1;
    });
    gridEl.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    gridEl.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    gridEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  function onKeyDown(e) {
    if (solved || blitzEnded) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleUndo();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  const saved = options.resume ? getInProgress('tango') : null;
  if (mode === 'blitz') startNewBlitz();
  else loadPuzzle({ resumeData: saved });

  return function unmount() {
    stopTimer();
    persistProgress();
    window.removeEventListener('keydown', onKeyDown);
  };
}
