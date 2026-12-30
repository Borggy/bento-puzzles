// Zip Puzzle Engine — Backbite Hamiltonian Generator, Wall Builder, Pruned Uniqueness Solver & Smart Hints

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export function edgeKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function cellNeighbors(idx, size) {
  const r = (idx / size) | 0;
  const c = idx % size;
  const out = [];
  if (r > 0) out.push(idx - size);
  if (r < size - 1) out.push(idx + size);
  if (c > 0) out.push(idx - 1);
  if (c < size - 1) out.push(idx + 1);
  return out;
}

/**
 * Generates a high-entropy random Hamiltonian path on a `size x size` grid
 * using the Backbite Markov Chain + random dihedral (D4) board symmetry.
 */
export function generateHamiltonianPath(size, rng) {
  const N = size * size;
  const path = new Int16Array(N);
  const pos = new Int16Array(N);

  // Initialize with a boustrophedon (snake) path
  let k = 0;
  for (let r = 0; r < size; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        path[k] = idx;
        pos[idx] = k++;
      }
    } else {
      for (let c = size - 1; c >= 0; c--) {
        const idx = r * size + c;
        path[k] = idx;
        pos[idx] = k++;
      }
    }
  }

  const neighbors = Array.from({ length: N }, (_, i) => cellNeighbors(i, size));
  const steps = Math.max(450, N * 42);

  for (let s = 0; s < steps; s++) {
    const useTail = rng.next() < 0.5;
    if (useTail) {
      const endCell = path[N - 1];
      const prevCell = path[N - 2];
      const nbs = neighbors[endCell];
      // Filter orthogonal neighbors not already adjacent on the path
      let candCount = 0;
      let chosen = -1;
      for (let i = 0; i < nbs.length; i++) {
        const nb = nbs[i];
        if (nb === prevCell) continue;
        candCount++;
        if (rng.next() * candCount < 1) chosen = nb;
      }
      if (chosen === -1) continue;
      const cutIdx = pos[chosen];
      // Reverse path[cutIdx + 1 .. N - 1]
      let lo = cutIdx + 1;
      let hi = N - 1;
      while (lo < hi) {
        const tmp = path[lo];
        path[lo] = path[hi];
        path[hi] = tmp;
        pos[path[lo]] = lo;
        pos[path[hi]] = hi;
        lo++;
        hi--;
      }
      if (lo === hi) pos[path[lo]] = lo;
    } else {
      const startCell = path[0];
      const nextCell = path[1];
      const nbs = neighbors[startCell];
      let candCount = 0;
      let chosen = -1;
      for (let i = 0; i < nbs.length; i++) {
        const nb = nbs[i];
        if (nb === nextCell) continue;
        candCount++;
        if (rng.next() * candCount < 1) chosen = nb;
      }
      if (chosen === -1) continue;
      const cutIdx = pos[chosen];
      // Reverse path[0 .. cutIdx - 1]
      let lo = 0;
      let hi = cutIdx - 1;
      while (lo < hi) {
        const tmp = path[lo];
        path[lo] = path[hi];
        path[hi] = tmp;
        pos[path[lo]] = lo;
        pos[path[hi]] = hi;
        lo++;
        hi--;
      }
      if (lo === hi) pos[path[lo]] = lo;
    }
  }

  // Apply random rotation/reflection + optional direction reversal for maximum variety
  const rot = rng.int(0, 3);
  const flip = rng.next() < 0.5;
  const rev = rng.next() < 0.5;
  const result = new Array(N);

  for (let i = 0; i < N; i++) {
    const idx = path[rev ? N - 1 - i : i];
    let r = (idx / size) | 0;
    let c = idx % size;
    if (flip) c = size - 1 - c;
    for (let t = 0; t < rot; t++) {
      const nr = c;
      const nc = size - 1 - r;
      r = nr;
      c = nc;
    }
    result[i] = r * size + c;
  }

  return result;
}

/**
 * Fast pruned solver that counts valid Zip Hamiltonian paths up to `maxSolutions`.
 */
export function solveZip(size, checkpoints, wallSet, maxSolutions = 2, maxNodes = 45000) {
  const N = size * size;
  const K = checkpoints.length;
  const startCell = checkpoints[0].cell;
  const endCell = checkpoints[K - 1].cell;

  // Build adjacency lists excluding walled edges
  const adj = Array.from({ length: N }, (_, idx) => {
    return cellNeighbors(idx, size).filter((nb) => !wallSet.has(edgeKey(idx, nb)));
  });

  // Map cell -> checkpoint number (1..K), 0 if none
  const ckNumAt = new Int16Array(N);
  const ckCell = new Int16Array(K + 1);
  for (let i = 0; i < K; i++) {
    ckNumAt[checkpoints[i].cell] = i + 1;
    ckCell[i + 1] = checkpoints[i].cell;
  }

  const visited = new Uint8Array(N);
  const curPath = new Int16Array(N);
  const bfsStamp = new Uint32Array(N);
  const bfsQueue = new Int16Array(N);
  let stampCounter = 1;

  const solutions = [];
  let nodes = 0;
  let hitLimit = false;

  visited[startCell] = 1;
  curPath[0] = startCell;

  function isConnected(remainingCount) {
    if (remainingCount <= 1) return true;
    stampCounter++;
    let head = 0;
    let tail = 0;
    bfsQueue[tail++] = endCell;
    bfsStamp[endCell] = stampCounter;

    while (head < tail) {
      const u = bfsQueue[head++];
      const nbs = adj[u];
      for (let i = 0; i < nbs.length; i++) {
        const v = nbs[i];
        if (!visited[v] && bfsStamp[v] !== stampCounter) {
          bfsStamp[v] = stampCounter;
          bfsQueue[tail++] = v;
        }
      }
    }
    return tail === remainingCount;
  }

  function dfs(curr, depth, nextCk) {
    if (solutions.length >= maxSolutions || hitLimit) return;
    nodes++;
    if (nodes > maxNodes) {
      hitLimit = true;
      return;
    }

    if (depth === N - 1) {
      if (curr === endCell && nextCk === K + 1) {
        solutions.push(Array.from(curPath));
      }
      return;
    }

    const remaining = N - 1 - depth;

    // Manhattan lower-bound check to the next required checkpoint
    const targetCk = ckCell[nextCk];
    const dist =
      Math.abs(((curr / size) | 0) - ((targetCk / size) | 0)) +
      Math.abs((curr % size) - (targetCk % size));
    if (dist > remaining) return;

    // Collect legal next moves + forced dead-end detection
    const nbs = adj[curr];
    const candidates = [];
    let forcedMove = -1;

    for (let i = 0; i < nbs.length; i++) {
      const nb = nbs[i];
      if (visited[nb]) continue;
      const ck = ckNumAt[nb];
      // Cannot visit a future checkpoint out of order
      if (ck > 0 && ck !== nextCk) continue;
      // Cannot visit endCell early
      if (nb === endCell && depth + 1 !== N - 1) continue;
      candidates.push(nb);
    }

    if (candidates.length === 0) return;

    // Check unvisited cells for impossible dead-ends & forced degree-1 neighbors
    if (remaining > 1) {
      let forcedCount = 0;
      for (let u = 0; u < N; u++) {
        if (visited[u] || u === endCell) continue;
        const uNbs = adj[u];
        let unvisitedDeg = 0;
        let touchesCurr = false;
        for (let j = 0; j < uNbs.length; j++) {
          const w = uNbs[j];
          if (w === curr) {
            touchesCurr = true;
          } else if (!visited[w]) {
            unvisitedDeg++;
          }
        }
        if (unvisitedDeg === 0) {
          // Completely stranded unless it's the final step (which u !== endCell rules out)
          return;
        }
        if (unvisitedDeg === 1) {
          if (!touchesCurr) {
            // Non-neighbor has only 1 way in/out -> dead end!
            return;
          }
          // We MUST step into u right now, or leaving curr strands it
          forcedCount++;
          if (forcedCount > 1) return;
          forcedMove = u;
        }
      }

      if (forcedMove !== -1) {
        if (!candidates.includes(forcedMove)) return;
        candidates.length = 0;
        candidates.push(forcedMove);
      }
    }

    // Connectivity pruning when branching
    if (candidates.length > 1 && !isConnected(remaining)) {
      return;
    }

    // Order candidates by fewest onward unvisited neighbors (Warnsdorff)
    if (candidates.length > 1) {
      candidates.sort((a, b) => {
        let da = 0;
        let db = 0;
        const na = adj[a];
        const nb = adj[b];
        for (let i = 0; i < na.length; i++) if (!visited[na[i]]) da++;
        for (let i = 0; i < nb.length; i++) if (!visited[nb[i]]) db++;
        return da - db;
      });
    }

    for (let i = 0; i < candidates.length; i++) {
      const next = candidates[i];
      visited[next] = 1;
      curPath[depth + 1] = next;
      const nextNeeded = ckNumAt[next] === nextCk ? nextCk + 1 : nextCk;
      dfs(next, depth + 1, nextNeeded);
      visited[next] = 0;
      if (solutions.length >= maxSolutions || hitLimit) return;
    }
  }

  dfs(startCell, 0, 2);
  return { solutions, count: solutions.length, hitLimit, nodes };
}

function isTurn(solution, idx, size) {
  if (idx <= 0 || idx >= solution.length - 1) return false;
  const a = solution[idx - 1];
  const b = solution[idx];
  const c = solution[idx + 1];
  const dr1 = ((b / size) | 0) - ((a / size) | 0);
  const dc1 = (b % size) - (a % size);
  const dr2 = ((c / size) | 0) - ((b / size) | 0);
  const dc2 = (c % size) - (b % size);
  return dr1 !== dr2 || dc1 !== dc2;
}

function buildWallObjects(wallSet, size) {
  const walls = [];
  for (const key of wallSet) {
    const [aStr, bStr] = key.split('-');
    const a = Number(aStr);
    const b = Number(bStr);
    const r = (a / size) | 0;
    const c = a % size;
    const orientation = b === a + 1 ? 'v' : 'h';
    walls.push({ a, b, r, c, orientation, key });
  }
  return walls;
}

export function getDailyZipConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  // Mon=1..Sun=0 progressive weekly feel
  if (dow === 1 || dow === 2) return { size: 6, variant: 'classic', label: 'Standard' };
  if (dow === 3 || dow === 4) return { size: 7, variant: 'classic', label: 'Tricky' };
  if (dow === 5 || dow === 6) return { size: 7, variant: 'fortress', label: 'Fortress' };
  return { size: 8, variant: 'classic', label: 'Grand Sunday' };
}

/**
 * Generates a guaranteed uniquely-solvable Zip puzzle from deterministic seed & mode.
 */
export function generateZipPuzzle({
  mode = 'classic',
  size = 6,
  seedString = null,
  seedCode = null,
  dateKey = null,
}) {
  let effectiveSize = size;
  let wallStyle = mode === 'fortress' ? 'fortress' : 'normal';
  let dailyLabel = null;

  if (mode === 'daily' && dateKey) {
    const cfg = getDailyZipConfig(dateKey);
    effectiveSize = cfg.size;
    wallStyle = cfg.variant;
    dailyLabel = cfg.label;
  }

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:zip:daily:${dateKey}`
      : `bento:v1:zip:${mode}:${effectiveSize}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);
  const N = effectiveSize * effectiveSize;
  const solution = generateHamiltonianPath(effectiveSize, rng);

  // Determine all non-solution orthogonal edges (valid wall candidates)
  const solEdges = new Set();
  for (let i = 0; i < N - 1; i++) {
    solEdges.add(edgeKey(solution[i], solution[i + 1]));
  }

  const nonSolEdges = [];
  for (let r = 0; r < effectiveSize; r++) {
    for (let c = 0; c < effectiveSize; c++) {
      const idx = r * effectiveSize + c;
      if (c + 1 < effectiveSize) {
        const k = edgeKey(idx, idx + 1);
        if (!solEdges.has(k)) nonSolEdges.push(k);
      }
      if (r + 1 < effectiveSize) {
        const k = edgeKey(idx, idx + effectiveSize);
        if (!solEdges.has(k)) nonSolEdges.push(k);
      }
    }
  }

  const shuffledWalls = rng.shuffle(nonSolEdges);
  const wallSet = new Set();
  const baseWallFrac =
    wallStyle === 'fortress'
      ? 0.46
      : mode === 'blitz'
      ? 0.16
      : effectiveSize <= 5
      ? 0.18
      : effectiveSize === 6
      ? 0.22
      : effectiveSize === 7
      ? 0.25
      : 0.28;

  const initialWallCount = Math.min(shuffledWalls.length, Math.round(nonSolEdges.length * baseWallFrac));
  for (let i = 0; i < initialWallCount; i++) {
    wallSet.add(shuffledWalls[i]);
  }
  const maxWalls = Math.min(
    shuffledWalls.length,
    wallStyle === 'fortress' ? Math.round(nonSolEdges.length * 0.65) : initialWallCount + effectiveSize
  );

  // Pick initial checkpoint indices along `solution`
  const ckIndices = new Set([0, N - 1]);
  const targetInitial =
    wallStyle === 'fortress'
      ? Math.max(4, effectiveSize - 1)
      : Math.max(5, Math.round(effectiveSize * 1.25));

  for (let t = 1; t < targetInitial - 1; t++) {
    const ideal = Math.round((t * (N - 1)) / (targetInitial - 1));
    // Prefer a turning point near ideal
    let bestIdx = ideal;
    for (let offset = 0; offset <= 2; offset++) {
      for (const delta of offset === 0 ? [0] : [-offset, offset]) {
        const cand = ideal + delta;
        if (cand > 1 && cand < N - 2 && !ckIndices.has(cand) && isTurn(solution, cand, effectiveSize)) {
          bestIdx = cand;
          offset = 99;
          break;
        }
      }
    }
    ckIndices.add(bestIdx);
  }

  const buildCheckpoints = () => {
    const sorted = Array.from(ckIndices).sort((a, b) => a - b);
    return sorted.map((pathIdx, i) => ({
      num: i + 1,
      cell: solution[pathIdx],
      pathIdx,
    }));
  };

  // Iteratively constrain until strictly unique solution
  const solverBudget = effectiveSize >= 8 ? 22000 : 35000;
  let checkpoints = buildCheckpoints();
  let uniqueVerified = false;

  for (let iter = 0; iter < 28; iter++) {
    const res = solveZip(effectiveSize, checkpoints, wallSet, 2, solverBudget);
    if (res.count === 1 && !res.hitLimit) {
      uniqueVerified = true;
      break;
    }

    if (res.count >= 2) {
      // Find an alternate solution distinct from `solution`
      const alt = res.solutions.find((s) => s.some((v, idx) => v !== solution[idx])) || res.solutions[1];

      // Try breaking the alternate solution with a single wall first (especially in Fortress)
      let addedWall = false;
      if (wallSet.size < maxWalls && (wallStyle === 'fortress' || rng.next() < 0.45)) {
        const altOnlyEdges = [];
        for (let i = 0; i < N - 1; i++) {
          const ek = edgeKey(alt[i], alt[i + 1]);
          if (!solEdges.has(ek) && !wallSet.has(ek)) altOnlyEdges.push(ek);
        }
        if (altOnlyEdges.length > 0) {
          wallSet.add(rng.pick(altOnlyEdges));
          addedWall = true;
        }
      }

      if (!addedWall) {
        // Add a checkpoint inside the diverging interval of `solution`
        const diffIndices = [];
        for (let i = 1; i < N - 1; i++) {
          if (alt[i] !== solution[i] && !ckIndices.has(i)) diffIndices.push(i);
        }
        if (diffIndices.length > 0) {
          const pickIdx = diffIndices[(diffIndices.length / 2) | 0];
          ckIndices.add(pickIdx);
        } else {
          // Fallback: bisect largest gap
          addGapMidpoint(ckIndices);
        }
      }
    } else {
      // Hit solver node budget — split largest checkpoint gap to speed up logical deduction
      addGapMidpoint(ckIndices);
    }

    checkpoints = buildCheckpoints();
  }

  // Prune redundant interior checkpoints while preserving strict uniqueness & clean feel
  const minClues = wallStyle === 'fortress' ? Math.max(4, effectiveSize - 1) : Math.max(5, effectiveSize);
  if (uniqueVerified && ckIndices.size > minClues) {
    const interior = rng.shuffle(Array.from(ckIndices).filter((idx) => idx !== 0 && idx !== N - 1));
    for (const idx of interior) {
      if (ckIndices.size <= minClues) break;
      ckIndices.delete(idx);
      const testCks = buildCheckpoints();
      const testRes = solveZip(effectiveSize, testCks, wallSet, 2, 16000);
      if (testRes.count === 1 && !testRes.hitLimit) {
        checkpoints = testCks;
      } else {
        ckIndices.add(idx);
      }
    }
  }

  return {
    gameId: 'zip',
    mode,
    wallStyle,
    dailyLabel,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('zip', mode, effectiveSize, seedCode) : null,
    size: effectiveSize,
    totalCells: N,
    solution,
    checkpoints,
    wallSet,
    walls: buildWallObjects(wallSet, effectiveSize),
    uniqueVerified,
  };
}

function addGapMidpoint(ckIndices) {
  const sorted = Array.from(ckIndices).sort((a, b) => a - b);
  let bestGap = 0;
  let bestMid = -1;
  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = sorted[i + 1] - sorted[i];
    if (gap > bestGap) {
      bestGap = gap;
      bestMid = sorted[i] + ((gap / 2) | 0);
    }
  }
  if (bestMid > 0 && !ckIndices.has(bestMid)) {
    ckIndices.add(bestMid);
  }
}

/**
 * Checks whether a single step from `fromCell` to `toCell` is valid given the current path & checkpoints.
 */
export function canZipStep(puzzle, path, toCell) {
  if (path.length === 0) {
    return toCell === puzzle.checkpoints[0].cell;
  }
  const fromCell = path[path.length - 1];
  const r1 = (fromCell / puzzle.size) | 0;
  const c1 = fromCell % puzzle.size;
  const r2 = (toCell / puzzle.size) | 0;
  const c2 = toCell % puzzle.size;
  if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
  if (puzzle.wallSet.has(edgeKey(fromCell, toCell))) return false;
  if (path.includes(toCell)) return false;

  // Enforce sequential checkpoint order
  const ck = puzzle.checkpoints.find((c) => c.cell === toCell);
  if (ck) {
    const highestReached = getHighestCheckpointReached(puzzle, path);
    if (ck.num !== highestReached + 1) return false;
    // Cannot step onto final checkpoint until it's the final remaining cell!
    if (ck.num === puzzle.checkpoints.length && path.length + 1 !== puzzle.totalCells) {
      return false;
    }
  }
  return true;
}

export function getHighestCheckpointReached(puzzle, path) {
  let highest = 0;
  const pathSet = new Set(path);
  for (const ck of puzzle.checkpoints) {
    if (pathSet.has(ck.cell)) {
      if (ck.num === highest + 1) highest = ck.num;
    } else {
      break;
    }
  }
  return highest;
}

export function isZipSolved(puzzle, path) {
  if (path.length !== puzzle.totalCells) return false;
  if (path[0] !== puzzle.checkpoints[0].cell) return false;
  if (path[path.length - 1] !== puzzle.checkpoints[puzzle.checkpoints.length - 1].cell) return false;
  const seen = new Set();
  let nextCk = 1;
  const ckByCell = new Map(puzzle.checkpoints.map((c) => [c.cell, c.num]));

  for (let i = 0; i < path.length; i++) {
    const cell = path[i];
    if (seen.has(cell)) return false;
    seen.add(cell);
    if (i > 0) {
      const prev = path[i - 1];
      const dr = Math.abs(((cell / puzzle.size) | 0) - ((prev / puzzle.size) | 0));
      const dc = Math.abs((cell % puzzle.size) - (prev % puzzle.size));
      if (dr + dc !== 1) return false;
      if (puzzle.wallSet.has(edgeKey(prev, cell))) return false;
    }
    const ck = ckByCell.get(cell);
    if (ck) {
      if (ck !== nextCk) return false;
      nextCk++;
    }
  }
  return nextCk === puzzle.checkpoints.length + 1;
}

export function getZipHint(puzzle, path) {
  const sol = puzzle.solution;
  if (!path || path.length === 0) {
    return {
      type: 'step',
      cells: [sol[0], sol[1]],
      nudgeCells: [sol[0]],
      nudgeMessage: 'Start at checkpoint 1 and scan nearby walls & corners!',
      revealMessage: 'Start at 1 and drag toward the highlighted tile.',
      message: 'Start at 1 and drag toward the highlighted tile.',
    };
  }

  for (let i = 0; i < path.length; i++) {
    if (path[i] !== sol[i]) {
      return {
        type: 'wrong',
        divergeIndex: i,
        wrongCell: path[i],
        nudgeMessage: 'Your line drifts off the unique path at the red tile — drag back or Undo!',
        revealMessage: 'Your line drifts off the unique path at the red tile — drag back or Undo!',
        message: 'Your line drifts off the unique path here — tap Undo or drag back from the red tile.',
      };
    }
  }

  const head = path[path.length - 1];
  const nextCell = sol[path.length];
  const nextCells = [];
  for (let i = path.length; i < Math.min(sol.length, path.length + 2); i++) {
    nextCells.push(sol[i]);
  }

  // Analyze WHY this move is forced for a helpful non-spoiling nudge!
  const visited = new Set(path);
  const openNbs = cellNeighbors(head, puzzle.size).filter(
    (nb) => !visited.has(nb) && !puzzle.wallSet.has(edgeKey(head, nb))
  );
  const nextR = (nextCell / puzzle.size) | 0;
  const nextC = nextCell % puzzle.size;
  const isCornerOrEdge =
    nextR === 0 || nextR === puzzle.size - 1 || nextC === 0 || nextC === puzzle.size - 1;
  const headHasWall = cellNeighbors(head, puzzle.size).some((nb) =>
    puzzle.wallSet.has(edgeKey(head, nb))
  );

  let nudgeMessage = 'Look closely around your line head — avoid cutting off empty tiles!';
  if (openNbs.length === 1) {
    nudgeMessage = 'Only 1 unblocked neighbor is open from your head — follow the forced corridor!';
  } else if (headHasWall) {
    nudgeMessage = 'A nearby wall restricts your options — watch which turn keeps all tiles reachable!';
  } else if (isCornerOrEdge) {
    nudgeMessage = 'Tackle the nearby edge/corner now so it does not become a trapped dead-end!';
  }

  const revealMessage =
    nextCells.length > 1
      ? 'Drag along the highlighted next steps!'
      : 'Connect into the final checkpoint to complete the grid!';

  return {
    type: 'step',
    cells: nextCells,
    nudgeCells: [nextCell],
    nudgeMessage,
    revealMessage,
    message: revealMessage,
  };
}

export function buildZipEmojiGrid(puzzle) {
  // Compact 5x5-ish spoiler-free visual ribbon summary
  const rows = Math.min(puzzle.size, 5);
  const squares = ['🟧', '🟨', '🟩', '🟦', '🟪'];
  const lines = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < rows; c++) {
      const idx = Math.floor((r / rows) * puzzle.size) * puzzle.size + Math.floor((c / rows) * puzzle.size);
      const pos = puzzle.solution.indexOf(idx);
      const bucket = Math.min(squares.length - 1, Math.floor((pos / puzzle.totalCells) * squares.length));
      line += squares[bucket];
    }
    lines.push(line);
  }
  return lines.join('\n');
}
