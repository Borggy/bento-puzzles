// Persistent Offline LocalStorage State, Stats, Streaks, Saved Progress & Achievements

import { getTodayKey, prevDateKey } from './prng.js';

const STORAGE_KEY = 'bento_arcade_state_v1';

export const ACHIEVEMENTS = [
  { id: 'first_zip', emoji: '⚡', name: 'First Spark', desc: 'Complete your first Zip puzzle.' },
  { id: 'first_queens', emoji: '👑', name: 'Royal Debut', desc: 'Complete your first Queens puzzle.' },
  { id: 'first_tango', emoji: '☀️', name: 'Solar Eclipse', desc: 'Complete your first Tango puzzle.' },
  { id: 'first_bridges', emoji: '🌉', name: 'Island Linker', desc: 'Complete your first Bridges puzzle.' },
  { id: 'first_arrows', emoji: '🏹', name: 'First Escape', desc: 'Untangle your first Arrows labyrinth.' },
  { id: 'first_solitaire', emoji: '🃏', name: 'Card Shark', desc: 'Win your first Klondike Solitaire deal.' },
  { id: 'first_ballsort', emoji: '🧪', name: 'Tube Alchemist', desc: 'Sort your first Ball Sort test-tube rack.' },
  { id: 'first_tetris', emoji: '🧱', name: 'Block Stacker', desc: 'Complete a Tetris Sprint, Cheese, or Daily run.' },
  { id: 'first_golf', emoji: '⛳', name: 'On The Green', desc: 'Sink your first Puzzle Golf hole.' },
  { id: 'first_hive', emoji: '🐝', name: 'Honeycomb', desc: 'Complete your first Letter Hive word goal.' },
  { id: 'hive_pangram', emoji: '🌟', name: 'Pangram Hunter', desc: 'Discover a 7-letter Pangram in Letter Hive.' },
  { id: 'golf_tour', emoji: '🏌️', name: 'Tour Pro', desc: 'Finish a full 9-Hole Puzzle Golf Tour.' },
  { id: 'daily_double', emoji: '⭐', name: 'Daily Double', desc: 'Finish 2+ Daily puzzles on the same day.' },
  { id: 'daily_sweep', emoji: '🍱', name: 'Full Bento', desc: 'Complete all 10 Daily puzzles in a single day.' },
  { id: 'streak_3', emoji: '🔥', name: 'Warming Up', desc: 'Reach a 3-day Daily puzzle streak.' },
  { id: 'streak_7', emoji: '💎', name: 'Weekly Ritual', desc: 'Reach a 7-day Daily puzzle streak.' },
  { id: 'flawless_5', emoji: '✨', name: 'Flawless Mind', desc: 'Solve 5 puzzles with zero hints.' },
  { id: 'speed_zip', emoji: '🚀', name: 'Lightning Path', desc: 'Solve a 6×6+ Zip puzzle under 30 seconds.' },
  { id: 'speed_queens', emoji: '⏱️', name: 'Speed Crown', desc: 'Solve a 7×7+ Queens puzzle under 40 seconds.' },
  { id: 'fortress_clear', emoji: '🏰', name: 'Wall Runner', desc: 'Conquer a Fortress Zip puzzle.' },
  { id: 'veiled_clear', emoji: '🔮', name: 'Sixth Sense', desc: 'Solve a Veiled Mystery Zip puzzle.' },
  { id: 'chess_queen', emoji: '♟️', name: 'Grandmaster', desc: 'Win a Chess Queens full-diagonal puzzle.' },
  { id: 'relic_queen', emoji: '🪨', name: 'Stone Carver', desc: 'Win a Relic blocked-tile Queens puzzle.' },
  { id: 'tango_signs', emoji: '⚖️', name: 'Sign Reader', desc: 'Win a Signs Only Tango puzzle.' },
  { id: 'bridges_triple', emoji: '🏗️', name: 'Master Engineer', desc: 'Win a Triple Span Bridges puzzle.' },
  { id: 'bridges_mystery', emoji: '🧭', name: 'Navigator', desc: 'Win a Mystery Islands Bridges puzzle.' },
  { id: 'arrows_colossus', emoji: '🐉', name: 'Colossus Tamer', desc: 'Clear an Arrows labyrinth with 100+ arrows.' },
  { id: 'arrows_untouchable', emoji: '🛡️', name: 'Untouchable', desc: 'Clear a 50+ arrow board with 0 bumps & 0 hints.' },
  { id: 'arrows_architect', emoji: '🏛️', name: 'Labyrinth Architect', desc: 'Clear 3 different custom Arrows silhouettes.' },
  { id: 'solitaire_vegas', emoji: '🎰', name: 'Vegas Winner', desc: 'Turn a profit in Vegas Solitaire.' },
  { id: 'ballsort_tight', emoji: '🎯', name: 'Tight Squeeze', desc: 'Solve a 1-empty-tube Tight Ball Sort rack.' },
  { id: 'blitz_pro', emoji: '🏆', name: 'Blitz Legend', desc: 'Score 500+ points in any Blitz/Rush/Ultra run.' },
  { id: 'solver_25', emoji: '🧠', name: 'Logic Artisan', desc: 'Solve 25 total puzzles across Bento.' },
];

const DEFAULT_SETTINGS = {
  theme: 'nordic',
  appearance: 'system', // 'light' | 'dark' | 'system'
  density: 'soft', // 'soft' | 'crisp'
  sound: true,
  haptics: true,
  showTimer: true,
  autoX: true,
  queensTapMode: 'x-first', // 'x-first' | 'queen-first'
  colorblindPatterns: false,
  solitaireDraw: 1, // 1 | 3
  solitaireLayout: 'left', // 'left' (4 aces top-left) | 'right' (4 aces top-right)
  parodyAds: true, // Opt-in silly fake rewarded ads for fun
};

function createEmptyGameStats() {
  return {
    solved: 0,
    flawless: 0,
    totalTimeMs: 0,
    bestBySize: {},
    blitzBestScore: 0,
    blitzBestSolved: 0,
    modesSolved: {},
  };
}

const ALL_GAME_IDS = ['zip', 'queens', 'tango', 'bridges', 'arrows', 'solitaire', 'ballsort', 'tetris', 'golf', 'hive'];

function createDefaultState() {
  const stats = {};
  for (const id of ALL_GAME_IDS) stats[id] = createEmptyGameStats();
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    daily: {},
    stats,
    arrowsCampaign: { currentLevel: 1, stars: {}, shapesCleared: [] },
    achievements: {},
    inProgress: {},
    lastActive: null,
  };
}

let memoryState = null;

function hasLocalStorage() {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

export function loadState() {
  if (memoryState) return memoryState;
  const fallback = createDefaultState();
  if (!hasLocalStorage()) {
    memoryState = fallback;
    return memoryState;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryState = fallback;
      return memoryState;
    }
    const parsed = JSON.parse(raw);
    const mergedStats = {};
    for (const gid of ALL_GAME_IDS) {
      mergedStats[gid] = { ...createEmptyGameStats(), ...(parsed.stats?.[gid] || {}) };
    }
    memoryState = {
      ...fallback,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      stats: mergedStats,
      daily: parsed.daily || {},
      achievements: parsed.achievements || {},
      inProgress: parsed.inProgress || {},
      lastActive: parsed.lastActive || null,
    };
  } catch {
    memoryState = fallback;
  }
  return memoryState;
}

export function saveState() {
  const st = loadState();
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getSettings() {
  return loadState().settings;
}

export function updateSettings(patch) {
  const st = loadState();
  st.settings = { ...st.settings, ...patch };
  saveState();
  return st.settings;
}

export function getDailyRecord(dateKey, gameId) {
  const st = loadState();
  return st.daily[dateKey]?.[gameId] || null;
}

export function getDaySummary(dateKey) {
  const st = loadState();
  const entry = st.daily[dateKey] || {};
  const doneCount = ALL_GAME_IDS.filter((id) => Boolean(entry[id])).length;
  return {
    zip: entry.zip || null,
    queens: entry.queens || null,
    tango: entry.tango || null,
    bridges: entry.bridges || null,
    arrows: entry.arrows || null,
    solitaire: entry.solitaire || null,
    ballsort: entry.ballsort || null,
    tetris: entry.tetris || null,
    golf: entry.golf || null,
    hive: entry.hive || null,
    doneCount,
    totalGames: ALL_GAME_IDS.length,
    bothDone: doneCount === ALL_GAME_IDS.length,
    anyDone: doneCount > 0,
  };
}

export function getDailyStreak() {
  const st = loadState();
  const today = getTodayKey();
  const yesterday = prevDateKey(today);

  const hasAny = (dk) => ALL_GAME_IDS.some((id) => Boolean(st.daily[dk]?.[id]));

  let current = 0;
  let cursor = hasAny(today) ? today : hasAny(yesterday) ? yesterday : null;
  while (cursor && hasAny(cursor)) {
    current++;
    cursor = prevDateKey(cursor);
  }

  // Compute longest streak across all recorded dates
  const keys = Object.keys(st.daily).filter(hasAny).sort();
  let best = current;
  let run = 0;
  let prev = null;
  for (const k of keys) {
    if (prev && prevDateKey(k) === prev) {
      run++;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = k;
  }

  const dailyDoubles = Object.values(st.daily).filter(
    (d) => ALL_GAME_IDS.filter((id) => Boolean(d?.[id])).length >= 2
  ).length;
  const fullSweeps = Object.values(st.daily).filter(
    (d) => ALL_GAME_IDS.every((id) => Boolean(d?.[id]))
  ).length;
  return { current, best, dailyDoubles, fullSweeps };
}

export function recordSolve({ gameId, mode, size, timeMs, hints = 0, dateKey = null, extra = null }) {
  const st = loadState();
  if (!st.stats[gameId]) st.stats[gameId] = createEmptyGameStats();
  const gs = st.stats[gameId];

  gs.solved += 1;
  if (hints === 0) gs.flawless += 1;
  gs.totalTimeMs += Math.max(0, timeMs);
  gs.modesSolved[mode] = (gs.modesSolved[mode] || 0) + 1;

  const prefixByMode = {
    chess: 'chess_',
    fortress: 'fort_',
    signs: 'signs_',
    nosigns: 'nosigns_',
    triple: 'triple_',
    mystery: 'mystery_',
    campaign: 'camp_',
    winnable: 'win_',
    vegas: 'vegas_',
    tight: 'tight_',
    sprint: 'sprint_',
    cheese: 'cheese_',
  };
  const sizeKey = `${prefixByMode[mode] || ''}${size}`;
  if (!gs.bestBySize[sizeKey] || timeMs < gs.bestBySize[sizeKey]) {
    gs.bestBySize[sizeKey] = timeMs;
  }

  if (mode === 'daily' && dateKey) {
    if (!st.daily[dateKey]) st.daily[dateKey] = {};
    const prev = st.daily[dateKey][gameId];
    if (!prev || timeMs < prev.timeMs) {
      st.daily[dateKey][gameId] = {
        timeMs,
        hints,
        size,
        completedAt: Date.now(),
      };
    }
  }

  // Clear saved progress for this game on completion
  if (st.inProgress[gameId]) {
    delete st.inProgress[gameId];
  }
  if (st.lastActive?.gameId === gameId) {
    st.lastActive = null;
  }

  const unlocked = evaluateAchievements(st, { gameId, mode, size, timeMs, hints, dateKey, extra });
  saveState();
  return unlocked;
}

export function recordBlitzRun({ gameId, score, solvedCount }) {
  const st = loadState();
  if (!st.stats[gameId]) st.stats[gameId] = createEmptyGameStats();
  const gs = st.stats[gameId];
  const isNewBest = score > (gs.blitzBestScore || 0);
  if (isNewBest) gs.blitzBestScore = score;
  if (solvedCount > (gs.blitzBestSolved || 0)) gs.blitzBestSolved = solvedCount;

  const unlocked = evaluateAchievements(st, { gameId, mode: 'blitz', blitzScore: score });
  saveState();
  return { isNewBest, unlocked };
}

function evaluateAchievements(st, ctx = {}) {
  const newlyUnlocked = [];
  const unlock = (id) => {
    if (!st.achievements[id]) {
      st.achievements[id] = Date.now();
      const meta = ACHIEVEMENTS.find((a) => a.id === id);
      if (meta) newlyUnlocked.push(meta);
    }
  };

  const gsOf = (id) => st.stats[id] || createEmptyGameStats();
  const zipS = gsOf('zip');
  const queensS = gsOf('queens');
  const tangoS = gsOf('tango');
  const bridgesS = gsOf('bridges');
  const arrowsS = gsOf('arrows');
  const solS = gsOf('solitaire');
  const bsS = gsOf('ballsort');
  const tetS = gsOf('tetris');
  const golfS = gsOf('golf');
  const hiveS = gsOf('hive');
  const totalSolved = ALL_GAME_IDS.reduce((acc, id) => acc + gsOf(id).solved, 0);
  const totalFlawless = ALL_GAME_IDS.reduce((acc, id) => acc + gsOf(id).flawless, 0);
  const { current, best, dailyDoubles, fullSweeps } = getDailyStreak();

  if (zipS.solved >= 1) unlock('first_zip');
  if (queensS.solved >= 1) unlock('first_queens');
  if (tangoS.solved >= 1) unlock('first_tango');
  if (bridgesS.solved >= 1) unlock('first_bridges');
  if (arrowsS.solved >= 1) unlock('first_arrows');
  if (solS.solved >= 1) unlock('first_solitaire');
  if (bsS.solved >= 1) unlock('first_ballsort');
  if (tetS.solved >= 1) unlock('first_tetris');
  if (golfS.solved >= 1) unlock('first_golf');
  if (hiveS.solved >= 1) unlock('first_hive');
  if (golfS.modesSolved?.tour >= 1) unlock('golf_tour');
  if (ctx.gameId === 'hive' && ctx.extra?.pangramFound) unlock('hive_pangram');
  if (dailyDoubles >= 1) unlock('daily_double');
  if (fullSweeps >= 1) unlock('daily_sweep');
  if (Math.max(current, best) >= 3) unlock('streak_3');
  if (Math.max(current, best) >= 7) unlock('streak_7');
  if (totalFlawless >= 5) unlock('flawless_5');
  if (totalSolved >= 25) unlock('solver_25');

  if (ctx.gameId === 'zip' && ctx.size >= 6 && ctx.timeMs > 0 && ctx.timeMs <= 30000) unlock('speed_zip');
  if (ctx.gameId === 'queens' && ctx.size >= 7 && ctx.timeMs > 0 && ctx.timeMs <= 40000) unlock('speed_queens');
  if (zipS.modesSolved?.fortress >= 1) unlock('fortress_clear');
  if (zipS.modesSolved?.veiled >= 1) unlock('veiled_clear');
  if (queensS.modesSolved?.chess >= 1) unlock('chess_queen');
  if (queensS.modesSolved?.relic >= 1) unlock('relic_queen');
  if (tangoS.modesSolved?.signs >= 1) unlock('tango_signs');
  if (bridgesS.modesSolved?.triple >= 1) unlock('bridges_triple');
  if (bridgesS.modesSolved?.mystery >= 1) unlock('bridges_mystery');
  if (bsS.modesSolved?.tight >= 1) unlock('ballsort_tight');
  if (ctx.gameId === 'solitaire' && (ctx.extra?.vegasProfit || 0) > 0) unlock('solitaire_vegas');

  if (ctx.gameId === 'arrows' && ctx.extra) {
    if ((ctx.extra.totalArrows || 0) >= 100) unlock('arrows_colossus');
    if ((ctx.extra.totalArrows || 0) >= 50 && ctx.extra.mistakes === 0 && (ctx.hints || 0) === 0) {
      unlock('arrows_untouchable');
    }
    if ((ctx.extra.shapesCount || 0) >= 3) unlock('arrows_architect');
  }

  const maxBlitz = Math.max(
    ctx.blitzScore || 0,
    ...ALL_GAME_IDS.map((id) => gsOf(id).blitzBestScore || 0)
  );
  if (maxBlitz >= 500) {
    unlock('blitz_pro');
  }

  return newlyUnlocked;
}

export function saveInProgress(gameId, payload) {
  const st = loadState();
  st.inProgress[gameId] = { ...payload, updatedAt: Date.now() };
  st.lastActive = {
    gameId,
    mode: payload.mode,
    dateKey: payload.dateKey || null,
    level: payload.level || null,
    size: payload.size,
    seedCode: payload.seedCode || null,
    label: payload.label || '',
    updatedAt: Date.now(),
  };
  saveState();
}

export function getInProgress(gameId) {
  return loadState().inProgress[gameId] || null;
}

export function clearInProgress(gameId) {
  const st = loadState();
  delete st.inProgress[gameId];
  if (st.lastActive?.gameId === gameId) st.lastActive = null;
  saveState();
}

export function exportBackupJson() {
  return JSON.stringify(loadState(), null, 2);
}

export function importBackupJson(raw) {
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || !parsed.stats) {
    throw new Error('Invalid Bento backup file.');
  }
  const base = createDefaultState();
  const mergedStats = {};
  for (const gid of ALL_GAME_IDS) {
    mergedStats[gid] = { ...createEmptyGameStats(), ...(parsed.stats?.[gid] || {}) };
  }
  memoryState = {
    ...base,
    ...parsed,
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    stats: mergedStats,
    arrowsCampaign: {
      currentLevel: 1,
      stars: {},
      shapesCleared: [],
      ...(parsed.arrowsCampaign || {}),
    },
    daily: parsed.daily || {},
    achievements: parsed.achievements || {},
    inProgress: parsed.inProgress || {},
  };
  saveState();
  return memoryState;
}

export function resetAllProgress() {
  const currentSettings = { ...getSettings() };
  memoryState = createDefaultState();
  memoryState.settings = currentSettings;
  saveState();
  return memoryState;
}
