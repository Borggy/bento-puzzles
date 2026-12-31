// Interactive Touch-First Puzzle Golf View — Shot Cards, Aim Previews, Daily 3-Hole & 9-Hole Tour!

import {
  GOLF_DIRS,
  simulateShot,
  generateGolfHole,
  getDailyGolfConfig,
  getGolfHint,
  buildGolfEmojiCard,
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

export const GOLF_MODES = [
  { id: 'daily', label: 'Daily 3-Hole', desc: 'Date-seeded 3-hole scorecard shared with friends.' },
  { id: 'classic', label: 'Classic', desc: 'Single logic golf holes from Par 2 up to Par 5.' },
  { id: 'tour', label: '9-Hole Tour', desc: 'Full 9-hole procedural course with live scorecard!' },
  { id: 'water', label: 'Water Links', desc: 'Island-hopping water courses built for Chip lobs.' },
  { id: 'blitz', label: 'Blitz', desc: '2-minute speed golf! +15s bonus per sunk hole.' },
];

const PAR_CHOICES = [
  { par: 2, size: 6, label: 'Par 2 Pitch' },
  { par: 3, size: 7, label: 'Par 3 Iron' },
  { par: 4, size: 7, label: 'Par 4 Driver' },
  { par: 5, size: 8, label: 'Par 5 Tour' },
];

export function mountGolfView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let chosenPar = options.size || 3;
  let seedCode = options.seedCode || null;

  // Multi-hole course state (Daily 3-hole or 9-Hole Tour)
  let totalHoles = 1;
  let currentHoleNum = 1;
  let courseResults = [];

  let hole = null;
  let ballIdx = 0;
  let remainingCards = [];
  let selectedCardIdx = -1;
  let strokesThisHole = 0;
  let history = [];
  let trailCells = [];
  let hintState = null;
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let holeSunk = false;

  // Blitz state
  let blitzRemainingMs = 120000;
  let blitzScore = 0;
  let blitzSunk = 0;
  let blitzEnded = false;

  // DOM refs
  let gridEl = null;
  let handEl = null;
  let hintBannerEl = null;
  let hudHoleEl = null;
  let hudStrokesEl = null;
  let hudTimerEl = null;
  let undoBtn = null;

  function modeMeta(id) {
    return GOLF_MODES.find((m) => m.id === id) || GOLF_MODES[0];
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
        if (blitzEnded || holeSunk) return;
        blitzRemainingMs = Math.max(0, blitzRemainingMs - dt);
        updateHud();
        if (blitzRemainingMs <= 0) finishBlitz();
      } else {
        if (holeSunk && currentHoleNum >= totalHoles) return;
        elapsedMs += dt;
        updateHud();
      }
    }, 200);
  }

  function startCourse({ freshSeed = false } = {}) {
    stopTimer();
    courseResults = [];
    currentHoleNum = 1;
    elapsedMs = 0;
    hintsUsed = 0;

    if (mode === 'daily') {
      const cfg = getDailyGolfConfig(dateKey);
      totalHoles = cfg.holes;
      seedCode = null;
    } else if (mode === 'tour') {
      totalHoles = 9;
      if (freshSeed || !seedCode) seedCode = randomSeedCode(5);
    } else if (mode === 'blitz') {
      totalHoles = 999;
      seedCode = randomSeedCode(5);
    } else {
      totalHoles = 1;
      if (freshSeed || !seedCode) seedCode = randomSeedCode(5);
    }

    loadCurrentHole();
    startTimer();
  }

  function loadCurrentHole() {
    holeSunk = false;
    selectedCardIdx = -1;
    strokesThisHole = 0;
    history = [];
    trailCells = [];
    hintState = null;

    let par = chosenPar;
    let size = PAR_CHOICES.find((p) => p.par === chosenPar)?.size || 7;
    let variant = mode === 'water' ? 'water' : 'classic';

    if (mode === 'daily') {
      const cfg = getDailyGolfConfig(dateKey);
      par = cfg.pars[(currentHoleNum - 1) % cfg.pars.length];
      size = cfg.size;
      variant = cfg.variant;
    } else if (mode === 'tour') {
      const tourPars = [2, 3, 3, 4, 3, 4, 3, 4, 5];
      par = tourPars[(currentHoleNum - 1) % tourPars.length];
      size = par >= 5 ? 8 : par >= 3 ? 7 : 6;
      variant = currentHoleNum === 4 || currentHoleNum === 7 ? 'water' : 'classic';
    } else if (mode === 'blitz') {
      par = blitzSunk < 2 ? 2 : blitzSunk < 5 ? 3 : 4;
      size = par <= 2 ? 6 : 7;
      seedCode = randomSeedCode(5);
    }

    hole = generateGolfHole({
      mode,
      par,
      size,
      variant,
      holeNumber: currentHoleNum,
      seedCode,
      dateKey: mode === 'daily' ? dateKey : null,
    });

    ballIdx = hole.startIdx;
    remainingCards = hole.cards.map((c) => ({ ...c }));
    // Auto-select the first card if only 1 remains
    if (remainingCards.length === 1) selectedCardIdx = 0;

    renderShell();
    renderBoard();
  }

  function startNewBlitz() {
    blitzRemainingMs = 120000;
    blitzScore = 0;
    blitzSunk = 0;
    blitzEnded = false;
    startCourse({ freshSeed: true });
  }

  function executeShot(dirId) {
    if (holeSunk || blitzEnded || selectedCardIdx < 0 || selectedCardIdx >= remainingCards.length) return;
    const card = remainingCards[selectedCardIdx];
    const res = simulateShot(hole.size, hole.grid, ballIdx, card, dirId);

    if (!res.valid) {
      playBump();
      if (res.hazard === 'water') showToast('Splash! Use a Chip card to fly over water.');
      else if (res.hazard === 'wall') showToast('Blocked by hedge!');
      else showToast("Can't shoot that way!");
      return;
    }

    history.push({
      ballIdx,
      remainingCards: remainingCards.map((c) => ({ ...c })),
      strokesThisHole,
      trailCells: trailCells.slice(),
    });

    ballIdx = res.endIdx;
    remainingCards.splice(selectedCardIdx, 1);
    strokesThisHole++;
    trailCells = res.path.map((p) => p.r * hole.size + p.c);
    selectedCardIdx = remainingCards.length === 1 ? 0 : -1;
    hintState = null;

    if (res.sunk) {
      holeSunk = true;
      playPlaceQueen();
      renderBoard();
      onHoleSunk();
    } else {
      playStep(card.chip > 0 ? 7 : 3);
      renderBoard();
      if (remainingCards.length === 0) {
        showToast('Out of cards — tap Undo or Reset Hole!');
      }
    }
  }

  function onHoleSunk() {
    if (mode === 'blitz') {
      blitzSunk++;
      const gained = 100 + hole.par * 35 + blitzSunk * 15;
      blitzScore += gained;
      blitzRemainingMs = Math.min(180000, blitzRemainingMs + 15000);
      playBonus();
      showToast(`⛳ Sunk! +${gained} pts • +15s`);
      setTimeout(() => {
        if (!blitzEnded) {
          currentHoleNum++;
          loadCurrentHole();
        }
      }, 520);
      return;
    }

    courseResults.push({ par: hole.par, strokes: strokesThisHole });

    if (currentHoleNum < totalHoles) {
      playBonus();
      showToast(`⛳ Hole ${currentHoleNum} Sunk! On to Hole ${currentHoleNum + 1}`);
      setTimeout(() => {
        currentHoleNum++;
        loadCurrentHole();
      }, 650);
      return;
    }

    // Course Complete!
    stopTimer();
    playWin();
    launchConfetti(90);

    const totalPar = courseResults.reduce((s, r) => s + r.par, 0);
    const totalStrokes = courseResults.reduce((s, r) => s + r.strokes, 0);

    const unlocked = recordSolve({
      gameId: 'golf',
      mode,
      size: mode === 'tour' ? 9 : hole.par,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      extra: { totalPar, totalStrokes },
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildGolfEmojiCard(courseResults);
    const shareText = buildResultText({
      gameName: 'Puzzle Golf',
      gameId: 'golf',
      mode,
      modeLabel: modeMeta(mode).label,
      size: totalHoles,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: hole.seedCode,
      challengeCode: hole.challengeCode,
      emojiGrid,
    });

    setTimeout(() => {
      openModal({
        title: mode === 'daily' ? 'Daily Course Complete!' : totalHoles > 1 ? '9-Hole Tour Complete!' : 'Hole Sunk! ⛳',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">⛳</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text);">
              ${mode === 'daily' ? escapeHtml(formatDatePretty(dateKey)) : `${escapeHtml(modeMeta(mode).label)} • ${totalHoles} Hole${totalHoles === 1 ? '' : 's'}`}
            </div>
            ${hole.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(hole.challengeCode)}</div>` : ''}
            <div class="victory-stats">
              <div class="victory-stat">
                <div class="victory-stat-val">${totalStrokes} / ${totalPar}</div>
                <div class="victory-stat-lbl">Score / Par</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                <div class="victory-stat-lbl">Time</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${hintsUsed === 0 ? '✨' : hintsUsed}</div>
                <div class="victory-stat-lbl">${hintsUsed === 0 ? 'Flawless' : 'Hints'}</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="g-win-share">${ICONS.share} Share Scorecard</button>
              <div class="victory-actions-row">
                <button class="btn btn-secondary" type="button" id="g-win-next">${mode === 'daily' ? 'Daily Archive' : 'Next Hole'}</button>
                <button class="btn btn-ghost" type="button" id="g-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#g-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#g-win-next')?.addEventListener('click', () => {
            closeModal();
            if (mode === 'daily') appActions.navigate('daily');
            else startCourse({ freshSeed: true });
          });
          sheet.querySelector('#g-win-hub')?.addEventListener('click', () => {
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
      gameId: 'golf',
      score: blitzScore,
      solvedCount: blitzSunk,
    });
    if (blitzScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Golf Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">⛳</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzSunk}</div>
              <div class="victory-stat-lbl">Holes Sunk</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">Par ${hole.par}</div>
              <div class="victory-stat-lbl">Top Par</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="g-b-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="g-b-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#g-b-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#g-b-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function handleUndo() {
    if (holeSunk || blitzEnded || history.length === 0) return;
    const prev = history.pop();
    ballIdx = prev.ballIdx;
    remainingCards = prev.remainingCards;
    strokesThisHole = prev.strokesThisHole;
    trailCells = prev.trailCells;
    selectedCardIdx = -1;
    hintState = null;
    playErase();
    renderBoard();
  }

  function handleResetHole() {
    if (holeSunk || blitzEnded) return;
    ballIdx = hole.startIdx;
    remainingCards = hole.cards.map((c) => ({ ...c }));
    strokesThisHole = 0;
    history = [];
    trailCells = [];
    selectedCardIdx = remainingCards.length === 1 ? 0 : -1;
    hintState = null;
    playErase();
    renderBoard();
  }

  function handleHint() {
    if (holeSunk || blitzEnded) return;
    // Two-stage hint: Stage 1 highlights the card to select; Stage 2 highlights the landing target!
    if (hintState && hintState.stage === 1 && hintState.cardIndex >= 0) {
      selectedCardIdx = hintState.cardIndex;
      hintState = { ...hintState, stage: 2, message: hintState.revealMessage };
      playHint();
      renderBoard();
      return;
    }

    const hint = getGolfHint(hole, ballIdx, remainingCards);
    hintsUsed++;
    if (hint.type === 'error') {
      hintState = { ...hint, stage: 2, message: hint.nudgeMessage };
    } else {
      hintState = {
        ...hint,
        stage: 1,
        message: `${hint.nudgeMessage} (Tap Hint again for direction)`,
      };
    }
    playHint();
    renderBoard();
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Puzzle Golf',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Pick a Shot Card:</strong> Tap a card below (<em>Roll</em>, <em>Chip</em>, or <em>Hop+Roll</em>), then tap one of the glowing aim targets (or swipe!) to shoot.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Course Hazards:</strong> <strong>Water 🌊</strong> can only be hopped with a <strong>Chip</strong>. <strong>Sand 🟨</strong> stops rolling immediately. <strong>Hedges 🌲</strong> bounce rolling balls back for bank shots! <strong>Slopes ›</strong> slide you 1 extra tile.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Sink the Cup ⛳:</strong> Finish your shot resting right on the red flag to complete the hole!</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud() {
    if (hudHoleEl) {
      hudHoleEl.textContent =
        totalHoles > 1 && mode !== 'blitz'
          ? `⛳ Hole ${currentHoleNum}/${totalHoles} • Par ${hole.par}`
          : `⛳ Par ${hole.par}`;
    }
    if (hudStrokesEl) {
      hudStrokesEl.textContent =
        mode === 'blitz'
          ? `★ ${blitzScore} pts (${blitzSunk})`
          : `${remainingCards.length} card${remainingCards.length === 1 ? '' : 's'} left`;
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

  function renderBoard() {
    if (!gridEl || !handEl) return;
    const N = hole.size;

    // Compute valid landing previews for currently selected card
    const aimMap = new Map(); // endIdx -> dirId
    if (selectedCardIdx >= 0 && selectedCardIdx < remainingCards.length && !holeSunk) {
      const card = remainingCards[selectedCardIdx];
      for (let d = 0; d < 4; d++) {
        const res = simulateShot(N, hole.grid, ballIdx, card, d);
        if (res.valid) {
          aimMap.set(res.endIdx, d);
        }
      }
    }

    const trailSet = new Set(trailCells);
    let cellsHtml = '';
    for (let i = 0; i < N * N; i++) {
      const tile = hole.grid[i];
      const isBall = i === ballIdx;
      const isHole = tile === 'H';
      const aimDir = aimMap.has(i) ? aimMap.get(i) : -1;
      const isHintTarget = hintState && hintState.stage === 2 && hintState.endIdx === i;
      const checker = (((i / N) | 0) + (i % N)) % 2 === 0 ? 'even' : 'odd';

      let tileCls = 'grass';
      let glyph = '';
      if (tile === 'W') { tileCls = 'water'; glyph = '≈'; }
      else if (tile === 'S') { tileCls = 'sand'; }
      else if (tile === '#') { tileCls = 'hedge'; glyph = '▲'; }
      else if (tile === '^' || tile === 'v' || tile === '<' || tile === '>') {
        tileCls = 'slope';
        glyph = tile === '^' ? '↑' : tile === 'v' ? '↓' : tile === '<' ? '←' : '→';
      } else if (isHole) {
        tileCls = 'cup';
      }

      const cls = [
        'golf-cell',
        tileCls,
        checker,
        trailSet.has(i) && !isBall ? 'trail' : '',
        aimDir !== -1 ? 'aim-target' : '',
        isHintTarget ? 'hint-target' : '',
      ]
        .filter(Boolean)
        .join(' ');

      cellsHtml += `
        <div class="${cls}" ${aimDir !== -1 ? `data-shoot-dir="${aimDir}"` : ''}>
          ${glyph ? `<span class="golf-glyph">${glyph}</span>` : ''}
          ${isHole ? `<span class="golf-flag">${isBall ? '⛳' : '🚩'}</span>` : ''}
          ${isBall && !holeSunk ? `<span class="golf-ball"></span>` : ''}
          ${aimDir !== -1 ? `<span class="golf-aim-dot">${GOLF_DIRS[aimDir].arrow}</span>` : ''}
        </div>
      `;
    }

    gridEl.innerHTML = cellsHtml;
    gridEl.querySelectorAll('[data-shoot-dir]').forEach((el) => {
      el.addEventListener('click', () => executeShot(Number(el.dataset.shootDir)));
    });

    // Render Shot Card Hand
    handEl.innerHTML = remainingCards
      .map((card, i) => {
        const isSel = i === selectedCardIdx;
        const isHintCard = hintState && hintState.cardIndex === i;
        const badge = card.kind === 'chip' ? 'ARC' : card.kind === 'combo' ? 'HOP+ROLL' : 'ROLL';
        return `
          <button
            class="golf-card ${card.kind} ${isSel ? 'selected' : ''} ${isHintCard ? 'hint-card' : ''}"
            type="button"
            data-card-idx="${i}"
          >
            <span class="golf-card-type">${badge}</span>
            <span class="golf-card-name">${escapeHtml(card.label)}</span>
          </button>
        `;
      })
      .join('');

    handEl.querySelectorAll('[data-card-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cardIdx);
        selectedCardIdx = selectedCardIdx === idx ? -1 : idx;
        playStep(2);
        renderBoard();
      });
    });

    if (hintBannerEl) {
      hintBannerEl.textContent = hintState?.message || '';
      hintBannerEl.classList.toggle('error', Boolean(hintState && hintState.type === 'error'));
    }

    updateHud();
  }

  function renderShell() {
    const N = hole.size;
    const settings = getSettings();
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • Hole ${currentHoleNum}/${totalHoles}`
        : mode === 'tour'
        ? `9-Hole Tour • Hole ${currentHoleNum}/9`
        : mode === 'blitz'
        ? `Speed Golf • Par ${hole.par}`
        : `${modeMeta(mode).label} • Par ${hole.par}${hole.challengeCode ? ` • ${hole.challengeCode}` : ''}`;

    const showParPicker = mode === 'classic' || mode === 'water';

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="g-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">⛳ Puzzle Golf</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="g-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="g-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Golf Modes">
            ${GOLF_MODES.map(
              (m) => `
                <button class="chip-tab ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" type="button">
                  ${escapeHtml(m.label)}
                </button>`
            ).join('')}
          </div>
        </div>

        ${
          showParPicker
            ? `<div class="game-strip">
                 <div class="mode-scroll">
                   ${PAR_CHOICES.map(
                     (p) => `
                       <button class="chip-tab ${p.par === chosenPar ? 'active' : ''}" data-par="${p.par}" type="button">
                         ${escapeHtml(p.label)}
                       </button>`
                   ).join('')}
                 </div>
               </div>`
            : ''
        }

        <div class="hud-bar">
          <div class="hud-stat" id="g-hud-hole">⛳ Par ${hole.par}</div>
          <div class="hud-stat muted" id="g-hud-strokes">${remainingCards.length} cards left</div>
          <div class="hud-stat" id="g-hud-timer">⏱ 0:00</div>
        </div>

        <div class="board-stage">
          <div class="hint-banner" id="g-hint-banner"></div>
          <div class="board-frame golf-frame">
            <div class="golf-grid" id="golf-grid" style="grid-template-columns: repeat(${N}, 1fr); grid-template-rows: repeat(${N}, 1fr);"></div>
          </div>
          <div class="golf-hand" id="golf-hand"></div>
        </div>

        <div class="game-controls">
          <div class="action-row">
            <button class="tool-btn" type="button" id="g-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="g-reset">${ICONS.clear}<span>Reset</span></button>
            <button class="tool-btn" type="button" id="g-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="g-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#g-back').addEventListener('click', () => appActions.navigate('hub'));
    container.querySelector('#g-help').addEventListener('click', showHelpModal);
    container.querySelector('#g-sound').addEventListener('click', (e) => {
      const next = !getSettings().sound;
      updateSettings({ sound: next });
      e.currentTarget.innerHTML = next ? ICONS.soundOn : ICONS.soundOff;
      showToast(next ? 'Sound On' : 'Sound Muted');
    });

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.mode;
        if (next === mode) return;
        mode = next;
        if (mode === 'blitz') startNewBlitz();
        else {
          if (mode === 'daily') dateKey = getTodayKey();
          startCourse({ freshSeed: true });
        }
      });
    });

    container.querySelectorAll('[data-par]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenPar = Number(btn.dataset.par);
        startCourse({ freshSeed: true });
      });
    });

    undoBtn = container.querySelector('#g-undo');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#g-reset').addEventListener('click', handleResetHole);
    container.querySelector('#g-hint').addEventListener('click', handleHint);
    container.querySelector('#g-new').addEventListener('click', () => {
      if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'blitz') startNewBlitz();
      else startCourse({ freshSeed: true });
    });

    gridEl = container.querySelector('#golf-grid');
    handEl = container.querySelector('#golf-hand');
    hintBannerEl = container.querySelector('#g-hint-banner');
    hudHoleEl = container.querySelector('#g-hud-hole');
    hudStrokesEl = container.querySelector('#g-hud-strokes');
    hudTimerEl = container.querySelector('#g-hud-timer');

    // Optional swipe-to-shoot on the golf grid when a card is selected!
    let sx = 0, sy = 0;
    gridEl.addEventListener('pointerdown', (e) => {
      sx = e.clientX;
      sy = e.clientY;
    });
    gridEl.addEventListener('pointerup', (e) => {
      if (selectedCardIdx === -1) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 28) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      executeShot(dir);
    });
    gridEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  if (mode === 'blitz') startNewBlitz();
  else startCourse();

  return function unmount() {
    stopTimer();
  };
}
