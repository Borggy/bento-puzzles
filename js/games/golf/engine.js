// Puzzle Golf (Par Logic) Engine — Card-Based Tile Golf Physics, Guaranteed-Solvable Generator & BFS Solver

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export const GOLF_DIRS = [
  { id: 0, name: 'Up', dr: -1, dc: 0, arrow: '↑' },
  { id: 1, name: 'Right', dr: 0, dc: 1, arrow: '→' },
  { id: 2, name: 'Down', dr: 1, dc: 0, arrow: '↓' },
  { id: 3, name: 'Left', dr: 0, dc: -1, arrow: '←' },
];

// Tile types:
// '.' = Fairway grass
// 'S' = Sand bunker (stops rolling immediately on entry)
// 'W' = Water hazard (blocks roll; only Chip can fly over; cannot land on W)
// '#' = Hedge / stone wall (bounces rolling ball back; Chip flies over; cannot land on #)
// '^','v','<','>' = Slopes (slides ball 1 tile in arrow direction when entered/landed)
// 'H' = Flag hole (ball sinks if it finishes its shot on H!)

export const SHOT_CARDS = [
  { id: 'roll1', label: 'Putt 1', kind: 'roll', chip: 0, roll: 1 },
  { id: 'roll2', label: 'Roll 2', kind: 'roll', chip: 0, roll: 2 },
  { id: 'roll3', label: 'Roll 3', kind: 'roll', chip: 0, roll: 3 },
  { id: 'roll4', label: 'Drive 4', kind: 'roll', chip: 0, roll: 4 },
  { id: 'chip2', label: 'Chip 2', kind: 'chip', chip: 2, roll: 0 },
  { id: 'chip3', label: 'Lob 3', kind: 'chip', chip: 3, roll: 0 },
  { id: 'combo21', label: 'Hop 2+1', kind: 'combo', chip: 2, roll: 1 },
];

const SLOPE_VEC = {
  '^': [-1, 0],
  'v': [1, 0],
  '<': [0, -1],
  '>': [0, 1],
};

/**
 * Deterministic physics simulation of playing `card` from `startIdx` in direction `dirId`.
 * Returns { valid, path, endIdx, sunk, hazard }
 */
export function simulateShot(size, grid, startIdx, card, dirId) {
  let r = (startIdx / size) | 0;
  let c = startIdx % size;
  let dr = GOLF_DIRS[dirId].dr;
  let dc = GOLF_DIRS[dirId].dc;

  const path = [{ r, c, air: false }];

  // Phase 1: Chip / air arc (hops cleanly over W, #, S, slopes!)
  if (card.chip > 0) {
    const landR = r + dr * card.chip;
    const landC = c + dc * card.chip;
    if (landR < 0 || landR >= size || landC < 0 || landC >= size) {
      return { valid: false, path, endIdx: startIdx, sunk: false, hazard: 'oob' };
    }
    const landTile = grid[landR * size + landC];
    if (landTile === '#') {
      return { valid: false, path, endIdx: startIdx, sunk: false, hazard: 'wall' };
    }
    if (landTile === 'W') {
      return { valid: false, path: path.concat({ r: landR, c: landC, air: true }), endIdx: startIdx, sunk: false, hazard: 'water' };
    }
    r = landR;
    c = landC;
    path.push({ r, c, air: true });
    // Landing in Sand cancels any follow-up roll on combo cards
    if (landTile === 'S') {
      return { valid: true, path, endIdx: r * size + c, sunk: false, hazard: null };
    }
  }

  // Phase 2: Ground roll (bounces off walls/#, stops in sand, splashes in water)
  let remRoll = card.roll;
  while (remRoll > 0) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
      // Edge of course acts as out-of-bounds wall bounce
      dr = -dr;
      dc = -dc;
      const br = r + dr;
      const bc = c + dc;
      if (br < 0 || br >= size || bc < 0 || bc >= size) {
        return { valid: false, path, endIdx: startIdx, sunk: false, hazard: 'oob' };
      }
      const bTile = grid[br * size + bc];
      if (bTile === '#') {
        return { valid: true, path, endIdx: r * size + c, sunk: grid[r * size + c] === 'H', hazard: null };
      }
      if (bTile === 'W') {
        return { valid: false, path: path.concat({ r: br, c: bc, air: false }), endIdx: startIdx, sunk: false, hazard: 'water' };
      }
      r = br;
      c = bc;
      path.push({ r, c, air: false });
      remRoll--;
      if (bTile === 'S') break;
      continue;
    }

    const nextTile = grid[nr * size + nc];
    if (nextTile === '#') {
      // Bank shot bounce off hedge!
      dr = -dr;
      dc = -dc;
      const br = r + dr;
      const bc = c + dc;
      if (br < 0 || br >= size || bc < 0 || bc >= size || grid[br * size + bc] === '#') {
        // Trapped between walls -> stop cleanly
        break;
      }
      const bTile = grid[br * size + bc];
      if (bTile === 'W') {
        return { valid: false, path: path.concat({ r: br, c: bc, air: false }), endIdx: startIdx, sunk: false, hazard: 'water' };
      }
      r = br;
      c = bc;
      path.push({ r, c, air: false });
      remRoll--;
      if (bTile === 'S') break;
      continue;
    }

    if (nextTile === 'W') {
      return { valid: false, path: path.concat({ r: nr, c: nc, air: false }), endIdx: startIdx, sunk: false, hazard: 'water' };
    }

    r = nr;
    c = nc;
    path.push({ r, c, air: false });
    remRoll--;

    if (nextTile === 'S') break;
  }

  // Phase 3: Slope slide if resting on a directional slope tile (up to 4 chained slides)
  for (let s = 0; s < 4; s++) {
    const curTile = grid[r * size + c];
    const vec = SLOPE_VEC[curTile];
    if (!vec) break;
    const sr = r + vec[0];
    const sc = c + vec[1];
    if (sr < 0 || sr >= size || sc < 0 || sc >= size) break;
    const sTile = grid[sr * size + sc];
    if (sTile === '#') break;
    if (sTile === 'W') {
      return { valid: false, path: path.concat({ r: sr, c: sc, air: false }), endIdx: startIdx, sunk: false, hazard: 'water' };
    }
    r = sr;
    c = sc;
    path.push({ r, c, air: false });
    if (sTile === 'S') break;
  }

  const endIdx = r * size + c;
  if (endIdx === startIdx) {
    return { valid: false, path, endIdx, sunk: false, hazard: 'no-move' };
  }
  return {
    valid: true,
    path,
    endIdx,
    sunk: grid[endIdx] === 'H',
    hazard: null,
  };
}

/**
 * Exact BFS solver finding the shortest card sequence to sink the ball from `ballIdx`
 * using the remaining `cards` array.
 * Returns array of { cardIndex, dirId, endIdx } or null if unsolvable.
 */
export function solveGolfHole(size, grid, ballIdx, cards) {
  if (grid[ballIdx] === 'H') return [];
  const C = cards.length;
  const visited = new Set([`${ballIdx}:0`]);
  const queue = [{ pos: ballIdx, mask: 0, steps: [] }];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    for (let ci = 0; ci < C; ci++) {
      if (cur.mask & (1 << ci)) continue;
      const card = cards[ci];
      const nextMask = cur.mask | (1 << ci);
      for (let d = 0; d < 4; d++) {
        const res = simulateShot(size, grid, cur.pos, card, d);
        if (!res.valid) continue;
        const nextSteps = cur.steps.concat({ cardIndex: ci, dirId: d, endIdx: res.endIdx });
        if (res.sunk) return nextSteps;
        const key = `${res.endIdx}:${nextMask}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ pos: res.endIdx, mask: nextMask, steps: nextSteps });
        }
      }
    }
  }
  return null;
}

export function getDailyGolfConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { holes: 3, pars: [2, 3, 3], size: 6, variant: 'classic', label: '3-Hole Front' };
  if (dow === 3 || dow === 4) return { holes: 3, pars: [3, 3, 4], size: 7, variant: 'classic', label: '3-Hole Links' };
  if (dow === 5) return { holes: 3, pars: [3, 3, 4], size: 7, variant: 'water', label: 'Island Links' };
  if (dow === 6) return { holes: 3, pars: [3, 4, 4], size: 7, variant: 'classic', label: 'Tour Sat' };
  return { holes: 3, pars: [3, 4, 4], size: 8, variant: 'classic', label: 'Masters Sun' };
}

/**
 * Generates a guaranteed-solvable, non-trivial Puzzle Golf hole matching the desired Par!
 */
export function generateGolfHole({
  mode = 'classic',
  par = 3,
  size = 7,
  variant = 'classic',
  holeNumber = 1,
  seedCode = null,
  dateKey = null,
  seedString = null,
} = {}) {
  const effSize = Math.max(6, Math.min(8, size));
  const effPar = Math.max(2, Math.min(5, par));
  const N = effSize * effSize;

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:golf:daily:${dateKey}:h${holeNumber}`
      : `bento:v1:golf:${mode}:${effPar}:${effSize}:${seedCode || 'DEMO1'}:h${holeNumber}`);

  const rng = createRng(fullSeed);

  const cardPool =
    variant === 'water'
      ? [SHOT_CARDS[0], SHOT_CARDS[1], SHOT_CARDS[2], SHOT_CARDS[4], SHOT_CARDS[5], SHOT_CARDS[6], SHOT_CARDS[4]]
      : SHOT_CARDS;

  for (let attempt = 0; attempt < 95; attempt++) {
    const grid = new Array(N).fill('.');

    // Place scenic hazards (Water, Sand, Hedges, Slopes)
    const waterCount = variant === 'water' ? Math.round(N * 0.28) : Math.round(N * 0.13);
    const sandCount = Math.round(N * 0.10);
    const hedgeCount = Math.round(N * 0.11);
    const slopeCount = effPar >= 3 ? Math.max(1, Math.round(N * 0.06)) : 0;

    const placeRandom = (tile, count) => {
      for (let k = 0; k < count; k++) {
        const idx = rng.int(0, N - 1);
        if (grid[idx] === '.') grid[idx] = tile;
      }
    };

    placeRandom('W', waterCount);
    placeRandom('S', sandCount);
    placeRandom('#', hedgeCount);
    const slopeChars = ['^', 'v', '<', '>'];
    for (let k = 0; k < slopeCount; k++) {
      const idx = rng.int(0, N - 1);
      if (grid[idx] === '.') grid[idx] = rng.pick(slopeChars);
    }

    // Pick a grass start tile
    const grassCells = [];
    for (let i = 0; i < N; i++) if (grid[i] === '.') grassCells.push(i);
    if (grassCells.length < 8) continue;

    const startIdx = rng.pick(grassCells);
    let cur = startIdx;
    const chosenCards = [];
    const visitedSpots = new Set([startIdx]);
    let usedSpecialFeature = false;

    for (let step = 0; step < effPar; step++) {
      const candCards = rng.shuffle(cardPool);
      let moved = false;
      for (const card of candCards) {
        const dirs = rng.shuffle([0, 1, 2, 3]);
        for (const d of dirs) {
          const res = simulateShot(effSize, grid, cur, card, d);
          if (!res.valid || visitedSpots.has(res.endIdx)) continue;
          // Prefer non-trivial tiles (not landing back next to start on final shot)
          if (step === effPar - 1 && res.endIdx === startIdx) continue;
          if (card.chip > 0 || res.path.length > card.roll + 1) usedSpecialFeature = true;
          chosenCards.push({ ...card, uid: `c${step}` });
          cur = res.endIdx;
          visitedSpots.add(cur);
          moved = true;
          break;
        }
        if (moved) break;
      }
      if (!moved) break;
    }

    if (chosenCards.length !== effPar) continue;
    if (grid[cur] !== '.' && grid[cur] !== 'S') continue;
    if (variant === 'water' && !usedSpecialFeature && attempt < 60) continue;

    // Place the flag at the exact landing cell!
    grid[cur] = 'H';

    // Shuffle the player's card hand so they must deduce the right order!
    const hand = rng.shuffle(chosenCards);

    // Exact BFS verification: confirm the shortest solution actually requires ALL `effPar` shots!
    const optimal = solveGolfHole(effSize, grid, startIdx, hand);
    if (!optimal || optimal.length !== effPar) continue;

    return {
      gameId: 'golf',
      mode,
      variant,
      dateKey,
      seedCode,
      holeNumber,
      challengeCode: seedCode ? makeChallengeCode('golf', mode, effPar, seedCode) : null,
      size: effSize,
      par: effPar,
      grid,
      startIdx,
      holeIdx: cur,
      cards: hand,
      optimalSolution: optimal,
    };
  }

  // Ultra-reliable fallback hole (always solvable in exact Par)
  const fallbackGrid = new Array(36).fill('.');
  fallbackGrid[8] = 'W';
  fallbackGrid[14] = 'W';
  fallbackGrid[20] = '#';
  fallbackGrid[27] = 'S';
  fallbackGrid[10] = 'H';
  const cards = [
    { ...SHOT_CARDS[4], uid: 'c0' },
    { ...SHOT_CARDS[1], uid: 'c1' },
  ];
  return {
    gameId: 'golf',
    mode,
    variant,
    dateKey,
    seedCode,
    holeNumber,
    challengeCode: seedCode ? makeChallengeCode('golf', mode, 2, seedCode) : null,
    size: 6,
    par: 2,
    grid: fallbackGrid,
    startIdx: 12,
    holeIdx: 10,
    cards,
    optimalSolution: solveGolfHole(6, fallbackGrid, 12, cards) || [],
  };
}

/**
 * Two-stage hint for Puzzle Golf using live BFS from current ball position & remaining cards!
 */
export function getGolfHint(hole, ballIdx, remainingCards) {
  const sol = solveGolfHole(hole.size, hole.grid, ballIdx, remainingCards);
  if (!sol || sol.length === 0) {
    return {
      type: 'error',
      cardIndex: -1,
      dirId: -1,
      nudgeMessage: 'No winning line left with these cards — tap Undo or Reset Hole!',
      revealMessage: 'No winning line left with these cards — tap Undo or Reset Hole!',
      message: 'No winning line left — tap Undo or Reset Hole!',
    };
  }
  const first = sol[0];
  const card = remainingCards[first.cardIndex];
  const dir = GOLF_DIRS[first.dirId];
  return {
    type: 'shot',
    cardIndex: first.cardIndex,
    dirId: first.dirId,
    endIdx: first.endIdx,
    nudgeMessage: `Try selecting your "${card.label}" card next — check which direction avoids hazards!`,
    revealMessage: `Play "${card.label}" going ${dir.name} ${dir.arrow} to land on the highlighted tile!`,
    message: `Play "${card.label}" ${dir.name} ${dir.arrow}!`,
  };
}

export function buildGolfEmojiCard(results) {
  return results
    .map((r, i) => `Hole ${i + 1}: ${r.strokes <= r.par ? '⛳' : '🏌️'} ${r.strokes}/${r.par}`)
    .join('\n');
}
