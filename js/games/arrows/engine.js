// Arrows (Vectra Labyrinth) Engine — Exact Acyclic DAG Snake-Arrow Generator, 10 Silhouettes & 200+ Campaign Levels

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export const DIR_DR = [-1, 0, 1, 0]; // 0:U, 1:R, 2:D, 3:L
export const DIR_DC = [0, 1, 0, -1];

export const ARROW_SHAPES = [
  { id: 'full', label: 'Full Labyrinth' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'heart', label: 'Heart' },
  { id: 'ring', label: 'Hollow Ring' },
  { id: 'cross', label: 'Cross' },
  { id: 'towers', label: 'Twin Towers' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'star', label: 'Star' },
  { id: 'hourglass', label: 'Hourglass' },
  { id: 'pillars', label: 'Columns' },
];

const SPECIAL_SHAPES = ['diamond', 'heart', 'ring', 'cross', 'hexagon', 'star', 'towers', 'hourglass', 'pillars'];

export const CAMPAIGN_CHAPTERS = [
  { id: 1, name: 'Awakening', range: [1, 25], diff: 'Easy → Med' },
  { id: 2, name: 'Labyrinth', range: [26, 50], diff: 'Hard' },
  { id: 3, name: 'Interlock', range: [51, 75], diff: 'Hard+' },
  { id: 4, name: 'Architect', range: [76, 100], diff: 'Expert' },
  { id: 5, name: 'Citadel', range: [101, 125], diff: 'Expert+' },
  { id: 6, name: 'Vortex', range: [126, 150], diff: 'Master' },
  { id: 7, name: 'Monolith', range: [151, 175], diff: 'Master+' },
  { id: 8, name: 'Apex', range: [176, 200], diff: 'Grandmaster' },
];

export function buildMask(W, H, shape) {
  const mask = new Uint8Array(W * H);
  const mx = (W - 1) / 2;
  const my = (H - 1) / 2;

  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const idx = r * W + c;
      const nx = (c - mx) / (W / 2);
      const ny = (r - my) / (H / 2);
      let ok = true;

      if (shape === 'diamond') {
        ok = Math.abs(nx) + Math.abs(ny) <= 1.06;
      } else if (shape === 'heart') {
        const x = nx * 1.25;
        const y = -ny * 1.25 + 0.14;
        ok = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y <= 0.16;
      } else if (shape === 'ring') {
        const d = Math.max(Math.abs(nx), Math.abs(ny));
        ok = d >= 0.42;
      } else if (shape === 'cross') {
        ok = Math.abs(nx) <= 0.45 || Math.abs(ny) <= 0.45;
      } else if (shape === 'towers') {
        ok = !(Math.abs(nx) < 0.22 && Math.abs(ny) < 0.72);
      } else if (shape === 'hexagon') {
        ok = Math.abs(nx) <= 0.92 && Math.abs(nx) * 0.5 + Math.abs(ny) * 0.88 <= 0.95;
      } else if (shape === 'star') {
        const a = Math.atan2(ny, nx);
        const rad = Math.hypot(nx, ny);
        const lim = 0.76 + 0.28 * Math.cos(5 * a - Math.PI / 2);
        ok = rad <= lim;
      } else if (shape === 'hourglass') {
        ok = Math.abs(nx) <= 0.34 + 0.68 * Math.abs(ny);
      } else if (shape === 'pillars') {
        const band = Math.abs(nx);
        ok = !(band > 0.22 && band < 0.48 && Math.abs(ny) < 0.74);
      }
      mask[idx] = ok ? 1 : 0;
    }
  }
  return mask;
}

/**
 * Generates a guaranteed solvable acyclic snake-arrow labyrinth candidate.
 * Fixes bfsQueue capacity dynamically so arbitrarily large Colossal boards never overflow.
 */
function generateCandidate(W, H, shape, coilStyle, rng) {
  const N = W * H;
  const mask = buildMask(W, H, shape);
  let maskCount = 0;
  for (let i = 0; i < N; i++) if (mask[i]) maskCount++;

  const occ = new Int32Array(N).fill(-1);
  const rayOwners = Array.from({ length: N }, () => []);
  const outEdges = []; // outEdges[id] = Set of arrow IDs blocking `id`
  const arrows = [];

  const selfRayStamp = new Int32Array(N);
  const bodyStamp = new Int32Array(N);
  let reachStamp = new Int32Array(512);
  let bfsQueue = new Int32Array(512);
  let curSelfStamp = 1;
  let curBodyStamp = 1;
  let curReachStamp = 1;

  function ensureCap(cap) {
    if (cap >= reachStamp.length) {
      let nextLen = reachStamp.length * 2;
      while (nextLen <= cap) nextLen *= 2;
      const nextStamp = new Int32Array(nextLen);
      nextStamp.set(reachStamp);
      reachStamp = nextStamp;
      bfsQueue = new Int32Array(nextLen);
    }
  }

  function computeReach(B) {
    curReachStamp++;
    ensureCap(arrows.length + 8);
    let head = 0;
    let tail = 0;
    for (const b of B) {
      if (reachStamp[b] !== curReachStamp) {
        reachStamp[b] = curReachStamp;
        bfsQueue[tail++] = b;
      }
    }
    while (head < tail) {
      const u = bfsQueue[head++];
      const edges = outEdges[u];
      if (!edges) continue;
      for (const v of edges) {
        if (reachStamp[v] !== curReachStamp) {
          reachStamp[v] = curReachStamp;
          bfsQueue[tail++] = v;
        }
      }
    }
  }

  function isAllowed(idx) {
    if (!mask[idx] || occ[idx] !== -1 || selfRayStamp[idx] === curSelfStamp) return false;
    const owners = rayOwners[idx];
    for (let i = 0; i < owners.length; i++) {
      if (reachStamp[owners[i]] === curReachStamp) return false;
    }
    return true;
  }

  function countAllowedNeighbors(idx) {
    const r = (idx / W) | 0;
    const c = idx % W;
    let deg = 0;
    for (let d = 0; d < 4; d++) {
      const nr = r + DIR_DR[d];
      const nc = c + DIR_DC[d];
      if (nr >= 0 && nr < H && nc >= 0 && nc < W) {
        const ni = nr * W + nc;
        if (bodyStamp[ni] !== curBodyStamp && isAllowed(ni)) deg++;
      }
    }
    return deg;
  }

  function pickTargetLen(phase) {
    const u = rng.next();
    if (phase === 2) return 2 + Math.floor(rng.next() * 7);
    if (coilStyle === 'swarm') {
      if (u < 0.15) return 9 + Math.floor(rng.next() * 6);
      if (u < 0.65) return 4 + Math.floor(rng.next() * 5);
      return 2 + Math.floor(rng.next() * 3);
    }
    if (coilStyle === 'balanced') {
      if (u < 0.25) return 10 + Math.floor(rng.next() * 10);
      if (u < 0.72) return 5 + Math.floor(rng.next() * 6);
      return 2 + Math.floor(rng.next() * 3);
    }
    // 'labyrinth': dramatic long interlocking snakes + medium + pocket fills
    if (u < 0.34) return 12 + Math.floor(rng.next() * 15);
    if (u < 0.76) return 5 + Math.floor(rng.next() * 7);
    return 2 + Math.floor(rng.next() * 3);
  }

  function tryPlaceArrow(hIdx, dir, phase) {
    const hr = (hIdx / W) | 0;
    const hc = hIdx % W;
    const nr = hr - DIR_DR[dir];
    const nc = hc - DIR_DC[dir];
    if (nr < 0 || nr >= H || nc < 0 || nc >= W) return false;
    const neckIdx = nr * W + nc;
    if (!mask[hIdx] || occ[hIdx] !== -1 || !mask[neckIdx] || occ[neckIdx] !== -1) return false;

    // 1. Trace head ray & collect blockers B
    curSelfStamp++;
    const B = new Set();
    const rayCells = [];
    let rr = hr + DIR_DR[dir];
    let rc = hc + DIR_DC[dir];
    while (rr >= 0 && rr < H && rc >= 0 && rc < W) {
      const ri = rr * W + rc;
      selfRayStamp[ri] = curSelfStamp;
      rayCells.push(ri);
      if (occ[ri] !== -1) B.add(occ[ri]);
      rr += DIR_DR[dir];
      rc += DIR_DC[dir];
    }

    // 2. Compute Reach(B)
    computeReach(B);

    // 3. Verify head & neck are DAG-safe
    if (!isAllowed(hIdx) || !isAllowed(neckIdx)) return false;

    // 4. Warnsdorff architectural snake-walk from neck
    curBodyStamp++;
    bodyStamp[hIdx] = curBodyStamp;
    bodyStamp[neckIdx] = curBodyStamp;
    const walk = [hIdx, neckIdx];

    const targetLen = pickTargetLen(phase);
    let curIdx = neckIdx;
    let prevDir = (dir + 2) & 3;
    let runLen = 1;

    while (walk.length < targetLen) {
      const cr = (curIdx / W) | 0;
      const cc = curIdx % W;
      let bestNext = -1;
      let bestDir = -1;
      let bestScore = -1e9;

      for (let d = 0; d < 4; d++) {
        const tr = cr + DIR_DR[d];
        const tc = cc + DIR_DC[d];
        if (tr < 0 || tr >= H || tc < 0 || tc >= W) continue;
        const ti = tr * W + tc;
        if (bodyStamp[ti] === curBodyStamp || !isAllowed(ti)) continue;

        const deg = countAllowedNeighbors(ti);
        let score = (4 - deg) * 4.2 + rng.next() * 1.6;
        if (deg === 0 && walk.length < targetLen - 1) score -= 2.0;
        if (deg === 1) score += 3.2;

        const isStraight = d === prevDir;
        if (isStraight) {
          if (runLen < 2) score += 3.0;
          else if (runLen <= 4) score += 0.6;
          else score -= (runLen - 3) * 1.4;
        } else {
          if (runLen >= 2) score += 2.6;
          else score -= 1.2;
        }

        score += Math.min(3, rayOwners[ti].length) * 1.1;

        if (score > bestScore) {
          bestScore = score;
          bestNext = ti;
          bestDir = d;
        }
      }

      if (bestNext === -1) break;
      bodyStamp[bestNext] = curBodyStamp;
      walk.push(bestNext);
      if (bestDir === prevDir) runLen++;
      else {
        prevDir = bestDir;
        runLen = 1;
      }
      curIdx = bestNext;
    }

    // 5. Commit arrow
    const id = arrows.length;
    const cells = walk.reverse(); // [tail, ..., neck, head]
    outEdges.push(new Set(B));
    for (let i = 0; i < cells.length; i++) {
      const ci = cells[i];
      occ[ci] = id;
      const owners = rayOwners[ci];
      for (let k = 0; k < owners.length; k++) {
        outEdges[owners[k]].add(id);
      }
    }
    for (let i = 0; i < rayCells.length; i++) {
      rayOwners[rayCells[i]].push(id);
    }

    arrows.push({ id, cells, dir, colorIndex: 0 });
    return true;
  }

  const allCells = [];
  for (let i = 0; i < N; i++) if (mask[i]) allCells.push(i);

  // Phase 1: Interlocking Snake Placement
  let fails = 0;
  const maxFails = Math.min(380, N);
  while (fails < maxFails) {
    let placed = false;
    for (let tries = 0; tries < 10; tries++) {
      const hIdx = allCells[Math.floor(rng.next() * allCells.length)];
      if (occ[hIdx] !== -1) continue;

      const dirs = rng.shuffle([0, 1, 2, 3]);
      if (arrows.length > 2 && rng.next() < 0.65) {
        dirs.sort((a, b) => {
          const hr = (hIdx / W) | 0;
          const hc = hIdx % W;
          const ra = hr + DIR_DR[a];
          const ca = hc + DIR_DC[a];
          const rb = hr + DIR_DR[b];
          const cb = hc + DIR_DC[b];
          const sa = ra >= 0 && ra < H && ca >= 0 && ca < W && occ[ra * W + ca] !== -1 ? 1 : 0;
          const sb = rb >= 0 && rb < H && cb >= 0 && cb < W && occ[rb * W + cb] !== -1 ? 1 : 0;
          return sb - sa;
        });
      }

      for (const d of dirs) {
        if (tryPlaceArrow(hIdx, d, 1)) {
          placed = true;
          break;
        }
      }
      if (placed) break;
    }
    if (placed) fails = 0;
    else fails++;
  }

  // Phase 2: Pocket Fill Sweep
  for (let i = 0; i < allCells.length; i++) {
    const idx = allCells[i];
    if (occ[idx] !== -1) continue;
    const startD = Math.floor(rng.next() * 4);
    for (let k = 0; k < 4; k++) {
      if (tryPlaceArrow(idx, (startD + k) & 3, 2)) break;
    }
  }

  // Phase 3: DAG-Safe Tail Absorber
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < allCells.length; i++) {
      const c = allCells[i];
      if (occ[c] !== -1) continue;
      const cr = (c / W) | 0;
      const cc = c % W;
      for (let d = 0; d < 4; d++) {
        const nr = cr + DIR_DR[d];
        const nc = cc + DIR_DC[d];
        if (nr < 0 || nr >= H || nc < 0 || nc >= W) continue;
        const ni = nr * W + nc;
        const eid = occ[ni];
        if (eid === -1) continue;
        const E = arrows[eid];
        if (E.cells[0] !== ni) continue;

        const owners = rayOwners[c];
        if (owners.includes(eid)) continue;

        computeReach([eid]);
        let safe = true;
        for (let k = 0; k < owners.length; k++) {
          if (reachStamp[owners[k]] === curReachStamp) {
            safe = false;
            break;
          }
        }
        if (!safe) continue;

        E.cells.unshift(c);
        occ[c] = eid;
        for (let k = 0; k < owners.length; k++) {
          outEdges[owners[k]].add(eid);
        }
        break;
      }
    }
  }

  // Phase 4: Exact Topological Peel Verification
  const verified = verifySolvable(W, H, arrows);
  if (!verified.solvable) return { solvable: false, score: -1 };

  // Greedy 7-color graph coloring for Spectrum mode
  const usedCols = new Uint8Array(7);
  for (let i = 0; i < arrows.length; i++) {
    usedCols.fill(0);
    for (const ci of arrows[i].cells) {
      const r = (ci / W) | 0;
      const c = ci % W;
      for (let d = 0; d < 4; d++) {
        const nr = r + DIR_DR[d];
        const nc = c + DIR_DC[d];
        if (nr >= 0 && nr < H && nc >= 0 && nc < W) {
          const nid = occ[nr * W + nc];
          if (nid >= 0 && nid < i) usedCols[arrows[nid].colorIndex] = 1;
        }
      }
    }
    let chosen = i % 7;
    for (let k = 0; k < 7; k++) {
      const tryC = (i + k) % 7;
      if (!usedCols[tryC]) {
        chosen = tryC;
        break;
      }
    }
    arrows[i].colorIndex = chosen;
  }

  let filled = 0;
  for (const a of arrows) filled += a.cells.length;
  const density = maskCount > 0 ? filled / maskCount : 0;

  return {
    W,
    H,
    shape,
    coilStyle,
    mask,
    arrows,
    solvable: true,
    density,
    waves: verified.waves,
    score: density * 140 + verified.waves * 4.5 + arrows.length * 0.25,
  };
}

/**
 * Verifies by exact topological peel that every arrow can escape cleanly.
 */
export function verifySolvable(W, H, arrows) {
  const occ = new Int32Array(W * H).fill(-1);
  for (let i = 0; i < arrows.length; i++) {
    for (const ci of arrows[i].cells) occ[ci] = i;
  }
  const inRem = new Uint8Array(arrows.length).fill(1);
  let remaining = arrows.length;
  let waves = 0;

  while (remaining > 0) {
    const freeWave = [];
    for (let i = 0; i < arrows.length; i++) {
      if (!inRem[i]) continue;
      const a = arrows[i];
      const head = a.cells[a.cells.length - 1];
      let r = ((head / W) | 0) + DIR_DR[a.dir];
      let c = (head % W) + DIR_DC[a.dir];
      let blocked = false;
      while (r >= 0 && r < H && c >= 0 && c < W) {
        if (occ[r * W + c] !== -1) {
          blocked = true;
          break;
        }
        r += DIR_DR[a.dir];
        c += DIR_DC[a.dir];
      }
      if (!blocked) freeWave.push(i);
    }
    if (freeWave.length === 0) return { solvable: false, waves };
    waves++;
    for (const idx of freeWave) {
      inRem[idx] = 0;
      remaining--;
      for (const ci of arrows[idx].cells) occ[ci] = -1;
    }
  }
  return { solvable: true, waves };
}

/**
 * Expanded 200+ Level Campaign Configurator (Chapters 1–8 + Unlimited Endless 201+)
 */
export function getCampaignConfig(level) {
  const lvl = Math.max(1, Math.floor(level));
  let W;
  let H;
  let diff;
  let coilStyle = 'labyrinth';

  if (lvl <= 10) {
    // Chapter 1A: Approachable Ramp (9x12 -> 13x17)
    const t = (lvl - 1) / 9;
    W = Math.round(9 + t * 4);
    H = Math.round(12 + t * 5);
    diff = 'Easy';
  } else if (lvl <= 25) {
    // Chapter 1B: Classic -> Level 20 Hard (14x18 -> 18x24)
    if (lvl === 20) {
      W = 18;
      H = 24;
      diff = 'Hard';
    } else {
      const t = (lvl - 11) / 14;
      W = Math.round(14 + t * 4);
      H = Math.round(18 + t * 6);
      diff = lvl >= 18 ? 'Hard' : 'Medium';
    }
  } else if (lvl <= 50) {
    // Chapter 2: Labyrinth (16x21 -> 20x26)
    const t = (lvl - 26) / 24;
    W = Math.round(16 + t * 4);
    H = Math.round(21 + t * 5);
    diff = 'Hard';
    if (lvl % 7 === 0) coilStyle = 'balanced';
  } else if (lvl <= 75) {
    // Chapter 3: Interlock (18x24 -> 21x27)
    const t = (lvl - 51) / 24;
    W = Math.round(18 + t * 3);
    H = Math.round(24 + t * 3);
    diff = 'Hard+';
    if (lvl % 6 === 0) coilStyle = 'swarm';
  } else if (lvl <= 100) {
    // Chapter 4: Architect (20x26 -> 22x28)
    const t = (lvl - 76) / 24;
    W = Math.round(20 + t * 2);
    H = Math.round(26 + t * 2);
    diff = 'Expert';
    if (lvl % 5 === 0) coilStyle = 'balanced';
  } else if (lvl <= 125) {
    // Chapter 5: Citadel (21x27 -> 23x30)
    const t = (lvl - 101) / 24;
    W = Math.round(21 + t * 2);
    H = Math.round(27 + t * 3);
    diff = 'Expert+';
    if (lvl % 4 === 0) coilStyle = 'swarm';
  } else if (lvl <= 150) {
    // Chapter 6: Vortex (22x28 -> 25x31)
    const t = (lvl - 126) / 24;
    W = Math.round(22 + t * 3);
    H = Math.round(28 + t * 3);
    diff = 'Master';
  } else if (lvl <= 175) {
    // Chapter 7: Monolith (24x30 -> 26x32)
    const t = (lvl - 151) / 24;
    W = Math.round(24 + t * 2);
    H = Math.round(30 + t * 2);
    diff = 'Master+';
    if (lvl % 5 === 0) coilStyle = 'swarm';
  } else {
    // Chapter 8 & Endless 201+: Grandmaster Colossal (25x32 -> 28x34)
    const wave = (lvl - 176) % 10;
    W = 24 + (wave % 4);
    H = 30 + (wave % 5);
    diff = lvl > 200 ? 'Endless' : 'Grandmaster';
    coilStyle = wave % 3 === 0 ? 'swarm' : wave % 3 === 1 ? 'labyrinth' : 'balanced';
  }

  // Sculpted silhouettes every 4th/5th milestone level (keeping Level 20 classic full)
  let shape = 'full';
  if (lvl !== 20 && (lvl % 5 === 0 || (lvl > 50 && lvl % 4 === 0))) {
    shape = SPECIAL_SHAPES[(Math.floor(lvl / 4) + lvl) % SPECIAL_SHAPES.length];
  }

  return {
    level: lvl,
    W,
    H,
    shape,
    coilStyle,
    diff,
    seed: `bento:v1:arrows:campaign:${lvl}`,
  };
}

export function getDailyArrowsConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { W: 14, H: 18, shape: 'full', coilStyle: 'labyrinth', label: 'Classic', size: 14 };
  if (dow === 3 || dow === 4) return { W: 16, H: 22, shape: 'full', coilStyle: 'labyrinth', label: 'Labyrinth', size: 16 };
  if (dow === 5) return { W: 18, H: 24, shape: 'diamond', coilStyle: 'balanced', label: 'Diamond', size: 18 };
  if (dow === 6) return { W: 18, H: 24, shape: 'full', coilStyle: 'swarm', label: 'Swarm', size: 18 };
  return { W: 20, H: 26, shape: 'full', coilStyle: 'labyrinth', label: 'Grand Sunday', size: 20 };
}

export function generateArrowsPuzzle({
  mode = 'campaign',
  level = 1,
  W = 16,
  H = 22,
  shape = 'full',
  coilStyle = 'labyrinth',
  seedCode = null,
  dateKey = null,
  seedString = null,
} = {}) {
  let effW = W;
  let effH = H;
  let effShape = shape;
  let effCoil = coilStyle;
  let diffLabel = 'Custom';
  let dailyLabel = null;

  if (mode === 'campaign') {
    const cfg = getCampaignConfig(level);
    effW = cfg.W;
    effH = cfg.H;
    effShape = cfg.shape;
    effCoil = cfg.coilStyle;
    diffLabel = cfg.diff;
    seedString = seedString || cfg.seed;
  } else if (mode === 'daily' && dateKey) {
    const cfg = getDailyArrowsConfig(dateKey);
    effW = cfg.W;
    effH = cfg.H;
    effShape = cfg.shape;
    effCoil = cfg.coilStyle;
    dailyLabel = cfg.label;
    diffLabel = cfg.label;
    seedString = seedString || `bento:v1:arrows:daily:${dateKey}`;
  } else {
    seedString = seedString || `bento:v1:arrows:${mode}:${effW}x${effH}:${effShape}:${effCoil}:${seedCode || 'DEMO1'}`;
  }

  const rng = createRng(seedString);
  const tries = effW >= 18 ? 3 : 2;
  let best = null;
  for (let i = 0; i < tries; i++) {
    const cand = generateCandidate(effW, effH, effShape, effCoil, rng);
    if (cand.solvable && (!best || cand.score > best.score)) best = cand;
  }
  const chosen = best || generateCandidate(effW, effH, 'full', 'labyrinth', rng);

  return {
    gameId: 'arrows',
    mode,
    level: mode === 'campaign' ? level : null,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('arrows', mode, effW, seedCode) : null,
    dailyLabel,
    diffLabel,
    size: effW,
    W: chosen.W,
    H: chosen.H,
    shape: chosen.shape,
    coilStyle: chosen.coilStyle,
    mask: chosen.mask,
    arrows: chosen.arrows,
    density: chosen.density,
    waves: chosen.waves,
    solvable: chosen.solvable,
  };
}

/**
 * Finds the first blocking arrow along `arrow`'s exit ray, or null if free to escape.
 */
export function findBlocker(W, H, occ, arrow) {
  const head = arrow.cells[arrow.cells.length - 1];
  let r = ((head / W) | 0) + DIR_DR[arrow.dir];
  let c = (head % W) + DIR_DC[arrow.dir];
  let steps = 1;
  while (r >= 0 && r < H && c >= 0 && c < W) {
    const occId = occ[r * W + c];
    if (occId !== -1) return { blockerId: occId, dist: steps, hitR: r, hitC: c };
    r += DIR_DR[arrow.dir];
    c += DIR_DC[arrow.dir];
    steps++;
  }
  return null;
}

/**
 * Finds the highest-impact free arrow (the one that unlocks the most currently blocked arrows).
 */
export function findBestFreeArrow(W, H, occ, arrows) {
  const free = arrows.filter((a) => a.state === 'idle' && !findBlocker(W, H, occ, a));
  if (!free.length) return null;

  let best = free[0];
  let bestScore = -1;
  for (const cand of free) {
    const cSet = new Set(cand.cells);
    let unlocks = 0;
    for (const other of arrows) {
      if (other.id === cand.id || other.state !== 'idle') continue;
      const head = other.cells[other.cells.length - 1];
      let r = ((head / W) | 0) + DIR_DR[other.dir];
      let c = (head % W) + DIR_DC[other.dir];
      while (r >= 0 && r < H && c >= 0 && c < W) {
        if (cSet.has(r * W + c)) {
          unlocks++;
          break;
        }
        r += DIR_DR[other.dir];
        c += DIR_DC[other.dir];
      }
    }
    if (unlocks > bestScore) {
      bestScore = unlocks;
      best = cand;
    }
  }
  return best;
}

export function buildArrowsEmojiGrid(puzzle) {
  const sym = ['⬆️', '➡️', '⬇️', '⬅️'];
  const rows = 4;
  const cols = 5;
  const lines = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const idx = (r * cols + c) % puzzle.arrows.length;
      line += sym[puzzle.arrows[idx].dir];
    }
    lines.push(line);
  }
  return lines.join('\n');
}
