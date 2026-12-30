// Interactive Touch-First Bridges (Hashi) Game View — Swipe-to-Bridge, Tap-Tap & Direct Lane Tap!

import {
  generateBridgesPuzzle,
  evaluateBridgesBoard,
  hasCrossingBridge,
  getBridgesHint,
  buildBridgesEmojiGrid,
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

export const BRIDGES_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded island network shared with friends.' },
  { id: 'classic', label: 'Classic', desc: 'Connect islands with 1 or 2 bridges (7×7 to 10×10).' },
  { id: 'triple', label: 'Triple Span', desc: 'Heavy-duty spans allow up to 3 parallel bridges!' },
  { id: 'mystery', label: 'Mystery Isles', desc: 'Hidden ? islands — deduce their count via logic!' },
  { id: 'blitz', label: 'Blitz', desc: '2-minute speedrun! +15s bonus per island map.' },
];

const BRIDGES_SIZES = [
  { size: 7, label: '7×7 Harbor' },
  { size: 8, label: '8×8 Std' },
  { size: 9, label: '9×9 Tricky' },
  { size: 10, label: '10×10 Grand' },
];

export function mountBridgesView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let size = options.size || (mode === 'blitz' ? 6 : 8);
  let seedCode = options.seedCode || null;

  let puzzle = null;
  let weights = [];
  let history = [];
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let solved = false;
  let selectedIsland = -1;
  let hintState = null;
  let bumpEdgeId = -1;

  // Blitz state
  let blitzRemainingMs = 120000;
  let blitzScore = 0;
  let blitzSolved = 0;
  let blitzEnded = false;

  // DOM refs
  let svgEl = null;
  let hintBannerEl = null;
  let hudIslandsEl = null;
  let hudExtraEl = null;
  let hudTimerEl = null;
  let undoBtn = null;

  // Swipe gesture state
  let swipeState = null; // { pointerId, islandId, startX, startY, committed }

  function modeMeta(id) {
    return BRIDGES_MODES.find((m) => m.id === id) || BRIDGES_MODES[0];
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
    if (!weights.some((w) => w > 0)) return;
    saveInProgress('bridges', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      size: puzzle.size,
      seedCode: puzzle.seedCode,
      weights: weights.slice(),
      elapsedMs,
      hintsUsed,
      label: mode === 'daily' ? `Daily Bridges (${dateKey})` : `Bridges ${modeMeta(mode).label} ${puzzle.size}×${puzzle.size}`,
    });
  }

  function loadPuzzle({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    solved = false;
    selectedIsland = -1;
    hintState = null;
    bumpEdgeId = -1;

    if (mode === 'blitz') {
      size = blitzSolved < 2 ? 6 : blitzSolved < 5 ? 7 : 8;
      seedCode = randomSeedCode(5);
    } else if (mode === 'daily') {
      seedCode = null;
    } else if (freshSeed || !seedCode) {
      seedCode = randomSeedCode(5);
    }

    puzzle = generateBridgesPuzzle({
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
      Array.isArray(resumeData.weights) &&
      resumeData.weights.length === puzzle.edges.length
    ) {
      weights = resumeData.weights.slice();
      elapsedMs = resumeData.elapsedMs || 0;
      hintsUsed = resumeData.hintsUsed || 0;
    } else {
      weights = new Array(puzzle.edges.length).fill(0);
      elapsedMs = 0;
      hintsUsed = 0;
    }

    history = [];
    renderShell();
    renderSvgBoard();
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
    history.push(weights.slice());
    if (history.length > 120) history.shift();
  }

  function findEdgeBetween(u, v) {
    for (const eId of puzzle.incident[u]) {
      const e = puzzle.edges[eId];
      if ((e.a === u && e.b === v) || (e.a === v && e.b === u)) return eId;
    }
    return -1;
  }

  function findEdgeInDirection(u, dir) {
    const src = puzzle.islands[u];
    for (const eId of puzzle.incident[u]) {
      const e = puzzle.edges[eId];
      const other = puzzle.islands[e.a === u ? e.b : e.a];
      if (dir === 'up' && other.c === src.c && other.r < src.r) return eId;
      if (dir === 'down' && other.c === src.c && other.r > src.r) return eId;
      if (dir === 'left' && other.r === src.r && other.c < src.c) return eId;
      if (dir === 'right' && other.r === src.r && other.c > src.c) return eId;
    }
    return -1;
  }

  function cycleEdge(eId) {
    if (solved || blitzEnded || eId < 0) return;

    if (weights[eId] === 0 && hasCrossingBridge(puzzle, weights, eId)) {
      bumpEdgeId = eId;
      playBump();
      renderSvgBoard();
      setTimeout(() => {
        bumpEdgeId = -1;
        renderSvgBoard();
      }, 260);
      return;
    }

    pushHistory();
    hintState = null;
    const next = (weights[eId] + 1) % (puzzle.maxBridges + 1);
    weights[eId] = next;

    if (next === 0) playErase();
    else if (next === puzzle.maxBridges) playPlaceQueen();
    else playStep(next * 2);

    const ev = renderSvgBoard();
    persistProgress();
    if (ev.isSolved) handleVictory();
  }

  function handleIslandTap(islId) {
    if (solved || blitzEnded) return;
    if (selectedIsland === -1) {
      selectedIsland = islId;
      playStep(0);
      renderSvgBoard();
      return;
    }
    if (selectedIsland === islId) {
      selectedIsland = -1;
      renderSvgBoard();
      return;
    }
    const eId = findEdgeBetween(selectedIsland, islId);
    if (eId !== -1) {
      selectedIsland = -1;
      cycleEdge(eId);
    } else {
      selectedIsland = islId;
      playStep(0);
      renderSvgBoard();
    }
  }

  function handleUndo() {
    if (solved || blitzEnded || history.length === 0) return;
    weights = history.pop();
    selectedIsland = -1;
    hintState = null;
    playErase();
    renderSvgBoard();
    persistProgress();
  }

  function handleClear() {
    if (solved || blitzEnded) return;
    if (!weights.some((w) => w > 0)) return;
    pushHistory();
    weights = new Array(puzzle.edges.length).fill(0);
    selectedIsland = -1;
    hintState = null;
    playErase();
    renderSvgBoard();
    clearInProgress('bridges');
  }

  function handleHint() {
    if (solved || blitzEnded) return;
    // Two-stage hint: Stage 1 highlights the island to inspect; Stage 2 highlights the exact span!
    if (hintState && hintState.stage === 1) {
      hintState = {
        ...hintState,
        stage: 2,
        message: hintState.fullMessage,
      };
      playHint();
      renderSvgBoard();
      return;
    }

    const hint = getBridgesHint(puzzle, weights);
    if (!hint) return;
    hintsUsed++;
    selectedIsland = -1;

    if (hint.type === 'error') {
      hintState = { ...hint, stage: 2, fullMessage: hint.message };
    } else {
      const focusIslandId = hint.islands?.[0];
      const isl = puzzle.islands[focusIslandId];
      const label = isl && !isl.mystery ? `Island ${isl.target}` : 'the highlighted island';
      hintState = {
        ...hint,
        stage: 1,
        fullMessage: hint.message,
        message: `Inspect ${label} — count its remaining bridges vs. open directions! (Tap Hint again to show span)`,
      };
    }
    playHint();
    renderSvgBoard();
  }

  function handleVictory() {
    solved = true;
    selectedIsland = -1;

    if (mode === 'blitz') {
      blitzSolved++;
      const gained = 120 + puzzle.size * 25 + blitzSolved * 20;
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
      gameId: 'bridges',
      mode,
      size: puzzle.size,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildBridgesEmojiGrid(puzzle);
    const shareText = buildResultText({
      gameName: 'Bridges',
      gameId: 'bridges',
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
        title: mode === 'daily' ? 'Daily Bridges Linked!' : 'All Islands Connected!',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">🌉</div>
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
                <div class="victory-stat-val">${puzzle.islands.length}</div>
                <div class="victory-stat-lbl">Islands</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${hintsUsed === 0 ? '✨' : hintsUsed}</div>
                <div class="victory-stat-lbl">${hintsUsed === 0 ? 'Flawless' : 'Hints'}</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="b-win-share">
                ${ICONS.share} Share Result
              </button>
              <div class="victory-actions-row">
                ${
                  mode === 'daily'
                    ? `<button class="btn btn-secondary" type="button" id="b-win-daily">Daily Archive</button>`
                    : `<button class="btn btn-secondary" type="button" id="b-win-next">Next Map</button>`
                }
                <button class="btn btn-ghost" type="button" id="b-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#b-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#b-win-next')?.addEventListener('click', () => {
            closeModal();
            loadPuzzle({ freshSeed: true });
          });
          sheet.querySelector('#b-win-daily')?.addEventListener('click', () => {
            closeModal();
            appActions.navigate('daily');
          });
          sheet.querySelector('#b-win-hub')?.addEventListener('click', () => {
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
      gameId: 'bridges',
      score: blitzScore,
      solvedCount: blitzSolved,
    });
    if (blitzScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Bridges Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">🌉</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzSolved}</div>
              <div class="victory-stat-lbl">Maps</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${size}×${size}</div>
              <div class="victory-stat-lbl">Top Grid</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="b-blitz-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="b-blitz-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#b-blitz-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#b-blitz-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Bridges',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Match Each Number:</strong> Every island's number tells you the exact total bridges connected to it (up to <strong>${puzzle.maxBridges}</strong> per span).</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>No Crossing &amp; One Network:</strong> Bridges run strictly horizontally or vertically, cannot cross each other, and must link <strong>all islands</strong> into one connected group.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Fast Touch Controls:</strong> <strong>Swipe</strong> from an island toward a neighbor, <strong>tap the lane</strong> between two islands, or <strong>tap two islands</strong> to cycle 1 → 2${puzzle.maxBridges === 3 ? ' → 3' : ''} → clear!</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud(ev = null) {
    if (hudIslandsEl && ev) {
      hudIslandsEl.textContent = `🏝 ${ev.satisfiedCount} / ${puzzle.islands.length}`;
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
      } else if (puzzle.maxBridges === 3) {
        hudExtraEl.textContent = 'Max 3 / span';
      } else if (puzzle.mysteryIds.size > 0) {
        hudExtraEl.textContent = `${puzzle.mysteryIds.size} Mystery ?`;
      } else {
        hudExtraEl.textContent = 'Max 2 / span';
      }
    }
    if (undoBtn) {
      undoBtn.disabled = history.length === 0;
    }
  }

  function renderSvgBoard() {
    const N = puzzle.size;
    const ev = evaluateBridgesBoard(puzzle, weights);
    const step = 1000 / N;
    const radius = step * 0.37;
    const lineW = Math.max(5.5, step * 0.085);
    const doubleGap = lineW * 1.15;

    const cx = (c) => (c + 0.5) * step;
    const cy = (r) => (r + 0.5) * step;

    // 1. Subtle water grid dots
    let dotsHtml = '';
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        dotsHtml += `<circle class="bridge-grid-dot" cx="${cx(c)}" cy="${cy(r)}" r="3.5" />`;
      }
    }

    // 2. Neighbor guide lines for selected island + clickable bridge lanes + active bridges
    const selectedNeighbors = new Set();
    let lanesHtml = '';
    let bridgesHtml = '';

    for (let eId = 0; eId < puzzle.edges.length; eId++) {
      const e = puzzle.edges[eId];
      const x1 = cx(e.c1);
      const y1 = cy(e.r1);
      const x2 = cx(e.c2);
      const y2 = cy(e.r2);
      const w = weights[eId] || 0;
      const blocked = w === 0 && hasCrossingBridge(puzzle, weights, eId);

      const involvesSelected =
        selectedIsland !== -1 && (e.a === selectedIsland || e.b === selectedIsland);
      if (involvesSelected && !blocked) {
        selectedNeighbors.add(e.a === selectedIsland ? e.b : e.a);
        lanesHtml += `<line class="bridge-guide" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineW * 0.8}" />`;
      }

      // Generous invisible touch corridor between islands (trimmed slightly outside island circles)
      if (!blocked || w > 0) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len > radius * 2.1) {
          const trim = (radius * 1.05) / len;
          const hx1 = x1 + dx * trim;
          const hy1 = y1 + dy * trim;
          const hx2 = x2 - dx * trim;
          const hy2 = y2 - dy * trim;
          lanesHtml += `<line class="bridge-lane-hit" data-edge="${eId}" x1="${hx1}" y1="${hy1}" x2="${hx2}" y2="${hy2}" stroke-width="${step * 0.56}" />`;
        }
      }

      // Render active single / double / triple bridges (or hint / bump flash)
      const isHintEdge = Boolean(hintState && hintState.stage === 2 && hintState.edgeId === eId);
      const isBump = bumpEdgeId === eId;
      const bothSat = ev.satisfiedIslands.has(e.a) && ev.satisfiedIslands.has(e.b);
      const lineCls = `bridge-line ${bothSat && !isHintEdge ? 'satisfied' : ''} ${isHintEdge ? 'hint-bridge' : ''} ${isBump ? 'bump' : ''}`;

      const drawCount = w > 0 ? w : isHintEdge || isBump ? 1 : 0;
      if (drawCount > 0) {
        const offsets =
          drawCount === 1
            ? [0]
            : drawCount === 2
            ? [-doubleGap, doubleGap]
            : [-doubleGap * 1.65, 0, doubleGap * 1.65];

        for (const off of offsets) {
          const ox = e.orientation === 'v' ? off : 0;
          const oy = e.orientation === 'h' ? off : 0;
          bridgesHtml += `<line class="${lineCls}" x1="${x1 + ox}" y1="${y1 + oy}" x2="${x2 + ox}" y2="${y2 + oy}" stroke-width="${drawCount === 3 ? lineW * 0.82 : lineW}" />`;
        }
      }
    }

    // 3. Island nodes
    let islandsHtml = '';
    const fontSize = Math.max(24, Math.min(48, radius * 1.05));
    for (const isl of puzzle.islands) {
      const ix = cx(isl.c);
      const iy = cy(isl.r);
      const classes = ['island-group'];
      if (selectedIsland === isl.id) classes.push('selected');
      if (selectedNeighbors.has(isl.id)) classes.push('neighbor-target');
      if (ev.overIslands.has(isl.id)) classes.push('over');
      else if (ev.satisfiedIslands.has(isl.id)) classes.push('satisfied');
      if (ev.disconnectedIslands.has(isl.id)) classes.push('disconnected');
      if (
        hintState &&
        (hintState.stage === 2
          ? hintState.islands?.includes(isl.id)
          : hintState.islands?.[0] === isl.id)
      ) {
        classes.push('hint-island');
      }

      const label = isl.mystery ? '?' : String(isl.target);
      islandsHtml += `
        <g class="${classes.join(' ')}" data-island="${isl.id}">
          <circle class="island-circle" cx="${ix}" cy="${iy}" r="${radius}" />
          <text class="island-label" x="${ix}" y="${iy}" font-size="${fontSize}">${label}</text>
        </g>
      `;
    }

    svgEl.innerHTML = `${dotsHtml}${lanesHtml}${bridgesHtml}${islandsHtml}`;

    if (hintBannerEl) {
      if (ev.overIslands.size > 0) {
        hintBannerEl.textContent = 'An island has too many bridges — tap a span to reduce it!';
        hintBannerEl.classList.add('error');
      } else if (ev.allTargetsMet && !ev.isConnected) {
        hintBannerEl.textContent = 'All counts match, but the islands must form ONE connected network!';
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

  function renderShell() {
    const N = puzzle.size;
    const settings = getSettings();
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • ${puzzle.dailyLabel || ''} ${N}×${N}`
        : mode === 'blitz'
        ? `Speedrun • ${N}×${N} Map`
        : `${modeMeta(mode).label} • ${N}×${N}${puzzle.challengeCode ? ` • ${puzzle.challengeCode}` : ''}`;

    const showSizes = mode !== 'daily' && mode !== 'blitz';

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="b-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">🌉 Bridges</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="b-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="b-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Bridges Modes">
            ${BRIDGES_MODES.map(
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
                 <div class="mode-scroll" aria-label="Map Size">
                   ${BRIDGES_SIZES.map(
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
          <div class="hud-stat" id="b-hud-islands">🏝 0 / ${puzzle.islands.length}</div>
          <div class="hud-stat muted" id="b-hud-extra">Max ${puzzle.maxBridges} / span</div>
          <div class="hud-stat" id="b-hud-timer">⏱ 0:00</div>
        </div>

        <div class="board-stage">
          <div class="hint-banner" id="b-hint-banner"></div>
          <div class="board-frame">
            <div class="bridges-board-wrap">
              <svg class="bridges-svg" id="bridges-svg" viewBox="0 0 1000 1000"></svg>
            </div>
          </div>
        </div>

        <div class="game-controls">
          <div class="action-row">
            <button class="tool-btn" type="button" id="b-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="b-clear">${ICONS.clear}<span>Clear</span></button>
            <button class="tool-btn" type="button" id="b-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="b-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#b-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#b-help').addEventListener('click', showHelpModal);
    container.querySelector('#b-sound').addEventListener('click', (e) => {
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

    undoBtn = container.querySelector('#b-undo');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#b-clear').addEventListener('click', handleClear);
    container.querySelector('#b-hint').addEventListener('click', handleHint);
    container.querySelector('#b-new').addEventListener('click', () => {
      if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'blitz') startNewBlitz();
      else loadPuzzle({ freshSeed: true });
    });

    svgEl = container.querySelector('#bridges-svg');
    hintBannerEl = container.querySelector('#b-hint-banner');
    hudIslandsEl = container.querySelector('#b-hud-islands');
    hudExtraEl = container.querySelector('#b-hud-extra');
    hudTimerEl = container.querySelector('#b-hud-timer');

    // Unified touch gesture handler: Swipe-from-island + Tap-island + Direct Tap-lane!
    svgEl.addEventListener('pointerdown', (e) => {
      if (solved || blitzEnded) return;
      e.preventDefault();
      try {
        svgEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events
      }
      const islGroup = e.target.closest?.('[data-island]');
      if (islGroup) {
        swipeState = {
          pointerId: e.pointerId,
          islandId: Number(islGroup.dataset.island),
          startX: e.clientX,
          startY: e.clientY,
          committed: false,
        };
        return;
      }
      const lane = e.target.closest?.('[data-edge]');
      if (lane) {
        selectedIsland = -1;
        cycleEdge(Number(lane.dataset.edge));
      } else if (selectedIsland !== -1) {
        selectedIsland = -1;
        renderSvgBoard();
      }
    });

    svgEl.addEventListener('pointermove', (e) => {
      if (!swipeState || e.pointerId !== swipeState.pointerId || swipeState.committed) return;
      e.preventDefault();
      const dx = e.clientX - swipeState.startX;
      const dy = e.clientY - swipeState.startY;
      if (Math.hypot(dx, dy) < 20) return;

      const dir =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
          ? 'down'
          : 'up';

      swipeState.committed = true;
      selectedIsland = -1;
      const eId = findEdgeInDirection(swipeState.islandId, dir);
      if (eId !== -1) {
        cycleEdge(eId);
      } else {
        playBump();
      }
    });

    svgEl.addEventListener('pointerup', (e) => {
      if (!swipeState || e.pointerId !== swipeState.pointerId) return;
      const wasTap = !swipeState.committed;
      const islId = swipeState.islandId;
      swipeState = null;
      if (wasTap) {
        handleIslandTap(islId);
      }
    });

    svgEl.addEventListener('pointercancel', () => {
      swipeState = null;
    });

    svgEl.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    svgEl.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    svgEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  function onKeyDown(e) {
    if (solved || blitzEnded) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleUndo();
    } else if (e.key === 'Escape' && selectedIsland !== -1) {
      selectedIsland = -1;
      renderSvgBoard();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  const saved = options.resume ? getInProgress('bridges') : null;
  if (mode === 'blitz') startNewBlitz();
  else loadPuzzle({ resumeData: saved });

  return function unmount() {
    stopTimer();
    persistProgress();
    window.removeEventListener('keydown', onKeyDown);
  };
}
