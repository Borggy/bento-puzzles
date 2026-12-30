// Tango (Sun & Moon) Puzzle Engine — Generator, Propagation Uniqueness Solver & Deductive Hints

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

// Values: 0 = empty, 1 = Sun, 2 = Moon
const validRowCache = new Map();

function getValidRows(size) {
  if (validRowCache.has(size)) return validRowCache.get(size);
  const half = size / 2;
  const rows = [];
  const cur = new Int8Array(size);

  function build(c, suns, moons) {
    if (c === size) {
      rows.push(Array.from(cur));
      return;
    }
    if (suns < half && !(c >= 2 && cur[c - 1] === 1 && cur[c - 2] === 1)) {
      cur[c] = 1;
      build(c + 1, suns + 1, moons);
    }
    if (moons < half && !(c >= 2 && cur[c - 1] === 2 && cur[c - 2] === 2)) {
      cur[c] = 2;
      build(c + 1, suns, moons + 1);
    }
  }

  build(0, 0, 0);
  validRowCache.set(size, rows);
  return rows;
}

/**
 * Generates a valid `size x size` Tango solution grid (flat array of 1s and 2s).
 */
export function generateTangoSolution(size, rng) {
  const half = size / 2;
  const allRows = getValidRows(size);
  const grid = new Int8Array(size * size);
  const colSun = new Int8Array(size);
  const colMoon = new Int8Array(size);

  function placeRow(r) {
    if (r === size) return true;
    const candidates = rng.shuffle(allRows);
    for (let i = 0; i < candidates.length; i++) {
      const row = candidates[i];
      let ok = true;
      for (let c = 0; c < size; c++) {
        const v = row[c];
        if (v === 1 && colSun[c] + 1 > half) { ok = false; break; }
        if (v === 2 && colMoon[c] + 1 > half) { ok = false; break; }
        if (r >= 2 && grid[(r - 1) * size + c] === v && grid[(r - 2) * size + c] === v) {
          ok = false;
          break;
        }
        // Remaining rows must be enough to reach quota
        const rowsLeft = size - 1 - r;
        const sNext = colSun[c] + (v === 1 ? 1 : 0);
        const mNext = colMoon[c] + (v === 2 ? 1 : 0);
        if (sNext + rowsLeft < half || mNext + rowsLeft < half) { ok = false; break; }
      }
      if (!ok) continue;

      for (let c = 0; c < size; c++) {
        const v = row[c];
        grid[r * size + c] = v;
        if (v === 1) colSun[c]++;
        else colMoon[c]++;
      }

      if (placeRow(r + 1)) return true;

      for (let c = 0; c < size; c++) {
        const v = row[c];
        grid[r * size + c] = 0;
        if (v === 1) colSun[c]--;
        else colMoon[c]--;
      }
    }
    return false;
  }

  if (!placeRow(0)) {
    throw new Error(`Failed to generate Tango solution for size=${size}`);
  }
  return Array.from(grid);
}

/**
 * Exact constraint-propagation + backtracking Tango solver up to `maxSolutions`.
 * clues: array of { a, b, type: '=' | 'x' }
 */
export function solveTango(size, givens, clues, maxSolutions = 2, maxNodes = 25000) {
  const N = size * size;
  const half = size / 2;

  const clueAdj = Array.from({ length: N }, () => []);
  for (let i = 0; i < clues.length; i++) {
    const cl = clues[i];
    clueAdj[cl.a].push({ nb: cl.b, same: cl.type === '=' });
    clueAdj[cl.b].push({ nb: cl.a, same: cl.type === '=' });
  }

  const solutions = [];
  let nodes = 0;
  let hitLimit = false;

  function propagate(board) {
    let changed = true;
    while (changed) {
      changed = false;

      // 1. Propagate '=' and 'x' edge clues
      for (let i = 0; i < clues.length; i++) {
        const cl = clues[i];
        const va = board[cl.a];
        const vb = board[cl.b];
        if (va !== 0 && vb !== 0) {
          if (cl.type === '=' ? va !== vb : va === vb) return false;
        } else if (va !== 0) {
          board[cl.b] = cl.type === '=' ? va : 3 - va;
          changed = true;
        } else if (vb !== 0) {
          board[cl.a] = cl.type === '=' ? vb : 3 - vb;
          changed = true;
        }
      }

      // 2. Rows: no triples, pair/sandwich forcing, balance completion
      for (let r = 0; r < size; r++) {
        const base = r * size;
        let s = 0;
        let m = 0;
        for (let c = 0; c < size; c++) {
          const v = board[base + c];
          if (v === 1) s++;
          else if (v === 2) m++;
          if (c >= 2) {
            const v0 = board[base + c - 2];
            const v1 = board[base + c - 1];
            const v2 = v;
            if (v0 !== 0 && v0 === v1 && v1 === v2) return false;
            if (v0 !== 0 && v0 === v1 && v2 === 0) { board[base + c] = 3 - v0; changed = true; }
            else if (v1 !== 0 && v1 === v2 && v0 === 0) { board[base + c - 2] = 3 - v1; changed = true; }
            else if (v0 !== 0 && v0 === v2 && v1 === 0) { board[base + c - 1] = 3 - v0; changed = true; }
          }
        }
        if (s > half || m > half) return false;
        if (s === half && s + m < size) {
          for (let c = 0; c < size; c++) {
            if (board[base + c] === 0) { board[base + c] = 2; changed = true; }
          }
        } else if (m === half && s + m < size) {
          for (let c = 0; c < size; c++) {
            if (board[base + c] === 0) { board[base + c] = 1; changed = true; }
          }
        }
      }

      // 3. Columns: no triples, pair/sandwich forcing, balance completion
      for (let c = 0; c < size; c++) {
        let s = 0;
        let m = 0;
        for (let r = 0; r < size; r++) {
          const idx = r * size + c;
          const v = board[idx];
          if (v === 1) s++;
          else if (v === 2) m++;
          if (r >= 2) {
            const v0 = board[(r - 2) * size + c];
            const v1 = board[(r - 1) * size + c];
            const v2 = v;
            if (v0 !== 0 && v0 === v1 && v1 === v2) return false;
            if (v0 !== 0 && v0 === v1 && v2 === 0) { board[idx] = 3 - v0; changed = true; }
            else if (v1 !== 0 && v1 === v2 && v0 === 0) { board[(r - 2) * size + c] = 3 - v1; changed = true; }
            else if (v0 !== 0 && v0 === v2 && v1 === 0) { board[(r - 1) * size + c] = 3 - v0; changed = true; }
          }
        }
        if (s > half || m > half) return false;
        if (s === half && s + m < size) {
          for (let r = 0; r < size; r++) {
            const idx = r * size + c;
            if (board[idx] === 0) { board[idx] = 2; changed = true; }
          }
        } else if (m === half && s + m < size) {
          for (let r = 0; r < size; r++) {
            const idx = r * size + c;
            if (board[idx] === 0) { board[idx] = 1; changed = true; }
          }
        }
      }
    }
    return true;
  }

  function dfs(board) {
    if (solutions.length >= maxSolutions || hitLimit) return;
    nodes++;
    if (nodes > maxNodes) {
      hitLimit = true;
      return;
    }

    if (!propagate(board)) return;

    // Choose empty cell with highest constraint score (adjacent clues + filled neighbors)
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < N; i++) {
      if (board[i] !== 0) continue;
      let score = clueAdj[i].length * 3;
      const r = (i / size) | 0;
      const c = i % size;
      if (r > 0 && board[i - size] !== 0) score++;
      if (r < size - 1 && board[i + size] !== 0) score++;
      if (c > 0 && board[i - 1] !== 0) score++;
      if (c < size - 1 && board[i + 1] !== 0) score++;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) {
      solutions.push(Array.from(board));
      return;
    }

    for (let v = 1; v <= 2; v++) {
      const next = board.slice();
      next[bestIdx] = v;
      dfs(next);
      if (solutions.length >= maxSolutions || hitLimit) return;
    }
  }

  const startBoard = Int8Array.from(givens);
  dfs(startBoard);
  return { solutions, count: solutions.length, hitLimit, nodes };
}

export function getDailyTangoConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { size: 6, variant: 'classic', label: 'Standard' };
  if (dow === 3 || dow === 4) return { size: 6, variant: 'classic', label: 'Balanced' };
  if (dow === 5) return { size: 6, variant: 'signs', label: 'Signs Only' };
  if (dow === 6) return { size: 6, variant: 'nosigns', label: 'No Signs' };
  return { size: 8, variant: 'classic', label: 'Grand Sunday' };
}

function makeAllAdjacentPairs(size) {
  const pairs = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const a = r * size + c;
      if (c + 1 < size) pairs.push({ a, b: a + 1, r, c, orientation: 'v' });
      if (r + 1 < size) pairs.push({ a, b: a + size, r, c, orientation: 'h' });
    }
  }
  return pairs;
}

/**
 * Generates a strictly uniquely-solvable Tango puzzle.
 */
export function generateTangoPuzzle({
  mode = 'classic',
  size = 6,
  seedString = null,
  seedCode = null,
  dateKey = null,
}) {
  let effectiveSize = size;
  let variant = mode;
  let dailyLabel = null;

  if (mode === 'daily' && dateKey) {
    const cfg = getDailyTangoConfig(dateKey);
    effectiveSize = cfg.size;
    variant = cfg.variant;
    dailyLabel = cfg.label;
  }

  // Ensure even size
  if (effectiveSize % 2 !== 0) effectiveSize += 1;

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:tango:daily:${dateKey}`
      : `bento:v1:tango:${mode}:${effectiveSize}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);
  const N = effectiveSize * effectiveSize;
  const solution = generateTangoSolution(effectiveSize, rng);

  const allPairs = makeAllAdjacentPairs(effectiveSize).map((p) => ({
    ...p,
    type: solution[p.a] === solution[p.b] ? '=' : 'x',
    key: `${p.a}-${p.b}`,
  }));

  const givens = new Array(N).fill(0);
  const clueMap = new Map();

  // Seed initial clues depending on variant
  if (variant === 'signs') {
    // Only 1 anchor cell + pure '=' and 'x' edge clues!
    const anchor = rng.int(0, N - 1);
    givens[anchor] = solution[anchor];
    const shuffledPairs = rng.shuffle(allPairs);
    const seedCount = Math.round(allPairs.length * 0.34);
    for (let i = 0; i < seedCount; i++) {
      clueMap.set(shuffledPairs[i].key, shuffledPairs[i]);
    }
  } else if (variant === 'nosigns') {
    // Zero edge clues, purely prefilled Sun/Moon cells
    const cells = rng.shuffle(Array.from({ length: N }, (_, i) => i));
    const seedCount = Math.round(N * 0.32);
    for (let i = 0; i < seedCount; i++) {
      givens[cells[i]] = solution[cells[i]];
    }
  } else {
    // Classic LinkedIn Tango mix: ~18% prefilled tiles + ~20% edge clues
    const cells = rng.shuffle(Array.from({ length: N }, (_, i) => i));
    const cellSeedCount = Math.max(2, Math.round(N * 0.18));
    for (let i = 0; i < cellSeedCount; i++) {
      givens[cells[i]] = solution[cells[i]];
    }
    const shuffledPairs = rng.shuffle(allPairs);
    const edgeSeedCount = Math.max(3, Math.round(allPairs.length * 0.20));
    for (let i = 0; i < edgeSeedCount; i++) {
      clueMap.set(shuffledPairs[i].key, shuffledPairs[i]);
    }
  }

  // Step 1: Tighten until strictly 1 unique solution
  for (let iter = 0; iter < N + allPairs.length; iter++) {
    const cluesArr = Array.from(clueMap.values());
    const res = solveTango(effectiveSize, givens, cluesArr, 2, 18000);
    if (res.count === 1 && !res.hitLimit) break;

    if (res.count >= 2) {
      const alt = res.solutions.find((s) => s.some((v, idx) => v !== solution[idx])) || res.solutions[1];

      if (variant === 'signs') {
        // Guaranteed: find boundary edge where one endpoint matches sol and other differs!
        const boundaryPairs = allPairs.filter(
          (p) => !clueMap.has(p.key) && (alt[p.a] === solution[p.a]) !== (alt[p.b] === solution[p.b])
        );
        if (boundaryPairs.length > 0) {
          const pick = rng.pick(boundaryPairs);
          clueMap.set(pick.key, pick);
        } else {
          // Fallback (shouldn't happen with 1 anchor): add any differing cell
          const diff = [];
          for (let i = 0; i < N; i++) if (alt[i] !== solution[i] && givens[i] === 0) diff.push(i);
          if (diff.length > 0) givens[rng.pick(diff)] = solution[rng.pick(diff)];
        }
      } else if (variant === 'nosigns') {
        const diff = [];
        for (let i = 0; i < N; i++) if (alt[i] !== solution[i] && givens[i] === 0) diff.push(i);
        if (diff.length > 0) {
          const idx = rng.pick(diff);
          givens[idx] = solution[idx];
        }
      } else {
        // Prefer adding an edge sign ~55% of the time if a boundary edge exists, else a cell given
        const boundaryPairs = allPairs.filter(
          (p) => !clueMap.has(p.key) && (alt[p.a] === solution[p.a]) !== (alt[p.b] === solution[p.b])
        );
        if (boundaryPairs.length > 0 && rng.next() < 0.58) {
          const pick = rng.pick(boundaryPairs);
          clueMap.set(pick.key, pick);
        } else {
          const diff = [];
          for (let i = 0; i < N; i++) if (alt[i] !== solution[i] && givens[i] === 0) diff.push(i);
          if (diff.length > 0) {
            const idx = rng.pick(diff);
            givens[idx] = solution[idx];
          }
        }
      }
    } else {
      // Solver hit limit — add a constraining clue or cell
      if (variant === 'signs') {
        const unused = allPairs.filter((p) => !clueMap.has(p.key));
        if (unused.length > 0) {
          const pick = rng.pick(unused);
          clueMap.set(pick.key, pick);
        }
      } else {
        const empty = [];
        for (let i = 0; i < N; i++) if (givens[i] === 0) empty.push(i);
        if (empty.length > 0) {
          const idx = rng.pick(empty);
          givens[idx] = solution[idx];
        }
      }
    }
  }

  // Step 2: Carve redundant givens & edge clues so the puzzle is crisp and engaging
  const lockedCells = [];
  for (let i = 0; i < N; i++) if (givens[i] !== 0) lockedCells.push(i);

  const minGivens = variant === 'signs' ? 1 : variant === 'nosigns' ? Math.round(N * 0.24) : Math.max(2, Math.round(N * 0.14));
  let curGivenCount = lockedCells.length;

  for (const idx of rng.shuffle(lockedCells)) {
    if (curGivenCount <= minGivens) break;
    const saved = givens[idx];
    givens[idx] = 0;
    const res = solveTango(effectiveSize, givens, Array.from(clueMap.values()), 2, 12000);
    if (res.count === 1 && !res.hitLimit) {
      curGivenCount--;
    } else {
      givens[idx] = saved;
    }
  }

  const minEdges = variant === 'nosigns' ? 0 : variant === 'signs' ? Math.round(N * 0.45) : Math.max(3, Math.round(N * 0.22));
  for (const key of rng.shuffle(Array.from(clueMap.keys()))) {
    if (clueMap.size <= minEdges) break;
    const saved = clueMap.get(key);
    clueMap.delete(key);
    const res = solveTango(effectiveSize, givens, Array.from(clueMap.values()), 2, 12000);
    if (!(res.count === 1 && !res.hitLimit)) {
      clueMap.set(key, saved);
    }
  }

  const clues = Array.from(clueMap.values());
  const finalCheck = solveTango(effectiveSize, givens, clues, 2, 20000);

  return {
    gameId: 'tango',
    mode,
    variant,
    dailyLabel,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('tango', mode, effectiveSize, seedCode) : null,
    size: effectiveSize,
    totalCells: N,
    solution,
    givens,
    clues,
    uniqueVerified: finalCheck.count === 1 && !finalCheck.hitLimit,
  };
}

/**
 * Evaluates live Tango board conflicts and win condition.
 */
export function evaluateTangoBoard(puzzle, board) {
  const N = puzzle.size;
  const half = N / 2;
  const conflictCells = new Set();
  const violatedClues = new Set();
  const satisfiedClues = new Set();
  const reasons = [];

  // Check '=' and 'x' edge clues
  for (const cl of puzzle.clues) {
    const va = board[cl.a];
    const vb = board[cl.b];
    if (va !== 0 && vb !== 0) {
      const ok = cl.type === '=' ? va === vb : va !== vb;
      if (ok) {
        satisfiedClues.add(cl.key);
      } else {
        violatedClues.add(cl.key);
        conflictCells.add(cl.a);
        conflictCells.add(cl.b);
        reasons.push(cl.type === '=' ? '= tiles must match' : '× tiles must be opposite');
      }
    }
  }

  // Check rows
  for (let r = 0; r < N; r++) {
    const base = r * N;
    let s = 0;
    let m = 0;
    for (let c = 0; c < N; c++) {
      const v = board[base + c];
      if (v === 1) s++;
      else if (v === 2) m++;
      if (c >= 2 && v !== 0 && v === board[base + c - 1] && v === board[base + c - 2]) {
        conflictCells.add(base + c - 2);
        conflictCells.add(base + c - 1);
        conflictCells.add(base + c);
        reasons.push('No 3 in a row');
      }
    }
    if (s > half || m > half) {
      reasons.push(`Too many ${s > half ? 'Suns' : 'Moons'} in Row ${r + 1}`);
      for (let c = 0; c < N; c++) {
        if (board[base + c] === (s > half ? 1 : 2)) conflictCells.add(base + c);
      }
    }
  }

  // Check columns
  for (let c = 0; c < N; c++) {
    let s = 0;
    let m = 0;
    for (let r = 0; r < N; r++) {
      const idx = r * N + c;
      const v = board[idx];
      if (v === 1) s++;
      else if (v === 2) m++;
      if (r >= 2 && v !== 0 && v === board[(r - 1) * N + c] && v === board[(r - 2) * N + c]) {
        conflictCells.add((r - 2) * N + c);
        conflictCells.add((r - 1) * N + c);
        conflictCells.add(idx);
        reasons.push('No 3 in a row');
      }
    }
    if (s > half || m > half) {
      reasons.push(`Too many ${s > half ? 'Suns' : 'Moons'} in Col ${c + 1}`);
      for (let r = 0; r < N; r++) {
        const idx = r * N + c;
        if (board[idx] === (s > half ? 1 : 2)) conflictCells.add(idx);
      }
    }
  }

  let filled = 0;
  for (let i = 0; i < puzzle.totalCells; i++) if (board[i] !== 0) filled++;

  const isSolved = filled === puzzle.totalCells && conflictCells.size === 0;
  return { filled, conflictCells, violatedClues, satisfiedClues, reasons, isSolved };
}

/**
 * Human-readable deductive hint engine for Tango.
 */
export function getTangoHint(puzzle, board) {
  const N = puzzle.size;
  const half = N / 2;
  const symName = (v) => (v === 1 ? 'Sun ☀️' : 'Moon 🌙');

  // 1. Flag any cell that disagrees with the unique solution
  for (let i = 0; i < puzzle.totalCells; i++) {
    if (board[i] !== 0 && board[i] !== puzzle.solution[i]) {
      return {
        type: 'error',
        cell: i,
        message: `This tile should be a ${symName(puzzle.solution[i])} — tap to fix it!`,
      };
    }
  }

  // 2. Deduction A: Direct '=' or 'x' edge clue next to a filled tile
  for (const cl of puzzle.clues) {
    const va = board[cl.a];
    const vb = board[cl.b];
    if (va !== 0 && vb === 0) {
      const need = cl.type === '=' ? va : 3 - va;
      return {
        type: 'place',
        cell: cl.b,
        value: need,
        message: `The "${cl.type === '=' ? '=' : '×'}" sign forces a ${symName(need)} here!`,
      };
    }
    if (vb !== 0 && va === 0) {
      const need = cl.type === '=' ? vb : 3 - vb;
      return {
        type: 'place',
        cell: cl.a,
        value: need,
        message: `The "${cl.type === '=' ? '=' : '×'}" sign forces a ${symName(need)} here!`,
      };
    }
  }

  // 3. Deduction B: Pair or Sandwich no-3-in-a-row (horizontal & vertical)
  for (let r = 0; r < N; r++) {
    const base = r * N;
    for (let c = 0; c <= N - 3; c++) {
      const a = board[base + c];
      const b = board[base + c + 1];
      const d = board[base + c + 2];
      if (a !== 0 && a === b && d === 0) {
        return {
          type: 'place',
          cell: base + c + 2,
          value: 3 - a,
          message: `Avoid 3 in a row — place a ${symName(3 - a)} next to the pair!`,
        };
      }
      if (b !== 0 && b === d && a === 0) {
        return {
          type: 'place',
          cell: base + c,
          value: 3 - b,
          message: `Avoid 3 in a row — place a ${symName(3 - b)} next to the pair!`,
        };
      }
      if (a !== 0 && a === d && b === 0) {
        return {
          type: 'place',
          cell: base + c + 1,
          value: 3 - a,
          message: `Don't bridge 3 in a row — the middle tile must be ${symName(3 - a)}!`,
        };
      }
    }
  }

  for (let c = 0; c < N; c++) {
    for (let r = 0; r <= N - 3; r++) {
      const i0 = r * N + c;
      const i1 = (r + 1) * N + c;
      const i2 = (r + 2) * N + c;
      const a = board[i0];
      const b = board[i1];
      const d = board[i2];
      if (a !== 0 && a === b && d === 0) {
        return {
          type: 'place',
          cell: i2,
          value: 3 - a,
          message: `Avoid 3 in a column — place a ${symName(3 - a)} here!`,
        };
      }
      if (b !== 0 && b === d && a === 0) {
        return {
          type: 'place',
          cell: i0,
          value: 3 - b,
          message: `Avoid 3 in a column — place a ${symName(3 - b)} here!`,
        };
      }
      if (a !== 0 && a === d && b === 0) {
        return {
          type: 'place',
          cell: i1,
          value: 3 - a,
          message: `Don't bridge 3 in a column — the middle tile must be ${symName(3 - a)}!`,
        };
      }
    }
  }

  // 4. Deduction C: Row/Column quota completion
  for (let r = 0; r < N; r++) {
    let s = 0;
    let m = 0;
    let emptyIdx = -1;
    for (let c = 0; c < N; c++) {
      const idx = r * N + c;
      if (board[idx] === 1) s++;
      else if (board[idx] === 2) m++;
      else if (emptyIdx === -1) emptyIdx = idx;
    }
    if (emptyIdx !== -1 && (s === half || m === half)) {
      const need = s === half ? 2 : 1;
      return {
        type: 'place',
        cell: emptyIdx,
        value: need,
        message: `Row ${r + 1} already has all ${half} ${s === half ? 'Suns' : 'Moons'} — fill with ${symName(need)}!`,
      };
    }
  }

  for (let c = 0; c < N; c++) {
    let s = 0;
    let m = 0;
    let emptyIdx = -1;
    for (let r = 0; r < N; r++) {
      const idx = r * N + c;
      if (board[idx] === 1) s++;
      else if (board[idx] === 2) m++;
      else if (emptyIdx === -1) emptyIdx = idx;
    }
    if (emptyIdx !== -1 && (s === half || m === half)) {
      const need = s === half ? 2 : 1;
      return {
        type: 'place',
        cell: emptyIdx,
        value: need,
        message: `Column ${c + 1} already has all ${half} ${s === half ? 'Suns' : 'Moons'} — fill with ${symName(need)}!`,
      };
    }
  }

  // 5. Guided fallback: reveal next empty tile
  for (let i = 0; i < puzzle.totalCells; i++) {
    if (board[i] === 0) {
      return {
        type: 'place',
        cell: i,
        value: puzzle.solution[i],
        message: `Lookahead deduction: this tile must be a ${symName(puzzle.solution[i])}!`,
      };
    }
  }

  return null;
}

export function buildTangoEmojiGrid(puzzle) {
  const N = puzzle.size;
  const maxShow = Math.min(N, 6);
  const lines = [];
  for (let r = 0; r < maxShow; r++) {
    let line = '';
    for (let c = 0; c < maxShow; c++) {
      line += puzzle.solution[r * N + c] === 1 ? '☀️' : '🌙';
    }
    lines.push(line);
  }
  return lines.join('\n');
}
