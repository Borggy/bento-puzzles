// Touch-First Color Ball Sort View — Glass Test Tubes, Bouncy Lifted Balls, Mystery ? & Blitz Rush

import {
  TUBE_CAP,
  BALL_PALETTE,
  cloneTubes,
  isTubeComplete,
  isBallSortSolved,
  canPour,
  generateBallSortPuzzle,
  getBallSortHint,
  buildBallSortEmojiGrid,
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
import { showParodyRewardAd } from '../../core/parodyAds.js';

export const BALLSORT_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded test-tube rack synced for all friends.' },
  { id: 'classic', label: 'Classic', desc: '5 to 11 vibrant colors with 2 helper tubes.' },
  { id: 'mystery', label: 'Mystery ?', desc: 'Lower balls stay hidden behind ? until uncovered!' },
  { id: 'tight', label: 'Tight (1 Empty)', desc: 'Only ONE empty helper tube — guaranteed solvable!' },
  { id: 'blitz', label: 'Blitz', desc: '2-minute speedrun! +15s bonus per sorted rack.' },
];

const BALLSORT_SIZES = [
  { size: 5, label: '5 Colors' },
  { size: 7, label: '7 Colors' },
  { size: 9, label: '9 Colors' },
  { size: 11, label: '11 Master' },
];

export function mountBallSortView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let size = options.size || (mode === 'blitz' ? 4 : 7);
  let seedCode = options.seedCode || null;

  let puzzle = null;
  let tubes = [];
  // For Mystery mode: hiddenBelow[tubeIdx] = number of bottom indices still hidden (index < hiddenBelow[t] is '?')
  let hiddenBelow = [];
  let history = [];
  let selectedTube = -1;
  let hintState = null;
  let moves = 0;
  let hintsUsed = 0;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let solved = false;
  let bonusTubeUsed = false;

  // Blitz state
  let blitzRemainingMs = 120000;
  let blitzScore = 0;
  let blitzSolved = 0;
  let blitzEnded = false;

  // DOM refs
  let rackEl = null;
  let hudDoneEl = null;
  let hudMovesEl = null;
  let hudTimerEl = null;
  let hintBannerEl = null;
  let undoBtn = null;
  let bonusTubeBtn = null;

  function modeMeta(id) {
    return BALLSORT_MODES.find((m) => m.id === id) || BALLSORT_MODES[0];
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
    if (mode === 'blitz' || solved || !puzzle || moves === 0) return;
    saveInProgress('ballsort', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      size: puzzle.colorCount,
      seedCode: puzzle.seedCode,
      tubes: cloneTubes(tubes),
      hiddenBelow: hiddenBelow.slice(),
      bonusTubeUsed,
      moves,
      elapsedMs,
      hintsUsed,
      label: mode === 'daily' ? `Daily Ball Sort (${dateKey})` : `Ball Sort ${modeMeta(mode).label} (${puzzle.colorCount})`,
    });
  }

  function loadRack({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    solved = false;
    selectedTube = -1;
    hintState = null;

    if (mode === 'blitz') {
      size = blitzSolved < 2 ? 4 : blitzSolved < 4 ? 5 : blitzSolved < 7 ? 6 : 7;
      seedCode = randomSeedCode(5);
    } else if (mode === 'daily') {
      seedCode = null;
    } else if (freshSeed || !seedCode) {
      seedCode = randomSeedCode(5);
    }

    puzzle = generateBallSortPuzzle({
      mode,
      size,
      seedCode,
      dateKey: mode === 'daily' ? dateKey : null,
    });

    const canResume =
      resumeData &&
      resumeData.mode === mode &&
      resumeData.size === puzzle.colorCount &&
      (mode !== 'daily' || resumeData.dateKey === dateKey) &&
      (mode === 'daily' || resumeData.seedCode === puzzle.seedCode) &&
      Array.isArray(resumeData.tubes);

    if (canResume) {
      tubes = cloneTubes(resumeData.tubes);
      hiddenBelow = Array.isArray(resumeData.hiddenBelow)
        ? resumeData.hiddenBelow.slice()
        : puzzle.initialRevealedFrom.slice();
      bonusTubeUsed = Boolean(resumeData.bonusTubeUsed);
      moves = resumeData.moves || 0;
      elapsedMs = resumeData.elapsedMs || 0;
      hintsUsed = resumeData.hintsUsed || 0;
    } else {
      tubes = cloneTubes(puzzle.initialTubes);
      hiddenBelow = puzzle.initialRevealedFrom.slice();
      bonusTubeUsed = false;
      moves = 0;
      elapsedMs = 0;
      hintsUsed = 0;
    }

    history = [];
    renderShell();
    renderRack();
    startTimer();
  }

  function startNewBlitz() {
    blitzRemainingMs = 120000;
    blitzScore = 0;
    blitzSolved = 0;
    blitzEnded = false;
    loadRack({ freshSeed: true });
  }

  function handleTubeTap(idx) {
    if (solved || blitzEnded) return;
    hintState = null;

    if (selectedTube === -1) {
      if (tubes[idx].length === 0) return;
      selectedTube = idx;
      playStep(3);
      renderRack();
      return;
    }

    if (selectedTube === idx) {
      selectedTube = -1;
      playErase();
      renderRack();
      return;
    }

    if (canPour(tubes, selectedTube, idx)) {
      history.push({ tubes: cloneTubes(tubes), hiddenBelow: hiddenBelow.slice(), moves });
      if (history.length > 150) history.shift();

      const ball = tubes[selectedTube].pop();
      tubes[idx].push(ball);
      moves++;

      // Reveal newly uncovered top ball in Mystery mode
      if (hiddenBelow[selectedTube] > 0 && tubes[selectedTube].length <= hiddenBelow[selectedTube]) {
        hiddenBelow[selectedTube] = Math.max(0, tubes[selectedTube].length - 1);
      }

      const justCompleted = isTubeComplete(tubes[idx]);
      selectedTube = -1;

      if (justCompleted) playPlaceQueen();
      else playStep(tubes[idx].length * 2);

      renderRack();
      persistProgress();

      if (isBallSortSolved(tubes)) {
        handleVictory();
      }
    } else {
      // If tapping another non-empty tube, smoothly switch selection if user didn't mean an invalid pour
      playBump();
      selectedTube = -1;
      renderRack();
    }
  }

  function handleUndo() {
    if (solved || blitzEnded || history.length === 0) return;
    const prev = history.pop();
    tubes = prev.tubes;
    hiddenBelow = prev.hiddenBelow;
    moves = prev.moves;
    selectedTube = -1;
    hintState = null;
    playErase();
    renderRack();
    persistProgress();
  }

  function handleReset() {
    if (solved || blitzEnded || (moves === 0 && !bonusTubeUsed)) return;
    history.push({ tubes: cloneTubes(tubes), hiddenBelow: hiddenBelow.slice(), moves });
    tubes = cloneTubes(puzzle.initialTubes);
    hiddenBelow = puzzle.initialRevealedFrom.slice();
    bonusTubeUsed = false;
    moves = 0;
    selectedTube = -1;
    hintState = null;
    playErase();
    renderRack();
    clearInProgress('ballsort');
  }

  function handleBonusTube() {
    if (solved || blitzEnded || bonusTubeUsed || mode === 'blitz') return;
    showParodyRewardAd({
      rewardLabel: 'Add +1 Helper Tube 🧪',
      onReward: () => {
        if (solved || bonusTubeUsed) return;
        bonusTubeUsed = true;
        tubes.push([]);
        hiddenBelow.push(0);
        selectedTube = -1;
        hintState = null;
        renderRack();
        persistProgress();
        showToast('🧪 Extra helper tube added!');
      },
    });
  }

  function handleHint() {
    if (solved || blitzEnded) return;
    // Two-stage hint: Stage 1 glows only the source tube; Stage 2 glows destination tube too!
    if (hintState && hintState.stage === 1 && hintState.from >= 0) {
      hintState = {
        ...hintState,
        stage: 2,
        message: hintState.fullMessage,
      };
      playHint();
      renderRack();
      return;
    }

    const hint = getBallSortHint(tubes);
    if (!hint) return;
    hintsUsed++;
    selectedTube = -1;

    if (hint.from === -1) {
      hintState = { ...hint, stage: 2, fullMessage: hint.message };
    } else {
      hintState = {
        ...hint,
        stage: 1,
        fullMessage: hint.message,
        message: `Try moving the top ball from glowing Tube ${hint.from + 1} — where does it open space? (Tap Hint again for destination)`,
      };
    }
    playHint();
    renderRack();
  }

  function handleVictory() {
    solved = true;

    if (mode === 'blitz') {
      blitzSolved++;
      const gained = 100 + puzzle.colorCount * 25 + blitzSolved * 15;
      blitzScore += gained;
      blitzRemainingMs = Math.min(180000, blitzRemainingMs + 15000);
      playBonus();
      showToast(`+${gained} pts • +15s Bonus!`);
      setTimeout(() => {
        if (!blitzEnded) loadRack({ freshSeed: true });
      }, 450);
      return;
    }

    stopTimer();
    playWin();
    launchConfetti(85);

    const unlocked = recordSolve({
      gameId: 'ballsort',
      mode,
      size: puzzle.colorCount,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      extra: { moves },
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildBallSortEmojiGrid(puzzle);
    const shareText = buildResultText({
      gameName: 'Ball Sort',
      gameId: 'ballsort',
      mode,
      modeLabel: modeMeta(mode).label,
      size: puzzle.colorCount,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: puzzle.seedCode,
      challengeCode: puzzle.challengeCode,
      emojiGrid,
    });

    setTimeout(() => {
      openModal({
        title: mode === 'daily' ? 'Daily Ball Sort Complete!' : 'All Tubes Sorted!',
        bodyHtml: `
          <div class="victory-card">
            <div class="victory-emoji">🧪</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text);">
              ${mode === 'daily' ? escapeHtml(formatDatePretty(dateKey)) : `${escapeHtml(modeMeta(mode).label)} • ${puzzle.colorCount} Colors`}
            </div>
            ${puzzle.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(puzzle.challengeCode)}</div>` : ''}
            <div class="victory-stats">
              <div class="victory-stat">
                <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                <div class="victory-stat-lbl">Time</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${moves}</div>
                <div class="victory-stat-lbl">Moves</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${hintsUsed === 0 ? '✨' : hintsUsed}</div>
                <div class="victory-stat-lbl">${hintsUsed === 0 ? 'Flawless' : 'Hints'}</div>
              </div>
            </div>
            <div class="victory-actions">
              <button class="btn btn-primary btn-full" type="button" id="bs-win-share">${ICONS.share} Share Result</button>
              <div class="victory-actions-row">
                <button class="btn btn-secondary" type="button" id="bs-win-next">${mode === 'daily' ? 'Daily Archive' : 'Next Rack'}</button>
                <button class="btn btn-ghost" type="button" id="bs-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#bs-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#bs-win-next')?.addEventListener('click', () => {
            closeModal();
            if (mode === 'daily') appActions.navigate('daily');
            else loadRack({ freshSeed: true });
          });
          sheet.querySelector('#bs-win-hub')?.addEventListener('click', () => {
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
      gameId: 'ballsort',
      score: blitzScore,
      solvedCount: blitzSolved,
    });
    if (blitzScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Ball Sort Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">🧪</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${blitzSolved}</div>
              <div class="victory-stat-lbl">Racks</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${size}</div>
              <div class="victory-stat-lbl">Top Colors</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="bs-b-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="bs-b-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#bs-b-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#bs-b-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Ball Sort',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Sort by Color:</strong> Group all 4 balls of each color into their own test tube.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Matching Tops Only:</strong> Tap a tube to lift its top ball, then tap an <strong>empty tube</strong> or a tube whose top ball is the <strong>same color</strong> (with room left).</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Colorblind Symbols:</strong> Turn on <em>Region Symbols</em> in Settings to show distinct shapes (● ▲ ■ ◆) on every ball!</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud() {
    const doneTubes = tubes.filter((t) => isTubeComplete(t)).length;
    if (hudDoneEl) {
      hudDoneEl.textContent = `🧪 ${doneTubes} / ${puzzle.colorCount}`;
    }
    if (hudMovesEl) {
      hudMovesEl.textContent = mode === 'blitz' ? `★ ${blitzScore} pts (${blitzSolved})` : `${moves} moves`;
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
    if (bonusTubeBtn) bonusTubeBtn.disabled = bonusTubeUsed || mode === 'blitz' || solved;
  }

  function renderRack() {
    if (!rackEl) return;
    const total = tubes.length;
    // Arrange tubes cleanly in 2 balanced rows on portrait screens
    const topCount = total <= 5 ? total : Math.ceil(total / 2);
    const rows = total <= 5 ? [tubes.map((_, i) => i)] : [
      Array.from({ length: topCount }, (_, i) => i),
      Array.from({ length: total - topCount }, (_, i) => i + topCount),
    ];

    const renderTube = (tIdx) => {
      const tube = tubes[tIdx];
      const complete = isTubeComplete(tube);
      const isSelected = selectedTube === tIdx;
      const isHintFrom = hintState && hintState.from === tIdx;
      const isHintTo = hintState && hintState.stage === 2 && hintState.to === tIdx;
      const isValidDest = selectedTube !== -1 && selectedTube !== tIdx && canPour(tubes, selectedTube, tIdx);

      const classes = [
        'bs-tube-btn',
        isSelected ? 'selected' : '',
        complete ? 'complete' : '',
        isHintFrom ? 'hint-from' : '',
        isHintTo ? 'hint-to' : '',
        isValidDest ? 'valid-dest' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const ballsHtml = tube
        .map((colorId, pos) => {
          const isTop = pos === tube.length - 1;
          const isLifted = isSelected && isTop;
          const isHidden = pos < (hiddenBelow[tIdx] || 0);
          const meta = BALL_PALETTE[colorId % BALL_PALETTE.length];
          if (isHidden) {
            return `<div class="bs-ball mystery ${isLifted ? 'lifted' : ''}">?</div>`;
          }
          return `
            <div
              class="bs-ball ${isLifted ? 'lifted' : ''}"
              style="background: radial-gradient(circle at 32% 28%, ${meta.light}, ${meta.color} 58%, ${meta.dark});"
            >
              <span class="bs-ball-sym">${meta.sym}</span>
            </div>
          `;
        })
        .join('');

      return `
        <button class="${classes}" type="button" data-tube="${tIdx}" aria-label="Tube ${tIdx + 1}">
          <div class="bs-tube-cork">${complete ? '✓' : ''}</div>
          <div class="bs-tube-glass">
            ${ballsHtml}
          </div>
        </button>
      `;
    };

    rackEl.innerHTML = rows
      .map((row) => `<div class="bs-row">${row.map(renderTube).join('')}</div>`)
      .join('');

    rackEl.querySelectorAll('[data-tube]').forEach((btn) => {
      btn.addEventListener('click', () => handleTubeTap(Number(btn.dataset.tube)));
    });

    if (hintBannerEl) {
      hintBannerEl.textContent = hintState?.message || '';
      hintBannerEl.classList.toggle('error', Boolean(hintState && hintState.from === -1));
    }

    updateHud();
  }

  function renderShell() {
    const settings = getSettings();
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • ${puzzle.dailyLabel || ''} (${puzzle.colorCount} colors)`
        : mode === 'blitz'
        ? `Speedrun • ${puzzle.colorCount} Colors`
        : `${modeMeta(mode).label} • ${puzzle.colorCount} Colors${puzzle.challengeCode ? ` • ${puzzle.challengeCode}` : ''}`;

    const showSizes = mode !== 'daily' && mode !== 'blitz';

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="bs-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">🧪 Ball Sort</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="bs-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="bs-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Ball Sort Modes">
            ${BALLSORT_MODES.map(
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
                 <div class="mode-scroll" aria-label="Color Count">
                   ${BALLSORT_SIZES.map(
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
          <div class="hud-stat" id="bs-hud-done">🧪 0 / ${puzzle.colorCount}</div>
          <div class="hud-stat muted" id="bs-hud-moves">0 moves</div>
          <div class="hud-stat" id="bs-hud-timer">⏱ 0:00</div>
        </div>

        <div class="board-stage">
          <div class="hint-banner" id="bs-hint-banner"></div>
          <div class="bs-rack-wrap" id="bs-rack"></div>
        </div>

        <div class="game-controls">
          <div class="action-row" style="grid-template-columns: repeat(5, 1fr);">
            <button class="tool-btn" type="button" id="bs-undo">${ICONS.undo}<span>Undo</span></button>
            <button class="tool-btn" type="button" id="bs-reset">${ICONS.clear}<span>Reset</span></button>
            <button class="tool-btn" type="button" id="bs-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="bs-plus-tube" ${bonusTubeUsed || mode === 'blitz' ? 'disabled' : ''}><span>▶</span><span>+Tube</span></button>
            <button class="tool-btn" type="button" id="bs-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#bs-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#bs-help').addEventListener('click', showHelpModal);
    container.querySelector('#bs-sound').addEventListener('click', (e) => {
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
          loadRack({ freshSeed: true });
        }
      });
    });

    container.querySelectorAll('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Number(btn.dataset.size);
        if (next === size) return;
        size = next;
        loadRack({ freshSeed: true });
      });
    });

    undoBtn = container.querySelector('#bs-undo');
    undoBtn.addEventListener('click', handleUndo);
    container.querySelector('#bs-reset').addEventListener('click', handleReset);
    container.querySelector('#bs-hint').addEventListener('click', handleHint);
    bonusTubeBtn = container.querySelector('#bs-plus-tube');
    bonusTubeBtn.addEventListener('click', handleBonusTube);
    container.querySelector('#bs-new').addEventListener('click', () => {
      if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'blitz') startNewBlitz();
      else loadRack({ freshSeed: true });
    });

    rackEl = container.querySelector('#bs-rack');
    hudDoneEl = container.querySelector('#bs-hud-done');
    hudMovesEl = container.querySelector('#bs-hud-moves');
    hudTimerEl = container.querySelector('#bs-hud-timer');
    hintBannerEl = container.querySelector('#bs-hint-banner');

    rackEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  const saved = options.resume ? getInProgress('ballsort') : null;
  if (mode === 'blitz') startNewBlitz();
  else loadRack({ resumeData: saved });

  return function unmount() {
    stopTimer();
    persistProgress();
  };
}
