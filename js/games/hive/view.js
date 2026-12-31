// Interactive Touch-First Letter Hive View — 7-Hex Honeycomb, Ranks, Found Words Drawer & 5 Modes

import {
  generateHivePuzzle,
  validateHiveGuess,
  scoreHiveWord,
  isPangramWord,
  getHiveRank,
  getHiveHint,
  buildHiveEmojiCard,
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

export const HIVE_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded 7-letter hive shared with all friends.' },
  { id: 'classic', label: 'Classic', desc: 'Relaxed endless hives — climb to Genius & Queen Bee!' },
  { id: 'pangram', label: 'Pangram Hunt', desc: 'Find the hidden 7-letter Pangram as fast as you can!' },
  { id: 'target12', label: 'Target 12', desc: 'Forge 12 valid words as fast as possible!' },
  { id: 'blitz', label: '2m Blitz', desc: '2-minute word rush! +2s per word, +10s for Pangrams.' },
];

export function mountHiveView(container, options = {}, appActions) {
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let seedCode = options.seedCode || null;

  let puzzle = null;
  let outerOrder = [];
  let typed = '';
  let foundWords = [];
  let foundSet = new Set();
  let score = 0;
  let hintsUsed = 0;
  let hintState = null;
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let completedGoal = false;

  // Blitz state
  let blitzRemainingMs = 120000;
  let blitzEnded = false;

  // DOM refs
  let typedEl = null;
  let rankEl = null;
  let progFillEl = null;
  let hudScoreEl = null;
  let hudWordsEl = null;
  let hudTimerEl = null;
  let hintBannerEl = null;
  let foundStripEl = null;
  let hexContainerEl = null;

  function modeMeta(id) {
    return HIVE_MODES.find((m) => m.id === id) || HIVE_MODES[0];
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
        if (blitzEnded) return;
        blitzRemainingMs = Math.max(0, blitzRemainingMs - dt);
        updateHud();
        if (blitzRemainingMs <= 0) finishBlitz();
      } else {
        if (completedGoal && (mode === 'pangram' || mode === 'target12')) return;
        elapsedMs += dt;
        updateHud();
      }
    }, 200);
  }

  function persistProgress() {
    if (mode === 'blitz' || !puzzle || foundWords.length === 0) return;
    saveInProgress('hive', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: puzzle.seedCode,
      foundWords: foundWords.slice(),
      score,
      elapsedMs,
      hintsUsed,
      completedGoal,
      label: mode === 'daily' ? `Daily Hive (${dateKey})` : `Letter Hive (${modeMeta(mode).label})`,
    });
  }

  function loadHive({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    typed = '';
    hintState = null;

    if (mode === 'daily') seedCode = null;
    else if (freshSeed || !seedCode) seedCode = randomSeedCode(5);

    puzzle = generateHivePuzzle({
      mode,
      seedCode,
      dateKey: mode === 'daily' ? dateKey : null,
    });

    outerOrder = puzzle.outer.slice();

    const canResume =
      resumeData &&
      resumeData.mode === mode &&
      (mode !== 'daily' || resumeData.dateKey === dateKey) &&
      (mode === 'daily' || resumeData.seedCode === puzzle.seedCode) &&
      Array.isArray(resumeData.foundWords);

    if (canResume) {
      foundWords = resumeData.foundWords.slice();
      foundSet = new Set(foundWords);
      score = resumeData.score || foundWords.reduce((s, w) => s + scoreHiveWord(w, puzzle.mask), 0);
      elapsedMs = resumeData.elapsedMs || 0;
      hintsUsed = resumeData.hintsUsed || 0;
      completedGoal = Boolean(resumeData.completedGoal);
    } else {
      foundWords = [];
      foundSet = new Set();
      score = 0;
      elapsedMs = 0;
      hintsUsed = 0;
      completedGoal = false;
    }

    renderShell();
    renderHexes();
    renderTyped();
    renderFoundStrip();
    updateHud();
    startTimer();
  }

  function startNewBlitz() {
    blitzRemainingMs = 120000;
    blitzEnded = false;
    loadHive({ freshSeed: true });
  }

  function appendLetter(ch) {
    if (blitzEnded) return;
    if (typed.length >= 14) return;
    typed += ch;
    playStep(typed.length);
    renderTyped();
  }

  function deleteLetter() {
    if (!typed.length) return;
    typed = typed.slice(0, -1);
    playErase();
    renderTyped();
  }

  function shuffleOuter() {
    for (let i = outerOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = outerOrder[i];
      outerOrder[i] = outerOrder[j];
      outerOrder[j] = tmp;
    }
    playStep(0);
    renderHexes();
  }

  function submitGuess() {
    if (blitzEnded || !typed.length) return;
    const res = validateHiveGuess(puzzle, foundSet, typed);
    if (!res.ok) {
      playBump();
      showToast(res.reason, 'default', 1600);
      if (typedEl) {
        typedEl.classList.remove('shake');
        void typedEl.offsetWidth;
        typedEl.classList.add('shake');
      }
      typed = '';
      renderTyped();
      return;
    }

    foundSet.add(res.word);
    foundWords.unshift(res.word);
    score += res.points;
    typed = '';
    hintState = null;

    if (res.pangram) {
      playBonus();
      launchConfetti(60);
      showToast(`✨ PANGRAM! ${res.word.toUpperCase()} (+${res.points} pts)`, 'achievement', 2800);
      if (mode === 'blitz') blitzRemainingMs = Math.min(180000, blitzRemainingMs + 10000);
    } else if (res.bonus) {
      playPlaceQueen();
      showToast(`★ +${res.points} ${res.word.toUpperCase()} (Bonus Word!)`, 'default', 1500);
      if (mode === 'blitz') blitzRemainingMs = Math.min(180000, blitzRemainingMs + 2000);
    } else {
      playPlaceQueen();
      showToast(`+${res.points} ${res.word.toUpperCase()}`, 'default', 1200);
      if (mode === 'blitz') blitzRemainingMs = Math.min(180000, blitzRemainingMs + 2000);
    }

    renderTyped();
    renderFoundStrip();
    updateHud();
    persistProgress();
    checkGoalReached(res.pangram);
  }

  function checkGoalReached(justFoundPangram) {
    if (mode === 'blitz') return;

    const coreFoundCount = foundWords.filter((w) => puzzle.validSet.has(w)).length;
    const hitQueenBee = coreFoundCount >= puzzle.validWords.length;
    const hitDailyGoal =
      mode === 'daily' && !completedGoal && (score >= puzzle.dailyGoalScore || foundWords.length >= 10);
    const hitPangramGoal = mode === 'pangram' && !completedGoal && justFoundPangram;
    const hitTarget12 = mode === 'target12' && !completedGoal && foundWords.length >= 12;
    const hitClassicGenius = mode === 'classic' && !completedGoal && score >= Math.round(puzzle.maxScore * 0.75);

    if (hitDailyGoal || hitPangramGoal || hitTarget12 || hitClassicGenius || hitQueenBee) {
      completedGoal = true;
      playWin();
      launchConfetti(90);

      const unlocked = recordSolve({
        gameId: 'hive',
        mode,
        size: foundWords.length,
        timeMs: elapsedMs,
        hints: hintsUsed,
        dateKey: mode === 'daily' ? dateKey : null,
        extra: { score, pangramFound: foundWords.some((w) => isPangramWord(w, puzzle.mask)) },
      });
      showAchievementToasts(unlocked);
      persistProgress();

      const shareText = buildResultText({
        gameName: 'Letter Hive',
        gameId: 'hive',
        mode,
        modeLabel: modeMeta(mode).label,
        size: 7,
        timeMs: elapsedMs,
        hints: hintsUsed,
        dateKey: mode === 'daily' ? dateKey : null,
        seedCode: puzzle.seedCode,
        challengeCode: puzzle.challengeCode,
        emojiGrid: buildHiveEmojiCard(puzzle, foundWords, score),
      });

      setTimeout(() => {
        const title = hitQueenBee
          ? '👑 Queen Bee!'
          : mode === 'daily'
          ? 'Daily Hive Complete!'
          : mode === 'pangram'
          ? 'Pangram Found! ✨'
          : mode === 'target12'
          ? 'Target 12 Reached!'
          : 'Genius Rank Reached!';
        openModal({
          title,
          bodyHtml: `
            <div class="victory-card">
              <div class="victory-emoji">🐝</div>
              <div style="font-size: 13px; color: var(--text-muted);">
                ${hitQueenBee ? 'You found EVERY word in this hive!' : 'You can keep forging words toward Queen Bee or share your score now!'}
              </div>
              ${puzzle.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(puzzle.challengeCode)}</div>` : ''}
              <div class="victory-stats">
                <div class="victory-stat">
                  <div class="victory-stat-val">${score}</div>
                  <div class="victory-stat-lbl">Points</div>
                </div>
                <div class="victory-stat">
                  <div class="victory-stat-val">${foundWords.length}/${puzzle.validWords.length}</div>
                  <div class="victory-stat-lbl">Words</div>
                </div>
                <div class="victory-stat">
                  <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                  <div class="victory-stat-lbl">Time</div>
                </div>
              </div>
              <div class="victory-actions">
                <button class="btn btn-primary btn-full" type="button" id="hv-win-share">${ICONS.share} Share Result</button>
                <div class="victory-actions-row">
                  <button class="btn btn-secondary" type="button" data-close-modal>Keep Playing</button>
                  <button class="btn btn-ghost" type="button" id="hv-win-next">New Hive</button>
                </div>
              </div>
            </div>
          `,
          onMount: (sheet) => {
            sheet.querySelector('#hv-win-share')?.addEventListener('click', () => shareResult(shareText));
            sheet.querySelector('#hv-win-next')?.addEventListener('click', () => {
              closeModal();
              if (mode === 'daily') mode = 'classic';
              loadHive({ freshSeed: true });
            });
          },
        });
      }, 360);
    }
  }

  function finishBlitz() {
    if (blitzEnded) return;
    blitzEnded = true;
    stopTimer();
    const { isNewBest, unlocked } = recordBlitzRun({
      gameId: 'hive',
      score,
      solvedCount: foundWords.length,
    });
    if (score > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Word Blitz Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">🐝</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${score}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${foundWords.length}</div>
              <div class="victory-stat-lbl">Words</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${puzzle.validWords.length}</div>
              <div class="victory-stat-lbl">Total In Hive</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="hv-b-again">Play Blitz Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="hv-b-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#hv-b-again')?.addEventListener('click', () => {
          closeModal();
          startNewBlitz();
        });
        sheet.querySelector('#hv-b-hub')?.addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function handleHint() {
    if (blitzEnded) return;
    if (hintState && hintState.stage === 1) {
      hintState = { ...hintState, stage: 2, message: hintState.revealMessage };
      playHint();
      renderHintBanner();
      return;
    }
    const hint = getHiveHint(puzzle, foundSet, mode === 'pangram');
    if (!hint) {
      showToast('You found every word!');
      return;
    }
    hintsUsed++;
    hintState = {
      ...hint,
      stage: 1,
      message: `${hint.nudgeMessage} (Tap Hint again for 1 more letter)`,
    };
    playHint();
    renderHintBanner();
  }

  function openFoundWordsModal() {
    const pansFound = foundWords.filter((w) => isPangramWord(w, puzzle.mask)).length;
    const coreFound = foundWords.filter((w) => puzzle.validSet.has(w)).length;
    const bonusFound = foundWords.length - coreFound;
    openModal({
      title: `Found Words (${coreFound} / ${puzzle.validWords.length}${bonusFound ? ` + ${bonusFound} Bonus` : ''})`,
      bodyHtml: `
        <div style="display:flex; gap:8px; margin-bottom:12px;">
          <span class="pill-badge accent">Score: ${score} / ${puzzle.maxScore}</span>
          <span class="pill-badge success">Pangrams: ${pansFound} / ${puzzle.pangrams.length}</span>
        </div>
        ${
          foundWords.length === 0
            ? `<p style="color:var(--text-muted);">No words forged yet — tap the honeycomb letters to start!</p>`
            : `<div class="hive-words-grid">
                 ${foundWords
                   .slice()
                   .sort()
                   .map((w) => {
                     const pan = isPangramWord(w, puzzle.mask);
                     return `<span class="hive-word-chip ${pan ? 'pangram' : ''}">${w.toUpperCase()}</span>`;
                   })
                   .join('')}
               </div>`
        }
      `,
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Letter Hive',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>4+ Letter Words:</strong> Tap letters on the honeycomb to form English words. You can reuse any letter as many times as you like!</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Golden Center Required:</strong> Every word MUST include the <strong>golden center letter</strong>.</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Hunt the Pangram:</strong> 4-letter words score 1 pt, longer words score their length, and a <strong>Pangram</strong> (uses all 7 letters) earns <strong>+7 bonus points</strong>!</div>
          </div>
        </div>
      `,
    });
  }

  function renderHintBanner() {
    if (hintBannerEl) hintBannerEl.textContent = hintState?.message || '';
  }

  function renderTyped() {
    if (!typedEl) return;
    if (!typed) {
      typedEl.innerHTML = `<span class="hive-placeholder">Tap letters…</span>`;
      return;
    }
    typedEl.innerHTML = typed
      .split('')
      .map(
        (ch) =>
          `<span class="hive-typed-ch ${ch === puzzle.center ? 'center' : ''}">${ch.toUpperCase()}</span>`
      )
      .join('');
  }

  function renderFoundStrip() {
    if (!foundStripEl) return;
    if (foundWords.length === 0) {
      foundStripEl.innerHTML = `<span style="color:var(--text-faint); font-size:12px;">Your forged words appear here…</span>`;
      return;
    }
    const preview = foundWords.slice(0, 7);
    foundStripEl.innerHTML =
      preview
        .map((w) => {
          const pan = isPangramWord(w, puzzle.mask);
          return `<span class="hive-word-chip sm ${pan ? 'pangram' : ''}">${w.toUpperCase()}</span>`;
        })
        .join('') +
      (foundWords.length > 7 ? `<span class="pill-badge">+${foundWords.length - 7}</span>` : '');
  }

  function updateHud() {
    const rank = getHiveRank(score, puzzle.maxScore);
    if (rankEl) {
      rankEl.textContent = rank.nextName
        ? `${rank.name} • ${rank.pointsToNext} pts to ${rank.nextName}`
        : `👑 ${rank.name}!`;
    }
    if (progFillEl) {
      progFillEl.style.width = `${Math.min(100, Math.round(rank.pct * 100))}%`;
    }
    if (hudScoreEl) hudScoreEl.textContent = `★ ${score} pts`;
    if (hudWordsEl) {
      const coreFound = foundWords.filter((w) => puzzle.validSet.has(w)).length;
      const bonusFound = foundWords.length - coreFound;
      hudWordsEl.textContent =
        mode === 'target12'
          ? `${foundWords.length} / 12 words`
          : `${coreFound} / ${puzzle.validWords.length}${bonusFound ? ` (+${bonusFound})` : ''} words`;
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
    renderHintBanner();
  }

  function renderHexes() {
    if (!hexContainerEl) return;
    // 6 outer hex positions around center (0,0) in polar angles 30, 90, 150, 210, 270, 330 deg
    const radius = 84;
    const outerBtns = outerOrder
      .map((ch, i) => {
        const ang = ((i * 60 - 90) * Math.PI) / 180;
        const dx = Math.round(Math.cos(ang) * radius);
        const dy = Math.round(Math.sin(ang) * radius);
        return `
          <button
            class="hive-hex outer"
            type="button"
            data-letter="${ch}"
            style="transform: translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px));"
          >
            <span>${ch.toUpperCase()}</span>
          </button>
        `;
      })
      .join('');

    hexContainerEl.innerHTML = `
      ${outerBtns}
      <button class="hive-hex center" type="button" data-letter="${puzzle.center}">
        <span>${puzzle.center.toUpperCase()}</span>
      </button>
    `;

    hexContainerEl.querySelectorAll('[data-letter]').forEach((btn) => {
      btn.addEventListener('click', () => appendLetter(btn.dataset.letter));
    });
  }

  function renderShell() {
    const settings = getSettings();
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • Daily Honey`
        : `${modeMeta(mode).label}${puzzle.challengeCode ? ` • ${puzzle.challengeCode}` : ''}`;

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="hv-back" aria-label="Back to Hub">${ICONS.back}</button>
          <div class="game-title-wrap">
            <div class="game-title-main">🐝 Letter Hive</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </div>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="hv-sound" aria-label="Toggle Sound">
              ${settings.sound ? ICONS.soundOn : ICONS.soundOff}
            </button>
            <button class="icon-btn" type="button" id="hv-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Hive Modes">
            ${HIVE_MODES.map(
              (m) => `
                <button class="chip-tab ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" type="button">
                  ${escapeHtml(m.label)}
                </button>`
            ).join('')}
          </div>
        </div>

        <div class="hud-bar">
          <div class="hud-stat" id="hv-hud-score">★ 0 pts</div>
          <div class="hud-stat muted" id="hv-hud-words">0 words</div>
          <div class="hud-stat" id="hv-hud-timer">⏱ 0:00</div>
        </div>

        <div class="hive-rank-bar">
          <div class="hive-rank-text" id="hv-rank-text">Beginner</div>
          <div class="hive-prog-track"><div class="hive-prog-fill" id="hv-prog-fill"></div></div>
        </div>

        <button class="hive-found-strip" type="button" id="hv-found-strip" title="View all found words"></button>

        <div class="hive-stage">
          <div class="hint-banner" id="hv-hint-banner"></div>
          <div class="hive-typed" id="hv-typed"></div>
          <div class="hive-honeycomb" id="hv-honeycomb"></div>
        </div>

        <div class="game-controls">
          <div class="hive-submit-row">
            <button class="btn btn-secondary btn-sm" type="button" id="hv-del">⌫ Del</button>
            <button class="btn btn-secondary btn-sm" type="button" id="hv-shuf">↻ Shuffle</button>
            <button class="btn btn-primary btn-sm" type="button" id="hv-enter">Enter</button>
          </div>
          <div class="action-row" style="grid-template-columns: repeat(3, 1fr);">
            <button class="tool-btn" type="button" id="hv-words-btn">${ICONS.autoX}<span>Words</span></button>
            <button class="tool-btn" type="button" id="hv-hint" ${mode === 'blitz' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="hv-new">${ICONS.shuffle}<span>${mode === 'daily' ? 'Archive' : mode === 'blitz' ? 'Restart' : 'New'}</span></button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#hv-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#hv-help').addEventListener('click', showHelpModal);
    container.querySelector('#hv-sound').addEventListener('click', (e) => {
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
          loadHive({ freshSeed: true });
        }
      });
    });

    container.querySelector('#hv-del').addEventListener('click', deleteLetter);
    container.querySelector('#hv-shuf').addEventListener('click', shuffleOuter);
    container.querySelector('#hv-enter').addEventListener('click', submitGuess);
    container.querySelector('#hv-found-strip').addEventListener('click', openFoundWordsModal);
    container.querySelector('#hv-words-btn').addEventListener('click', openFoundWordsModal);
    container.querySelector('#hv-hint').addEventListener('click', handleHint);
    container.querySelector('#hv-new').addEventListener('click', () => {
      if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'blitz') startNewBlitz();
      else loadHive({ freshSeed: true });
    });

    typedEl = container.querySelector('#hv-typed');
    rankEl = container.querySelector('#hv-rank-text');
    progFillEl = container.querySelector('#hv-prog-fill');
    hudScoreEl = container.querySelector('#hv-hud-score');
    hudWordsEl = container.querySelector('#hv-hud-words');
    hudTimerEl = container.querySelector('#hv-hud-timer');
    hintBannerEl = container.querySelector('#hv-hint-banner');
    foundStripEl = container.querySelector('#hv-found-strip');
    hexContainerEl = container.querySelector('#hv-honeycomb');
  }

  function onKeyDown(e) {
    if (blitzEnded) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'Backspace') { e.preventDefault(); deleteLetter(); }
    else if (e.key === 'Enter') { e.preventDefault(); submitGuess(); }
    else if (e.key === ' ') { e.preventDefault(); shuffleOuter(); }
    else if (/^[a-zA-Z]$/.test(e.key)) {
      const ch = e.key.toLowerCase();
      if (puzzle.letters.includes(ch)) appendLetter(ch);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  const saved = options.resume ? getInProgress('hive') : null;
  if (mode === 'blitz') startNewBlitz();
  else loadHive({ resumeData: saved });

  return function unmount() {
    stopTimer();
    persistProgress();
    window.removeEventListener('keydown', onKeyDown);
  };
}
