// Interactive Touch-First Arrows (Vectra Labyrinth) View — 60fps Canvas Slither, Pinch/Pan, 200+ Levels & Custom Lab

import {
  DIR_DR,
  DIR_DC,
  ARROW_SHAPES,
  CAMPAIGN_CHAPTERS,
  getCampaignConfig,
  generateArrowsPuzzle,
  findBlocker,
  findBestFreeArrow,
  buildArrowsEmojiGrid,
} from './engine.js';
import { getTodayKey, randomSeedCode, formatDatePretty } from '../../core/prng.js';
import {
  loadState,
  saveState,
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
  playBump,
  playHint,
  playWin,
  playBonus,
  playErase,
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
import { showParodyRewardAd } from '../../core/parodyAds.js';

export const ARROWS_MODES = [
  { id: 'daily', label: 'Daily', desc: 'Date-seeded labyrinth synced across friends.' },
  { id: 'campaign', label: 'Levels', desc: '200+ levels across 8 chapters + endless mastery.' },
  { id: 'rush', label: 'Rush', desc: '90s arcade blitz! +1.2s/arrow, ×5 combo & +20s clears.' },
  { id: 'zen', label: 'Zen', desc: 'Unlimited hearts (∞) relaxed labyrinth untangling.' },
  { id: 'custom', label: 'Lab', desc: 'Pick size (up to 26×32), 10 shapes, coil & hearts.' },
];

const ZEN_PRESETS = [
  { label: 'Compact', W: 10, H: 14 },
  { label: 'Classic', W: 14, H: 18 },
  { label: 'Hard', W: 18, H: 24 },
  { label: 'Expert', W: 22, H: 28 },
  { label: 'Colossal', W: 26, H: 32 },
];

function getCampaignData() {
  const st = loadState();
  if (!st.arrowsCampaign) {
    st.arrowsCampaign = { currentLevel: 1, highestUnlocked: 200, stars: {}, shapesCleared: [] };
  }
  return st.arrowsCampaign;
}

function getArrowsVisualPrefs() {
  const s = getSettings();
  return {
    colorMode: s.arrowsColorMode || 'ink', // 'ink' | 'spectrum' | 'length'
    lineStyle: s.arrowsLineStyle || 'sharp', // 'sharp' | 'smooth'
    speed: s.arrowsSpeed || 'normal', // 'normal' | 'fast' | 'instant'
    dots: Boolean(s.arrowsDots),
    blockerFlash: s.arrowsBlockerFlash !== false,
  };
}

function readCanvasPalette() {
  const cs = getComputedStyle(document.documentElement);
  const get = (v, fb) => cs.getPropertyValue(v).trim() || fb;
  const isDark = document.documentElement.dataset.mode === 'dark';
  const theme = document.documentElement.dataset.theme || 'nordic';

  return {
    bg: get('--board-bg', isDark ? '#131826' : '#ffffff'),
    mono: get('--text', isDark ? '#f8fafc' : '#111827'),
    dot: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(20,27,56,0.16)',
    accent: get('--accent', '#4f46e5'),
    hint: get('--warning', '#f59e0b'),
    danger: get('--danger', '#ef4444'),
    toneShort: isDark ? '#94a3b8' : '#64748b',
    toneMid: isDark ? '#cbd5e1' : '#334155',
    toneLong: get('--accent', '#4f46e5'),
    spectrum: isDark
      ? ['#38bdf8', '#c084fc', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#fb923c']
      : ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777'],
    glow: isDark && (theme === 'cyber' || theme === 'sunset'),
  };
}

function sampleTrack(pts, dStart, dEnd) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]));
  }
  function at(d) {
    if (d <= 0) return pts[0];
    const tot = cum[cum.length - 1];
    if (d >= tot) return pts[pts.length - 1];
    for (let i = 1; i < cum.length; i++) {
      if (d <= cum[i]) {
        const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
        return [
          pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
          pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
        ];
      }
    }
    return pts[pts.length - 1];
  }
  const out = [at(dStart)];
  for (let i = 1; i < cum.length - 1; i++) {
    if (cum[i] > dStart + 1e-4 && cum[i] < dEnd - 1e-4) out.push(pts[i]);
  }
  out.push(at(dEnd));
  return out;
}

function safeDistToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function mountArrowsView(container, options = {}, appActions) {
  const camp = getCampaignData();
  let mode = options.mode || 'daily';
  let dateKey = options.dateKey || getTodayKey();
  let level = options.level || camp.currentLevel || 1;
  let seedCode = options.seedCode || null;

  // Zen / Custom Lab params
  let zenIdx = 1; // Classic 14x18
  let customCfg = {
    W: options.size || 18,
    H: options.size ? Math.round(options.size * 1.33) : 24,
    shape: 'full',
    coilStyle: 'labyrinth',
    hearts: 0,
  };

  let puzzle = null;
  let arrows = [];
  let occ = null;
  let totalArrows = 0;
  let clearedArrows = 0;
  let clearedIds = new Set();

  let maxHearts = 3;
  let hearts = 3;
  let mistakes = 0;
  let hintsUsed = 0;
  let consecutive = 0;
  let releaseTimes = [];
  let elapsedMs = 0;
  let lastTick = 0;
  let timerHandle = null;
  let isOver = false;
  let hintId = null;
  let peekMode = false;

  // Rush state
  let rushRemainingMs = 90000;
  let rushScore = 0;
  let rushBoards = 0;
  let rushEnded = false;

  // Canvas & camera state
  let stageEl = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let resizeObs = null;
  let lastFrame = performance.now();
  let rings = [];

  const cam = {
    scale: 1,
    targetScale: 1,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
    readableScale: 1,
    isFitted: true,
    vw: 360,
    vh: 420,
    baseCell: 22,
  };

  // HUD refs
  let hudRemainEl = null;
  let hudCenterEl = null;
  let hudTimerEl = null;
  let peekBtn = null;

  function modeMeta(id) {
    return ARROWS_MODES.find((m) => m.id === id) || ARROWS_MODES[0];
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

      if (mode === 'rush') {
        if (rushEnded || isOver) return;
        rushRemainingMs = Math.max(0, rushRemainingMs - dt);
        updateHud();
        if (rushRemainingMs <= 0) finishRush();
      } else {
        if (isOver) return;
        elapsedMs += dt;
        updateHud();
      }
    }, 200);
  }

  function persistProgress() {
    if (mode === 'rush' || isOver || !puzzle) return;
    if (clearedIds.size === 0) return;
    saveInProgress('arrows', {
      mode,
      dateKey: mode === 'daily' ? dateKey : null,
      level: mode === 'campaign' ? level : null,
      size: puzzle.W,
      H: puzzle.H,
      shape: puzzle.shape,
      coilStyle: puzzle.coilStyle,
      maxHearts,
      seedCode: puzzle.seedCode,
      clearedIds: Array.from(clearedIds),
      hearts,
      mistakes,
      hintsUsed,
      elapsedMs,
      label:
        mode === 'daily'
          ? `Daily Arrows (${dateKey})`
          : mode === 'campaign'
          ? `Arrows Level ${level}`
          : `Arrows ${modeMeta(mode).label} (${puzzle.W}×${puzzle.H})`,
    });
  }

  function computeViewport(resetView = false) {
    if (!stageEl || !canvas || !puzzle) return;
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    cam.vw = w;
    cam.vh = h;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = 12;
    const fitCell = Math.min((w - pad * 2) / puzzle.W, (h - pad * 2) / puzzle.H);
    cam.baseCell = fitCell;

    const minReadableCell = w < 480 ? 23 : 26;
    cam.readableScale = Math.max(1, minReadableCell / fitCell);

    if (resetView) {
      const startScale = puzzle.W >= 16 ? Math.min(cam.readableScale, 1.85) : 1;
      cam.scale = cam.targetScale = startScale;
      cam.panX = cam.targetPanX = 0;
      cam.panY = cam.targetPanY = 0;
      cam.isFitted = startScale <= 1.05;
    }
  }

  function gridToScreen(r, c) {
    const S = cam.baseCell * cam.scale;
    const x = cam.vw / 2 + cam.panX + (c + 0.5 - puzzle.W / 2) * S;
    const y = cam.vh / 2 + cam.panY + (r + 0.5 - puzzle.H / 2) * S;
    return [x, y];
  }

  function screenToGrid(sx, sy) {
    const S = cam.baseCell * cam.scale;
    const c = (sx - (cam.vw / 2 + cam.panX)) / S + puzzle.W / 2 - 0.5;
    const r = (sy - (cam.vh / 2 + cam.panY)) / S + puzzle.H / 2 - 0.5;
    return [r, c];
  }

  function clampPan() {
    if (!puzzle) return;
    const S = cam.baseCell * cam.targetScale;
    const halfW = (puzzle.W * S) / 2;
    const halfH = (puzzle.H * S) / 2;
    const maxX = Math.max(0, halfW - cam.vw * 0.34);
    const maxY = Math.max(0, halfH - cam.vh * 0.34);
    cam.targetPanX = Math.max(-maxX, Math.min(maxX, cam.targetPanX));
    cam.targetPanY = Math.max(-maxY, Math.min(maxY, cam.targetPanY));
  }

  function loadBoard({ resumeData = null, freshSeed = false } = {}) {
    stopTimer();
    isOver = false;
    hintId = null;
    rings = [];
    releaseTimes = [];
    consecutive = 0;

    if (mode === 'campaign') {
      level = Math.max(1, level);
      getCampaignData().currentLevel = level;
      saveState();
      maxHearts = 3;
      puzzle = generateArrowsPuzzle({ mode: 'campaign', level });
    } else if (mode === 'daily') {
      maxHearts = 3;
      puzzle = generateArrowsPuzzle({ mode: 'daily', dateKey });
    } else if (mode === 'rush') {
      maxHearts = 0;
      const rw = Math.min(18, 12 + rushBoards * 2);
      const rh = Math.min(24, 15 + rushBoards * 2);
      puzzle = generateArrowsPuzzle({
        mode: 'rush',
        W: rw,
        H: rh,
        shape: 'full',
        coilStyle: rushBoards === 0 ? 'balanced' : 'labyrinth',
        seedCode: randomSeedCode(5),
      });
    } else if (mode === 'zen') {
      maxHearts = 0;
      const preset = ZEN_PRESETS[zenIdx] || ZEN_PRESETS[1];
      if (freshSeed || !seedCode) seedCode = randomSeedCode(5);
      puzzle = generateArrowsPuzzle({
        mode: 'zen',
        W: preset.W,
        H: preset.H,
        shape: 'full',
        coilStyle: 'labyrinth',
        seedCode,
      });
    } else {
      maxHearts = customCfg.hearts;
      if (freshSeed || !seedCode) seedCode = randomSeedCode(5);
      puzzle = generateArrowsPuzzle({
        mode: 'custom',
        W: customCfg.W,
        H: customCfg.H,
        shape: customCfg.shape,
        coilStyle: customCfg.coilStyle,
        seedCode,
      });
    }

    const canResume =
      resumeData &&
      resumeData.mode === mode &&
      (mode !== 'campaign' || resumeData.level === level) &&
      (mode !== 'daily' || resumeData.dateKey === dateKey) &&
      (mode === 'daily' || mode === 'campaign' || resumeData.seedCode === puzzle.seedCode) &&
      Array.isArray(resumeData.clearedIds);

    clearedIds = new Set(canResume ? resumeData.clearedIds : []);
    arrows = puzzle.arrows
      .filter((a) => !clearedIds.has(a.id))
      .map((a) => ({ ...a, state: 'idle', escapeDist: 0, escapeVel: 0, bumpOffset: 0, bumpT: 0, bumpMax: 0 }));

    occ = new Int32Array(puzzle.W * puzzle.H).fill(-1);
    for (const a of arrows) {
      for (const ci of a.cells) occ[ci] = a.id;
    }

    totalArrows = puzzle.arrows.length;
    clearedArrows = clearedIds.size;
    hearts = canResume && maxHearts > 0 ? Math.max(1, resumeData.hearts ?? maxHearts) : maxHearts;
    mistakes = canResume ? resumeData.mistakes || 0 : 0;
    hintsUsed = canResume ? resumeData.hintsUsed || 0 : 0;
    elapsedMs = canResume ? resumeData.elapsedMs || 0 : 0;

    renderShell();
    computeViewport(true);
    updateHud();
    startTimer();
  }

  function startNewRush() {
    rushRemainingMs = 90000;
    rushScore = 0;
    rushBoards = 0;
    rushEnded = false;
    loadBoard({ freshSeed: true });
  }

  function hitTestArrow(localX, localY) {
    const [gr, gc] = screenToGrid(localX, localY);
    const S = cam.baseCell * cam.scale;
    const tol = Math.max(0.52, 19 / S);
    let bestId = null;
    let bestD = tol;

    for (const a of arrows) {
      if (a.state !== 'idle') continue;
      for (let i = 0; i < a.cells.length - 1; i++) {
        const r1 = (a.cells[i] / puzzle.W) | 0;
        const c1 = a.cells[i] % puzzle.W;
        const r2 = (a.cells[i + 1] / puzzle.W) | 0;
        const c2 = a.cells[i + 1] % puzzle.W;
        const d = safeDistToSeg(gc, gr, c1, r1, c2, r2);
        if (d < bestD) {
          bestD = d;
          bestId = a.id;
        }
      }
    }
    return bestId;
  }

  function handleArrowTap(arrowId) {
    if (isOver || rushEnded) return;
    const arrow = arrows.find((a) => a.id === arrowId && a.state === 'idle');
    if (!arrow) return;

    hintId = null;
    const blocker = findBlocker(puzzle.W, puzzle.H, occ, arrow);
    const pal = readCanvasPalette();
    const prefs = getArrowsVisualPrefs();

    if (!blocker) {
      // FREE — Launch along slither track!
      for (const ci of arrow.cells) occ[ci] = -1;
      arrow.state = 'escaping';
      arrow.escapeDist = 0;
      arrow.escapeVel = 16;

      clearedIds.add(arrow.id);
      clearedArrows++;
      consecutive++;

      const now = performance.now();
      releaseTimes.push(now);
      while (releaseTimes.length > 10) releaseTimes.shift();

      if (mode === 'rush') {
        const mult = Math.min(5, 1 + Math.floor(consecutive / 4));
        rushScore += 10 * mult;
        rushRemainingMs = Math.min(99000, rushRemainingMs + 1200);
      }

      playStep(Math.min(12, consecutive - 1));
      updateHud();
      persistProgress();

      if (clearedArrows >= totalArrows) {
        onBoardCleared();
      }
    } else {
      // BLOCKED — Bump & bounce back
      arrow.state = 'bumping';
      arrow.bumpT = 0;
      arrow.bumpMax = Math.min(0.45, Math.max(0.18, blocker.dist - 0.55));
      arrow.flashUntil = performance.now() + 260;
      consecutive = 0;
      mistakes++;

      const [hx, hy] = gridToScreen(blocker.hitR, blocker.hitC);
      rings.push({ x: hx, y: hy, r: 5, life: 1, color: pal.danger });

      if (prefs.blockerFlash) {
        const bArrow = arrows.find((a) => a.id === blocker.blockerId);
        if (bArrow) bArrow.flashUntil = performance.now() + 340;
      }

      playBump();

      if (maxHearts > 0) {
        hearts = Math.max(0, hearts - 1);
        updateHud();
        persistProgress();
        if (hearts === 0) {
          isOver = true;
          setTimeout(showOutOfHearts, 300);
        }
      } else if (mode === 'rush') {
        rushRemainingMs = Math.max(0, rushRemainingMs - 5000);
        updateHud();
      }
    }
  }

  function triggerHint() {
    if (isOver || rushEnded) return;
    const best = findBestFreeArrow(puzzle.W, puzzle.H, occ, arrows);
    if (!best) return;

    // Two-stage hint: Stage 1 smoothly pans to the clear zone without glowing the exact arrow;
    // Stage 2 glows the exact arrow & its dashed exit ray!
    const head = best.cells[best.cells.length - 1];
    const hr = (head / puzzle.W) | 0;
    const hc = head % puzzle.W;
    const S = cam.baseCell * cam.targetScale;
    cam.targetPanX = -((hc + 0.5 - puzzle.W / 2) * S);
    cam.targetPanY = -((hr + 0.5 - puzzle.H / 2) * S);
    clampPan();

    if (hintId === -2) {
      hintId = best.id;
      showToast('Golden arrow has a clear exit ray!', 'default', 2200);
    } else {
      hintId = -2; // Pan-only nudge stage
      hintsUsed++;
      showToast('Look near center — an arrow here has a clear exit! (Tap Hint again to glow it)', 'default', 2600);
    }

    playHint();
  }

  function onBoardCleared() {
    if (mode === 'rush') {
      rushBoards++;
      rushScore += 150;
      rushRemainingMs = Math.min(99000, rushRemainingMs + 20000);
      playBonus();
      showToast(`Labyrinth Cleared! +150 pts • +20s`);
      setTimeout(() => {
        if (!rushEnded) loadBoard({ freshSeed: true });
      }, 420);
      return;
    }

    isOver = true;
    stopTimer();
    playWin();
    launchConfetti(90);

    const acc = Math.round((totalArrows / Math.max(1, totalArrows + mistakes)) * 100);
    const stars = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    // Track campaign stars & cleared shapes
    const cd = getCampaignData();
    if (mode === 'campaign') {
      cd.stars[level] = Math.max(cd.stars[level] || 0, stars);
    }
    if (puzzle.shape !== 'full' && !cd.shapesCleared.includes(puzzle.shape)) {
      cd.shapesCleared.push(puzzle.shape);
    }
    saveState();

    const unlocked = recordSolve({
      gameId: 'arrows',
      mode,
      size: puzzle.W,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      extra: {
        totalArrows,
        mistakes,
        heartsLeft: hearts,
        shapesCount: cd.shapesCleared.length,
      },
    });
    showAchievementToasts(unlocked);

    const emojiGrid = buildArrowsEmojiGrid(puzzle);
    const shareText = buildResultText({
      gameName: 'Arrows',
      gameId: 'arrows',
      mode,
      modeLabel: mode === 'campaign' ? `Level ${level}` : modeMeta(mode).label,
      size: puzzle.W,
      timeMs: elapsedMs,
      hints: hintsUsed,
      dateKey: mode === 'daily' ? dateKey : null,
      seedCode: puzzle.seedCode,
      challengeCode: puzzle.challengeCode,
      emojiGrid,
    });

    setTimeout(() => {
      const nextLvl = level + 1;
      openModal({
        title:
          mode === 'daily'
            ? 'Daily Arrows Cleared!'
            : mode === 'campaign'
            ? `Level ${level} Cleared!`
            : 'Labyrinth Cleared!',
        bodyHtml: `
          <div class="victory-card">
            <div style="font-size: 32px; color: var(--warning); letter-spacing: 5px; margin-bottom: 4px;">
              ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}
            </div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text);">
              ${totalArrows} arrows untangled • ${puzzle.W}×${puzzle.H}${puzzle.shape !== 'full' ? ` • ${puzzle.shape}` : ''}
            </div>
            ${puzzle.challengeCode ? `<div class="seed-chip">Code: ${escapeHtml(puzzle.challengeCode)}</div>` : ''}
            <div class="victory-stats">
              <div class="victory-stat">
                <div class="victory-stat-val">${formatTime(elapsedMs)}</div>
                <div class="victory-stat-lbl">Time</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${totalArrows}</div>
                <div class="victory-stat-lbl">Arrows</div>
              </div>
              <div class="victory-stat">
                <div class="victory-stat-val">${acc}%</div>
                <div class="victory-stat-lbl">Accuracy</div>
              </div>
            </div>
            <div class="victory-actions">
              ${
                mode === 'campaign'
                  ? `<button class="btn btn-primary btn-full" type="button" id="a-win-next-lvl">Next: Level ${nextLvl}</button>`
                  : `<button class="btn btn-primary btn-full" type="button" id="a-win-share">${ICONS.share} Share Result</button>`
              }
              <div class="victory-actions-row">
                ${
                  mode === 'campaign'
                    ? `<button class="btn btn-secondary" type="button" id="a-win-share">${ICONS.share} Share</button>`
                    : mode === 'daily'
                    ? `<button class="btn btn-secondary" type="button" id="a-win-archive">Daily Archive</button>`
                    : `<button class="btn btn-secondary" type="button" id="a-win-another">New Board</button>`
                }
                <button class="btn btn-ghost" type="button" id="a-win-hub">Back to Hub</button>
              </div>
            </div>
          </div>
        `,
        onMount: (sheet) => {
          sheet.querySelector('#a-win-share')?.addEventListener('click', () => shareResult(shareText));
          sheet.querySelector('#a-win-next-lvl')?.addEventListener('click', () => {
            closeModal();
            level = nextLvl;
            loadBoard();
          });
          sheet.querySelector('#a-win-another')?.addEventListener('click', () => {
            closeModal();
            loadBoard({ freshSeed: true });
          });
          sheet.querySelector('#a-win-archive')?.addEventListener('click', () => {
            closeModal();
            appActions.navigate('daily');
          });
          sheet.querySelector('#a-win-hub')?.addEventListener('click', () => {
            closeModal();
            appActions.navigate('hub');
          });
        },
      });
    }, 360);
  }

  function showOutOfHearts() {
    const rem = totalArrows - clearedArrows;
    const parodyOn = getSettings().parodyAds !== false;
    openModal({
      title: 'Out of Hearts',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">💔</div>
          <div style="font-size: 13px; color: var(--text-muted);">${rem} arrows left — keep going with +1 heart or retry cleanly!</div>
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${clearedArrows}</div>
              <div class="victory-stat-lbl">Cleared</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${rem}</div>
              <div class="victory-stat-lbl">Left</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${mistakes}</div>
              <div class="victory-stat-lbl">Bumps</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="a-ooh-cont">${parodyOn ? '🎬 Watch 4s Fake Ad (+1 ❤)' : 'Continue (+1 ❤)'}</button>
            <button class="btn btn-secondary btn-full" type="button" id="a-ooh-retry">Restart Board</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#a-ooh-cont').addEventListener('click', () => {
          closeModal();
          showParodyRewardAd({
            rewardLabel: 'Claim +1 Heart ❤',
            onReward: () => {
              hearts = 1;
              isOver = false;
              updateHud();
              showToast('❤ +1 Heart restored!');
            },
          });
        });
        sheet.querySelector('#a-ooh-retry').addEventListener('click', () => {
          closeModal();
          clearInProgress('arrows');
          loadBoard();
        });
      },
    });
  }

  function finishRush() {
    if (rushEnded) return;
    rushEnded = true;
    stopTimer();
    const { isNewBest, unlocked } = recordBlitzRun({
      gameId: 'arrows',
      score: rushScore,
      solvedCount: rushBoards,
    });
    if (rushScore > 0) {
      playWin();
      launchConfetti(60);
    }
    showAchievementToasts(unlocked);

    openModal({
      title: 'Arrows Rush Complete!',
      bodyHtml: `
        <div class="victory-card">
          <div class="victory-emoji">🏹</div>
          ${isNewBest ? `<div class="pill-badge accent" style="margin-bottom:8px;">New Personal Best!</div>` : ''}
          <div class="victory-stats">
            <div class="victory-stat">
              <div class="victory-stat-val">${rushScore}</div>
              <div class="victory-stat-lbl">Score</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${rushBoards}</div>
              <div class="victory-stat-lbl">Boards</div>
            </div>
            <div class="victory-stat">
              <div class="victory-stat-val">${clearedArrows}</div>
              <div class="victory-stat-lbl">Last Map</div>
            </div>
          </div>
          <div class="victory-actions">
            <button class="btn btn-primary btn-full" type="button" id="a-rush-again">Play Rush Again</button>
            <button class="btn btn-ghost btn-full" type="button" id="a-rush-hub">Back to Hub</button>
          </div>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#a-rush-again').addEventListener('click', () => {
          closeModal();
          startNewRush();
        });
        sheet.querySelector('#a-rush-hub').addEventListener('click', () => {
          closeModal();
          appActions.navigate('hub');
        });
      },
    });
  }

  function openLevelPickerModal() {
    const cd = getCampaignData();
    let activeChap = Math.min(8, Math.max(1, Math.ceil(level / 25)));

    const buildBody = () => {
      const chap = CAMPAIGN_CHAPTERS[activeChap - 1];
      const [startL, endL] = chap.range;
      let gridHtml = '';
      for (let l = startL; l <= endL; l++) {
        const cfg = getCampaignConfig(l);
        const st = cd.stars[l] || 0;
        gridHtml += `
          <button class="arrows-lvl-btn ${mode === 'campaign' && level === l ? 'active' : ''}" type="button" data-pick-lvl="${l}">
            <span>${l}</span>
            <span class="arrows-lvl-stars">${st ? '★'.repeat(st) : '···'}</span>
            <span class="arrows-lvl-diff">${cfg.shape !== 'full' ? '◆' : cfg.diff.slice(0, 3)}</span>
          </button>
        `;
      }

      return `
        <div class="mode-scroll" style="margin-bottom:10px;">
          ${CAMPAIGN_CHAPTERS.map(
            (c) => `
              <button class="chip-tab ${c.id === activeChap ? 'active' : ''}" type="button" data-chap="${c.id}">
                Ch ${c.id}: ${c.range[0]}–${c.range[1]}
              </button>`
          ).join('')}
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:12px; font-weight:700; color:var(--text-muted);">
          <span>Chapter ${chap.id}: ${escapeHtml(chap.name)}</span>
          <span>${escapeHtml(chap.diff)}</span>
        </div>
        <div class="arrows-lvl-grid">${gridHtml}</div>
        <div style="margin-top:12px; display:flex; gap:8px;">
          <input class="text-input" id="a-jump-input" type="number" min="1" max="9999" placeholder="Jump to any level (1–9999)...">
          <button class="btn btn-primary btn-sm" type="button" id="a-jump-go" style="min-height:44px; padding:0 16px;">Go</button>
        </div>
      `;
    };

    const mountHandlers = (sheet) => {
      sheet.querySelectorAll('[data-chap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeChap = Number(btn.dataset.chap);
          sheet.querySelector('.modal-body').innerHTML = buildBody();
          mountHandlers(sheet);
        });
      });
      sheet.querySelectorAll('[data-pick-lvl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          mode = 'campaign';
          level = Number(btn.dataset.pickLvl);
          closeModal();
          loadBoard();
        });
      });
      sheet.querySelector('#a-jump-go')?.addEventListener('click', () => {
        const val = parseInt(sheet.querySelector('#a-jump-input').value, 10);
        if (!Number.isFinite(val) || val < 1) {
          showToast('Enter a level number (1 or higher).');
          return;
        }
        mode = 'campaign';
        level = val;
        closeModal();
        loadBoard();
      });
    };

    openModal({
      title: 'Arrows Campaign (200+ Levels)',
      bodyHtml: buildBody(),
      onMount: mountHandlers,
    });
  }

  function openCustomLabModal() {
    openModal({
      title: 'Custom Labyrinth Lab',
      bodyHtml: `
        <div style="display:flex; flex-direction:column; gap:11px;">
          <div>
            <div class="setting-title" style="margin-bottom:4px;">Grid Size</div>
            <select class="text-input" id="lab-size" style="width:100%;">
              ${ZEN_PRESETS.map(
                (p) => `<option value="${p.W}x${p.H}" ${customCfg.W === p.W ? 'selected' : ''}>${p.label} (${p.W}×${p.H})</option>`
              ).join('')}
            </select>
          </div>
          <div>
            <div class="setting-title" style="margin-bottom:4px;">Board Silhouette (10 Shapes)</div>
            <select class="text-input" id="lab-shape" style="width:100%;">
              ${ARROW_SHAPES.map(
                (sh) => `<option value="${sh.id}" ${customCfg.shape === sh.id ? 'selected' : ''}>${escapeHtml(sh.label)}</option>`
              ).join('')}
            </select>
          </div>
          <div>
            <div class="setting-title" style="margin-bottom:4px;">Coil Style</div>
            <select class="text-input" id="lab-coil" style="width:100%;">
              <option value="labyrinth" ${customCfg.coilStyle === 'labyrinth' ? 'selected' : ''}>Labyrinth Long Snakes</option>
              <option value="balanced" ${customCfg.coilStyle === 'balanced' ? 'selected' : ''}>Balanced Mix</option>
              <option value="swarm" ${customCfg.coilStyle === 'swarm' ? 'selected' : ''}>Dense Swarm</option>
            </select>
          </div>
          <div>
            <div class="setting-title" style="margin-bottom:4px;">Hearts</div>
            <select class="text-input" id="lab-hearts" style="width:100%;">
              <option value="0" ${customCfg.hearts === 0 ? 'selected' : ''}>Unlimited Zen (∞)</option>
              <option value="3" ${customCfg.hearts === 3 ? 'selected' : ''}>3 Hearts Standard</option>
              <option value="1" ${customCfg.hearts === 1 ? 'selected' : ''}>1 Heart Hardcore</option>
            </select>
          </div>
          <button class="btn btn-primary btn-full" type="button" id="lab-launch" style="margin-top:4px;">Generate Custom Labyrinth</button>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#lab-launch').addEventListener('click', () => {
          const [w, h] = sheet.querySelector('#lab-size').value.split('x').map(Number);
          customCfg = {
            W: w,
            H: h,
            shape: sheet.querySelector('#lab-shape').value,
            coilStyle: sheet.querySelector('#lab-coil').value,
            hearts: Number(sheet.querySelector('#lab-hearts').value),
          };
          mode = 'custom';
          closeModal();
          loadBoard({ freshSeed: true });
        });
      },
    });
  }

  function openDisplayOptionsModal() {
    const renderBody = () => {
      const p = getArrowsVisualPrefs();
      return `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <div class="setting-title" style="margin-bottom:6px;">Arrow Colors</div>
            <div class="segmented" style="width:100%; display:grid; grid-template-columns:repeat(3,1fr);">
              <button type="button" class="${p.colorMode === 'ink' ? 'active' : ''}" data-acol="ink">Ink</button>
              <button type="button" class="${p.colorMode === 'spectrum' ? 'active' : ''}" data-acol="spectrum">Spectrum</button>
              <button type="button" class="${p.colorMode === 'length' ? 'active' : ''}" data-acol="length">Length</button>
            </div>
          </div>
          <div>
            <div class="setting-title" style="margin-bottom:6px;">Line Style</div>
            <div class="segmented" style="width:100%; display:grid; grid-template-columns:1fr 1fr;">
              <button type="button" class="${p.lineStyle === 'sharp' ? 'active' : ''}" data-aline="sharp">Sharp Tech</button>
              <button type="button" class="${p.lineStyle === 'smooth' ? 'active' : ''}" data-aline="smooth">Smooth Coil</button>
            </div>
          </div>
          <div>
            <div class="setting-title" style="margin-bottom:6px;">Animation Speed</div>
            <div class="segmented" style="width:100%; display:grid; grid-template-columns:repeat(3,1fr);">
              <button type="button" class="${p.speed === 'normal' ? 'active' : ''}" data-aspd="normal">Normal</button>
              <button type="button" class="${p.speed === 'fast' ? 'active' : ''}" data-aspd="fast">Fast</button>
              <button type="button" class="${p.speed === 'instant' ? 'active' : ''}" data-aspd="instant">Instant</button>
            </div>
          </div>
          <div class="setting-row" style="padding:8px 2px;">
            <div><div class="setting-title">Alignment Dots</div></div>
            <button type="button" class="switch ${p.dots ? 'on' : ''}" id="a-tog-dots"></button>
          </div>
          <div class="setting-row" style="padding:8px 2px;">
            <div><div class="setting-title">Blocker Flash on Bump</div></div>
            <button type="button" class="switch ${p.blockerFlash ? 'on' : ''}" id="a-tog-flash"></button>
          </div>
        </div>
      `;
    };

    const bind = (sheet) => {
      const refresh = () => {
        sheet.querySelector('.modal-body').innerHTML = renderBody();
        bind(sheet);
      };
      sheet.querySelectorAll('[data-acol]').forEach((b) =>
        b.addEventListener('click', () => {
          updateSettings({ arrowsColorMode: b.dataset.acol });
          refresh();
        })
      );
      sheet.querySelectorAll('[data-aline]').forEach((b) =>
        b.addEventListener('click', () => {
          updateSettings({ arrowsLineStyle: b.dataset.aline });
          refresh();
        })
      );
      sheet.querySelectorAll('[data-aspd]').forEach((b) =>
        b.addEventListener('click', () => {
          updateSettings({ arrowsSpeed: b.dataset.aspd });
          refresh();
        })
      );
      sheet.querySelector('#a-tog-dots').addEventListener('click', () => {
        updateSettings({ arrowsDots: !getArrowsVisualPrefs().dots });
        refresh();
      });
      sheet.querySelector('#a-tog-flash').addEventListener('click', () => {
        updateSettings({ arrowsBlockerFlash: !getArrowsVisualPrefs().blockerFlash });
        refresh();
      });
    };

    openModal({
      title: 'Arrows Display Style',
      bodyHtml: renderBody(),
      onMount: bind,
    });
  }

  function showHelpModal() {
    openModal({
      title: 'How to Play Arrows',
      bodyHtml: `
        <div class="guide-steps">
          <div class="guide-step">
            <div class="guide-step-num">1</div>
            <div><strong>Untangle the Labyrinth:</strong> Tap any arrow whose path straight ahead is completely clear — it will slither along its curve and fly off the board!</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">2</div>
            <div><strong>Watch for Blockers:</strong> If another arrow crosses its exit line, it bumps and costs a heart ❤ (unless you're in Zen ∞ mode).</div>
          </div>
          <div class="guide-step">
            <div class="guide-step-num">3</div>
            <div><strong>Zoom, Pan &amp; Peek:</strong> Pinch to zoom, drag with one finger to pan dense labyrinths, tap <strong>Peek</strong> for dashed exit sightlines, or tap <strong>Hint</strong> to auto-pan to the best unlock arrow!</div>
          </div>
        </div>
      `,
    });
  }

  function updateHud() {
    if (hudRemainEl) {
      hudRemainEl.textContent = `↗ ${totalArrows - clearedArrows} left`;
    }
    if (hudCenterEl) {
      if (maxHearts > 0) {
        hudCenterEl.innerHTML = Array.from(
          { length: maxHearts },
          (_, i) => `<span style="font-size:15px; opacity:${i < hearts ? 1 : 0.22};">❤️</span>`
        ).join(' ');
      } else if (mode === 'rush') {
        const mult = Math.min(5, 1 + Math.floor(consecutive / 4));
        hudCenterEl.textContent = `★ ${rushScore}${mult > 1 ? ` (×${mult})` : ''}`;
      } else {
        hudCenterEl.textContent = '∞ Zen';
      }
    }
    if (hudTimerEl) {
      if (mode === 'rush') {
        hudTimerEl.textContent = `⏱ ${formatTime(rushRemainingMs)}`;
        hudTimerEl.classList.toggle('urgent', rushRemainingMs <= 12000);
      } else if (getSettings().showTimer) {
        hudTimerEl.textContent = `⏱ ${formatTime(elapsedMs)}`;
        hudTimerEl.classList.remove('urgent');
      } else {
        hudTimerEl.textContent = `${puzzle.W}×${puzzle.H}`;
      }
    }
  }

  /* ==================== 60FPS CANVAS LOOP ==================== */
  function getArrowColor(arrow, pal, prefs) {
    if (prefs.colorMode === 'spectrum') {
      return pal.spectrum[arrow.colorIndex % pal.spectrum.length];
    }
    if (prefs.colorMode === 'length') {
      const len = arrow.cells.length;
      return len >= 12 ? pal.toneLong : len >= 6 ? pal.toneMid : pal.toneShort;
    }
    return pal.mono;
  }

  function drawArrow(arrow, pal, prefs, now) {
    const S = cam.baseCell * cam.scale;
    const lw = Math.max(1.8, 0.19 * S);
    const isSharp = prefs.lineStyle === 'sharp';
    const cornerR = (isSharp ? 0.10 : 0.32) * S;

    const len = arrow.cells.length;
    const track = new Array(len + 1);
    for (let i = 0; i < len; i++) {
      track[i] = [(arrow.cells[i] / puzzle.W) | 0, arrow.cells[i] % puzzle.W];
    }
    const headRC = track[len - 1];
    const ext = Math.max(puzzle.W, puzzle.H) + 8;
    track[len] = [headRC[0] + DIR_DR[arrow.dir] * ext, headRC[1] + DIR_DC[arrow.dir] * ext];

    const baseLen = len - 1;
    let offset = 0;
    if (arrow.state === 'escaping') offset = arrow.escapeDist;
    else if (arrow.state === 'bumping') offset = arrow.bumpOffset;

    const sub = sampleTrack(track, Math.max(0, offset) + 0.08, Math.max(0, offset) + baseLen);
    if (sub.length < 2) return;

    const pts = sub.map(([r, c]) => gridToScreen(r, c));
    const headPt = pts[pts.length - 1];
    const prevPt = pts[pts.length - 2];
    const ang = Math.atan2(headPt[1] - prevPt[1], headPt[0] - prevPt[0]);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    const tipX = headPt[0] + cosA * (0.36 * S);
    const tipY = headPt[1] + sinA * (0.36 * S);
    const headLen = 0.48 * S;
    const headHalfW = 0.24 * S;
    const baseX = tipX - cosA * headLen;
    const baseY = tipY - sinA * headLen;
    const shaftEndX = baseX + cosA * (0.06 * S);
    const shaftEndY = baseY + sinA * (0.06 * S);

    let color = getArrowColor(arrow, pal, prefs);
    if (arrow.flashUntil && now < arrow.flashUntil) color = pal.danger;

    ctx.save();
    if (hintId === arrow.id) {
      const p = 0.5 + 0.5 * Math.sin(now * 0.01);
      color = pal.hint;
      ctx.shadowColor = pal.hint;
      ctx.shadowBlur = 8 + p * 10;
    } else if (pal.glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
    }

    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cornerR);
    }
    ctx.lineTo(shaftEndX, shaftEndY);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = isSharp ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX - sinA * headHalfW, baseY + cosA * headHalfW);
    ctx.lineTo(baseX + sinA * headHalfW, baseY - cosA * headHalfW);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    if (!ctx || !puzzle) return;

    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    const camEase = 1 - Math.exp(-14 * dt);
    cam.scale += (cam.targetScale - cam.scale) * camEase;
    cam.panX += (cam.targetPanX - cam.panX) * camEase;
    cam.panY += (cam.targetPanY - cam.panY) * camEase;

    const pal = readCanvasPalette();
    const prefs = getArrowsVisualPrefs();
    const speedMult = prefs.speed === 'instant' ? 3.2 : prefs.speed === 'fast' ? 1.65 : 1.0;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, cam.vw, cam.vh);

    const S = cam.baseCell * cam.scale;

    if (prefs.dots && puzzle.mask) {
      ctx.fillStyle = pal.dot;
      const dr = Math.max(1.1, S * 0.055);
      for (let r = 0; r < puzzle.H; r++) {
        for (let c = 0; c < puzzle.W; c++) {
          if (!puzzle.mask[r * puzzle.W + c]) continue;
          const [sx, sy] = gridToScreen(r, c);
          ctx.beginPath();
          ctx.arc(sx, sy, dr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (peekMode) {
      ctx.save();
      ctx.strokeStyle = pal.mono;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (const a of arrows) {
        if (a.state !== 'idle') continue;
        const head = a.cells[a.cells.length - 1];
        const hr = (head / puzzle.W) | 0;
        const hc = head % puzzle.W;
        const [x1, y1] = gridToScreen(hr, hc);
        const [x2, y2] = gridToScreen(
          hr + DIR_DR[a.dir] * Math.max(puzzle.W, puzzle.H),
          hc + DIR_DC[a.dir] * Math.max(puzzle.W, puzzle.H)
        );
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (hintId !== null) {
      const ha = arrows.find((a) => a.id === hintId && a.state === 'idle');
      if (ha) {
        const head = ha.cells[ha.cells.length - 1];
        const hr = (head / puzzle.W) | 0;
        const hc = head % puzzle.W;
        const [x1, y1] = gridToScreen(hr, hc);
        const [x2, y2] = gridToScreen(
          hr + DIR_DR[ha.dir] * (Math.max(puzzle.W, puzzle.H) + 2),
          hc + DIR_DC[ha.dir] * (Math.max(puzzle.W, puzzle.H) + 2)
        );
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -(now * 0.045);
        ctx.strokeStyle = pal.hint;
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      if (a.state === 'escaping') {
        a.escapeVel += 68 * dt * speedMult;
        a.escapeDist += a.escapeVel * dt;
        if (a.escapeDist > Math.max(puzzle.W, puzzle.H) + a.cells.length + 4) {
          arrows.splice(i, 1);
          continue;
        }
      } else if (a.state === 'bumping') {
        a.bumpT += dt * 8.5 * speedMult;
        if (a.bumpT >= Math.PI) {
          a.state = 'idle';
          a.bumpOffset = 0;
        } else {
          a.bumpOffset = Math.sin(a.bumpT) * a.bumpMax;
        }
      }
      drawArrow(a, pal, prefs, now);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt * 3.0;
      rg.r += dt * 65;
      if (rg.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.life);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderShell() {
    if (resizeObs) {
      resizeObs.disconnect();
      resizeObs = null;
    }

    const settings = getSettings();
    const subtitle =
      mode === 'daily'
        ? `${formatDatePretty(dateKey)} • ${puzzle.dailyLabel || ''} ${puzzle.W}×${puzzle.H}`
        : mode === 'campaign'
        ? `Level ${level} • ${puzzle.diffLabel} (${puzzle.W}×${puzzle.H})`
        : mode === 'rush'
        ? `Speedrun • Board ${rushBoards + 1} (${puzzle.W}×${puzzle.H})`
        : `${modeMeta(mode).label} • ${puzzle.W}×${puzzle.H}${puzzle.shape !== 'full' ? ` • ${puzzle.shape}` : ''}`;

    container.innerHTML = `
      <div class="game-screen">
        <div class="game-topbar">
          <button class="icon-btn" type="button" id="a-back" aria-label="Back to Hub">${ICONS.back}</button>
          <button class="game-title-wrap" type="button" id="a-title-btn" style="padding:2px 6px;">
            <div class="game-title-main">🏹 Arrows ${mode === 'campaign' ? `· L${level} ▾` : ''}</div>
            <div class="game-title-sub">${escapeHtml(subtitle)}</div>
          </button>
          <div class="header-actions">
            <button class="icon-btn" type="button" id="a-style" title="Arrow Display Style" aria-label="Display Style">
              ${ICONS.palette}
            </button>
            <button class="icon-btn" type="button" id="a-help" aria-label="How to Play">${ICONS.help}</button>
          </div>
        </div>

        <div class="game-strip">
          <div class="mode-scroll" role="tablist" aria-label="Arrows Modes">
            ${ARROWS_MODES.map(
              (m) => `
                <button class="chip-tab ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" type="button">
                  ${escapeHtml(m.label)}
                </button>`
            ).join('')}
          </div>
        </div>

        ${
          mode === 'zen'
            ? `<div class="game-strip">
                 <div class="mode-scroll">
                   ${ZEN_PRESETS.map(
                     (p, i) => `
                       <button class="chip-tab ${i === zenIdx ? 'active' : ''}" data-zen-idx="${i}" type="button">
                         ${p.label} ${p.W}×${p.H}
                       </button>`
                   ).join('')}
                 </div>
               </div>`
            : mode === 'campaign'
            ? `<div class="game-strip">
                 <div class="mode-scroll">
                   <button class="chip-tab active" type="button" id="a-open-levels">All 200+ Levels ▾</button>
                   <button class="chip-tab" type="button" data-quick-lvl="1">L1 Easy</button>
                   <button class="chip-tab" type="button" data-quick-lvl="20">L20 Hard</button>
                   <button class="chip-tab" type="button" data-quick-lvl="50">L50</button>
                   <button class="chip-tab" type="button" data-quick-lvl="100">L100 Expert</button>
                   <button class="chip-tab" type="button" data-quick-lvl="150">L150 Master</button>
                   <button class="chip-tab" type="button" data-quick-lvl="200">L200 Apex</button>
                 </div>
               </div>`
            : ''
        }

        <div class="hud-bar">
          <div class="hud-stat" id="a-hud-remain">↗ ${totalArrows} left</div>
          <div class="hud-stat" id="a-hud-center"></div>
          <div class="hud-stat" id="a-hud-timer">⏱ 0:00</div>
        </div>

        <div class="arrows-stage" id="arrows-stage">
          <canvas class="arrows-canvas" id="arrows-canvas"></canvas>
          <div class="arrows-zoom-float">
            <button class="arrows-zbtn" type="button" id="a-zout" aria-label="Zoom Out">−</button>
            <button class="arrows-zbtn fit" type="button" id="a-fit" aria-label="Toggle Fit">Fit</button>
            <button class="arrows-zbtn" type="button" id="a-zin" aria-label="Zoom In">+</button>
          </div>
        </div>

        <div class="game-controls">
          <div class="action-row">
            <button class="tool-btn ${peekMode ? 'active' : ''}" type="button" id="a-peek">${ICONS.eye}<span>Peek</span></button>
            <button class="tool-btn" type="button" id="a-hint" ${mode === 'rush' ? 'disabled' : ''}>${ICONS.hint}<span>Hint</span></button>
            <button class="tool-btn" type="button" id="a-restart">${ICONS.undo}<span>Reset</span></button>
            <button class="tool-btn" type="button" id="a-extra">
              ${ICONS.shuffle}
              <span>${mode === 'campaign' ? 'Levels' : mode === 'custom' ? 'Lab' : mode === 'daily' ? 'Archive' : 'New'}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    // Bind navigation & top controls
    container.querySelector('#a-back').addEventListener('click', () => {
      persistProgress();
      appActions.navigate('hub');
    });
    container.querySelector('#a-title-btn').addEventListener('click', () => {
      if (mode === 'campaign') openLevelPickerModal();
      else if (mode === 'custom') openCustomLabModal();
    });
    container.querySelector('#a-style').addEventListener('click', openDisplayOptionsModal);
    container.querySelector('#a-help').addEventListener('click', showHelpModal);

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.mode;
        if (next === 'custom') {
          openCustomLabModal();
          return;
        }
        if (next === mode) return;
        mode = next;
        if (mode === 'rush') startNewRush();
        else {
          if (mode === 'daily') dateKey = getTodayKey();
          loadBoard({ freshSeed: true });
        }
      });
    });

    container.querySelectorAll('[data-zen-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        zenIdx = Number(btn.dataset.zenIdx);
        loadBoard({ freshSeed: true });
      });
    });

    container.querySelector('#a-open-levels')?.addEventListener('click', openLevelPickerModal);
    container.querySelectorAll('[data-quick-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        level = Number(btn.dataset.quickLvl);
        loadBoard();
      });
    });

    // Zoom controls
    container.querySelector('#a-zin').addEventListener('click', () => {
      cam.targetScale = Math.min(3.5, cam.targetScale * 1.25);
      cam.isFitted = false;
      clampPan();
    });
    container.querySelector('#a-zout').addEventListener('click', () => {
      cam.targetScale = Math.max(0.75, cam.targetScale * 0.8);
      cam.isFitted = cam.targetScale <= 1.05;
      clampPan();
    });
    container.querySelector('#a-fit').addEventListener('click', () => {
      if (cam.isFitted && cam.readableScale > 1.08) {
        cam.targetScale = Math.min(cam.readableScale, 1.9);
        cam.isFitted = false;
      } else {
        cam.targetScale = 1;
        cam.targetPanX = 0;
        cam.targetPanY = 0;
        cam.isFitted = true;
      }
    });

    // Bottom action buttons
    peekBtn = container.querySelector('#a-peek');
    peekBtn.addEventListener('click', () => {
      peekMode = !peekMode;
      peekBtn.classList.toggle('active', peekMode);
    });
    container.querySelector('#a-hint').addEventListener('click', triggerHint);
    container.querySelector('#a-restart').addEventListener('click', () => {
      clearInProgress('arrows');
      playErase();
      if (mode === 'rush') startNewRush();
      else loadBoard();
    });
    container.querySelector('#a-extra').addEventListener('click', () => {
      if (mode === 'campaign') openLevelPickerModal();
      else if (mode === 'custom') openCustomLabModal();
      else if (mode === 'daily') appActions.navigate('daily');
      else if (mode === 'rush') startNewRush();
      else loadBoard({ freshSeed: true });
    });

    stageEl = container.querySelector('#arrows-stage');
    canvas = container.querySelector('#arrows-canvas');
    ctx = canvas.getContext('2d');
    hudRemainEl = container.querySelector('#a-hud-remain');
    hudCenterEl = container.querySelector('#a-hud-center');
    hudTimerEl = container.querySelector('#a-hud-timer');

    // Pointer pan, pinch-zoom & tap disambiguation
    const ptrs = new Map();
    const gest = { sx: 0, sy: 0, moved: false, spx: 0, spy: 0, pDist: 0, pScale: 1 };

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) {
        gest.sx = e.clientX;
        gest.sy = e.clientY;
        gest.spx = cam.targetPanX;
        gest.spy = cam.targetPanY;
        gest.moved = false;
      } else if (ptrs.size === 2) {
        const [p1, p2] = [...ptrs.values()];
        gest.pDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        gest.pScale = cam.targetScale;
        gest.moved = true;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      e.preventDefault();
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) {
        const dx = e.clientX - gest.sx;
        const dy = e.clientY - gest.sy;
        if (Math.hypot(dx, dy) > 8) gest.moved = true;
        if (gest.moved) {
          cam.targetPanX = gest.spx + dx;
          cam.targetPanY = gest.spy + dy;
          clampPan();
        }
      } else if (ptrs.size === 2) {
        const [p1, p2] = [...ptrs.values()];
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (gest.pDist > 0) {
          cam.targetScale = Math.max(0.75, Math.min(3.5, gest.pScale * (dist / gest.pDist)));
          cam.isFitted = cam.targetScale <= 1.05;
          clampPan();
        }
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      const tap = ptrs.size === 1 && !gest.moved;
      ptrs.delete(e.pointerId);
      if (tap) {
        const rect = canvas.getBoundingClientRect();
        const id = hitTestArrow(e.clientX - rect.left, e.clientY - rect.top);
        if (id !== null) handleArrowTap(id);
      }
    });

    canvas.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const f = e.deltaY < 0 ? 1.14 : 0.88;
        cam.targetScale = Math.max(0.75, Math.min(3.5, cam.targetScale * f));
        cam.isFitted = cam.targetScale <= 1.05;
        clampPan();
      },
      { passive: false }
    );
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => computeViewport(false));
      resizeObs.observe(stageEl);
    }
  }

  // Boot Arrows
  const saved = options.resume ? getInProgress('arrows') : null;
  if (saved && saved.mode === 'custom' && options.resume) {
    customCfg = {
      W: saved.size || 18,
      H: saved.H || 24,
      shape: saved.shape || 'full',
      coilStyle: saved.coilStyle || 'labyrinth',
      hearts: saved.maxHearts || 0,
    };
  }
  if (mode === 'rush') startNewRush();
  else loadBoard({ resumeData: saved });

  lastFrame = performance.now();
  rafId = requestAnimationFrame(tick);

  return function unmount() {
    stopTimer();
    persistProgress();
    if (rafId) cancelAnimationFrame(rafId);
    if (resizeObs) resizeObs.disconnect();
  };
}
