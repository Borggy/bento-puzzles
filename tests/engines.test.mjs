import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import {
  generateZipPuzzle,
  solveZip,
  isZipSolved,
  canZipStep,
  getZipHint,
  edgeKey,
} from '../js/games/zip/engine.js';
import {
  generateQueensPuzzle,
  solveQueens,
  evaluateQueensBoard,
  computeAutoXSet,
  getQueensHint,
} from '../js/games/queens/engine.js';
import {
  generateTangoPuzzle,
  solveTango,
  evaluateTangoBoard,
  getTangoHint,
} from '../js/games/tango/engine.js';
import {
  generateBridgesPuzzle,
  solveBridges,
  evaluateBridgesBoard,
  hasCrossingBridge,
  getBridgesHint,
} from '../js/games/bridges/engine.js';
import {
  ARROW_SHAPES,
  generateArrowsPuzzle,
  verifySolvable,
  findBlocker,
  findBestFreeArrow,
} from '../js/games/arrows/engine.js';
import {
  generateSolitaireGame,
  isDealWinnableFast,
  findSolitaireHint,
} from '../js/games/solitaire/engine.js';
import {
  generateBallSortPuzzle,
  solveBallSort,
  isBallSortSolved,
  getBallSortHint,
} from '../js/games/ballsort/engine.js';
import {
  COLS,
  TOTAL_ROWS,
  createTetrisGame,
  movePiece,
  rotatePiece,
  holdCurrentPiece,
  hardDropPiece,
} from '../js/games/tetris/engine.js';
import {
  generateGolfHole,
  solveGolfHole,
  simulateShot,
  getGolfHint,
} from '../js/games/golf/engine.js';
import {
  getHivePool,
  generateHivePuzzle,
  validateHiveGuess,
  getHiveHint,
} from '../js/games/hive/engine.js';
import { makeChallengeCode, parseChallengeCode } from '../js/core/prng.js';

function assertRegionContiguous(size, regions, regId, blockedSet) {
  const N = size * size;
  const cells = [];
  for (let i = 0; i < N; i++) {
    if (regions[i] === regId && !blockedSet.has(i)) cells.push(i);
  }
  assert.ok(cells.length >= 1, `Region ${regId} must have at least 1 playable cell`);
  const visited = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length > 0) {
    const u = stack.pop();
    const r = (u / size) | 0;
    const c = u % size;
    const nbs = [];
    if (r > 0) nbs.push(u - size);
    if (r < size - 1) nbs.push(u + size);
    if (c > 0) nbs.push(u - 1);
    if (c < size - 1) nbs.push(u + 1);
    for (const v of nbs) {
      if (!visited.has(v) && regions[v] === regId && !blockedSet.has(v)) {
        visited.add(v);
        stack.push(v);
      }
    }
  }
  assert.equal(visited.size, cells.length, `Region ${regId} must be 4-connected`);
}

test('Zip: daily determinism across dates', () => {
  const a1 = generateZipPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateZipPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateZipPuzzle({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.solution, a2.solution);
  assert.deepEqual(a1.checkpoints, a2.checkpoints);
  assert.deepEqual(Array.from(a1.wallSet), Array.from(a2.wallSet));
  assert.notDeepEqual(a1.solution, b.solution);
});

test('Zip: generates valid uniquely solvable puzzles across sizes and modes', () => {
  const cases = [
    { mode: 'classic', size: 5, seedCode: 'TEST1' },
    { mode: 'classic', size: 6, seedCode: 'TEST2' },
    { mode: 'classic', size: 7, seedCode: 'TEST3' },
    { mode: 'classic', size: 8, seedCode: 'TEST4' },
    { mode: 'fortress', size: 6, seedCode: 'FORT1' },
    { mode: 'fortress', size: 7, seedCode: 'FORT2' },
    { mode: 'veiled', size: 6, seedCode: 'VEIL1' },
    { mode: 'blitz', size: 5, seedCode: 'BLTZ1' },
    { mode: 'daily', dateKey: '2026-12-28' }, // Mon 6x6
    { mode: 'daily', dateKey: '2026-12-30' }, // Wed 7x7
    { mode: 'daily', dateKey: '2027-01-01' }, // Fri 7x7 Fortress
    { mode: 'daily', dateKey: '2027-01-03' }, // Sun 8x8 Grand
  ];

  for (const cfg of cases) {
    const t0 = performance.now();
    const p = generateZipPuzzle(cfg);
    const dt = performance.now() - t0;

    assert.ok(isZipSolved(p, p.solution), `Zip solution invalid for ${JSON.stringify(cfg)}`);
    assert.ok(p.uniqueVerified, `Zip puzzle should verify unique for ${JSON.stringify(cfg)}`);
    assert.ok(dt < 1500, `Zip generation too slow (${dt.toFixed(1)}ms) for ${JSON.stringify(cfg)}`);

    // Verify step-by-step walk via canZipStep
    const walk = [p.solution[0]];
    for (let i = 1; i < p.solution.length; i++) {
      assert.equal(canZipStep(p, walk, p.solution[i]), true);
      walk.push(p.solution[i]);
    }
    assert.equal(isZipSolved(p, walk), true);

    // Verify no wall crosses any solution edge
    for (let i = 0; i < p.solution.length - 1; i++) {
      assert.equal(p.wallSet.has(edgeKey(p.solution[i], p.solution[i + 1])), false);
    }

    // Verify solver finds strictly 1 solution
    const res = solveZip(p.size, p.checkpoints, p.wallSet, 2, 45000);
    assert.equal(res.count, 1, `Expected unique Zip solution for ${JSON.stringify(cfg)}`);
  }
});

test('Zip: hint engine guides forward and catches divergence', () => {
  const p = generateZipPuzzle({ mode: 'classic', size: 6, seedCode: 'HINT1' });
  const h1 = getZipHint(p, [p.solution[0]]);
  assert.equal(h1.type, 'step');
  assert.equal(h1.cells[0], p.solution[1]);

  // Force an invalid path prefix
  const wrongCell = p.solution.find((c) => c !== p.solution[0] && c !== p.solution[1]);
  const h2 = getZipHint(p, [p.solution[0], wrongCell]);
  assert.equal(h2.type, 'wrong');
  assert.equal(h2.wrongCell, wrongCell);
});

test('Queens: daily determinism across dates', () => {
  const a1 = generateQueensPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateQueensPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateQueensPuzzle({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.regions, a2.regions);
  assert.deepEqual(a1.solution, a2.solution);
  assert.notDeepEqual(a1.regions, b.regions);
});

test('Queens: generates uniquely solvable contiguous boards across all sizes and modes', () => {
  const cases = [
    { mode: 'classic', size: 6, seedCode: 'Q6A' },
    { mode: 'classic', size: 7, seedCode: 'Q7A' },
    { mode: 'classic', size: 8, seedCode: 'Q8A' },
    { mode: 'classic', size: 9, seedCode: 'Q9A' },
    { mode: 'classic', size: 10, seedCode: 'Q10A' },
    { mode: 'chess', size: 6, seedCode: 'CH6' },
    { mode: 'chess', size: 8, seedCode: 'CH8' },
    { mode: 'chess', size: 9, seedCode: 'CH9' },
    { mode: 'relic', size: 7, seedCode: 'RL7' },
    { mode: 'relic', size: 8, seedCode: 'RL8' },
    { mode: 'daily', dateKey: '2026-12-28' }, // Mon 7x7
    { mode: 'daily', dateKey: '2027-01-01' }, // Fri 8x8 Relic
    { mode: 'daily', dateKey: '2027-01-02' }, // Sat 8x8 Chess
    { mode: 'daily', dateKey: '2027-01-03' }, // Sun 9x9 Grand
  ];

  for (const cfg of cases) {
    const t0 = performance.now();
    const p = generateQueensPuzzle(cfg);
    const dt = performance.now() - t0;

    assert.ok(dt < 1200, `Queens generation too slow (${dt.toFixed(1)}ms) for ${JSON.stringify(cfg)}`);

    // Contiguity of every region
    for (let reg = 0; reg < p.size; reg++) {
      assertRegionContiguous(p.size, p.regions, reg, p.blockedSet);
    }

    // Strict uniqueness
    const sols = solveQueens(p.size, p.regions, {
      fullDiagonal: p.fullDiagonal,
      blockedSet: p.blockedSet,
      maxSolutions: 2,
    });
    assert.equal(sols.length, 1, `Expected unique Queens solution for ${JSON.stringify(cfg)}`);

    // Solution evaluation passes with 0 conflicts
    const board = new Array(p.totalCells).fill(0);
    for (let r = 0; r < p.size; r++) {
      const idx = r * p.size + p.solution[r];
      assert.equal(p.blockedSet.has(idx), false);
      board[idx] = 2;
    }
    const ev = evaluateQueensBoard(p, board);
    assert.equal(ev.isSolved, true);
    assert.equal(ev.conflictCells.size, 0);
  }
});

test('Queens: auto-X, conflicts, and deductive hint engine work properly', () => {
  const p = generateQueensPuzzle({ mode: 'classic', size: 7, seedCode: 'QHINT' });
  const board = new Array(p.totalCells).fill(0);

  // Place 1 true queen and verify Auto-X covers its row, col, region, and neighbors
  const q0 = 0 * p.size + p.solution[0];
  board[q0] = 2;
  const autoX = computeAutoXSet(p, board);
  assert.ok(autoX.size >= p.size * 2 - 2);
  assert.equal(autoX.has(q0), false);

  // Place a wrong queen touching q0 -> must trigger conflict AND error hint
  const wrongCol = p.solution[0] > 0 ? p.solution[0] - 1 : p.solution[0] + 1;
  const wrongIdx = 1 * p.size + wrongCol;
  board[wrongIdx] = 2;
  const ev = evaluateQueensBoard(p, board);
  assert.ok(ev.conflictCells.has(wrongIdx));

  const errHint = getQueensHint(p, board);
  assert.equal(errHint.type, 'error');
  assert.equal(errHint.cell, wrongIdx);

  // Remove wrong queen and ask for positive hint
  board[wrongIdx] = 0;
  const nextHint = getQueensHint(p, board);
  assert.ok(nextHint && (nextHint.type === 'place' || nextHint.type === 'eliminate'));
});

test('Tango: daily determinism across dates', () => {
  const a1 = generateTangoPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateTangoPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateTangoPuzzle({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.solution, a2.solution);
  assert.deepEqual(a1.givens, a2.givens);
  assert.deepEqual(a1.clues, a2.clues);
  assert.notDeepEqual(a1.solution, b.solution);
});

test('Tango: generates uniquely solvable boards across all sizes and modes', () => {
  const cases = [
    { mode: 'classic', size: 4, seedCode: 'T4A' },
    { mode: 'classic', size: 6, seedCode: 'T6A' },
    { mode: 'classic', size: 8, seedCode: 'T8A' },
    { mode: 'classic', size: 10, seedCode: 'T10A' },
    { mode: 'signs', size: 6, seedCode: 'TS6' },
    { mode: 'signs', size: 8, seedCode: 'TS8' },
    { mode: 'nosigns', size: 6, seedCode: 'TN6' },
    { mode: 'nosigns', size: 8, seedCode: 'TN8' },
    { mode: 'daily', dateKey: '2026-12-28' }, // Mon 6x6
    { mode: 'daily', dateKey: '2027-01-01' }, // Fri 6x6 Signs Only
    { mode: 'daily', dateKey: '2027-01-02' }, // Sat 6x6 No Signs
    { mode: 'daily', dateKey: '2027-01-03' }, // Sun 8x8 Grand
  ];

  for (const cfg of cases) {
    const t0 = performance.now();
    const p = generateTangoPuzzle(cfg);
    const dt = performance.now() - t0;

    assert.ok(dt < 1500, `Tango generation too slow (${dt.toFixed(1)}ms) for ${JSON.stringify(cfg)}`);
    assert.ok(p.uniqueVerified, `Tango puzzle must verify unique for ${JSON.stringify(cfg)}`);

    const ev = evaluateTangoBoard(p, p.solution);
    assert.equal(ev.isSolved, true);
    assert.equal(ev.conflictCells.size, 0);

    const res = solveTango(p.size, p.givens, p.clues, 2, 25000);
    assert.equal(res.count, 1, `Expected unique Tango solution for ${JSON.stringify(cfg)}`);

    if (p.variant === 'nosigns') assert.equal(p.clues.length, 0);
    if (p.variant === 'signs') {
      const givenCount = p.givens.filter((v) => v !== 0).length;
      assert.equal(givenCount, 1, 'Signs Only mode should have exactly 1 anchor tile');
    }
  }
});

test('Tango: hint engine catches mistakes and applies LinkedIn-style deductions (including = pair & x quota)', () => {
  const p = generateTangoPuzzle({ mode: 'classic', size: 6, seedCode: 'THINT' });
  const board = p.givens.slice();
  const h1 = getTangoHint(p, board);
  assert.ok(h1 && h1.type === 'place' && h1.nudgeMessage && h1.revealMessage);

  // Place a wrong symbol on an empty tile
  const emptyIdx = board.findIndex((v) => v === 0);
  board[emptyIdx] = 3 - p.solution[emptyIdx];
  const hErr = getTangoHint(p, board);
  assert.equal(hErr.type, 'error');
  assert.equal(hErr.cell, emptyIdx);

  // Synthetic test: [Sun | _ = _ | _ | _ | _] -> '=' pair next to Sun MUST be Moon!
  const synPuzzle = {
    size: 6,
    totalCells: 36,
    solution: new Array(36).fill(2),
    clues: [{ a: 1, b: 2, type: '=', key: '1-2', orientation: 'v', r: 0, c: 1 }],
  };
  synPuzzle.solution[0] = 1;
  const synBoard = new Array(36).fill(0);
  synBoard[0] = 1;
  const hEq = getTangoHint(synPuzzle, synBoard);
  assert.equal(hEq.cell, 1);
  assert.equal(hEq.value, 2);
  assert.match(hEq.revealMessage, /3 in a row/i);
});

test('Bridges: daily determinism across dates', () => {
  const a1 = generateBridgesPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateBridgesPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateBridgesPuzzle({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.islands, a2.islands);
  assert.deepEqual(a1.solution, a2.solution);
  assert.notDeepEqual(a1.islands, b.islands);
});

test('Bridges: generates uniquely solvable connected non-crossing maps across all modes', () => {
  const cases = [
    { mode: 'classic', size: 7, seedCode: 'B7A' },
    { mode: 'classic', size: 8, seedCode: 'B8A' },
    { mode: 'classic', size: 9, seedCode: 'B9A' },
    { mode: 'classic', size: 10, seedCode: 'B10A' },
    { mode: 'triple', size: 7, seedCode: 'BT7' },
    { mode: 'triple', size: 8, seedCode: 'BT8' },
    { mode: 'mystery', size: 7, seedCode: 'BM7' },
    { mode: 'mystery', size: 8, seedCode: 'BM8' },
    { mode: 'blitz', size: 6, seedCode: 'BB6' },
    { mode: 'daily', dateKey: '2026-12-28' }, // Mon 7x7
    { mode: 'daily', dateKey: '2027-01-01' }, // Fri 8x8 Triple Span
    { mode: 'daily', dateKey: '2027-01-02' }, // Sat 8x8 Mystery Isles
    { mode: 'daily', dateKey: '2027-01-03' }, // Sun 10x10 Grand
  ];

  for (const cfg of cases) {
    const t0 = performance.now();
    const p = generateBridgesPuzzle(cfg);
    const dt = performance.now() - t0;

    assert.ok(dt < 1500, `Bridges generation too slow (${dt.toFixed(1)}ms) for ${JSON.stringify(cfg)}`);
    assert.ok(p.uniqueVerified);

    // No crossing bridges in solution
    for (let e = 0; e < p.edges.length; e++) {
      if (p.solution[e] > 0) {
        assert.equal(hasCrossingBridge(p, p.solution, e), false);
      }
    }

    // Solution satisfies all counts and connects 100% of islands
    const ev = evaluateBridgesBoard(p, p.solution);
    assert.equal(ev.isSolved, true);
    assert.equal(ev.isConnected, true);

    // Strict uniqueness verified by solver
    const res = solveBridges(p.islands, p.edges, p.crosses, p.incident, {
      maxBridges: p.maxBridges,
      mysteryIds: p.mysteryIds,
      maxSolutions: 2,
      maxNodes: 8000,
    });
    assert.equal(res.count, 1, `Expected unique Bridges solution for ${JSON.stringify(cfg)}`);

    if (p.variant === 'mystery') {
      assert.ok(p.mysteryIds.size >= 1, 'Mystery mode must include at least 1 hidden ? island');
    }
  }
});

test('Bridges: hint engine suggests valid additions and catches excess bridges', () => {
  const p = generateBridgesPuzzle({ mode: 'classic', size: 7, seedCode: 'BHINT' });
  const emptyWeights = new Array(p.edges.length).fill(0);
  const h1 = getBridgesHint(p, emptyWeights);
  assert.ok(h1 && h1.type === 'add');

  // Place an excess bridge where solution has 0
  const zeroEdge = p.solution.findIndex((w) => w === 0);
  if (zeroEdge !== -1) {
    emptyWeights[zeroEdge] = 1;
    const hErr = getBridgesHint(p, emptyWeights);
    assert.equal(hErr.type, 'error');
    assert.equal(hErr.edgeId, zeroEdge);
  }
});

test('Arrows: daily determinism across dates', () => {
  const a1 = generateArrowsPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateArrowsPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateArrowsPuzzle({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.arrows, a2.arrows);
  assert.notDeepEqual(a1.arrows, b.arrows);
});

test('Arrows: 200+ campaign levels, all 10 shapes, and Colossal boards are 100% solvable', () => {
  const levels = [1, 10, 20, 35, 50, 75, 100, 125, 150, 175, 200, 225];
  for (const lvl of levels) {
    const p = generateArrowsPuzzle({ mode: 'campaign', level: lvl });
    assert.equal(p.solvable, true, `Campaign level ${lvl} must be solvable`);
    assert.ok(p.arrows.length >= 12, `Level ${lvl} should have rich arrow count`);
    const v = verifySolvable(p.W, p.H, p.arrows);
    assert.equal(v.solvable, true, `Peel check failed on level ${lvl}`);
  }

  for (const sh of ARROW_SHAPES) {
    const p = generateArrowsPuzzle({
      mode: 'custom',
      W: 16,
      H: 20,
      shape: sh.id,
      coilStyle: 'labyrinth',
      seedCode: `SH_${sh.id}`,
    });
    assert.equal(p.solvable, true, `Shape ${sh.id} must be solvable`);
    assert.equal(verifySolvable(p.W, p.H, p.arrows).solvable, true);
  }

  // Colossal 26x32 stress board
  const colossal = generateArrowsPuzzle({
    mode: 'custom',
    W: 26,
    H: 32,
    shape: 'full',
    coilStyle: 'swarm',
    seedCode: 'BIG99',
  });
  assert.equal(colossal.solvable, true);
  assert.ok(colossal.arrows.length >= 100, 'Colossal board should contain 100+ arrows');
  assert.equal(verifySolvable(colossal.W, colossal.H, colossal.arrows).solvable, true);
});

test('Arrows: smart hint selects an unblocked arrow cleanly', () => {
  const p = generateArrowsPuzzle({ mode: 'campaign', level: 20 });
  const occ = new Int32Array(p.W * p.H).fill(-1);
  const live = p.arrows.map((a) => ({ ...a, state: 'idle' }));
  for (const a of live) {
    for (const ci of a.cells) occ[ci] = a.id;
  }
  const best = findBestFreeArrow(p.W, p.H, occ, live);
  assert.ok(best !== null, 'Solvable board must have at least 1 free arrow');
  assert.equal(findBlocker(p.W, p.H, occ, best), null, 'Hinted arrow must have zero blockers');
});

test('Solitaire: daily determinism, valid 52-card deal & winnable verification', () => {
  const a1 = generateSolitaireGame({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateSolitaireGame({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateSolitaireGame({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.initialState.tableau, a2.initialState.tableau);
  assert.deepEqual(a1.initialState.stock, a2.initialState.stock);
  assert.notDeepEqual(a1.initialState.stock, b.initialState.stock);

  // Verify 52 unique cards
  const seen = new Set();
  for (const col of a1.initialState.tableau) for (const c of col) seen.add(c.id);
  for (const c of a1.initialState.stock) seen.add(c.id);
  assert.equal(seen.size, 52);

  // Verify winnable mode generates solver-verified winnable deals
  const winDeal = generateSolitaireGame({ mode: 'winnable', seedCode: 'WIN77' });
  assert.equal(winDeal.winnableVerified, true);
  assert.equal(isDealWinnableFast(winDeal.initialState), true);

  const hint = findSolitaireHint(winDeal.initialState);
  assert.ok(hint && hint.message);
});

test('Ball Sort: daily determinism, strict solvability across sizes/modes & smart hints', () => {
  const a1 = generateBallSortPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const a2 = generateBallSortPuzzle({ mode: 'daily', dateKey: '2026-12-30' });
  const b = generateBallSortPuzzle({ mode: 'daily', dateKey: '2026-12-31' });

  assert.deepEqual(a1.initialTubes, a2.initialTubes);
  assert.notDeepEqual(a1.initialTubes, b.initialTubes);

  const cases = [
    { mode: 'classic', size: 5, seedCode: 'BS5' },
    { mode: 'classic', size: 7, seedCode: 'BS7' },
    { mode: 'classic', size: 9, seedCode: 'BS9' },
    { mode: 'classic', size: 11, seedCode: 'BS11' },
    { mode: 'mystery', size: 7, seedCode: 'BSM7' },
    { mode: 'tight', size: 5, seedCode: 'BST5' },
    { mode: 'tight', size: 7, seedCode: 'BST7' },
  ];

  for (const cfg of cases) {
    const p = generateBallSortPuzzle(cfg);
    assert.equal(isBallSortSolved(p.initialTubes), false);
    const sol = solveBallSort(p.initialTubes, 6500);
    assert.ok(sol && sol.length > 0, `Ball Sort must be solvable for ${JSON.stringify(cfg)}`);

    // Replay solution moves and confirm board becomes 100% solved!
    const sim = p.initialTubes.map((t) => t.slice());
    for (const mv of sol) {
      sim[mv.to].push(sim[mv.from].pop());
    }
    assert.equal(isBallSortSolved(sim), true);

    const hint = getBallSortHint(p.initialTubes);
    assert.ok(hint.from >= 0 && hint.to >= 0);
  }
});

test('Tetris: seeded 7-bag determinism, SRS rotation, hold, hard drop & line clear', () => {
  const g1 = createTetrisGame({ mode: 'daily', dateKey: '2026-12-30' });
  const g2 = createTetrisGame({ mode: 'daily', dateKey: '2026-12-30' });
  const g3 = createTetrisGame({ mode: 'daily', dateKey: '2026-12-31' });

  assert.equal(g1.active.type, g2.active.type);
  assert.deepEqual(g1.queue.slice(0, 14), g2.queue.slice(0, 14));
  assert.notDeepEqual(g1.queue.slice(0, 14), g3.queue.slice(0, 14));

  // Verify 7-bag contains all 7 distinct pieces across active + first 6 queued
  const firstBag = new Set([g1.active.type, ...g1.queue.slice(0, 6)]);
  assert.equal(firstBag.size, 7);

  // Move, rotate, hold, and hard drop cleanly
  assert.equal(rotatePiece(g1, 1), true);
  assert.equal(movePiece(g1, -1, 0), true);
  assert.equal(holdCurrentPiece(g1), true);
  assert.equal(holdCurrentPiece(g1), false); // can't hold twice in one drop
  const dropRes = hardDropPiece(g1);
  assert.ok(dropRes.dropped >= 10);
  assert.equal(g1.piecesPlaced, 1);

  // Test line clear on a filled bottom row
  for (let c = 0; c < COLS; c++) g1.grid[TOTAL_ROWS - 1][c] = 'I';
  const clearRes = hardDropPiece(g1);
  assert.ok(clearRes.cleared >= 1);
  assert.ok(g1.lines >= 1);

  // Test Cheese mode creates garbage rows with exactly 1 hole each
  const ch = createTetrisGame({ mode: 'cheese', seedCode: 'CHZ1' });
  for (let r = TOTAL_ROWS - 8; r < TOTAL_ROWS; r++) {
    const holes = ch.grid[r].filter((cell) => cell === null).length;
    assert.equal(holes, 1);
  }
});

test('Puzzle Golf: daily determinism, exact-Par BFS solvability & two-stage hints', () => {
  const a1 = generateGolfHole({ mode: 'daily', dateKey: '2026-12-31', holeNumber: 1, par: 3, size: 7 });
  const a2 = generateGolfHole({ mode: 'daily', dateKey: '2026-12-31', holeNumber: 1, par: 3, size: 7 });
  const b = generateGolfHole({ mode: 'daily', dateKey: '2027-01-01', holeNumber: 1, par: 3, size: 7 });

  assert.deepEqual(a1.grid, a2.grid);
  assert.deepEqual(a1.cards, a2.cards);
  assert.notDeepEqual(a1.grid, b.grid);

  const cases = [
    { mode: 'classic', par: 2, size: 6, seedCode: 'GF2' },
    { mode: 'classic', par: 3, size: 7, seedCode: 'GF3' },
    { mode: 'classic', par: 4, size: 7, seedCode: 'GF4' },
    { mode: 'classic', par: 5, size: 8, seedCode: 'GF5' },
    { mode: 'water', variant: 'water', par: 3, size: 7, seedCode: 'GFW3' },
  ];

  for (const cfg of cases) {
    const h = generateGolfHole(cfg);
    const sol = solveGolfHole(h.size, h.grid, h.startIdx, h.cards);
    assert.ok(sol && sol.length === h.par, `Golf hole should solve in exact Par ${h.par}`);

    // Replay optimal solution shots to verify ball sinks cleanly
    let pos = h.startIdx;
    let sunk = false;
    for (const step of sol) {
      const res = simulateShot(h.size, h.grid, pos, h.cards[step.cardIndex], step.dirId);
      assert.equal(res.valid, true);
      pos = res.endIdx;
      sunk = res.sunk;
    }
    assert.equal(sunk, true);

    const hint = getGolfHint(h, h.startIdx, h.cards);
    assert.equal(hint.type, 'shot');
    assert.ok(hint.nudgeMessage && hint.revealMessage);
  }
});

test('Letter Hive: rich offline pangram pool, daily determinism, guess validation & hints', () => {
  const pool = getHivePool();
  assert.ok(pool.length >= 200, `Expected rich Hive pool, got ${pool.length}`);

  const a1 = generateHivePuzzle({ mode: 'daily', dateKey: '2026-12-31' });
  const a2 = generateHivePuzzle({ mode: 'daily', dateKey: '2026-12-31' });
  const b = generateHivePuzzle({ mode: 'daily', dateKey: '2027-01-01' });

  assert.equal(a1.center, a2.center);
  assert.deepEqual(a1.outer, a2.outer);
  assert.notEqual(`${a1.center}${a1.outer.join('')}`, `${b.center}${b.outer.join('')}`);

  assert.ok(a1.pangrams.length >= 1, 'Every hive must include >= 1 pangram');
  assert.ok(a1.validWords.length >= 14, 'Every hive must have >= 14 valid words');

  // Pangram validates with bonus points
  const found = new Set();
  const panRes = validateHiveGuess(a1, found, a1.pangrams[0]);
  assert.equal(panRes.ok, true);
  assert.equal(panRes.pangram, true);
  assert.equal(panRes.points, a1.pangrams[0].length + 7);
  found.add(panRes.word);

  // Duplicate guess rejected
  assert.equal(validateHiveGuess(a1, found, a1.pangrams[0]).ok, false);
  // Short word rejected
  assert.equal(validateHiveGuess(a1, found, 'cat').ok, false);

  const hint = getHiveHint(a1, found);
  assert.ok(hint && hint.nudgeMessage && hint.revealMessage);
});

test('Challenge codes round-trip cleanly', () => {
  const c1 = makeChallengeCode('zip', 'fortress', 7, 'K8M2Q');
  assert.deepEqual(parseChallengeCode(c1), {
    gameId: 'zip',
    mode: 'fortress',
    size: 7,
    seedCode: 'K8M2Q',
  });

  const c2 = makeChallengeCode('queens', 'chess', 8, 'P4V9X');
  assert.deepEqual(parseChallengeCode(c2), {
    gameId: 'queens',
    mode: 'chess',
    size: 8,
    seedCode: 'P4V9X',
  });

  const c3 = makeChallengeCode('tango', 'signs', 6, 'S7N2W');
  assert.deepEqual(parseChallengeCode(c3), {
    gameId: 'tango',
    mode: 'signs',
    size: 6,
    seedCode: 'S7N2W',
  });

  const c4 = makeChallengeCode('bridges', 'triple', 8, 'B9R4M');
  assert.deepEqual(parseChallengeCode(c4), {
    gameId: 'bridges',
    mode: 'triple',
    size: 8,
    seedCode: 'B9R4M',
  });

  const c5 = makeChallengeCode('arrows', 'zen', 18, 'A3R8K');
  assert.deepEqual(parseChallengeCode(c5), {
    gameId: 'arrows',
    mode: 'zen',
    size: 18,
    seedCode: 'A3R8K',
  });

  const c6 = makeChallengeCode('solitaire', 'winnable', 1, 'S4K9P');
  assert.deepEqual(parseChallengeCode(c6), {
    gameId: 'solitaire',
    mode: 'winnable',
    size: 1,
    seedCode: 'S4K9P',
  });

  const c7 = makeChallengeCode('ballsort', 'tight', 7, 'B2T7M');
  assert.deepEqual(parseChallengeCode(c7), {
    gameId: 'ballsort',
    mode: 'tight',
    size: 7,
    seedCode: 'B2T7M',
  });

  const c8 = makeChallengeCode('tetris', 'sprint', 40, 'T9Q3X');
  assert.deepEqual(parseChallengeCode(c8), {
    gameId: 'tetris',
    mode: 'sprint',
    size: 40,
    seedCode: 'T9Q3X',
  });

  const c9 = makeChallengeCode('golf', 'water', 3, 'G5P2N');
  assert.deepEqual(parseChallengeCode(c9), {
    gameId: 'golf',
    mode: 'water',
    size: 3,
    seedCode: 'G5P2N',
  });

  const c10 = makeChallengeCode('hive', 'pangram', 7, 'H7W4K');
  assert.deepEqual(parseChallengeCode(c10), {
    gameId: 'hive',
    mode: 'pangram',
    size: 7,
    seedCode: 'H7W4K',
  });
});

test('Offline PWA Service Worker precaches EVERY runtime file without missing or broken entries', () => {
  const root = path.resolve('.');
  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const match = swText.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
  assert.ok(match, 'PRECACHE_URLS array must exist in sw.js');

  const listed = Array.from(match[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
  const listedSet = new Set(listed);

  // Verify every listed asset exists on disk
  for (const rel of listed) {
    if (rel === './') continue;
    const abs = path.join(root, rel.slice(2));
    assert.ok(fs.existsSync(abs), `sw.js lists non-existent file: ${rel}`);
  }

  // Walk runtime folders and ensure EVERY file is listed in sw.js
  const requiredFiles = ['index.html', 'manifest.webmanifest'];
  const walkDirs = ['styles', 'js', 'icons'];
  function walk(dir) {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(rel);
      else requiredFiles.push(rel);
    }
  }
  walkDirs.forEach(walk);

  for (const rel of requiredFiles) {
    assert.ok(listedSet.has(`./${rel}`), `Missing from sw.js PRECACHE_URLS: ./${rel}`);
  }
});

test('Static integrity: every JS module parses cleanly, ES imports resolve, and HTML/manifest assets exist', async () => {
  const root = path.resolve('.');
  const jsFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const p = path.join(root, dir, entry.name);
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
      else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) jsFiles.push(p);
    }
  }
  walk('js');
  jsFiles.push(path.join(root, 'sw.js'));

  const exportMap = new Map();
  for (const file of jsFiles) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    const src = fs.readFileSync(file, 'utf8');
    const exports = new Set();
    for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) {
      exports.add(m[1]);
    }
    for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
      for (const item of m[1].split(',')) {
        const clean = item.trim().split(/\s+as\s+/).pop().trim();
        if (clean) exports.add(clean);
      }
    }
    exportMap.set(file, exports);
  }

  for (const file of jsFiles) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(file), m[2]);
      assert.ok(fs.existsSync(target), `Broken import in ${file}: ${m[2]}`);
      const named = m[1].match(/\{([\s\S]*?)\}/);
      if (named) {
        const targetExports = exportMap.get(target);
        for (const spec of named[1].split(',')) {
          const orig = spec.trim().split(/\s+as\s+/)[0].trim();
          if (orig) {
            assert.ok(
              targetExports && targetExports.has(orig),
              `Missing export "${orig}" in ${target} (imported by ${file})`
            );
          }
        }
      }
    }
  }

  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(path.resolve(root, m[1])), `Broken index.html ref: ${m[1]}`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.resolve(root, icon.src)), `Broken manifest icon: ${icon.src}`);
  }
});
