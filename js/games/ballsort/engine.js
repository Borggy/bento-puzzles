// Color Ball Sort Engine — Guaranteed-Solvable Generator, Best-First Solver & Smart Hints

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export const TUBE_CAP = 4;

export const BALL_PALETTE = [
  { id: 0, name: 'Ruby', color: '#EF4444', light: '#FCA5A5', dark: '#991B1B', sym: '●', emoji: '🔴' },
  { id: 1, name: 'Ocean', color: '#3B82F6', light: '#93C5FD', dark: '#1E40AF', sym: '▲', emoji: '🔵' },
  { id: 2, name: 'Emerald', color: '#10B981', light: '#6EE7B7', dark: '#065F46', sym: '■', emoji: '🟢' },
  { id: 3, name: 'Sun', color: '#F59E0B', light: '#FDE68A', dark: '#92400E', sym: '◆', emoji: '🟡' },
  { id: 4, name: 'Violet', color: '#8B5CF6', light: '#DDD6FE', dark: '#5B21B6', sym: '★', emoji: '🟣' },
  { id: 5, name: 'Coral', color: '#F97316', light: '#FDBA74', dark: '#9A3412', sym: '✚', emoji: '🟠' },
  { id: 6, name: 'Pink', color: '#EC4899', light: '#F9A8D4', dark: '#9D174D', sym: '♥', emoji: '🩷' },
  { id: 7, name: 'Cyan', color: '#06B6D4', light: '#A5F3FC', dark: '#155E75', sym: '◉', emoji: '🩵' },
  { id: 8, name: 'Lime', color: '#84CC16', light: '#D9F99D', dark: '#3F6212', sym: '▼', emoji: '🍏' },
  { id: 9, name: 'Slate', color: '#64748B', light: '#CBD5E1', dark: '#334155', sym: '⬟', emoji: '⚪' },
  { id: 10, name: 'Amber', color: '#B45309', light: '#FCD34D', dark: '#78350F', sym: '✦', emoji: '🟤' },
  { id: 11, name: 'Indigo', color: '#4F46E5', light: '#A5B4FC', dark: '#312E81', sym: '◇', emoji: '🟦' },
];

export function cloneTubes(tubes) {
  return tubes.map((t) => t.slice());
}

export function isTubeComplete(tube) {
  if (tube.length !== TUBE_CAP) return false;
  const c = tube[0];
  for (let i = 1; i < TUBE_CAP; i++) if (tube[i] !== c) return false;
  return true;
}

export function isTubeUniform(tube) {
  if (tube.length === 0) return true;
  const c = tube[0];
  for (let i = 1; i < tube.length; i++) if (tube[i] !== c) return false;
  return true;
}

export function isBallSortSolved(tubes) {
  return tubes.every((t) => t.length === 0 || isTubeComplete(t));
}

export function canPour(tubes, fromIdx, toIdx) {
  if (fromIdx === toIdx) return false;
  const src = tubes[fromIdx];
  const dst = tubes[toIdx];
  if (!src || !dst || src.length === 0 || dst.length >= TUBE_CAP) return false;
  if (dst.length === 0) return true;
  return src[src.length - 1] === dst[dst.length - 1];
}

function stateKey(tubes) {
  return tubes
    .map((t) => t.join(','))
    .sort()
    .join('|');
}

function heuristic(tubes) {
  let score = 0;
  for (let i = 0; i < tubes.length; i++) {
    const t = tubes[i];
    if (t.length === 0) continue;
    if (isTubeComplete(t)) continue;
    // Count color breaks inside tube + bonus penalty for bottom purity
    let breaks = 0;
    for (let k = 1; k < t.length; k++) {
      if (t[k] !== t[k - 1]) breaks++;
    }
    // Count length of uniform bottom run
    let bottomRun = 1;
    while (bottomRun < t.length && t[bottomRun] === t[0]) bottomRun++;
    score += breaks * 4 + (TUBE_CAP - bottomRun);
  }
  return score;
}

/**
 * Fast Greedy Best-First solver for Ball Sort.
 * Returns array of { from, to } moves if solvable within budget, else null.
 */
export function solveBallSort(initialTubes, maxNodes = 6500) {
  if (isBallSortSolved(initialTubes)) return [];

  const visited = new Set([stateKey(initialTubes)]);
  // Bucketed priority queue (heuristics are small non-negative integers)
  const buckets = new Map();
  let minH = heuristic(initialTubes);
  buckets.set(minH, [{ tubes: cloneTubes(initialTubes), moves: [] }]);
  let queueSize = 1;
  let nodes = 0;

  function popBest() {
    while (queueSize > 0) {
      const list = buckets.get(minH);
      if (list && list.length > 0) {
        queueSize--;
        return list.pop();
      }
      buckets.delete(minH);
      // Find next smallest key
      let nextMin = Infinity;
      for (const k of buckets.keys()) if (k < nextMin) nextMin = k;
      minH = nextMin;
    }
    return null;
  }

  function pushNode(node, h) {
    let list = buckets.get(h);
    if (!list) {
      list = [];
      buckets.set(h, list);
    }
    list.push(node);
    queueSize++;
    if (h < minH) minH = h;
  }

  while (queueSize > 0 && nodes < maxNodes) {
    const cur = popBest();
    if (!cur) break;
    nodes++;

    const tubes = cur.tubes;
    const T = tubes.length;

    for (let from = 0; from < T; from++) {
      const src = tubes[from];
      if (src.length === 0 || isTubeComplete(src)) continue;
      const srcUniform = isTubeUniform(src);
      const topColor = src[src.length - 1];
      let triedEmptyDst = false;

      for (let to = 0; to < T; to++) {
        if (from === to) continue;
        const dst = tubes[to];
        if (dst.length >= TUBE_CAP) continue;

        if (dst.length === 0) {
          // Never pour a purely uniform tube into an empty tube (pointless symmetry move)
          if (srcUniform) continue;
          if (triedEmptyDst) continue;
          triedEmptyDst = true;
        } else if (dst[dst.length - 1] !== topColor) {
          continue;
        }

        const next = cloneTubes(tubes);
        next[to].push(next[from].pop());
        const key = stateKey(next);
        if (visited.has(key)) continue;
        visited.add(key);

        const nextMoves = cur.moves.concat({ from, to });
        if (isBallSortSolved(next)) return nextMoves;
        pushNode({ tubes: next, moves: nextMoves }, heuristic(next));
      }
    }
  }

  return null;
}

/**
 * Generates a guaranteed solvable Tight-mode (1 empty tube) puzzle by making valid
 * reverse un-pouring moves from a solved rack!
 */
function generateReverseSolvable(colorCount, emptyCount, rng) {
  const tubes = [];
  for (let c = 0; c < colorCount; c++) {
    tubes.push([c, c, c, c]);
  }
  for (let e = 0; e < emptyCount; e++) {
    tubes.push([]);
  }

  // Reverse move of a legal forward pour (from -> to):
  // Take top ball from a tube `src` that currently has >= 2 balls (preferring same-color pair on top?
  // Actually any ball `b` lifted from `src` to `dst` is reversible by forward-pouring `b` back from `dst` to `src`
  // IFF after removing `b`, `src` is empty OR its new top equals `b`!).
  const totalTubes = tubes.length;
  const steps = colorCount * 28;
  let lastMoved = -1;

  for (let s = 0; s < steps; s++) {
    const cands = [];
    for (let src = 0; src < totalTubes; src++) {
      const tSrc = tubes[src];
      if (tSrc.length === 0) continue;
      // Check reversibility: after popping top, new top matches popped OR tSrc becomes empty
      const top = tSrc[tSrc.length - 1];
      const reversible = tSrc.length === 1 || tSrc[tSrc.length - 2] === top;
      if (!reversible) continue;

      for (let dst = 0; dst < totalTubes; dst++) {
        if (dst === src) continue;
        if (tubes[dst].length >= TUBE_CAP) continue;
        // Prefer mixing different colors together
        const bonus = tubes[dst].length > 0 && tubes[dst][tubes[dst].length - 1] !== top ? 3 : 1;
        if (src === lastMoved && rng.next() < 0.7) continue;
        for (let k = 0; k < bonus; k++) cands.push({ src, dst });
      }
    }
    if (cands.length === 0) break;
    const pick = rng.pick(cands);
    tubes[pick.dst].push(tubes[pick.src].pop());
    lastMoved = pick.dst;
  }

  // Compact balls into the first `colorCount` tubes? No — keeping balls cleanly poured into
  // `colorCount` full tubes + `emptyCount` empty tubes is even cleaner! Let's verify & repack if needed:
  // Actually, if we instead use random valid shuffles + verify with `solveBallSort`, even Tight 1-empty
  // finds genuinely rich full-tube puzzles quickly! Let's keep reverse as fallback.
  return tubes;
}

export function getDailyBallSortConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { colors: 6, variant: 'classic', label: 'Standard', size: 6 };
  if (dow === 3 || dow === 4) return { colors: 8, variant: 'classic', label: 'Tricky', size: 8 };
  if (dow === 5) return { colors: 7, variant: 'mystery', label: 'Mystery ?', size: 7 };
  if (dow === 6) return { colors: 6, variant: 'tight', label: 'Tight Tube', size: 6 };
  return { colors: 9, variant: 'classic', label: 'Grand Sunday', size: 9 };
}

export function generateBallSortPuzzle({
  mode = 'classic',
  size = 7, // number of colors
  seedCode = null,
  dateKey = null,
  seedString = null,
} = {}) {
  let colorCount = Math.max(4, Math.min(11, size));
  let variant = mode;
  let dailyLabel = null;

  if (mode === 'daily' && dateKey) {
    const cfg = getDailyBallSortConfig(dateKey);
    colorCount = cfg.colors;
    variant = cfg.variant;
    dailyLabel = cfg.label;
  }

  const emptyCount = variant === 'tight' ? 1 : 2;
  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:ballsort:daily:${dateKey}`
      : `bento:v1:ballsort:${mode}:${colorCount}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);

  let chosenTubes = null;
  let solutionLen = 0;

  for (let attempt = 0; attempt < 90; attempt++) {
    let tubes;
    if (variant === 'tight') {
      // Layered-bias shuffle: guarantees upper colors can be unlocked with only 1 empty tube,
      // cascading cleanly into deeper colors while keeping every tube thoroughly mixed!
      const colorOrder = rng.shuffle(Array.from({ length: colorCount }, (_, i) => i));
      const slots = [];
      for (let t = 0; t < colorCount; t++) {
        for (let pos = 0; pos < TUBE_CAP; pos++) {
          slots.push({ t, pos, sortKey: (TUBE_CAP - 1 - pos) + rng.next() * 0.82 });
        }
      }
      slots.sort((a, b) => a.sortKey - b.sortKey);
      tubes = Array.from({ length: colorCount }, () => new Array(TUBE_CAP).fill(0));
      let sIdx = 0;
      for (let ci = 0; ci < colorCount; ci++) {
        const col = colorOrder[ci];
        for (let k = 0; k < TUBE_CAP; k++) {
          const sl = slots[sIdx++];
          tubes[sl.t][sl.pos] = col;
        }
      }
      tubes.push([]);
    } else {
      const pool = [];
      for (let c = 0; c < colorCount; c++) {
        for (let k = 0; k < TUBE_CAP; k++) pool.push(c);
      }
      const shuffled = rng.shuffle(pool);
      tubes = [];
      for (let i = 0; i < colorCount; i++) {
        tubes.push(shuffled.slice(i * TUBE_CAP, (i + 1) * TUBE_CAP));
      }
      for (let e = 0; e < emptyCount; e++) tubes.push([]);
    }

    // Reject if any tube starts already solved
    if (tubes.some((t) => isTubeComplete(t))) continue;

    const sol = solveBallSort(tubes, variant === 'tight' ? 5500 : 3500);
    if (sol && sol.length >= colorCount * 2) {
      chosenTubes = tubes;
      solutionLen = sol.length;
      break;
    }
  }

  if (!chosenTubes) {
    chosenTubes = generateReverseSolvable(colorCount, emptyCount, rng);
    const sol = solveBallSort(chosenTubes, 5000);
    solutionLen = sol ? sol.length : colorCount * 4;
  }

  // Initial revealed count per tube (in Mystery mode only top ball starts revealed!)
  const revealedFromBottom = chosenTubes.map((t) =>
    variant === 'mystery' ? Math.max(0, t.length - 1) : 0
  );

  return {
    gameId: 'ballsort',
    mode,
    variant,
    dailyLabel,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('ballsort', mode, colorCount, seedCode) : null,
    size: colorCount,
    colorCount,
    emptyCount,
    initialTubes: chosenTubes,
    initialRevealedFrom: revealedFromBottom,
    parMoves: solutionLen,
  };
}

export function getBallSortHint(tubes) {
  const sol = solveBallSort(tubes, 6000);
  if (sol && sol.length > 0) {
    const first = sol[0];
    const colorId = tubes[first.from][tubes[first.from].length - 1];
    const meta = BALL_PALETTE[colorId % BALL_PALETTE.length];
    return {
      from: first.from,
      to: first.to,
      message: `Move the ${meta.name} ball from Tube ${first.from + 1} to Tube ${first.to + 1}!`,
    };
  }
  return {
    from: -1,
    to: -1,
    message: 'Deadlock reached — tap Undo a few times or Reset to try a new route!',
  };
}

export function buildBallSortEmojiGrid(puzzle) {
  const row1 = [];
  for (let i = 0; i < Math.min(6, puzzle.colorCount); i++) {
    row1.push(BALL_PALETTE[i].emoji);
  }
  return `🧪 ${row1.join('')} (${puzzle.colorCount} colors)`;
}
