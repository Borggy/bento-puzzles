// Letter Hive (Spelling Bee Style) Engine — Pangram-Guaranteed Offline Generator, Rank Scoring & Two-Stage Hints

import { createRng, makeChallengeCode } from '../../core/prng.js';
import { getWordList } from '../../core/words.js';

export const HIVE_RANKS = [
  { name: 'Beginner', pct: 0 },
  { name: 'Good Start', pct: 0.05 },
  { name: 'Moving Up', pct: 0.12 },
  { name: 'Good', pct: 0.20 },
  { name: 'Solid', pct: 0.30 },
  { name: 'Nice', pct: 0.40 },
  { name: 'Great', pct: 0.52 },
  { name: 'Amazing', pct: 0.65 },
  { name: 'Genius', pct: 0.75 },
  { name: 'Queen Bee', pct: 1.0 },
];

let cachedHivePool = null;

function letterMask(word) {
  let m = 0;
  for (let i = 0; i < word.length; i++) {
    m |= 1 << (word.charCodeAt(i) - 97);
  }
  return m;
}

function popcount(x) {
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
}

function maskToLetters(mask) {
  const out = [];
  for (let i = 0; i < 26; i++) {
    if (mask & (1 << i)) out.push(String.fromCharCode(97 + i));
  }
  return out;
}

/**
 * Indexes all rich 7-letter pangram sets from our offline dictionary so every generated
 * Hive has >= 1 guaranteed Pangram and a rich set of discoverable everyday words!
 */
export function getHivePool() {
  if (cachedHivePool) return cachedHivePool;

  const words = getWordList();
  const masked = words.map((w) => ({ w, m: letterMask(w) }));
  const pangramMasks = new Map(); // mask -> array of pangram words

  for (const item of masked) {
    if (popcount(item.m) === 7) {
      let arr = pangramMasks.get(item.m);
      if (!arr) {
        arr = [];
        pangramMasks.set(item.m, arr);
      }
      arr.push(item.w);
    }
  }

  const pool = [];
  for (const [mask, pangrams] of pangramMasks.entries()) {
    const letters = maskToLetters(mask);
    // Find all words formed exclusively from these 7 letters
    const subsetWords = [];
    for (let i = 0; i < masked.length; i++) {
      if ((masked[i].m & ~mask) === 0) subsetWords.push(masked[i].w);
    }
    if (subsetWords.length < 18) continue;

    // Pick center letters that yield >= 14 valid words
    for (const center of letters) {
      const valid = subsetWords.filter((w) => w.includes(center));
      if (valid.length >= 14 && valid.length <= 85) {
        pool.push({
          mask,
          letters,
          center,
          outer: letters.filter((l) => l !== center),
          validWords: valid,
          pangrams,
        });
      }
    }
  }

  // Deterministic order across devices regardless of Map iteration quirks
  pool.sort((a, b) => a.mask - b.mask || a.center.localeCompare(b.center));
  cachedHivePool = pool;
  return pool;
}

export function scoreHiveWord(word, hiveMask) {
  if (word.length === 4) return 1;
  const isPan = letterMask(word) === hiveMask;
  return word.length + (isPan ? 7 : 0);
}

export function isPangramWord(word, hiveMask) {
  return letterMask(word) === hiveMask;
}

export function getHiveRank(score, maxScore) {
  const pct = maxScore > 0 ? score / maxScore : 0;
  let current = HIVE_RANKS[0];
  let next = HIVE_RANKS[1];
  for (let i = 0; i < HIVE_RANKS.length; i++) {
    if (pct >= HIVE_RANKS[i].pct) {
      current = HIVE_RANKS[i];
      next = HIVE_RANKS[i + 1] || null;
    }
  }
  return {
    name: current.name,
    pct,
    nextName: next ? next.name : null,
    pointsToNext: next ? Math.max(0, Math.ceil(next.pct * maxScore) - score) : 0,
  };
}

export function getDailyHiveConfig(dateKey) {
  return { label: 'Daily Honey', size: 7 };
}

export function generateHivePuzzle({
  mode = 'daily',
  seedCode = null,
  dateKey = null,
  seedString = null,
} = {}) {
  const pool = getHivePool();
  if (pool.length === 0) {
    throw new Error('Offline dictionary produced no valid Letter Hive boards.');
  }

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:hive:daily:${dateKey}`
      : `bento:v1:hive:${mode}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);

  // Prefer higher-word-count hives for Daily & Blitz
  const richPool = pool.filter((h) => h.validWords.length >= 20);
  const source = richPool.length > 0 ? richPool : pool;
  const picked = source[rng.int(0, source.length - 1)];

  const outer = rng.shuffle(picked.outer);
  const validSet = new Set(picked.validWords);
  const maxScore = picked.validWords.reduce((sum, w) => sum + scoreHiveWord(w, picked.mask), 0);

  return {
    gameId: 'hive',
    mode,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('hive', mode, 7, seedCode) : null,
    size: 7,
    center: picked.center,
    outer,
    letters: [picked.center, ...outer],
    mask: picked.mask,
    validWords: picked.validWords.slice().sort(),
    validSet,
    pangrams: picked.pangrams.slice().sort(),
    maxScore,
    // Daily / Goal completion threshold: Nice rank (35%) or 10 words (or 1 pangram in Pangram Hunt!)
    dailyGoalScore: Math.max(12, Math.round(maxScore * 0.35)),
  };
}

export function validateHiveGuess(puzzle, foundSet, rawGuess) {
  const word = String(rawGuess || '').trim().toLowerCase();
  if (word.length < 4) return { ok: false, reason: 'Too short (4+ letters)' };
  if (!word.includes(puzzle.center)) {
    return { ok: false, reason: `Must include center letter "${puzzle.center.toUpperCase()}"` };
  }
  if ((letterMask(word) & ~puzzle.mask) !== 0) {
    return { ok: false, reason: 'Uses letters outside the hive' };
  }
  if (foundSet.has(word)) return { ok: false, reason: 'Already found!' };
  if (!puzzle.validSet.has(word)) return { ok: false, reason: 'Not in word list' };

  const points = scoreHiveWord(word, puzzle.mask);
  const pangram = isPangramWord(word, puzzle.mask);
  return { ok: true, word, points, pangram };
}

/**
 * Two-stage non-spoiling Word Hint!
 * Stage 1: reveals starting 2 letters + length + whether it's a Pangram (e.g. "PA _ _ _ _ _ (7 letters • PANGRAM!)")
 * Stage 2: reveals the 3rd letter too!
 */
export function getHiveHint(puzzle, foundSet, preferPangram = false) {
  const unfound = puzzle.validWords.filter((w) => !foundSet.has(w));
  if (unfound.length === 0) return null;

  let target = null;
  if (preferPangram) {
    target = puzzle.pangrams.find((w) => !foundSet.has(w)) || null;
  }
  if (!target) {
    // Prefer a reachable 5–7 letter word (or an unfound pangram)
    const sorted = unfound.slice().sort((a, b) => a.length - b.length);
    target = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length / 3))];
  }

  const isPan = isPangramWord(target, puzzle.mask);
  const mask1 = target.slice(0, 2).toUpperCase() + ' ' + '_ '.repeat(target.length - 2).trim();
  const mask2 = target.slice(0, 3).toUpperCase() + ' ' + '_ '.repeat(Math.max(0, target.length - 3)).trim();

  return {
    word: target,
    isPan,
    nudgeMessage: `Starts with ${mask1} (${target.length} letters${isPan ? ' • ★ PANGRAM!' : ''})`,
    revealMessage: `Clue: ${mask2} (${target.length} letters${isPan ? ' • ★ PANGRAM!' : ''})`,
    message: `Starts with ${mask1}`,
  };
}

export function buildHiveEmojiCard(puzzle, foundList, score) {
  const rank = getHiveRank(score, puzzle.maxScore);
  const pans = foundList.filter((w) => isPangramWord(w, puzzle.mask)).length;
  return `🐝 ${rank.name} • ${score} pts • ${foundList.length}/${puzzle.validWords.length} words${pans > 0 ? ` • ✨ ${pans} Pangram!` : ''}`;
}
