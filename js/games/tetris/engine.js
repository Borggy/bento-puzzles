// Modern Guideline Tetris Engine — Seeded 7-Bag, SRS Wall Kicks, Ghost Piece, Hold & 5 Modes

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export const COLS = 10;
export const VISIBLE_ROWS = 20;
export const HIDDEN_ROWS = 2;
export const TOTAL_ROWS = VISIBLE_ROWS + HIDDEN_ROWS;

export const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export const PIECE_COLORS = {
  I: { fill: '#06B6D4', light: '#67E8F9', dark: '#0E7490' },
  O: { fill: '#FACC15', light: '#FEF08A', dark: '#A16207' },
  T: { fill: '#A855F7', light: '#D8B4FE', dark: '#6B21A8' },
  S: { fill: '#22C55E', light: '#86EFAC', dark: '#15803D' },
  Z: { fill: '#EF4444', light: '#FCA5A5', dark: '#B91C1C' },
  J: { fill: '#3B82F6', light: '#93C5FD', dark: '#1D4ED8' },
  L: { fill: '#F97316', light: '#FDBA74', dark: '#C2410C' },
  G: { fill: '#64748B', light: '#94A3B8', dark: '#334155' }, // Garbage block
};

// Base rotation 0 coordinates [row, col] inside bounding box (4x4 for I/O, 3x3 for others)
const BASE_SHAPES = {
  I: [[1, 0], [1, 1], [1, 2], [1, 3]],
  O: [[0, 1], [0, 2], [1, 1], [1, 2]],
  T: [[0, 1], [1, 0], [1, 1], [1, 2]],
  S: [[0, 1], [0, 2], [1, 0], [1, 1]],
  Z: [[0, 0], [0, 1], [1, 1], [1, 2]],
  J: [[0, 0], [1, 0], [1, 1], [1, 2]],
  L: [[0, 2], [1, 0], [1, 1], [1, 2]],
};

function rotateCoordsCW(coords, boxSize) {
  return coords.map(([r, c]) => [c, boxSize - 1 - r]);
}

export const PIECE_ROTATIONS = {};
for (const type of PIECE_TYPES) {
  const box = type === 'I' || type === 'O' ? 4 : 3;
  const rots = [BASE_SHAPES[type]];
  for (let i = 1; i < 4; i++) {
    rots.push(type === 'O' ? BASE_SHAPES.O : rotateCoordsCW(rots[i - 1], box));
  }
  PIECE_ROTATIONS[type] = rots;
}

// SRS Wall Kick offset tables [dx, dy] (where +dy = down in screen coords)
const JLSTZ_KICKS = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

const I_KICKS = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export function getDailyTetrisConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { variant: 'sprint', targetLines: 20, label: '20-Line Sprint', size: 20 };
  if (dow === 3 || dow === 4) return { variant: 'sprint', targetLines: 25, label: '25-Line Sprint', size: 25 };
  if (dow === 5) return { variant: 'cheese', targetLines: 15, garbageRows: 7, label: 'Cheese Dig', size: 15 };
  if (dow === 6) return { variant: 'ultra', durationMs: 120000, label: '2-Min Ultra', size: 2 };
  return { variant: 'sprint', targetLines: 40, label: '40-Line Sunday', size: 40 };
}

export function createTetrisGame({
  mode = 'marathon',
  seedCode = null,
  dateKey = null,
  seedString = null,
} = {}) {
  let variant = mode;
  let targetLines = mode === 'sprint' ? 40 : mode === 'cheese' ? 20 : 0;
  let durationMs = mode === 'ultra' ? 120000 : 0;
  let garbageRows = mode === 'cheese' ? 8 : 0;
  let dailyLabel = null;

  if (mode === 'daily' && dateKey) {
    const cfg = getDailyTetrisConfig(dateKey);
    variant = cfg.variant;
    targetLines = cfg.targetLines || 0;
    durationMs = cfg.durationMs || 0;
    garbageRows = cfg.garbageRows || 0;
    dailyLabel = cfg.label;
  }

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:tetris:daily:${dateKey}`
      : `bento:v1:tetris:${mode}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);
  const grid = Array.from({ length: TOTAL_ROWS }, () => new Array(COLS).fill(null));

  // Optional initial Swiss-cheese garbage rows for Cheese mode
  if (garbageRows > 0) {
    let lastHole = -1;
    for (let r = TOTAL_ROWS - garbageRows; r < TOTAL_ROWS; r++) {
      let hole = rng.int(0, COLS - 1);
      if (hole === lastHole) hole = (hole + rng.int(1, COLS - 1)) % COLS;
      lastHole = hole;
      for (let c = 0; c < COLS; c++) {
        grid[r][c] = c === hole ? null : 'G';
      }
    }
  }

  // Deterministic 7-bag queue
  const queue = [];
  function refillQueue() {
    while (queue.length < 14) {
      queue.push(...rng.shuffle(PIECE_TYPES));
    }
  }
  refillQueue();

  const game = {
    gameId: 'tetris',
    mode,
    variant,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('tetris', mode, targetLines || 10, seedCode) : null,
    dailyLabel,
    targetLines,
    durationMs,
    grid,
    queue,
    refillQueue,
    active: null,
    hold: null,
    holdUsed: false,
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    b2b: false,
    piecesPlaced: 0,
    isOver: false,
    isWon: false,
  };

  spawnNextPiece(game);
  return game;
}

export function getPieceCells(piece) {
  return PIECE_ROTATIONS[piece.type][piece.rot].map(([dr, dc]) => [piece.y + dr, piece.x + dc]);
}

export function canPlacePiece(grid, type, x, y, rot) {
  const coords = PIECE_ROTATIONS[type][rot];
  for (let i = 0; i < coords.length; i++) {
    const r = y + coords[i][0];
    const c = x + coords[i][1];
    if (c < 0 || c >= COLS || r >= TOTAL_ROWS) return false;
    if (r >= 0 && grid[r][c] !== null) return false;
  }
  return true;
}

export function spawnNextPiece(game, overrideType = null) {
  game.refillQueue();
  const type = overrideType || game.queue.shift();
  const x = 3;
  const y = 0; // top hidden rows
  const rot = 0;
  if (!canPlacePiece(game.grid, type, x, y, rot)) {
    game.active = { type, x, y, rot };
    game.isOver = true;
    return false;
  }
  game.active = { type, x, y, rot };
  return true;
}

export function movePiece(game, dx, dy) {
  if (!game.active || game.isOver) return false;
  const { type, x, y, rot } = game.active;
  if (canPlacePiece(game.grid, type, x + dx, y + dy, rot)) {
    game.active.x += dx;
    game.active.y += dy;
    return true;
  }
  return false;
}

export function rotatePiece(game, dir = 1) {
  if (!game.active || game.isOver) return false;
  const { type, x, y, rot } = game.active;
  const nextRot = (rot + dir + 4) % 4;
  const key = `${rot}>${nextRot}`;
  const kicks = type === 'I' ? I_KICKS[key] : type === 'O' ? [[0, 0]] : JLSTZ_KICKS[key];
  for (let i = 0; i < kicks.length; i++) {
    const [kx, ky] = kicks[i];
    if (canPlacePiece(game.grid, type, x + kx, y + ky, nextRot)) {
      game.active.x += kx;
      game.active.y += ky;
      game.active.rot = nextRot;
      return true;
    }
  }
  return false;
}

export function getGhostY(game) {
  if (!game.active) return 0;
  const { type, x, rot } = game.active;
  let gy = game.active.y;
  while (canPlacePiece(game.grid, type, x, gy + 1, rot)) {
    gy++;
  }
  return gy;
}

export function holdCurrentPiece(game) {
  if (!game.active || game.isOver || game.holdUsed) return false;
  const curType = game.active.type;
  const prevHold = game.hold;
  game.hold = curType;
  game.holdUsed = true;
  spawnNextPiece(game, prevHold);
  return true;
}

export function hardDropPiece(game) {
  if (!game.active || game.isOver) return { dropped: 0, cleared: 0, clearedRows: [] };
  const gy = getGhostY(game);
  const dropped = gy - game.active.y;
  game.active.y = gy;
  game.score += dropped * 2;
  const res = lockActivePiece(game);
  return { dropped, ...res };
}

export function lockActivePiece(game) {
  if (!game.active || game.isOver) return { cleared: 0, clearedRows: [] };
  const cells = getPieceCells(game.active);
  for (const [r, c] of cells) {
    if (r >= 0 && r < TOTAL_ROWS && c >= 0 && c < COLS) {
      game.grid[r][c] = game.active.type;
    }
  }

  game.piecesPlaced++;
  game.holdUsed = false;

  // Detect full rows
  const clearedRows = [];
  for (let r = 0; r < TOTAL_ROWS; r++) {
    if (game.grid[r].every((cell) => cell !== null)) {
      clearedRows.push(r);
    }
  }

  const cleared = clearedRows.length;
  if (cleared > 0) {
    for (let i = clearedRows.length - 1; i >= 0; i--) {
      game.grid.splice(clearedRows[i], 1);
    }
    while (game.grid.length < TOTAL_ROWS) {
      game.grid.unshift(new Array(COLS).fill(null));
    }

    game.combo++;
    const basePts = [0, 100, 300, 500, 800][cleared] || 800;
    const isTetris = cleared === 4;
    let gained = basePts * game.level;
    if (isTetris && game.b2b) gained = Math.round(gained * 1.5);
    if (game.combo > 0) gained += 50 * game.combo * game.level;
    game.b2b = isTetris;
    game.score += gained;
    game.lines += cleared;
    game.level = Math.min(20, 1 + Math.floor(game.lines / 10));
  } else {
    game.combo = -1;
  }

  // Check Sprint / Cheese target completion
  if (game.targetLines > 0 && game.lines >= game.targetLines) {
    game.isWon = true;
    game.isOver = true;
    return { cleared, clearedRows };
  }

  spawnNextPiece(game);
  return { cleared, clearedRows };
}

export function getGravityMs(level) {
  // Smooth authentic speed ramp (Lv1: 800ms -> Lv10: 140ms -> Lv15+: 70ms)
  return Math.max(65, Math.round(800 * Math.pow(0.84, level - 1)));
}

export function buildTetrisEmojiGrid(game) {
  const map = { I: '🩵', O: '🟨', T: '🟪', S: '🟩', Z: '🟥', J: '🟦', L: '🟧', G: '⬜' };
  const rows = [];
  for (let r = TOTAL_ROWS - 5; r < TOTAL_ROWS; r++) {
    let line = '';
    for (let c = 0; c < COLS; c += 2) {
      const cell = game.grid[r][c] || game.grid[r][c + 1];
      line += cell ? map[cell] : '⬛';
    }
    rows.push(line);
  }
  return rows.join('\n');
}
