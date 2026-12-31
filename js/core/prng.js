// Deterministic Seeded PRNG (FNV-1a + Mulberry32) & Daily Date Utilities

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function hashSeed(input) {
  const str = String(input);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Extra avalanche mix
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function createRng(seed) {
  let state = typeof seed === 'number' ? (seed >>> 0) : hashSeed(seed);
  if (state === 0) state = 0x6d2b79f5;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min, maxInclusive) {
    return min + Math.floor(next() * (maxInclusive - min + 1));
  }

  function pick(arr) {
    return arr[Math.floor(next() * arr.length)];
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  return { next, int, pick, shuffle };
}

export function randomSeedCode(len = 5) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export function getTodayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDatePretty(dateKey) {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getDayOfWeek(dateKey) {
  return parseDateKey(dateKey).getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
}

export function prevDateKey(dateKey) {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() - 1);
  return formatDateKey(dt);
}

export function getDailyPuzzleNumber(dateKey) {
  // Epoch: 2026-01-01 = #1
  const epoch = Date.UTC(2026, 0, 1);
  const [y, m, d] = dateKey.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  return Math.max(1, Math.floor((target - epoch) / 86400000) + 1);
}

export function makeChallengeCode(gameId, mode, size, seedCode) {
  const prefixMap = {
    zip: 'ZIP',
    queens: 'QNS',
    tango: 'TAN',
    bridges: 'BRG',
    arrows: 'ARR',
    solitaire: 'SOL',
    ballsort: 'BSR',
    tetris: 'TET',
    golf: 'GLF',
    hive: 'HVE',
  };
  const prefix = prefixMap[gameId] || gameId.slice(0, 3).toUpperCase();
  const modeShort = (mode || 'classic').slice(0, 3).toUpperCase();
  return `${prefix}-${modeShort}-${size}-${seedCode}`;
}

export function parseChallengeCode(raw) {
  const cleaned = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const parts = cleaned.split('-');
  if (parts.length !== 4) return null;
  const [prefix, modeShort, sizeStr, seedCode] = parts;
  const prefixToGame = {
    ZIP: 'zip',
    QNS: 'queens',
    TAN: 'tango',
    BRG: 'bridges',
    ARR: 'arrows',
    SOL: 'solitaire',
    BSR: 'ballsort',
    TET: 'tetris',
    GLF: 'golf',
    HVE: 'hive',
  };
  const gameId = prefixToGame[prefix] || null;
  if (!gameId) return null;
  const size = parseInt(sizeStr, 10);
  if (!Number.isFinite(size) || size < 1 || size > 40) return null;
  if (!seedCode || seedCode.length < 3) return null;

  const modeMap = {
    zip: { CLA: 'classic', FOR: 'fortress', VEI: 'veiled' },
    queens: { CLA: 'classic', CHE: 'chess', REL: 'relic' },
    tango: { CLA: 'classic', SIG: 'signs', NOS: 'nosigns' },
    bridges: { CLA: 'classic', TRI: 'triple', MYS: 'mystery' },
    arrows: { CAM: 'campaign', ZEN: 'zen', CUS: 'custom' },
    solitaire: { WIN: 'winnable', CLA: 'classic', VEG: 'vegas' },
    ballsort: { CLA: 'classic', MYS: 'mystery', TIG: 'tight' },
    tetris: { MAR: 'marathon', SPR: 'sprint', ULT: 'ultra', CHE: 'cheese' },
    golf: { CLA: 'classic', TOU: 'tour', WAT: 'water' },
    hive: { CLA: 'classic', PAN: 'pangram', TAR: 'target12' },
  };
  const mode = modeMap[gameId]?.[modeShort] || 'classic';
  return { gameId, mode, size, seedCode };
}
