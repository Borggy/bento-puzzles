// Interactive Touch-First Queens Game View (Daily, Classic, Chess Queens, Relic & Blitz Modes)

import {
  generateQueensPuzzle,
  evaluateQueensBoard,
  computeAutoXSet,
  getQueensHint,
  REGION_SYMBOLS,
  buildQueensEmojiGrid,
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

export const QUEENS_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded daily Queens puzzle synced for friends.' },
  { id: 'classic', label: 'Classic', desc: 'Authentic LinkedIn Queens from 6×6 up to 10×10.' },
  { id: 'chess', label: 'Chess Queens', desc: 'Queens attack along FULL diagonals like Chess!' },
  { id: 'relic', label: 'Relic', desc: 'Sealed stone tiles reshape regions & force new logic.' },
  { id: 'blitz', label: 'Blitz', desc: '2-minute speedrun! +15s bonus per board solved.' },
];

const QUEENS_SIZES = [
  { size: 6, label: '6×6 Mini' },
  { size: 7, label: '7×7 Std' },
  { size: 8, label: '8×8 Classic' },
  { size: 9, label: '9×9 Grand' },
  { size: 10, label: '10×10 Master' },
];

export function mountQueensView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let size = options.size || (mode === 'blitz' ? 6 : 8);
  let seedCode = options.seedCode || null;

  let puzzle = null;
  // board[i]: 0 = empty, 1 = manual X, 2 = Queen (auto-X is computed dynamically when Auto-X enabled!)
  let board = [];
  let history = [];
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let solved = false;

  // Blitz state
  let blitzRemainingMs = 120000;
  let blitzScore = 0;
  let blitzSolved = 0;
  let blitzEnded = false;

  // Hint & gesture state
  let hintState = null;
  let dragState = null; // { pointerId, startCell, hasMoved, paintValue }

  // DOM refs
  let gridEl = null;
  let cellsEls = [];
  let hintBannerEl = null;
  let hudCountEl = null;
  let hudExtraEl = null;
  let hudTimerEl = null;
  let undoBtn = null;
  let autoXBtn = null;

  function modeMeta(id) {
    return QUEENS_MODES.find((m) => m.id === id) || QUEENS_MODES[0];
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
    if (!board.some((v) => v !== 0)) return;
    saveInProgress('queens', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      size: puzzle.size,
      seedCode: puzzle.seedCode,
      board: board.slice(),
      elapsedMs,
      hintsUsed,
      label: mode === 'daily' ? `Daily Queens (${dateKey})` : `Queens ${modeMeta(mode).label} ${puzzle.size}×${puzzle.size}`,
    });
  }

  function loadPuzzle({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    solved = false;
    hintState = null;

    if (mode === 'blitz') {
      size = blitzSolved < 2 ? 6 : blitzSolved < 5 ? 7 : 8;
      seedCode = randomSeedCode(5);
    } else if (mode === 'daily') {
      seedCode = null;
    } else if (freshSeed || !seedCode) {
      seedCode = randomSeedCode(5);
    }

    puzzle = generateQueensPuzzle({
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
      board = new Array(puzzle.totalCells).fill(0);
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

  function getMergedBoard() {
    const settings = getSettings();
    const autoSet = settings.autoX ? computeAutoXSet(puzzle, board) : new Set();
    const merged = board.slice();
    for (const idx of autoSet) {
      if (merged[idx] === 0) merged[idx] = 3; // auto-X display state
    }
    return { merged, autoSet };
  }

  function applyTap(idx) {
    if (solved || blitzEnded) return;
    if (puzzle.blockedSet.has(idx)) {
      playBump();
      return;
    }

    const settings = getSettings();
    const { autoSet } = getMergedBoard();
    const cur = board[idx];
    const isAutoX = cur === 0 && autoSet.has(idx);

    pushHistory();
    hintState = null;

    if (settings.queensTapMode === 'queen-first') {
      // Empty / Auto-X -> Queen -> X -> Empty
      if (cur === 0) {
        board[idx] = 2;
        playPlaceQueen();
      } else if (cur === 2) {
        board[idx] = 1;
        playMarkX();
      } else {
        board[idx] = 0;
        playErase();
      }
    } else {
      // Classic LinkedIn cycle: Empty -> X -> Queen -> Empty
      // If tile is currently auto-X (visual X), tapping promotes directly to Queen (or clears if desired; promoting to Queen is intuitive!)
      if (cur === 0 && !isAutoX) {
        board[idx] = 1;
        playMarkX();
      } else if (cur === 1 || isAutoX) {
        board[idx] = 2;
        playPlaceQueen();
      } else {
        board[idx] = 0;
        playErase();
      }
    }

    const evalRes = renderBoardState();
    if (board[idx] === 2 && evalRes.conflictCells.has(idx)) {
      playBump();
    }
    persistProgress();
    if (evalRes.isSolved) handleVictory();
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

  function onPointerDown(e) {
    if (solved || blitzEnded) return;
    const idx = cellFromPointer(e.clientX, e.clientY);
    if (idx === -1) return;
    e.preventDefault();
    try {
      gridEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    // Determine drag-paint intent: dragging from manual X erases X; dragging from empty paints X!
    const paintValue = board[idx] === 1 ? 0 : 1;
    dragState = {
      pointerId: e.pointerId,
      startCell: idx,
      lastCell: idx,
      hasDragged: false,
      paintValue,
      historyPushed: false,
    };
  }

  function onPointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    e.preventDefault();
    const idx = cellFromPointer(e.clientX, e.clientY);
    if (idx === -1 || idx === dragState.lastCell) return;

    let changed = false;
    if (!dragState.hasDragged) {
      dragState.hasDragged = true;
      // Apply paint to starting cell first (only if it isn't a Queen or blocked stone)
      if (
        !puzzle.blockedSet.has(dragState.startCell) &&
        board[dragState.startCell] !== 2 &&
        board[dragState.startCell] !== dragState.paintValue
      ) {
        pushHistory();
        dragState.historyPushed = true;
        board[dragState.startCell] = dragState.paintValue;
        changed = true;
      }
    }

    dragState.lastCell = idx;
    if (!puzzle.blockedSet.has(idx) && board[idx] !== 2 && board[idx] !== dragState.paintValue) {
      if (!dragState.historyPushed) {
        pushHistory();
        dragState.historyPushed = true;
      }
      board[idx] = dragState.paintValue;
      changed = true;
    }

    if (changed) {
      hintState = null;
      if (dragState.paintValue === 1) playMarkX();
      else playErase();
      renderBoardState();
      persistProgress();
    }
  }

  function onPointerUp(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const wasTap = !dragState.hasDragged;
    const targetCell = dragState.startCell;
    dragState = null;
    if (wasTap) {
      applyTap(targetCell);
    }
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
    if (!board.some((v) => v !== 0)) return;
    pushHistory();
    board = new Array(puzzle.totalCells).fill(0);
    hintState = null;
    playErase();
    renderBoardState();
    clearInProgress('queens');
  }

  function handleHint() {
    if (solved || blitzEnded) return;
    // Two-stage hint: Stage 1 highlights the color region & logic rule; Stage 2 pinpoints the exact tile!
    if (hintState && hintState.stage === 1) {
      hintState = {
        ...hintState,
        stage: 2,
        message: hintState.fullMessage,
      };
      playHint();
      renderBoardState();
      return;
    }

    const { merged } = getMergedBoard();
    const hint = getQueensHint(puzzle, merged);
    if (!hint) return;
    hintsUsed++;

    if (hint.type === 'error') {
      hintState = { ...hint, stage: 2, fullMessage: hint.message };
    } else {
      const nudge =
        hint.type === 'eliminate'
          ? 'Look at the highlighted color region — it forces an × elimination in a nearby row, column, or neighbor!'
          : 'Focus on the highlighted color region — its Queen spot is forced!';
      hintState = {
        ...hint,
        stage: 1,
        fullMessage: hint.message,
        message: `${nudge} (Tap Hint again to pinpoint)`,
      };
    }
    playHint();
    renderBoardState();
  }

  function handleVictory() {
    solved = true;

    if (mode === 'blitz') {
      blitzSolved++;
      const gained = 120 + puzzle.size * 30 + blitzSolved * 20;
      blitzScore += gained;
      blitzRemainingMs = Math.min(180000, blitzRemainingMs + 15000);
      playBonus();
      showToast(`+${gained} pts • +15s Bonus!`);
      setTimeout(() => {
        if (!blitzEnded) loadPuzzle({ freshSeed: true });
      }, 450);
      return;
    }

    stopTimer();
    playWin();
    launchConfetti(90);

    const unlocked = recordSolve({
      gameId: 'queens',
      mode,
      size: puzzle.size,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildQueensEmojiGrid(puzzle);
    const shareText = buildResultText({
      gameName: 'Queens',
      gameId: 'queens',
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
        title: mode === 'daily' ? 'Daily Queens Crowned!' : 'Queens Complete!',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">👑</div>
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
                <div class="victory-stat-val">${puzzle.size} ♛</div>
                <div class="victory-stat-lbl">Crowned</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${hintsUsed === 0 ? '✨' : hintsUsed}</div>
                <div class="victory-stat-lbl">${hintsUsed === 0 ? 'Flawless' : 'Hints'}</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="q-win-share">
                ${ICONS.share} Share Result
              </button>
              <div class="victory-actions-row">
                ${
                  mode === 'daily'
                    ? `<button class="btn btn-secondary" type="button" id="q-win-zip">Play Daily Zip</button>`
                    : `<button class="btn btn-secondary" type="button" id="q-win-next">Next Puzzle</button>`
                }
                <button class="btn btn-ghost" type="button" id="q-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#q-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#q-win-next')?.addEventListener('click', () => {
            closeModal();
            loadPuzzle({ freshSeed: true });
          });
          sheet.querySelector('#q-win-zip')?.addEventListener('click', () => {
            closeModal();
            appActions.launchGame('zip', { mode: 'daily', dateKey });
          });
          sheet.querySelector('#q-win-hub')?.addEventListener('click', () => {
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
      gameId: 'queens',
      score: blitzScore,
      solvedCount: blitzSolved,
    });
    if (blitzScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Queens Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">👑</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzSolved}</div>
              <div class="victory-stat-lbl">Boards</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${size}×${size}</div>
              <div class="victory-stat-lbl">Top Grid</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="q-blitz-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="q-blitz-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#q-blitz-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#q-blitz-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Queens',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>One Per Zone:</strong> Place exactly <strong>1 Queen ♛</strong> in every row, every column, and every colored region.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>No Touching:</strong> Queens cannot touch each other horizontally, vertically, or <strong>diagonally</strong>! (In <em>Chess Queens</em> mode, they attack full diagonals!)</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Touch Pro Tips:</strong> Tap once for <strong>×</strong>, twice for <strong>♛</strong>, or <strong>slide your finger</strong> across tiles to rapidly paint or erase × marks! Toggle <strong>Auto-X</strong> anytime.</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud(evalRes = null) {
    if (hudCountEl && evalRes) {
      hudCountEl.textContent = `♛ ${evalRes.queens.length} / ${puzzle.size}`;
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
      } else if (puzzle.fullDiagonal) {
        hudExtraEl.textContent = 'Full Diagonals';
      } else if (puzzle.blocked.length > 0) {
        hudExtraEl.textContent = `${puzzle.blocked.length} Relics`;
      } else {
        hudExtraEl.textContent = 'No Touching';
      }
    }
    if (undoBtn) {
      undoBtn.disabled = history.length === 0;
    }
    if (autoXBtn) {
      autoXBtn.classList.toggle('active', Boolean(getSettings().autoX));
    }
  }

  function renderBoardState() {
    const { merged, autoSet } = getMergedBoard();
    const evalRes = evaluateQueensBoard(puzzle, board);

    for (let i = 0; i < cellsEls.length; i++) {
      const cellEl = cellsEls[i];
      if (puzzle.blockedSet.has(i)) continue;

      const val = merged[i];
      const isConflict = evalRes.conflictCells.has(i);
      const isHintCell = Boolean(hintState && hintState.stage === 2 && hintState.cell === i);
      const isHintRegion = Boolean(hintState && hintState.region === puzzle.regions[i]);

      cellEl.classList.toggle('conflict', isConflict);
      cellEl.classList.toggle('hint-highlight', isHintCell);
      cellEl.classList.toggle('hint-region', isHintRegion);

      const contentEl = cellEl.querySelector('.q-slot');
      if (val === 2) {
        if (contentEl.dataset.state !== 'Q') {
          contentEl.dataset.state = 'Q';
          contentEl.innerHTML = `<span class="q-queen-svg">${ICONS.crown}</span>`;
        }
      } else if (val === 1 || val === 3) {
        const tag = val === 3 ? 'AX' : 'MX';
        if (contentEl.dataset.state !== tag) {
          contentEl.dataset.state = tag;
          contentEl.innerHTML = `<span class="q-mark-x ${val === 3 ? 'auto' : ''}">${ICONS.xMark}</span>`;
        }
      } else {
        if (contentEl.dataset.state !== '') {
          contentEl.dataset.state = '';
          contentEl.innerHTML = '';
        }
      }
    }

    if (hintBannerEl) {
      if (evalRes.conflictCells.size > 0) {
        const uniqueReasons = [...new Set(evalRes.conflictReasons)].join(' • ');
        hintBannerEl.textContent = `Conflict: ${uniqueReasons}`;
        hintBannerEl.classList.add('error');
      } else if (hintState?.message) {
        hintBannerEl.textContent = hintState.message;
        hintBannerEl.classList.toggle('error', hintState.type === 'error');
      } else {
        hintBannerEl.textContent = '';
        hintBannerEl.classList.remove('error');
      }
    }

    updateHud(evalRes);
    return evalRes;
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
          <button class="icon-btn" type="button" id="q-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">👑 Queens</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="q-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="q-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Queens Modes">
            ${QUEENS_MODES.map(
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
                 <div class="mode-scroll" aria-label="Board Size">
                   ${QUEENS_SIZES.map(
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
          <div class="hud-stat" id="q-hud-count">♛ 0 / ${N}</div>
          <div class="hud-stat muted" id="q-hud-extra">No Touching</div>
          <div class="hud-stat" id="q-hud-timer">⏱ 0:00</div>
        </div>

        <div class="board-stage">
          <div class="hint-banner" id="q-hint-banner"></div>
          <div class="board-frame">
            <div class="queens-grid" id="queens-grid" style="grid-template-columns: repeat(${N}, 1fr); grid-template-rows: repeat(${N}, 1fr);"></div>
          </div>
        </div>

        <div class="game-controls">
          <div class="action-row" style="grid-template-columns: repeat(5, 1fr);">
            <button class="tool-btn" type="button" id="q-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="q-clear">${ICONS.clear}<span>Clear</span></button>
            <button class="tool-btn ${settings.autoX ? 'active' : ''}" type="button" id="q-autox">${ICONS.autoX}<span>Auto-X</span></button>
            <button class="tool-btn" type="button" id="q-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="q-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#q-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#q-help').addEventListener('click', showHelpModal);
    container.querySelector('#q-sound').addEventListener('click', (e) => {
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

    undoBtn = container.querySelector('#q-undo');
    autoXBtn = container.querySelector('#q-autox');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#q-clear').addEventListener('click', handleClear);
    autoXBtn.addEventListener('click', () => {
      const next = !getSettings().autoX;
      updateSettings({ autoX: next });
      showToast(next ? 'Auto-X Enabled' : 'Auto-X Off');
      renderBoardState();
    });
    container.querySelector('#q-hint').addEventListener('click', handleHint);
    container.querySelector('#q-new').addEventListener('click', () => {
      if (mode === 'daily') {
        appActions.navigate('daily');
      } else if (mode === 'blitz') {
        startNewBlitz();
      } else {
        loadPuzzle({ freshSeed: true });
      }
    });

    gridEl = container.querySelector('#queens-grid');
    hintBannerEl = container.querySelector('#q-hint-banner');
    hudCountEl = container.querySelector('#q-hud-count');
    hudExtraEl = container.querySelector('#q-hud-extra');
    hudTimerEl = container.querySelector('#q-hud-timer');

    // Build Queens cells with bold outer region borders!
    cellsEls = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const idx = r * N + c;
        const reg = puzzle.regions[idx];
        const cell = document.createElement('div');
        const classes = ['q-cell', `reg-${reg % 10}`];

        if (puzzle.blockedSet.has(idx)) {
          classes.push('blocked');
        }
        if (r > 0 && puzzle.regions[(r - 1) * N + c] !== reg) classes.push('br-top');
        if (c > 0 && puzzle.regions[r * N + (c - 1)] !== reg) classes.push('br-left');
        if (c < N - 1 && puzzle.regions[r * N + (c + 1)] !== reg) classes.push('br-right');
        if (r < N - 1 && puzzle.regions[(r + 1) * N + c] !== reg) classes.push('br-bottom');

        cell.className = classes.join(' ');
        if (!puzzle.blockedSet.has(idx)) {
          cell.innerHTML = `
            <span class="q-pattern-tag">${REGION_SYMBOLS[reg % REGION_SYMBOLS.length]}</span>
            <div class="q-slot" data-state="" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;"></div>
          `;
        }
        gridEl.appendChild(cell);
        cellsEls.push(cell);
      }
    }

    gridEl.addEventListener('pointerdown', onPointerDown);
    gridEl.addEventListener('pointermove', onPointerMove);
    gridEl.addEventListener('pointerup', onPointerUp);
    gridEl.addEventListener('pointercancel', onPointerUp);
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

  const saved = options.resume ? getInProgress('queens') : null;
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
