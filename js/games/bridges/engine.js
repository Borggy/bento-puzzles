// Bridges (Hashiwokakero) Engine — Planar Island Generator, Propagation Uniqueness Solver & Deductive Hints

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export function buildCandidateEdges(islands) {
  const edges = [];
  const byPos = new Map();
  islands.forEach((isl, id) => byPos.set(`${isl.r},${isl.c}`, id));

  // Find nearest horizontal and vertical line-of-sight neighbor in +col and +row directions
  const maxCoord = islands.reduce((m, i) => Math.max(m, i.r, i.c), 0) + 1;

  for (let id = 0; id < islands.length; id++) {
    const a = islands[id];
    // Scan right
    for (let c = a.c + 1; c < maxCoord; c++) {
      const other = byPos.get(`${a.r},${c}`);
      if (other !== undefined) {
        edges.push({
          id: edges.length,
          a: id,
          b: other,
          orientation: 'h',
          r1: a.r,
          c1: a.c,
          r2: a.r,
          c2: c,
        });
        break;
      }
    }
    // Scan down
    for (let r = a.r + 1; r < maxCoord; r++) {
      const other = byPos.get(`${r},${a.c}`);
      if (other !== undefined) {
        edges.push({
          id: edges.length,
          a: id,
          b: other,
          orientation: 'v',
          r1: a.r,
          c1: a.c,
          r2: r,
          c2: a.c,
        });
        break;
      }
    }
  }

  // Precompute geometric edge crossings (strict interior intersection)
  const crosses = Array.from({ length: edges.length }, () => []);
  for (let i = 0; i < edges.length; i++) {
    const e1 = edges[i];
    if (e1.orientation !== 'h') continue;
    for (let j = 0; j < edges.length; j++) {
      const e2 = edges[j];
      if (e2.orientation !== 'v') continue;
      if (e2.r1 < e1.r1 && e1.r1 < e2.r2 && e1.c1 < e2.c1 && e2.c1 < e1.c2) {
        crosses[i].push(j);
        crosses[j].push(i);
      }
    }
  }

  const incident = Array.from({ length: islands.length }, () => []);
  for (let i = 0; i < edges.length; i++) {
    incident[edges[i].a].push(i);
    incident[edges[i].b].push(i);
  }

  return { edges, crosses, incident };
}

/**
 * Exact propagation + connectivity-pruned Bridges uniqueness solver.
 */
export function solveBridges(
  islands,
  edges,
  crosses,
  incident,
  { maxBridges = 2, mysteryIds = null, maxSolutions = 2, maxNodes = 8000 } = {}
) {
  const numIslands = islands.length;
  const numEdges = edges.length;
  const solutions = [];
  let nodes = 0;
  let hitLimit = false;

  const isMystery = (u) => Boolean(mysteryIds && mysteryIds.has(u));

  function checkPotentialConnectivity(hi) {
    const visited = new Uint8Array(numIslands);
    const stack = [0];
    visited[0] = 1;
    let count = 0;
    while (stack.length > 0) {
      const u = stack.pop();
      count++;
      const inc = incident[u];
      for (let i = 0; i < inc.length; i++) {
        const e = inc[i];
        if (hi[e] === 0) continue;
        const v = edges[e].a === u ? edges[e].b : edges[e].a;
        if (!visited[v]) {
          visited[v] = 1;
          stack.push(v);
        }
      }
    }
    return count === numIslands;
  }

  function hasIsolatedSubcomponent(lo, hi) {
    const comp = new Int16Array(numIslands).fill(-1);
    let compCount = 0;
    const stack = [];

    for (let start = 0; start < numIslands; start++) {
      if (comp[start] !== -1) continue;
      const cid = compCount++;
      let size = 0;
      let canExpand = false;
      comp[start] = cid;
      stack.push(start);

      while (stack.length > 0) {
        const u = stack.pop();
        size++;
        const inc = incident[u];
        for (let i = 0; i < inc.length; i++) {
          const e = inc[i];
          const v = edges[e].a === u ? edges[e].b : edges[e].a;
          if (lo[e] >= 1) {
            if (comp[v] === -1) {
              comp[v] = cid;
              stack.push(v);
            }
          } else if (hi[e] >= 1) {
            if (comp[v] !== cid) canExpand = true;
          }
        }
      }

      if (size < numIslands && !canExpand) {
        // Double-check if any edge from this component to outside still has hi >= 1
        let hasExit = false;
        for (let u = 0; u < numIslands && !hasExit; u++) {
          if (comp[u] !== cid) continue;
          const inc = incident[u];
          for (let i = 0; i < inc.length; i++) {
            const e = inc[i];
            if (hi[e] >= 1) {
              const v = edges[e].a === u ? edges[e].b : edges[e].a;
              if (comp[v] !== cid) {
                hasExit = true;
                break;
              }
            }
          }
        }
        if (!hasExit) return true;
      }
    }
    return false;
  }

  function propagate(lo, hi) {
    let changed = true;
    while (changed) {
      changed = false;

      // 1. Crossing exclusion
      for (let e = 0; e < numEdges; e++) {
        if (lo[e] > hi[e]) return false;
        if (lo[e] >= 1) {
          const crs = crosses[e];
          for (let i = 0; i < crs.length; i++) {
            const x = crs[i];
            if (lo[x] >= 1) return false;
            if (hi[x] > 0) {
              hi[x] = 0;
              changed = true;
            }
          }
        }
      }

      // 2. Island degree constraints
      for (let u = 0; u < numIslands; u++) {
        const inc = incident[u];
        let minSum = 0;
        let maxSum = 0;
        for (let i = 0; i < inc.length; i++) {
          minSum += lo[inc[i]];
          maxSum += hi[inc[i]];
        }

        if (isMystery(u)) {
          // Mystery island must still connect with at least 1 bridge!
          if (maxSum < 1) return false;
          if (minSum === 0) {
            let activeEdge = -1;
            let activeCount = 0;
            for (let i = 0; i < inc.length; i++) {
              if (hi[inc[i]] >= 1) {
                activeEdge = inc[i];
                activeCount++;
              }
            }
            if (activeCount === 1 && lo[activeEdge] < 1) {
              lo[activeEdge] = 1;
              changed = true;
            }
          }
          continue;
        }

        const target = islands[u].target;
        const rem = target - minSum;
        const slack = maxSum - minSum;
        if (rem < 0 || rem > slack) return false;

        for (let i = 0; i < inc.length; i++) {
          const e = inc[i];
          const cap = hi[e] - lo[e];
          if (cap === 0) continue;
          const minNeeded = rem - (slack - cap);
          if (minNeeded > 0) {
            lo[e] += minNeeded;
            changed = true;
          }
          if (rem < cap) {
            hi[e] = lo[e] + rem;
            changed = true;
          }
          if (lo[e] > hi[e]) return false;
        }
      }
    }

    if (!checkPotentialConnectivity(hi)) return false;
    if (hasIsolatedSubcomponent(lo, hi)) return false;
    return true;
  }

  function dfs(lo, hi) {
    if (solutions.length >= maxSolutions || hitLimit) return;
    nodes++;
    if (nodes > maxNodes) {
      hitLimit = true;
      return;
    }

    if (!propagate(lo, hi)) return;

    // Pick undecided edge with tightest range and most constrained endpoints
    let bestEdge = -1;
    let bestScore = Infinity;

    for (let e = 0; e < numEdges; e++) {
      if (lo[e] === hi[e]) continue;
      const span = hi[e] - lo[e];
      const degScore = incident[edges[e].a].length + incident[edges[e].b].length;
      const score = span * 10 + degScore;
      if (score < bestScore) {
        bestScore = score;
        bestEdge = e;
      }
    }

    if (bestEdge === -1) {
      // Final full connectivity check using actual bridge weights (lo === hi)
      if (checkPotentialConnectivity(lo)) {
        solutions.push(Array.from(lo));
      }
      return;
    }

    for (let w = hi[bestEdge]; w >= lo[bestEdge]; w--) {
      const nextLo = lo.slice();
      const nextHi = hi.slice();
      nextLo[bestEdge] = w;
      nextHi[bestEdge] = w;
      dfs(nextLo, nextHi);
      if (solutions.length >= maxSolutions || hitLimit) return;
    }
  }

  const initLo = new Int8Array(numEdges).fill(0);
  const initHi = new Int8Array(numEdges).fill(maxBridges);
  dfs(initLo, initHi);

  return { solutions, count: solutions.length, hitLimit, nodes };
}

export function getDailyBridgesConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { size: 7, variant: 'classic', label: 'Harbor' };
  if (dow === 3 || dow === 4) return { size: 8, variant: 'classic', label: 'Archipelago' };
  if (dow === 5) return { size: 8, variant: 'triple', label: 'Triple Span' };
  if (dow === 6) return { size: 8, variant: 'mystery', label: 'Mystery Isles' };
  return { size: 10, variant: 'classic', label: 'Grand Sunday' };
}

/**
 * Generates a planar, connected, strictly uniquely-solvable Bridges puzzle.
 */
export function generateBridgesPuzzle({
  mode = 'classic',
  size = 8,
  seedString = null,
  seedCode = null,
  dateKey = null,
}) {
  let effectiveSize = size;
  let variant = mode;
  let dailyLabel = null;

  if (mode === 'daily' && dateKey) {
    const cfg = getDailyBridgesConfig(dateKey);
    effectiveSize = cfg.size;
    variant = cfg.variant;
    dailyLabel = cfg.label;
  }

  const maxBridges = variant === 'triple' ? 3 : 2;
  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:bridges:daily:${dateKey}`
      : `bento:v1:bridges:${mode}:${effectiveSize}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);

  const targetIslands =
    effectiveSize <= 6
      ? 8
      : effectiveSize === 7
      ? 11
      : effectiveSize === 8
      ? 14
      : effectiveSize === 9
      ? 18
      : 22;

  const dirs = [
    [-1, 0, 'v'],
    [1, 0, 'v'],
    [0, -1, 'h'],
    [0, 1, 'h'],
  ];

  for (let attempt = 0; attempt < 90; attempt++) {
    // 0 = empty, 1 = island, 2 = h-bridge, 3 = v-bridge
    const occ = Array.from({ length: effectiveSize }, () => new Uint8Array(effectiveSize));
    const islands = [];
    const builtPairs = []; // { a, b, w }

    const hasAdjacentIsland = (r, c) => {
      if (r > 0 && occ[r - 1][c] === 1) return true;
      if (r < effectiveSize - 1 && occ[r + 1][c] === 1) return true;
      if (c > 0 && occ[r][c - 1] === 1) return true;
      if (c < effectiveSize - 1 && occ[r][c + 1] === 1) return true;
      return false;
    };

    const startR = rng.int(1, effectiveSize - 2);
    const startC = rng.int(1, effectiveSize - 2);
    occ[startR][startC] = 1;
    islands.push({ id: 0, r: startR, c: startC, target: 0 });

    // Grow spanning tree of islands
    let stall = 0;
    while (islands.length < targetIslands && stall < 120) {
      stall++;
      const u = islands[rng.int(0, islands.length - 1)];
      const [dr, dc, orient] = dirs[rng.int(0, 3)];

      const validDists = [];
      for (let dist = 2; dist < effectiveSize; dist++) {
        const nr = u.r + dr * dist;
        const nc = u.c + dc * dist;
        if (nr < 0 || nr >= effectiveSize || nc < 0 || nc >= effectiveSize) break;
        // Check intermediate tile just before (nr, nc)
        const pr = u.r + dr * (dist - 1);
        const pc = u.c + dc * (dist - 1);
        if (occ[pr][pc] !== 0) break;
        if (occ[nr][nc] !== 0) break;
        if (!hasAdjacentIsland(nr, nc)) {
          validDists.push(dist);
        }
      }

      if (validDists.length === 0) continue;

      // Prefer shorter/medium spans (2..4) for natural density
      const weighted = validDists.filter((d) => d <= 4);
      const dist = weighted.length > 0 && rng.next() < 0.8 ? rng.pick(weighted) : rng.pick(validDists);
      const nr = u.r + dr * dist;
      const nc = u.c + dc * dist;

      const vId = islands.length;
      occ[nr][nc] = 1;
      for (let k = 1; k < dist; k++) {
        occ[u.r + dr * k][u.c + dc * k] = orient === 'h' ? 2 : 3;
      }
      islands.push({ id: vId, r: nr, c: nc, target: 0 });

      const w =
        maxBridges === 3
          ? rng.next() < 0.34
            ? 3
            : rng.next() < 0.55
            ? 2
            : 1
          : rng.next() < 0.45
          ? 2
          : 1;
      builtPairs.push({ a: u.id, b: vId, w });
      stall = 0;
    }

    if (islands.length < Math.max(6, Math.floor(targetIslands * 0.72))) continue;

    // Build full candidate edge list & add a few extra non-crossing cycle bridges
    const { edges, crosses, incident } = buildCandidateEdges(islands);
    const pairToEdge = new Map();
    edges.forEach((e, idx) => {
      pairToEdge.set(`${Math.min(e.a, e.b)}-${Math.max(e.a, e.b)}`, idx);
    });

    const solWeights = new Int8Array(edges.length).fill(0);
    for (const bp of builtPairs) {
      const k = `${Math.min(bp.a, bp.b)}-${Math.max(bp.a, bp.b)}`;
      const eIdx = pairToEdge.get(k);
      if (eIdx !== undefined) solWeights[eIdx] = bp.w;
    }

    // Add extra cycle bridges along clear non-crossing edges
    const extraCandidates = rng.shuffle(
      edges.map((_, idx) => idx).filter((idx) => solWeights[idx] === 0)
    );
    const extraBudget = Math.max(2, Math.round(islands.length * 0.32));
    let extrasAdded = 0;

    for (const eIdx of extraCandidates) {
      if (extrasAdded >= extraBudget) break;
      const blockedByCross = crosses[eIdx].some((x) => solWeights[x] > 0);
      if (blockedByCross) continue;
      solWeights[eIdx] =
        maxBridges === 3
          ? rng.next() < 0.3
            ? 3
            : rng.next() < 0.5
            ? 2
            : 1
          : rng.next() < 0.42
          ? 2
          : 1;
      extrasAdded++;
    }

    // Compute island target degrees from solution weights
    for (let u = 0; u < islands.length; u++) {
      let sum = 0;
      for (const eIdx of incident[u]) sum += solWeights[eIdx];
      islands[u].target = sum;
    }

    // Verify strict uniqueness
    const res = solveBridges(islands, edges, crosses, incident, {
      maxBridges,
      maxSolutions: 2,
      maxNodes: 6500,
    });

    if (res.count === 1 && !res.hitLimit) {
      // Optional Mystery Islands mode: hide 2..3 island labels while preserving strict uniqueness!
      const mysteryIds = new Set();
      if (variant === 'mystery') {
        const targetHide = Math.min(3, Math.max(2, Math.floor(islands.length / 5)));
        const order = rng.shuffle(islands.map((i) => i.id));
        for (const id of order) {
          if (mysteryIds.size >= targetHide) break;
          mysteryIds.add(id);
          const mRes = solveBridges(islands, edges, crosses, incident, {
            maxBridges,
            mysteryIds,
            maxSolutions: 2,
            maxNodes: 6500,
          });
          if (!(mRes.count === 1 && !mRes.hitLimit)) {
            mysteryIds.delete(id);
          }
        }
        if (mysteryIds.size === 0) continue; // Try another board so Mystery mode always has '?' islands
      }

      const finalIslands = islands.map((i) => ({
        ...i,
        mystery: mysteryIds.has(i.id),
      }));

      return {
        gameId: 'bridges',
        mode,
        variant,
        dailyLabel,
        dateKey,
        seedCode,
        challengeCode: seedCode ? makeChallengeCode('bridges', mode, effectiveSize, seedCode) : null,
        size: effectiveSize,
        maxBridges,
        islands: finalIslands,
        edges,
        crosses,
        incident,
        solution: Array.from(solWeights),
        mysteryIds,
        uniqueVerified: true,
      };
    }
  }

  throw new Error(`Failed to generate unique Bridges puzzle for size=${effectiveSize}`);
}

/**
 * Evaluates live Bridges state: island counts, over-bridged flags, connectivity & win status.
 */
export function evaluateBridgesBoard(puzzle, bridgeWeights) {
  const numIslands = puzzle.islands.length;
  const deg = new Int16Array(numIslands);

  for (let e = 0; e < puzzle.edges.length; e++) {
    const w = bridgeWeights[e] || 0;
    if (w > 0) {
      deg[puzzle.edges[e].a] += w;
      deg[puzzle.edges[e].b] += w;
    }
  }

  let satisfiedCount = 0;
  let allTargetsMet = true;
  const overIslands = new Set();
  const satisfiedIslands = new Set();

  for (let u = 0; u < numIslands; u++) {
    const isl = puzzle.islands[u];
    if (isl.mystery) {
      if (deg[u] >= 1) {
        satisfiedIslands.add(u);
        satisfiedCount++;
      } else {
        allTargetsMet = false;
      }
    } else if (deg[u] === isl.target) {
      satisfiedIslands.add(u);
      satisfiedCount++;
    } else if (deg[u] > isl.target) {
      overIslands.add(u);
      allTargetsMet = false;
    } else {
      allTargetsMet = false;
    }
  }

  // BFS connectivity from island 0
  const visited = new Uint8Array(numIslands);
  const stack = [0];
  visited[0] = 1;
  let connectedCount = 0;
  while (stack.length > 0) {
    const u = stack.pop();
    connectedCount++;
    for (const e of puzzle.incident[u]) {
      if ((bridgeWeights[e] || 0) > 0) {
        const v = puzzle.edges[e].a === u ? puzzle.edges[e].b : puzzle.edges[e].a;
        if (!visited[v]) {
          visited[v] = 1;
          stack.push(v);
        }
      }
    }
  }

  const isConnected = connectedCount === numIslands;
  const disconnectedIslands = new Set();
  if (allTargetsMet && !isConnected) {
    for (let u = 0; u < numIslands; u++) {
      if (!visited[u]) disconnectedIslands.add(u);
    }
  }

  const isSolved = allTargetsMet && isConnected && overIslands.size === 0;
  return {
    deg,
    satisfiedCount,
    satisfiedIslands,
    overIslands,
    disconnectedIslands,
    isConnected,
    allTargetsMet,
    isSolved,
  };
}

/**
 * Checks if adding a bridge on edge `eIdx` would cross any currently active bridge.
 */
export function hasCrossingBridge(puzzle, bridgeWeights, eIdx) {
  return puzzle.crosses[eIdx].some((x) => (bridgeWeights[x] || 0) > 0);
}

/**
 * Smart Hint Engine for Bridges.
 */
export function getBridgesHint(puzzle, bridgeWeights) {
  // 1. Check if any currently placed bridge exceeds the unique solution
  for (let e = 0; e < puzzle.edges.length; e++) {
    if ((bridgeWeights[e] || 0) > puzzle.solution[e]) {
      return {
        type: 'error',
        edgeId: e,
        islands: [puzzle.edges[e].a, puzzle.edges[e].b],
        message: 'Too many bridges on the highlighted span — tap it to reduce or clear it!',
      };
    }
  }

  // 2. Find an island where remaining degree forces a bridge on an open span
  for (const isl of puzzle.islands) {
    if (isl.mystery) continue;
    let cur = 0;
    let openCap = 0;
    const openEdges = [];
    for (const e of puzzle.incident[isl.id]) {
      const w = bridgeWeights[e] || 0;
      cur += w;
      if (!hasCrossingBridge(puzzle, bridgeWeights, e) && w < puzzle.maxBridges) {
        const cap = puzzle.maxBridges - w;
        openCap += cap;
        openEdges.push({ e, cap });
      }
    }
    const rem = isl.target - cur;
    if (rem <= 0) continue;
    for (const { e, cap } of openEdges) {
      if (rem > openCap - cap && (bridgeWeights[e] || 0) < puzzle.solution[e]) {
        return {
          type: 'add',
          edgeId: e,
          islands: [puzzle.edges[e].a, puzzle.edges[e].b],
          message: `Island ${isl.target} needs ${rem} more bridge${rem === 1 ? '' : 's'} — it must connect along the highlighted span!`,
        };
      }
    }
  }

  // 3. Fallback: pick any missing solution bridge
  for (let e = 0; e < puzzle.edges.length; e++) {
    if ((bridgeWeights[e] || 0) < puzzle.solution[e]) {
      const need = puzzle.solution[e];
      return {
        type: 'add',
        edgeId: e,
        islands: [puzzle.edges[e].a, puzzle.edges[e].b],
        message: `Add ${need === 1 ? 'a single' : need === 2 ? 'a double' : 'a triple'} bridge on the highlighted span!`,
      };
    }
  }

  return null;
}

export function buildBridgesEmojiGrid(puzzle) {
  const N = Math.min(puzzle.size, 6);
  const scale = puzzle.size / N;
  const grid = Array.from({ length: N }, () => Array(N).fill('🟦'));
  for (const isl of puzzle.islands) {
    const r = Math.min(N - 1, Math.floor(isl.r / scale));
    const c = Math.min(N - 1, Math.floor(isl.c / scale));
    grid[r][c] = isl.mystery ? '❓' : '🏝️';
  }
  return grid.map((row) => row.join('')).join('\n');
}
