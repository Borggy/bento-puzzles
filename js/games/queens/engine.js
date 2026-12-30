// Queens Puzzle Engine — Standard, Chess-Diagonal & Relic Modes + MRV Uniqueness Solver + Deductive Hint Engine

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export const REGION_SYMBOLS = ['●', '▲', '■', '◆', '★', '✦', '✚', '◉', '▼', '⬟'];
const REGION_EMOJIS = ['🟪', '🟧', '🟦', '🟩', '🟥', '🟨', '🩷', '🩵', '⬜', '🍏'];

export function queensAttack(r1, c1, r2, c2, fullDiagonal = false) {
  if (r1 === r2 || c1 === c2) return true;
  const dr = Math.abs(r1 - r2);
  const dc = Math.abs(c1 - c2);
  if (fullDiagonal) return dr === dc;
  return dr <= 1 && dc <= 1;
}

/**
 * Generates a valid placement `cols[row] = col` satisfying row, col, and adjacency/diagonal rules.
 */
export function generateQueenPlacement(size, fullDiagonal, rng) {
  const cols = new Int8Array(size).fill(-1);
  const usedCol = new Uint8Array(size);
  const usedDiag1 = new Uint8Array(size * 2); // r - c + size
  const usedDiag2 = new Uint8Array(size * 2); // r + c

  function backtrack(row) {
    if (row === size) return true;
    const order = rng.shuffle(Array.from({ length: size }, (_, i) => i));
    for (let i = 0; i < order.length; i++) {
      const c = order[i];
      if (usedCol[c]) continue;
      if (fullDiagonal) {
        if (usedDiag1[row - c + size] || usedDiag2[row + c]) continue;
      } else if (row > 0 && Math.abs(c - cols[row - 1]) <= 1) {
        continue;
      }
      cols[row] = c;
      usedCol[c] = 1;
      if (fullDiagonal) {
        usedDiag1[row - c + size] = 1;
        usedDiag2[row + c] = 1;
      }
      if (backtrack(row + 1)) return true;
      cols[row] = -1;
      usedCol[c] = 0;
      if (fullDiagonal) {
        usedDiag1[row - c + size] = 0;
        usedDiag2[row + c] = 0;
      }
    }
    return false;
  }

  if (!backtrack(0)) {
    throw new Error(`No valid queen placement for size=${size}, fullDiagonal=${fullDiagonal}`);
  }
  return Array.from(cols);
}

/**
 * Grows `size` contiguous 4-connected regions seeded at each Queen's position.
 */
function growRegions(size, queenCols, rng) {
  const N = size * size;
  const regions = new Int8Array(N).fill(-1);
  const sizes = new Int16Array(size);
  const weights = new Float64Array(size);

  // Give regions varied growth affinities so some stay compact anchors and others form sweeping shapes
  for (let reg = 0; reg < size; reg++) {
    const idx = reg * size + queenCols[reg];
    regions[idx] = reg;
    sizes[reg] = 1;
    // Skewed power-law weights create authentic LinkedIn-like anchor regions + big expressive zones
    const exp = size >= 9 ? 2.6 : 1.8;
    weights[reg] = 0.08 + Math.pow(rng.next(), exp) * 3.2;
  }

  let unassigned = N - size;
  const dirs = [-size, size, -1, 1];

  // Guarantee almost all regions grow to at least 2 cells first (avoids boring trivial 1-cell regions)
  const growOrder = rng.shuffle(Array.from({ length: size }, (_, i) => i));
  const targetSingletons = rng.next() < 0.25 ? 1 : 0;
  for (let g = 0; g < growOrder.length - targetSingletons; g++) {
    const reg = growOrder[g];
    const seedIdx = reg * size + queenCols[reg];
    const r = (seedIdx / size) | 0;
    const c = seedIdx % size;
    const cands = [];
    if (r > 0 && regions[seedIdx - size] === -1) cands.push(seedIdx - size);
    if (r < size - 1 && regions[seedIdx + size] === -1) cands.push(seedIdx + size);
    if (c > 0 && regions[seedIdx - 1] === -1) cands.push(seedIdx - 1);
    if (c < size - 1 && regions[seedIdx + 1] === -1) cands.push(seedIdx + 1);
    if (cands.length > 0) {
      const pick = rng.pick(cands);
      regions[pick] = reg;
      sizes[reg]++;
      unassigned--;
    }
  }

  while (unassigned > 0) {
    // Collect frontier pairs (unassigned cell -> adjacent region)
    const frontier = [];
    let totalW = 0;
    for (let idx = 0; idx < N; idx++) {
      if (regions[idx] !== -1) continue;
      const r = (idx / size) | 0;
      const c = idx % size;
      const adjRegs = [];
      if (r > 0 && regions[idx - size] !== -1) adjRegs.push(regions[idx - size]);
      if (r < size - 1 && regions[idx + size] !== -1) adjRegs.push(regions[idx + size]);
      if (c > 0 && regions[idx - 1] !== -1) adjRegs.push(regions[idx - 1]);
      if (c < size - 1 && regions[idx + 1] !== -1) adjRegs.push(regions[idx + 1]);
      if (adjRegs.length > 0) {
        // Prefer slightly organic compactness when multiple neighbors belong to same region
        const chosenReg = rng.pick(adjRegs);
        const w = weights[chosenReg] / (1 + sizes[chosenReg] * 0.12);
        frontier.push({ idx, reg: chosenReg, w });
        totalW += w;
      }
    }

    // Weighted random pick from frontier
    let ticket = rng.next() * totalW;
    let picked = frontier[frontier.length - 1];
    for (let i = 0; i < frontier.length; i++) {
      ticket -= frontier[i].w;
      if (ticket <= 0) {
        picked = frontier[i];
        break;
      }
    }
    regions[picked.idx] = picked.reg;
    sizes[picked.reg]++;
    unassigned--;
  }

  return Array.from(regions);
}

/**
 * Checks whether region `regId` remains 4-connected if cell `excludeIdx` is removed.
 */
function isRegionConnectedWithout(regions, size, regId, excludeIdx, blockedSet = null) {
  const N = size * size;
  let start = -1;
  let total = 0;
  for (let i = 0; i < N; i++) {
    if (i === excludeIdx) continue;
    if (regions[i] === regId && (!blockedSet || !blockedSet.has(i))) {
      if (start === -1) start = i;
      total++;
    }
  }
  if (total === 0) return false;
  if (total === 1) return true;

  const visited = new Uint8Array(N);
  const queue = [start];
  visited[start] = 1;
  let count = 0;

  while (queue.length > 0) {
    const u = queue.pop();
    count++;
    const r = (u / size) | 0;
    const c = u % size;
    const nbs = [];
    if (r > 0) nbs.push(u - size);
    if (r < size - 1) nbs.push(u + size);
    if (c > 0) nbs.push(u - 1);
    if (c < size - 1) nbs.push(u + 1);
    for (let i = 0; i < nbs.length; i++) {
      const v = nbs[i];
      if (v === excludeIdx || visited[v]) continue;
      if (regions[v] === regId && (!blockedSet || !blockedSet.has(v))) {
        visited[v] = 1;
        queue.push(v);
      }
    }
  }
  return count === total;
}

/**
 * Fast exact MRV solver counting Queens solutions up to `maxSolutions`.
 */
export function solveQueens(size, regions, { fullDiagonal = false, blockedSet = null, maxSolutions = 2 } = {}) {
  const N = size * size;
  const regCells = Array.from({ length: size }, () => []);
  for (let i = 0; i < N; i++) {
    if (blockedSet && blockedSet.has(i)) continue;
    const reg = regions[i];
    if (reg >= 0 && reg < size) {
      regCells[reg].push(i);
    }
  }

  const usedReg = new Uint8Array(size);
  const usedRow = new Uint8Array(size);
  const usedCol = new Uint8Array(size);
  const placedColAtRow = new Int8Array(size).fill(-1);
  const usedDiag1 = new Uint8Array(size * 2);
  const usedDiag2 = new Uint8Array(size * 2);
  const solutions = [];

  function canPlace(r, c) {
    if (usedRow[r] || usedCol[c]) return false;
    if (fullDiagonal) {
      if (usedDiag1[r - c + size] || usedDiag2[r + c]) return false;
    } else {
      if (r > 0 && placedColAtRow[r - 1] !== -1 && Math.abs(placedColAtRow[r - 1] - c) <= 1) return false;
      if (r < size - 1 && placedColAtRow[r + 1] !== -1 && Math.abs(placedColAtRow[r + 1] - c) <= 1) return false;
    }
    return true;
  }

  function dfs(placedCount) {
    if (solutions.length >= maxSolutions) return;
    if (placedCount === size) {
      solutions.push(Array.from(placedColAtRow));
      return;
    }

    // MRV: choose unassigned region with fewest valid cells
    let bestReg = -1;
    let bestCands = null;

    for (let reg = 0; reg < size; reg++) {
      if (usedReg[reg]) continue;
      const cells = regCells[reg];
      const valid = [];
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        const r = (idx / size) | 0;
        const c = idx % size;
        if (canPlace(r, c)) valid.push(idx);
      }
      if (valid.length === 0) return; // dead branch
      if (bestCands === null || valid.length < bestCands.length) {
        bestReg = reg;
        bestCands = valid;
        if (valid.length === 1) break;
      }
    }

    usedReg[bestReg] = 1;
    for (let i = 0; i < bestCands.length; i++) {
      const idx = bestCands[i];
      const r = (idx / size) | 0;
      const c = idx % size;

      usedRow[r] = 1;
      usedCol[c] = 1;
      placedColAtRow[r] = c;
      if (fullDiagonal) {
        usedDiag1[r - c + size] = 1;
        usedDiag2[r + c] = 1;
      }

      dfs(placedCount + 1);

      usedRow[r] = 0;
      usedCol[c] = 0;
      placedColAtRow[r] = -1;
      if (fullDiagonal) {
        usedDiag1[r - c + size] = 0;
        usedDiag2[r + c] = 0;
      }
      if (solutions.length >= maxSolutions) break;
    }
    usedReg[bestReg] = 0;
  }

  dfs(0);
  return solutions;
}

export function getDailyQueensConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { size: 7, variant: 'classic', label: 'Standard' };
  if (dow === 3 || dow === 4) return { size: 8, variant: 'classic', label: 'Classic' };
  if (dow === 5) return { size: 8, variant: 'relic', label: 'Relic' };
  if (dow === 6) return { size: 8, variant: 'chess', label: 'Chess Queens' };
  return { size: 9, variant: 'classic', label: 'Grand Sunday' };
}

/**
 * Generates a guaranteed uniquely-solvable Queens puzzle for Daily, Classic, Chess, Relic or Blitz.
 */
export function generateQueensPuzzle({
  mode = 'classic',
  size = 8,
  seedString = null,
  seedCode = null,
  dateKey = null,
}) {
  let effectiveSize = size;
  let effectiveVariant = mode;
  let dailyLabel = null;

  if (mode === 'daily' && dateKey) {
    const cfg = getDailyQueensConfig(dateKey);
    effectiveSize = cfg.size;
    effectiveVariant = cfg.variant;
    dailyLabel = cfg.label;
  }

  const fullDiagonal = effectiveVariant === 'chess';
  const useRelics = effectiveVariant === 'relic';

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:queens:daily:${dateKey}`
      : `bento:v1:queens:${mode}:${effectiveSize}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);
  const N = effectiveSize * effectiveSize;

  let bestPuzzle = null;
  const maxAttempts = effectiveSize >= 9 ? 140 : 60;
  const maxRepairs = effectiveSize >= 9 ? 95 : 50;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const queenCols = generateQueenPlacement(effectiveSize, fullDiagonal, rng);
    const queenCells = new Set(queenCols.map((c, r) => r * effectiveSize + c));
    const regions = growRegions(effectiveSize, queenCols, rng);

    // Optional blocked Relic tiles (stone pillars that can't hold queens)
    const blockedSet = new Set();
    if (useRelics) {
      const targetBlocks = Math.max(3, Math.min(7, effectiveSize - 2));
      const candidates = rng.shuffle(Array.from({ length: N }, (_, i) => i));
      for (const idx of candidates) {
        if (blockedSet.size >= targetBlocks) break;
        if (queenCells.has(idx)) continue;
        const reg = regions[idx];
        // Keep every region >= 2 playable cells and contiguous
        let regPlayable = 0;
        for (let k = 0; k < N; k++) {
          if (regions[k] === reg && !blockedSet.has(k)) regPlayable++;
        }
        if (regPlayable <= 2) continue;
        if (isRegionConnectedWithout(regions, effectiveSize, reg, idx, blockedSet)) {
          blockedSet.add(idx);
        }
      }
    }

    // Iteratively repair regions until strictly 1 unique solution exists
    let unique = false;
    for (let repair = 0; repair < maxRepairs; repair++) {
      const sols = solveQueens(effectiveSize, regions, { fullDiagonal, blockedSet, maxSolutions: 2 });
      if (sols.length === 1) {
        unique = true;
        break;
      }
      if (sols.length === 0) break;

      // Find alternate solution distinct from `queenCols`
      const alt = sols.find((s) => s.some((c, r) => c !== queenCols[r])) || sols[1];
      const altDiffCells = [];
      for (let r = 0; r < effectiveSize; r++) {
        if (alt[r] !== queenCols[r]) {
          altDiffCells.push(r * effectiveSize + alt[r]);
        }
      }

      // Attempt to kill `alt` by reassigning one of its differing queen cells to an adjacent region
      let swapped = false;
      const orderedDiff = rng.shuffle(altDiffCells);
      for (const idx of orderedDiff) {
        if (queenCells.has(idx) || blockedSet.has(idx)) continue;
        const oldReg = regions[idx];
        const r = (idx / effectiveSize) | 0;
        const c = idx % effectiveSize;
        const adjRegs = new Set();
        if (r > 0 && !blockedSet.has(idx - effectiveSize)) adjRegs.add(regions[idx - effectiveSize]);
        if (r < effectiveSize - 1 && !blockedSet.has(idx + effectiveSize)) adjRegs.add(regions[idx + effectiveSize]);
        if (c > 0 && !blockedSet.has(idx - 1)) adjRegs.add(regions[idx - 1]);
        if (c < effectiveSize - 1 && !blockedSet.has(idx + 1)) adjRegs.add(regions[idx + 1]);
        adjRegs.delete(oldReg);

        const nbList = rng.shuffle(Array.from(adjRegs));
        if (nbList.length === 0) continue;
        if (!isRegionConnectedWithout(regions, effectiveSize, oldReg, idx, blockedSet)) continue;

        // Prefer absorbing into a neighbor whose true queen shares row/col or attacks (r, c),
        // which keeps regions tight and converges much faster on 9x9/10x10 boards!
        nbList.sort((ra, rb) => {
          const sa = queensAttack(r, c, ra, queenCols[ra], fullDiagonal) ? 0 : 1;
          const sb = queensAttack(r, c, rb, queenCols[rb], fullDiagonal) ? 0 : 1;
          return sa - sb;
        });

        regions[idx] = nbList[0];
        swapped = true;
        break;
      }

      if (!swapped) break;
    }

    if (unique) {
      // Check singleton quality: prefer boards with <= 1 single-cell region
      const counts = new Int16Array(effectiveSize);
      for (let i = 0; i < N; i++) {
        if (!blockedSet.has(i)) counts[regions[i]]++;
      }
      let singletons = 0;
      for (let r = 0; r < effectiveSize; r++) if (counts[r] === 1) singletons++;

      // Shuffle color indices so color 0 isn't always row 0!
      const colorPerm = rng.shuffle(Array.from({ length: effectiveSize }, (_, i) => i));
      const coloredRegions = regions.map((reg) => colorPerm[reg]);

      bestPuzzle = {
        gameId: 'queens',
        mode,
        variant: effectiveVariant,
        fullDiagonal,
        dailyLabel,
        dateKey,
        seedCode,
        challengeCode: seedCode ? makeChallengeCode('queens', mode, effectiveSize, seedCode) : null,
        size: effectiveSize,
        totalCells: N,
        regions: coloredRegions,
        blocked: Array.from(blockedSet),
        blockedSet,
        solution: queenCols, // solution[row] = col
        uniqueVerified: true,
      };

      if (singletons <= 1 || attempt > 22) {
        return bestPuzzle;
      }
    }
  }

  if (bestPuzzle) return bestPuzzle;
  throw new Error('Failed to generate unique Queens puzzle.');
}

/**
 * Evaluates current board state: returns conflict cells and victory status.
 * board values: 0 = empty, 1 = manual X, 2 = Queen, 3 = auto X
 */
export function evaluateQueensBoard(puzzle, board) {
  const N = puzzle.size;
  const queens = [];
  for (let i = 0; i < puzzle.totalCells; i++) {
    if (board[i] === 2) {
      queens.push({ idx: i, r: (i / N) | 0, c: i % N, reg: puzzle.regions[i] });
    }
  }

  const conflictCells = new Set();
  const conflictReasons = [];

  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      const a = queens[i];
      const b = queens[j];
      let bad = false;

      if (a.r === b.r) {
        bad = true;
        conflictReasons.push('Same row');
        for (let c = 0; c < N; c++) conflictCells.add(a.r * N + c);
      }
      if (a.c === b.c) {
        bad = true;
        conflictReasons.push('Same column');
        for (let r = 0; r < N; r++) conflictCells.add(r * N + a.c);
      }
      if (a.reg === b.reg) {
        bad = true;
        conflictReasons.push('Same color region');
        for (let k = 0; k < puzzle.totalCells; k++) {
          if (puzzle.regions[k] === a.reg) conflictCells.add(k);
        }
      }
      const dr = Math.abs(a.r - b.r);
      const dc = Math.abs(a.c - b.c);
      if (puzzle.fullDiagonal ? dr === dc : dr <= 1 && dc <= 1) {
        bad = true;
        conflictReasons.push(puzzle.fullDiagonal ? 'Diagonal attack' : 'Touching queens');
        conflictCells.add(a.idx);
        conflictCells.add(b.idx);
      }
      if (bad) {
        conflictCells.add(a.idx);
        conflictCells.add(b.idx);
      }
    }
  }

  const isSolved = queens.length === N && conflictCells.size === 0;
  return { queens, conflictCells, conflictReasons, isSolved };
}

/**
 * Computes auto-X overlay cells given current Queens placement.
 */
export function computeAutoXSet(puzzle, board) {
  const N = puzzle.size;
  const autoSet = new Set();
  const queens = [];
  for (let i = 0; i < puzzle.totalCells; i++) {
    if (board[i] === 2) {
      queens.push({ idx: i, r: (i / N) | 0, c: i % N, reg: puzzle.regions[i] });
    }
  }
  if (queens.length === 0) return autoSet;

  for (let idx = 0; idx < puzzle.totalCells; idx++) {
    if (puzzle.blockedSet.has(idx) || board[idx] === 2) continue;
    const r = (idx / N) | 0;
    const c = idx % N;
    const reg = puzzle.regions[idx];
    for (let q = 0; q < queens.length; q++) {
      const qu = queens[q];
      if (qu.reg === reg || queensAttack(r, c, qu.r, qu.c, puzzle.fullDiagonal)) {
        autoSet.add(idx);
        break;
      }
    }
  }
  return autoSet;
}

/**
 * Human-readable deductive Hint Engine for Queens!
 */
export function getQueensHint(puzzle, board) {
  const N = puzzle.size;

  // 1. Check if any currently placed Queen is wrong
  for (let i = 0; i < puzzle.totalCells; i++) {
    if (board[i] === 2) {
      const r = (i / N) | 0;
      const c = i % N;
      if (puzzle.solution[r] !== c) {
        return {
          type: 'error',
          cell: i,
          region: puzzle.regions[i],
          message: 'This Queen breaks the unique solution — try removing it!',
        };
      }
    }
  }

  // 2. Check if the player accidentally crossed out a true Queen spot
  for (let r = 0; r < N; r++) {
    const idx = r * N + puzzle.solution[r];
    if (board[idx] === 1 || board[idx] === 3) {
      return {
        type: 'error',
        cell: idx,
        region: puzzle.regions[idx],
        message: 'Wait — one of your × marks is sitting on a required Queen cell!',
      };
    }
  }

  // Compute currently open candidate cells (not blocked, not X, not attacked by placed Queens)
  const placedQueens = [];
  const satisfiedRegs = new Set();
  const satisfiedRows = new Set();
  const satisfiedCols = new Set();

  for (let i = 0; i < puzzle.totalCells; i++) {
    if (board[i] === 2) {
      const r = (i / N) | 0;
      const c = i % N;
      placedQueens.push({ r, c, reg: puzzle.regions[i] });
      satisfiedRegs.add(puzzle.regions[i]);
      satisfiedRows.add(r);
      satisfiedCols.add(c);
    }
  }

  const openByReg = Array.from({ length: N }, () => []);
  const openByRow = Array.from({ length: N }, () => []);
  const openByCol = Array.from({ length: N }, () => []);

  for (let i = 0; i < puzzle.totalCells; i++) {
    if (puzzle.blockedSet.has(i) || board[i] !== 0) continue;
    const r = (i / N) | 0;
    const c = i % N;
    const reg = puzzle.regions[i];
    if (satisfiedRegs.has(reg) || satisfiedRows.has(r) || satisfiedCols.has(c)) continue;
    let attacked = false;
    for (const q of placedQueens) {
      if (queensAttack(r, c, q.r, q.c, puzzle.fullDiagonal)) {
        attacked = true;
        break;
      }
    }
    if (!attacked) {
      openByReg[reg].push(i);
      openByRow[r].push(i);
      openByCol[c].push(i);
    }
  }

  // 3. Deduction A: Single open cell in a region
  for (let reg = 0; reg < N; reg++) {
    if (!satisfiedRegs.has(reg) && openByReg[reg].length === 1) {
      return {
        type: 'place',
        cell: openByReg[reg][0],
        region: reg,
        message: 'Only 1 valid tile remains in this color region — a Queen must go here!',
      };
    }
  }

  // 4. Deduction B: Single open cell in a row or column
  for (let r = 0; r < N; r++) {
    if (!satisfiedRows.has(r) && openByRow[r].length === 1) {
      return {
        type: 'place',
        cell: openByRow[r][0],
        region: puzzle.regions[openByRow[r][0]],
        message: `Row ${r + 1} has only 1 valid spot left — place a Queen here!`,
      };
    }
  }
  for (let c = 0; c < N; c++) {
    if (!satisfiedCols.has(c) && openByCol[c].length === 1) {
      return {
        type: 'place',
        cell: openByCol[c][0],
        region: puzzle.regions[openByCol[c][0]],
        message: `Column ${c + 1} has only 1 valid spot left — place a Queen here!`,
      };
    }
  }

  // 5. Deduction C: Region confined to a single row or column (line squeeze elimination!)
  for (let reg = 0; reg < N; reg++) {
    const cells = openByReg[reg];
    if (cells.length < 2) continue;
    const rows = new Set(cells.map((idx) => (idx / N) | 0));
    if (rows.size === 1) {
      const onlyRow = [...rows][0];
      const victims = openByRow[onlyRow].filter((idx) => puzzle.regions[idx] !== reg);
      if (victims.length > 0) {
        return {
          type: 'eliminate',
          cell: victims[0],
          region: reg,
          message: `This color region's Queen MUST sit in Row ${onlyRow + 1} — cross out the highlighted tile!`,
        };
      }
    }
    const cols = new Set(cells.map((idx) => idx % N));
    if (cols.size === 1) {
      const onlyCol = [...cols][0];
      const victims = openByCol[onlyCol].filter((idx) => puzzle.regions[idx] !== reg);
      if (victims.length > 0) {
        return {
          type: 'eliminate',
          cell: victims[0],
          region: reg,
          message: `This color region's Queen MUST sit in Column ${onlyCol + 1} — cross out the highlighted tile!`,
        };
      }
    }
  }

  // 6. Deduction D: Common neighbor attack (every option for region R attacks open cell u!)
  for (let reg = 0; reg < N; reg++) {
    const cells = openByReg[reg];
    if (cells.length < 2 || cells.length > 4) continue;
    for (let u = 0; u < puzzle.totalCells; u++) {
      if (board[u] !== 0 || puzzle.blockedSet.has(u) || puzzle.regions[u] === reg) continue;
      if (satisfiedRegs.has(puzzle.regions[u])) continue;
      const ur = (u / N) | 0;
      const uc = u % N;
      if (satisfiedRows.has(ur) || satisfiedCols.has(uc)) continue;
      const alwaysAttacked = cells.every((cIdx) =>
        queensAttack(ur, uc, (cIdx / N) | 0, cIdx % N, puzzle.fullDiagonal)
      );
      if (alwaysAttacked) {
        return {
          type: 'eliminate',
          cell: u,
          region: reg,
          message: 'Every possible Queen in the highlighted color region attacks this tile — mark it ×!',
        };
      }
    }
  }

  // 7. Fallback: reveal the Queen in the most constrained unsatisfied region
  let bestReg = -1;
  let bestLen = Infinity;
  for (let reg = 0; reg < N; reg++) {
    if (!satisfiedRegs.has(reg) && openByReg[reg].length > 0 && openByReg[reg].length < bestLen) {
      bestLen = openByReg[reg].length;
      bestReg = reg;
    }
  }
  if (bestReg !== -1) {
    for (let r = 0; r < N; r++) {
      const idx = r * N + puzzle.solution[r];
      if (puzzle.regions[idx] === bestReg) {
        return {
          type: 'place',
          cell: idx,
          region: bestReg,
          message: 'Try placing a Queen in the highlighted spot of this tight region!',
        };
      }
    }
  }

  return null;
}

export function buildQueensEmojiGrid(puzzle) {
  const N = puzzle.size;
  const maxShow = Math.min(N, 7);
  const lines = [];
  for (let r = 0; r < maxShow; r++) {
    let line = '';
    for (let c = 0; c < maxShow; c++) {
      const idx = r * N + c;
      if (puzzle.blockedSet.has(idx)) {
        line += '⬛';
      } else {
        line += REGION_EMOJIS[puzzle.regions[idx] % REGION_EMOJIS.length];
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}
