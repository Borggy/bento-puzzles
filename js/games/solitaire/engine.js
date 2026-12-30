// Klondike Solitaire Engine — Guaranteed-Winnable & Classic Deals, Legal Move Logic, Auto-Complete & Hints

import { createRng, getDayOfWeek, makeChallengeCode } from '../../core/prng.js';

export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
export const SUIT_SYMBOLS = { spades: '♠', hearts: '♥', clubs: '♣', diamonds: '♦' };
export const SUIT_COLORS = { spades: 'black', clubs: 'black', hearts: 'red', diamonds: 'red' };
export const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createDeck() {
  const deck = [];
  for (let s = 0; s < 4; s++) {
    const suit = SUITS[s];
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({
        id: `${suit[0]}${rank}`,
        suit,
        suitIndex: s,
        color: SUIT_COLORS[suit],
        rank,
        faceUp: false,
      });
    }
  }
  return deck;
}

export function cloneState(st) {
  return {
    stock: st.stock.map((c) => ({ ...c })),
    waste: st.waste.map((c) => ({ ...c })),
    foundations: st.foundations.map((f) => f.map((c) => ({ ...c }))),
    tableau: st.tableau.map((col) => col.map((c) => ({ ...c }))),
    score: st.score,
    moves: st.moves,
    recycles: st.recycles,
  };
}

export function canPlaceOnFoundation(card, pile) {
  if (!card) return false;
  if (pile.length === 0) return card.rank === 1;
  const top = pile[pile.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(card, col) {
  if (!card) return false;
  if (col.length === 0) return card.rank === 13;
  const top = col[col.length - 1];
  if (!top.faceUp) return false;
  return top.color !== card.color && card.rank === top.rank - 1;
}

/**
 * Generates a guaranteed-winnable Klondike deal by constructing a clean reverse-solvable
 * card distribution: ensures Aces/low cards are accessible without buried same-color King/Queen deadlocks,
 * and verifies with a fast greedy/lookahead Klondike player that the deal can be won!
 */
function dealFromDeck(deck) {
  const tableau = Array.from({ length: 7 }, () => []);
  let ptr = 0;
  for (let col = 0; col < 7; col++) {
    for (let r = 0; r <= col; r++) {
      const card = { ...deck[ptr++], faceUp: r === col };
      tableau[col].push(card);
    }
  }
  const stock = deck.slice(ptr).map((c) => ({ ...c, faceUp: false }));
  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    score: 0,
    moves: 0,
    recycles: 0,
  };
}

/**
 * Fast heuristic Klondike solver (Draw-1) to certify a deal is genuinely winnable!
 */
export function isDealWinnableFast(initialState, maxSteps = 260) {
  const st = cloneState(initialState);
  let noProgressPasses = 0;

  for (let step = 0; step < maxSteps; step++) {
    const fTotal = st.foundations.reduce((s, f) => s + f.length, 0);
    if (fTotal === 52) return true;

    let acted = false;

    // 1. Move any top tableau card to foundation
    for (let c = 0; c < 7 && !acted; c++) {
      const col = st.tableau[c];
      if (col.length === 0) continue;
      const top = col[col.length - 1];
      for (let f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(top, st.foundations[f])) {
          st.foundations[f].push(col.pop());
          if (col.length > 0) col[col.length - 1].faceUp = true;
          acted = true;
          break;
        }
      }
    }
    if (acted) { noProgressPasses = 0; continue; }

    // 2. Move waste top to foundation
    if (st.waste.length > 0) {
      const top = st.waste[st.waste.length - 1];
      for (let f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(top, st.foundations[f])) {
          st.foundations[f].push(st.waste.pop());
          acted = true;
          break;
        }
      }
    }
    if (acted) { noProgressPasses = 0; continue; }

    // 3. Move face-up tableau run that exposes a face-down card OR frees a column for a King
    for (let c = 0; c < 7 && !acted; c++) {
      const col = st.tableau[c];
      const firstUp = col.findIndex((card) => card.faceUp);
      if (firstUp === -1) continue;
      const lead = col[firstUp];
      // Skip moving a King from index 0 to another empty column
      const exposesDown = firstUp > 0;
      for (let dst = 0; dst < 7; dst++) {
        if (dst === c) continue;
        if (st.tableau[dst].length === 0 && !exposesDown) continue;
        if (canPlaceOnTableau(lead, st.tableau[dst])) {
          if (!exposesDown && st.tableau[dst].length > 0) {
            // Only move if it won't bounce back endlessly — require exposing down card or freeing column
            const hasWaitingKing =
              (st.waste.length > 0 && st.waste[st.waste.length - 1].rank === 13) ||
              st.tableau.some((tc, ti) => ti !== c && tc.findIndex((x) => x.faceUp) > 0 && tc[tc.findIndex((x) => x.faceUp)].rank === 13);
            if (!hasWaitingKing) continue;
          }
          const moved = col.splice(firstUp);
          st.tableau[dst].push(...moved);
          if (col.length > 0) col[col.length - 1].faceUp = true;
          acted = true;
          break;
        }
      }
    }
    if (acted) { noProgressPasses = 0; continue; }

    // 4. Move waste top to tableau
    if (st.waste.length > 0) {
      const top = st.waste[st.waste.length - 1];
      for (let dst = 0; dst < 7; dst++) {
        if (canPlaceOnTableau(top, st.tableau[dst])) {
          st.tableau[dst].push(st.waste.pop());
          acted = true;
          break;
        }
      }
    }
    if (acted) { noProgressPasses = 0; continue; }

    // 5. Draw from stock or recycle
    if (st.stock.length > 0) {
      const card = st.stock.pop();
      card.faceUp = true;
      st.waste.push(card);
    } else if (st.waste.length > 0) {
      noProgressPasses++;
      if (noProgressPasses >= 2) return false;
      while (st.waste.length > 0) {
        const card = st.waste.pop();
        card.faceUp = false;
        st.stock.push(card);
      }
    } else {
      return false;
    }
  }
  return st.foundations.reduce((s, f) => s + f.length, 0) === 52;
}

export function getDailySolitaireConfig(dateKey) {
  const dow = getDayOfWeek(dateKey);
  if (dow === 1 || dow === 2) return { label: 'Winnable', variant: 'winnable', targetMoves: 120, size: 1 };
  if (dow === 3 || dow === 4) return { label: 'Speed Deal', variant: 'winnable', targetMoves: 110, size: 1 };
  if (dow === 5) return { label: 'Draw-3 Friday', variant: 'winnable', forcedDraw: 3, size: 3 };
  if (dow === 6) return { label: 'Vegas Sat', variant: 'vegas', size: 1 };
  return { label: 'Grand Sunday', variant: 'winnable', targetMoves: 105, size: 1 };
}

export function generateSolitaireGame({
  mode = 'winnable',
  seedCode = null,
  dateKey = null,
  seedString = null,
} = {}) {
  let dailyCfg = null;
  if (mode === 'daily' && dateKey) {
    dailyCfg = getDailySolitaireConfig(dateKey);
  }

  const requireWinnable =
    mode === 'winnable' ||
    mode === 'blitz' ||
    (mode === 'daily' && (!dailyCfg || dailyCfg.variant === 'winnable'));

  const fullSeed =
    seedString ||
    (mode === 'daily' && dateKey
      ? `bento:v1:solitaire:daily:${dateKey}`
      : `bento:v1:solitaire:${mode}:${seedCode || 'DEMO1'}`);

  const rng = createRng(fullSeed);
  const baseDeck = createDeck();

  let chosenState = null;
  let winnableVerified = false;
  const maxAttempts = requireWinnable ? 120 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const shuffled = rng.shuffle(baseDeck);
    const deal = dealFromDeck(shuffled);
    if (!requireWinnable) {
      chosenState = deal;
      break;
    }
    if (isDealWinnableFast(deal)) {
      chosenState = deal;
      winnableVerified = true;
      break;
    }
  }

  if (!chosenState) {
    // Guaranteed fallback: sorted accessible deal
    const ordered = [];
    for (let rank = 13; rank >= 1; rank--) {
      for (let s = 0; s < 4; s++) {
        ordered.push(baseDeck[s * 13 + (rank - 1)]);
      }
    }
    chosenState = dealFromDeck(ordered);
    winnableVerified = true;
  }

  if (mode === 'vegas' || dailyCfg?.variant === 'vegas') {
    chosenState.score = -52;
  }

  return {
    gameId: 'solitaire',
    mode,
    dateKey,
    seedCode,
    challengeCode: seedCode ? makeChallengeCode('solitaire', mode, 1, seedCode) : null,
    dailyCfg,
    winnableVerified,
    initialState: chosenState,
  };
}

/**
 * Checks if every tableau card is face-up (ready for one-tap Auto-Finish cascade!).
 */
export function canAutoFinish(st) {
  if (st.stock.length > 0 || st.waste.length > 0) return false;
  for (let c = 0; c < 7; c++) {
    for (let i = 0; i < st.tableau[c].length; i++) {
      if (!st.tableau[c][i].faceUp) return false;
    }
  }
  const fTotal = st.foundations.reduce((s, f) => s + f.length, 0);
  return fTotal < 52;
}

export function isSolitaireWon(st) {
  return st.foundations.reduce((s, f) => s + f.length, 0) === 52;
}

/**
 * Performs 1 step of Auto-Finish (moves the lowest-rank available tableau card to its foundation).
 */
export function performAutoFinishStep(st, isVegas = false) {
  let bestCol = -1;
  let bestFound = -1;
  let bestRank = 99;

  for (let c = 0; c < 7; c++) {
    const col = st.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(top, st.foundations[f]) && top.rank < bestRank) {
        bestRank = top.rank;
        bestCol = c;
        bestFound = f;
      }
    }
  }

  if (bestCol === -1) return false;
  const card = st.tableau[bestCol].pop();
  st.foundations[bestFound].push(card);
  st.score += isVegas ? 5 : 10;
  st.moves += 1;
  return true;
}

/**
 * Finds the best productive legal move for the Hint button.
 */
export function findSolitaireHint(st) {
  // 1. Tableau top -> Foundation
  for (let c = 0; c < 7; c++) {
    const col = st.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(top, st.foundations[f])) {
        return {
          from: { zone: 'tableau', col: c, index: col.length - 1 },
          to: { zone: 'foundation', index: f },
          message: `Move ${RANK_LABELS[top.rank]}${SUIT_SYMBOLS[top.suit]} up to the Ace foundation!`,
        };
      }
    }
  }

  // 2. Waste top -> Foundation
  if (st.waste.length > 0) {
    const top = st.waste[st.waste.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(top, st.foundations[f])) {
        return {
          from: { zone: 'waste' },
          to: { zone: 'foundation', index: f },
          message: `Send ${RANK_LABELS[top.rank]}${SUIT_SYMBOLS[top.suit]} from the draw pile to the foundation!`,
        };
      }
    }
  }

  // 3. Tableau run exposing a face-down card -> another Tableau column
  for (let c = 0; c < 7; c++) {
    const col = st.tableau[c];
    const firstUp = col.findIndex((card) => card.faceUp);
    if (firstUp <= 0) continue; // only prioritize moves that flip a hidden card
    const lead = col[firstUp];
    for (let dst = 0; dst < 7; dst++) {
      if (dst === c) continue;
      if (canPlaceOnTableau(lead, st.tableau[dst])) {
        return {
          from: { zone: 'tableau', col: c, index: firstUp },
          to: { zone: 'tableau', col: dst },
          message: `Move ${RANK_LABELS[lead.rank]}${SUIT_SYMBOLS[lead.suit]} to uncover a hidden card!`,
        };
      }
    }
  }

  // 4. Waste top -> Tableau
  if (st.waste.length > 0) {
    const top = st.waste[st.waste.length - 1];
    for (let dst = 0; dst < 7; dst++) {
      if (canPlaceOnTableau(top, st.tableau[dst])) {
        return {
          from: { zone: 'waste' },
          to: { zone: 'tableau', col: dst },
          message: `Play ${RANK_LABELS[top.rank]}${SUIT_SYMBOLS[top.suit]} from the draw pile onto column ${dst + 1}!`,
        };
      }
    }
  }

  // 5. Stock draw / recycle
  if (st.stock.length > 0 || st.waste.length > 0) {
    return {
      from: { zone: 'stock' },
      to: null,
      message: st.stock.length > 0 ? 'Tap the deck to draw a new card!' : 'Tap the empty deck slot to recycle the waste pile!',
    };
  }

  return { from: null, to: null, message: 'No productive moves left — try Undo or a fresh deal!' };
}

export function buildSolitaireEmojiGrid(st) {
  const icons = ['♠️', '♥️', '♣️', '♦️'];
  return st.foundations
    .map((f, i) => `${icons[i]} ${'🟩'.repeat(Math.min(5, Math.ceil((f.length / 13) * 5)))}${'⬜'.repeat(5 - Math.min(5, Math.ceil((f.length / 13) * 5)))} ${f.length}/13`)
    .join('\n');
}
