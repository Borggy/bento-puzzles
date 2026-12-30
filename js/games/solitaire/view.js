// Touch-First Klondike Solitaire View — Configurable Draw 1/3 & Foundations Left/Right + Smart Tap + Auto-Finish

import {
  SUIT_SYMBOLS,
  RANK_LABELS,
  cloneState,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  generateSolitaireGame,
  canAutoFinish,
  isSolitaireWon,
  performAutoFinishStep,
  findSolitaireHint,
  buildSolitaireEmojiGrid,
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

export const SOLITAIRE_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded winnable deal synced across friends.' },
  { id: 'winnable', label: 'Winnable', desc: '100% guaranteed solvable Klondike deals.' },
  { id: 'classic', label: 'Classic', desc: 'Pure random 52-card shuffle.' },
  { id: 'vegas', label: 'Vegas', desc: '-$52 buy-in, +$5 per foundation card!' },
  { id: 'blitz', label: '3m Blitz', desc: '3-minute score rush across winning deals.' },
];

export function mountSolitaireView(container, options = {}, appActions) {
  let mode = options.mode || 'winnable';
  let dateKey = options.dateKey || getTodayKey();
  let seedCode = options.seedCode || null;

  let game = null;
  let state = null;
  let history = [];
  let selected = null; // { zone: 'waste' | 'tableau' | 'foundation', col?, index? }
  let hintState = null;
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let autoFinishHandle = null;
  let won = false;

  // Blitz state
  let blitzRemainingMs = 180000;
  let blitzTotalScore = 0;
  let blitzDealsWon = 0;
  let blitzEnded = false;

  // DOM refs
  let boardEl = null;
  let hudScoreEl = null;
  let hudMovesEl = null;
  let hudTimerEl = null;
  let hintBannerEl = null;
  let autoFinishBtn = null;
  let undoBtn = null;

  function modeMeta(id) {
    return SOLITAIRE_MODES.find((m) => m.id === id) || SOLITAIRE_MODES[0];
  }

  function effectiveDrawCount() {
    if (mode === 'daily' && game?.dailyCfg?.forcedDraw) return game.dailyCfg.forcedDraw;
    return getSettings().solitaireDraw === 3 ? 3 : 1;
  }

  function isVegas() {
    return mode === 'vegas' || game?.dailyCfg?.variant === 'vegas';
  }

  function stopTimers() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
    if (autoFinishHandle) { clearInterval(autoFinishHandle); autoFinishHandle = null; }
  }

  function startTimer() {
    if (timerHandle) clearInterval(timerHandle);
    lastTick = performance.now();
    timerHandle = setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick;
      lastTick = now;

      if (mode === 'blitz') {
        if (blitzEnded || won) return;
        blitzRemainingMs = Math.max(0, blitzRemainingMs - dt);
        updateHud();
        if (blitzRemainingMs <= 0) finishBlitz();
      } else {
        if (won) return;
        elapsedMs += dt;
        updateHud();
      }
    }, 250);
  }

  function persistProgress() {
    if (mode === 'blitz' || won || !state || state.moves === 0) return;
    saveInProgress('solitaire', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: game.seedCode,
      state: cloneState(state),
      elapsedMs,
      hintsUsed,
      label: mode === 'daily' ? `Daily Solitaire (${dateKey})` : `Solitaire ${modeMeta(mode).label}`,
    });
  }

  function loadDeal({ resumeData = null, freshSeed = false } = {}) {
    stopTimers();
    won = false;
    selected = null;
    hintState = null;

    if (mode === 'daily') {
      seedCode = null;
    } else if (freshSeed || !seedCode) {
      seedCode = randomSeedCode(5);
    }

    game = generateSolitaireGame({
      mode,
      seedCode,
      dateKey: mode === 'daily' ? dateKey : null,
    });

    const canResume =
      resumeData &&
      resumeData.mode === mode &&
      (mode !== 'daily' || resumeData.dateKey === dateKey) &&
      (mode === 'daily' || resumeData.seedCode === game.seedCode) &&
      resumeData.state;

    if (canResume) {
      state = cloneState(resumeData.state);
      elapsedMs = resumeData.elapsedMs || 0;
      hintsUsed = resumeData.hintsUsed || 0;
    } else {
      state = cloneState(game.initialState);
      elapsedMs = 0;
      hintsUsed = 0;
    }

    history = [];
    renderShell();
    renderBoard();
    startTimer();
  }

  function startNewBlitz() {
    blitzRemainingMs = 180000;
    blitzTotalScore = 0;
    blitzDealsWon = 0;
    blitzEnded = false;
    loadDeal({ freshSeed: true });
  }

  function pushHistory() {
    history.push(cloneState(state));
    if (history.length > 150) history.shift();
  }

  function handleStockTap() {
    if (won || blitzEnded || autoFinishHandle) return;
    selected = null;
    hintState = null;
    const drawN = effectiveDrawCount();

    if (state.stock.length > 0) {
      pushHistory();
      const count = Math.min(drawN, state.stock.length);
      for (let i = 0; i < count; i++) {
        const card = state.stock.pop();
        card.faceUp = true;
        state.waste.push(card);
      }
      state.moves++;
      playStep(2);
      renderBoard();
      persistProgress();
      return;
    }

    if (state.waste.length > 0) {
      // Vegas limits recycles (1 pass in Draw-1, 3 passes in Draw-3)
      if (isVegas()) {
        const maxPasses = drawN === 3 ? 2 : 0;
        if (state.recycles >= maxPasses) {
          playBump();
          showToast('Vegas pass limit reached!');
          return;
        }
      }
      pushHistory();
      while (state.waste.length > 0) {
        const card = state.waste.pop();
        card.faceUp = false;
        state.stock.push(card);
      }
      state.recycles++;
      state.moves++;
      if (!isVegas() && drawN === 1) {
        state.score = Math.max(0, state.score - 20);
      }
      playErase();
      renderBoard();
      persistProgress();
    }
  }

  function getSelectedCards(sel) {
    if (!sel) return [];
    if (sel.zone === 'waste') {
      return state.waste.length > 0 ? [state.waste[state.waste.length - 1]] : [];
    }
    if (sel.zone === 'foundation') {
      const f = state.foundations[sel.index];
      return f.length > 0 ? [f[f.length - 1]] : [];
    }
    if (sel.zone === 'tableau') {
      return state.tableau[sel.col].slice(sel.index);
    }
    return [];
  }

  function executeMove(from, to) {
    const cards = getSelectedCards(from);
    if (cards.length === 0) return false;
    const lead = cards[0];

    if (to.zone === 'foundation') {
      if (cards.length !== 1) return false;
      if (!canPlaceOnFoundation(lead, state.foundations[to.index])) return false;
      pushHistory();
      removeFromSource(from, 1);
      state.foundations[to.index].push(lead);
      state.score += isVegas() ? 5 : 10;
      if (mode === 'blitz') blitzTotalScore += 15;
      state.moves++;
      playPlaceQueen();
      afterMove();
      return true;
    }

    if (to.zone === 'tableau') {
      if (from.zone === 'tableau' && from.col === to.col) return false;
      if (!canPlaceOnTableau(lead, state.tableau[to.col])) return false;
      pushHistory();
      removeFromSource(from, cards.length);
      state.tableau[to.col].push(...cards);
      if (!isVegas()) {
        if (from.zone === 'waste') state.score += 5;
        if (from.zone === 'foundation') state.score = Math.max(0, state.score - 15);
      }
      if (mode === 'blitz' && from.zone === 'waste') blitzTotalScore += 5;
      state.moves++;
      playStep(Math.min(10, lead.rank));
      afterMove();
      return true;
    }

    return false;
  }

  function removeFromSource(from, count) {
    if (from.zone === 'waste') {
      state.waste.pop();
    } else if (from.zone === 'foundation') {
      state.foundations[from.index].pop();
    } else if (from.zone === 'tableau') {
      const col = state.tableau[from.col];
      col.splice(col.length - count, count);
      if (col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1].faceUp = true;
        if (!isVegas()) state.score += 5;
        if (mode === 'blitz') blitzTotalScore += 10;
      }
    }
  }

  function trySmartAutoMove(from) {
    const cards = getSelectedCards(from);
    if (cards.length === 0) return false;
    const lead = cards[0];

    // 1. Single card -> Foundation first (unless moving from foundation!)
    if (cards.length === 1 && from.zone !== 'foundation') {
      for (let f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(lead, state.foundations[f])) {
          return executeMove(from, { zone: 'foundation', index: f });
        }
      }
    }

    // 2. Best tableau destination (prefer non-empty stacks first, then empty slots for Kings)
    const nonEmptyCols = [];
    const emptyCols = [];
    for (let c = 0; c < 7; c++) {
      if (from.zone === 'tableau' && from.col === c) continue;
      if (canPlaceOnTableau(lead, state.tableau[c])) {
        if (state.tableau[c].length > 0) nonEmptyCols.push(c);
        else emptyCols.push(c);
      }
    }
    const targetCol = nonEmptyCols[0] ?? emptyCols[0];
    if (targetCol !== undefined) {
      // Avoid pointless King bounce from base of one empty column to another empty column
      if (from.zone === 'tableau' && from.index === 0 && state.tableau[targetCol].length === 0) {
        return false;
      }
      return executeMove(from, { zone: 'tableau', col: targetCol });
    }

    return false;
  }

  function afterMove() {
    selected = null;
    hintState = null;
    renderBoard();
    persistProgress();
    if (isSolitaireWon(state)) {
      handleWin();
    }
  }

  function handleCardOrSlotTap(target) {
    if (won || blitzEnded || autoFinishHandle) return;

    // If something is already selected, try moving to target first!
    if (selected) {
      if (target.zone === 'foundation') {
        if (executeMove(selected, target)) return;
      } else if (target.zone === 'tableau') {
        if (executeMove(selected, { zone: 'tableau', col: target.col })) return;
      }
      // If user tapped the exact same selected card again -> try smart auto-move or deselect!
      const sameSel =
        selected.zone === target.zone &&
        selected.col === target.col &&
        selected.index === target.index;
      if (sameSel) {
        selected = null;
        renderBoard();
        return;
      }
    }

    // No active selection (or tapped a different playable card): try instant smart auto-move first!
    if (target.zone === 'waste' && state.waste.length > 0) {
      if (trySmartAutoMove({ zone: 'waste' })) return;
      selected = { zone: 'waste' };
      playStep(0);
      renderBoard();
      return;
    }

    if (target.zone === 'tableau') {
      const col = state.tableau[target.col];
      if (col.length === 0) {
        selected = null;
        renderBoard();
        return;
      }
      const idx = target.index ?? col.length - 1;
      if (!col[idx]?.faceUp) {
        playBump();
        return;
      }
      const src = { zone: 'tableau', col: target.col, index: idx };
      if (trySmartAutoMove(src)) return;
      selected = src;
      playStep(0);
      renderBoard();
      return;
    }

    if (target.zone === 'foundation') {
      const f = state.foundations[target.index];
      if (f.length > 0) {
        selected = { zone: 'foundation', index: target.index };
        playStep(0);
        renderBoard();
      }
    }
  }

  function startAutoFinish() {
    if (autoFinishHandle || won || !canAutoFinish(state)) return;
    selected = null;
    hintState = null;
    let stepNum = 0;
    autoFinishHandle = setInterval(() => {
      const ok = performAutoFinishStep(state, isVegas());
      if (ok) {
        stepNum++;
        playStep(stepNum % 12);
        renderBoard();
        if (isSolitaireWon(state)) {
          clearInterval(autoFinishHandle);
          autoFinishHandle = null;
          handleWin();
        }
      } else {
        clearInterval(autoFinishHandle);
        autoFinishHandle = null;
      }
    }, 65);
  }

  function handleUndo() {
    if (won || blitzEnded || autoFinishHandle || history.length === 0) return;
    state = history.pop();
    selected = null;
    hintState = null;
    playErase();
    renderBoard();
    persistProgress();
  }

  function handleHint() {
    if (won || blitzEnded || autoFinishHandle) return;
    // Two-stage hint: Stage 1 highlights the playable source card; Stage 2 highlights the destination too!
    if (hintState && hintState.stage === 1 && hintState.to) {
      hintState = { ...hintState, stage: 2, message: hintState.fullMessage };
      playHint();
      renderBoard();
      return;
    }

    const hint = findSolitaireHint(state);
    if (!hint) return;
    hintsUsed++;
    if (!hint.to) {
      hintState = { ...hint, stage: 2, fullMessage: hint.message };
    } else {
      const nudge =
        hint.to.zone === 'foundation'
          ? 'The glowing card can move up to an Ace foundation!'
          : 'Look at the glowing card — it opens a strong move on the tableau!';
      hintState = {
        ...hint,
        stage: 1,
        fullMessage: hint.message,
        message: `${nudge} (Tap Hint again for destination)`,
      };
    }
    playHint();
    renderBoard();
  }

  function handleWin() {
    won = true;

    if (mode === 'blitz') {
      blitzDealsWon++;
      blitzTotalScore += 250;
      blitzRemainingMs = Math.min(240000, blitzRemainingMs + 30000);
      playBonus();
      showToast('Deal Cleared! +250 pts • +30s');
      setTimeout(() => {
        if (!blitzEnded) loadDeal({ freshSeed: true });
      }, 600);
      return;
    }

    stopTimers();
    playWin();
    launchConfetti(95);

    const unlocked = recordSolve({
      gameId: 'solitaire',
      mode,
      size: effectiveDrawCount(),
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      extra: { score: state.score, moves: state.moves, vegasProfit: isVegas() ? state.score : 0 },
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildSolitaireEmojiGrid(state);
    const shareText = buildResultText({
      gameName: 'Solitaire',
      gameId: 'solitaire',
      mode,
      modeLabel: `${modeMeta(mode).label} • Draw ${effectiveDrawCount()}`,
      size: effectiveDrawCount(),
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: game.seedCode,
      challengeCode: game.challengeCode,
      emojiGrid,
    });

    setTimeout(() => {
      openModal({
        title: mode === 'daily' ? 'Daily Solitaire Won!' : 'Solitaire Victory!',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">🃏</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text);">
              ${mode === 'daily' ? escapeHtml(formatDatePretty(dateKey)) : `${escapeHtml(modeMeta(mode).label)} • Draw ${effectiveDrawCount()}`}
            </div>
            ${game.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(game.challengeCode)}</div>` : ''}
            <div class="victory-stats">
              <div class="victory-stat">
                <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                <div class="victory-stat-lbl">Time</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${isVegas() ? `$${state.score}` : state.score}</div>
                <div class="victory-stat-lbl">${isVegas() ? 'Profit' : 'Score'}</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${state.moves}</div>
                <div class="victory-stat-lbl">Moves</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="sol-win-share">${ICONS.share} Share Result</button>
              <div class="victory-actions-row">
                <button class="btn btn-secondary" type="button" id="sol-win-next">New Deal</button>
                <button class="btn btn-ghost" type="button" id="sol-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#sol-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#sol-win-next')?.addEventListener('click', () => {
            closeModal();
            if (mode === 'daily') mode = 'winnable';
            loadDeal({ freshSeed: true });
          });
          sheet.querySelector('#sol-win-hub')?.addEventListener('click', () => {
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
    stopTimers();
    const { isNewBest, unlocked } = recordBlitzRun({
      gameId: 'solitaire',
      score: blitzTotalScore,
      solvedCount: blitzDealsWon,
    });
    if (blitzTotalScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Solitaire Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">🃏</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzTotalScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzDealsWon}</div>
              <div class="victory-stat-lbl">Deals Won</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${state.moves}</div>
              <div class="victory-stat-lbl">Moves</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="sol-b-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="sol-b-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#sol-b-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#sol-b-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function openQuickOptionsModal() {
    const buildBody = () => {
      const s = getSettings();
      return `
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <div class="setting-title" style="margin-bottom:6px;">Card Draw Count</div>
            <div class="segmented" style="width:100%; display:grid; grid-template-columns:1fr 1fr;">
              <button type="button" class="${s.solitaireDraw !== 3 ? 'active' : ''}" data-sdraw="1">1-Card Draw</button>
              <button type="button" class="${s.solitaireDraw === 3 ? 'active' : ''}" data-sdraw="3">3-Card Draw</button>
            </div>
          </div>
          <div>
            <div class="setting-title" style="margin-bottom:6px;">4 Ace Foundations Position</div>
            <div class="segmented" style="width:100%; display:grid; grid-template-columns:1fr 1fr;">
              <button type="button" class="${s.solitaireLayout !== 'right' ? 'active' : ''}" data-slayout="left">Top Left (Default)</button>
              <button type="button" class="${s.solitaireLayout === 'right' ? 'active' : ''}" data-slayout="right">Top Right</button>
            </div>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">
            Both options are also available anytime in Bento's main <strong>Settings</strong> tab.
          </div>
        </div>
      `;
    };

    const bind = (sheet) => {
      const refresh = () => {
        sheet.querySelector('.modal-body').innerHTML = buildBody();
        bind(sheet);
        renderBoard();
      };
      sheet.querySelectorAll('[data-sdraw]').forEach((b) =>
        b.addEventListener('click', () => {
          updateSettings({ solitaireDraw: Number(b.dataset.sdraw) });
          refresh();
        })
      );
      sheet.querySelectorAll('[data-slayout]').forEach((b) =>
        b.addEventListener('click', () => {
          updateSettings({ solitaireLayout: b.dataset.slayout });
          refresh();
        })
      );
    };

    openModal({
      title: 'Solitaire Layout & Draw',
      bodyHtml: buildBody(),
      onMount: bind,
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Solitaire',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Build the 4 Ace Piles:</strong> Stack each suit from <strong>A → K</strong> in the 4 foundation slots.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Alternating Columns:</strong> Build descending sequences alternating <strong>red &amp; black</strong> below. Empty columns accept Kings.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Quick Tap Play:</strong> Tap any card to auto-fly it to the best legal spot (or tap a card then tap a column to place manually). Tap the palette icon to switch <strong>Draw 1 / Draw 3</strong> or <strong>Aces Left / Right</strong>!</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud() {
    if (hudScoreEl) {
      if (mode === 'blitz') hudScoreEl.textContent = `★ ${blitzTotalScore} pts`;
      else if (isVegas()) hudScoreEl.textContent = `$${state.score}`;
      else hudScoreEl.textContent = `★ ${state.score}`;
    }
    if (hudMovesEl) {
      hudMovesEl.textContent = `${state.moves} moves • Draw ${effectiveDrawCount()}`;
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
    if (undoBtn) undoBtn.disabled = history.length === 0;
  }

  function renderCardHtml(card, extraCls = '', attrs = '') {
    if (!card.faceUp) {
      return `<div class="sol-card face-down ${extraCls}" ${attrs}></div>`;
    }
    const rank = RANK_LABELS[card.rank];
    const suit = SUIT_SYMBOLS[card.suit];
    return `
      <div class="sol-card face-up ${card.color} ${extraCls}" ${attrs}>
        <div class="sol-card-top">
          <span class="sol-rank">${rank}</span>
          <span class="sol-suit">${suit}</span>
        </div>
        <div class="sol-card-center">${suit}</div>
      </div>
    `;
  }

  function renderBoard() {
    if (!boardEl) return;
    const foundationsLeft = getSettings().solitaireLayout !== 'right';
    const drawN = effectiveDrawCount();

    const isHintSrc = (zone, col, index) => {
      if (!hintState?.from || hintState.from.zone !== zone) return false;
      if (zone === 'tableau') return hintState.from.col === col && hintState.from.index === index;
      return true;
    };

    // Foundations HTML (4 slots)
    const foundsHtml = state.foundations
      .map((pile, i) => {
        const isSel = selected?.zone === 'foundation' && selected.index === i;
        const isHintDst = hintState?.stage === 2 && hintState?.to?.zone === 'foundation' && hintState.to.index === i;
        const top = pile[pile.length - 1];
        return `
          <div class="sol-slot foundation ${isHintDst ? 'hint-slot' : ''}" data-found="${i}">
            ${
              top
                ? renderCardHtml(top, isSel ? 'selected' : '', `data-found="${i}"`)
                : `<span class="sol-slot-glyph">A</span>`
            }
          </div>
        `;
      })
      .join('');

    // Stock & Waste HTML (3 slots: spacer + waste + stock when foundations are left, or stock + waste + spacer when right)
    const visibleWaste = drawN === 3 ? state.waste.slice(-3) : state.waste.slice(-1);
    const wasteHtml = `
      <div class="sol-slot waste-slot" data-waste="1">
        ${visibleWaste
          .map((card, i) => {
            const isTop = i === visibleWaste.length - 1;
            const isSel = isTop && selected?.zone === 'waste';
            const isHint = isTop && isHintSrc('waste');
            const shift = drawN === 3 ? i * 12 : 0;
            return `<div class="sol-waste-item" style="transform: translateX(${foundationsLeft ? -shift : shift}px);">
              ${renderCardHtml(card, `${isSel ? 'selected' : ''} ${isHint ? 'hint-card' : ''}`, isTop ? 'data-waste="1"' : '')}
            </div>`;
          })
          .join('')}
      </div>
    `;

    const stockHint = isHintSrc('stock');
    const stockHtml = `
      <div class="sol-slot stock-slot ${stockHint ? 'hint-slot' : ''}" id="sol-stock">
        ${
          state.stock.length > 0
            ? `<div class="sol-card face-down stock-card"><span>${state.stock.length}</span></div>`
            : `<span class="sol-slot-glyph">↻</span>`
        }
      </div>
    `;

    const topRowHtml = foundationsLeft
      ? `${foundsHtml}<div class="sol-spacer"></div>${wasteHtml}${stockHtml}`
      : `${stockHtml}${wasteHtml}<div class="sol-spacer"></div>${foundsHtml}`;

    // 7 Tableau columns
    const tabHtml = state.tableau
      .map((col, cIdx) => {
        const isHintDst = hintState?.stage === 2 && hintState?.to?.zone === 'tableau' && hintState.to.col === cIdx;
        if (col.length === 0) {
          return `<div class="sol-col"><div class="sol-slot empty-col ${isHintDst ? 'hint-slot' : ''}" data-tcol="${cIdx}"><span class="sol-slot-glyph">K</span></div></div>`;
        }
        // Adaptive vertical spacing so tall stacks never clip off mobile portrait screen
        let y = 0;
        const downStep = col.length > 12 ? 8 : 11;
        const upStep = col.length > 12 ? 19 : col.length > 9 ? 22 : 26;
        const cardsHtml = col
          .map((card, rIdx) => {
            const topPx = y;
            y += card.faceUp ? upStep : downStep;
            const isSel = selected?.zone === 'tableau' && selected.col === cIdx && rIdx >= selected.index;
            const isHint = isHintSrc('tableau', cIdx, rIdx);
            return `
              <div class="sol-stack-card" style="top:${topPx}px; z-index:${rIdx + 1};">
                ${renderCardHtml(
                  card,
                  `${isSel ? 'selected' : ''} ${isHint ? 'hint-card' : ''}`,
                  `data-tcol="${cIdx}" data-tidx="${rIdx}"`
                )}
              </div>
            `;
          })
          .join('');
        return `<div class="sol-col ${isHintDst ? 'hint-col' : ''}" data-tcol="${cIdx}">${cardsHtml}</div>`;
      })
      .join('');

    boardEl.innerHTML = `
      <div class="sol-top-row">${topRowHtml}</div>
      <div class="sol-tableau">${tabHtml}</div>
    `;

    // Bind board clicks via clean pointerdown/up
    boardEl.querySelector('#sol-stock')?.addEventListener('click', handleStockTap);
    boardEl.querySelectorAll('[data-waste]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        handleCardOrSlotTap({ zone: 'waste' });
      });
    });
    boardEl.querySelectorAll('[data-found]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        handleCardOrSlotTap({ zone: 'foundation', index: Number(el.dataset.found) });
      });
    });
    boardEl.querySelectorAll('[data-tcol]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const col = Number(el.dataset.tcol);
        const idx = el.dataset.tidx !== undefined ? Number(el.dataset.tidx) : undefined;
        handleCardOrSlotTap({ zone: 'tableau', col, index: idx });
      });
    });

    if (hintBannerEl) {
      hintBannerEl.textContent = hintState?.message || '';
    }
    if (autoFinishBtn) {
      autoFinishBtn.style.display = canAutoFinish(state) ? 'inline-flex' : 'none';
    }
    updateHud();
  }

  function renderShell() {
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • ${game.dailyCfg?.label || 'Daily Deal'}`
        : mode === 'blitz'
        ? '3-Min Score Blitz'
        : `${modeMeta(mode).label}${game.challengeCode ? ` • ${game.challengeCode}` : ''}`;

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="sol-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">🃏 Solitaire</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="sol-opts" title="Draw & Ace Position" aria-label="Layout Options">
              ${ICONS.palette}
            </button>
            <button class="icon-btn" type="button" id="sol-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Solitaire Modes">
            ${SOLITAIRE_MODES.map(
              (m) => `
                <button class="chip-tab ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" type="button">
                  ${escapeHtml(m.label)}
                </button>`
            ).join('')}
          </div>
        </div>

        <div class="hud-bar">
          <div class="hud-stat" id="sol-hud-score">★ 0</div>
          <div class="hud-stat muted" id="sol-hud-moves">0 moves</div>
          <div class="hud-stat" id="sol-hud-timer">⏱ 0:00</div>
        </div>

        <div class="sol-stage">
          <div class="hint-banner" id="sol-hint-banner"></div>
          <button class="btn btn-primary btn-sm" type="button" id="sol-autofinish" style="display:none; margin-bottom:4px;">
            ✨ Auto-Finish All Cards
          </button>
          <div class="sol-felt" id="sol-board"></div>
        </div>

        <div class="game-controls">
          <div class="action-row">
            <button class="tool-btn" type="button" id="sol-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="sol-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="sol-restart">${ICONS.clear}<span>Reset</span></button>
            <button class="tool-btn" type="button" id="sol-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#sol-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#sol-opts').addEventListener('click', openQuickOptionsModal);
    container.querySelector('#sol-help').addEventListener('click', showHelpModal);

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.mode;
        if (next === mode) return;
        mode = next;
        if (mode === 'blitz') startNewBlitz();
        else {
          if (mode === 'daily') dateKey = getTodayKey();
          loadDeal({ freshSeed: true });
        }
      });
    });

    undoBtn = container.querySelector('#sol-undo');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#sol-hint').addEventListener('click', handleHint);
    container.querySelector('#sol-restart').addEventListener('click', () => {
      clearInProgress('solitaire');
      state = cloneState(game.initialState);
      history = [];
      selected = null;
      hintState = null;
      elapsedMs = 0;
      playErase();
      renderBoard();
    });
    container.querySelector('#sol-new').addEventListener('click', () => {
      if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'blitz') startNewBlitz();
      else loadDeal({ freshSeed: true });
    });

    boardEl = container.querySelector('#sol-board');
    hudScoreEl = container.querySelector('#sol-hud-score');
    hudMovesEl = container.querySelector('#sol-hud-moves');
    hudTimerEl = container.querySelector('#sol-hud-timer');
    hintBannerEl = container.querySelector('#sol-hint-banner');
    autoFinishBtn = container.querySelector('#sol-autofinish');
    autoFinishBtn.addEventListener('click', startAutoFinish);

    boardEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  const saved = options.resume ? getInProgress('solitaire') : null;
  if (mode === 'blitz') startNewBlitz();
  else loadDeal({ resumeData: saved });

  return function unmount() {
    stopTimers();
    persistProgress();
  };
}
