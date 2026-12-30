// Shareable Spoiler-Free Emoji Cards & Challenge Seed Links

import { getDailyPuzzleNumber } from './prng.js';
import { formatTime, showToast } from './ui.js';

export function buildShareLink({ gameId, mode, size, seedCode, dateKey }) {
  try {
    const base = `${window.location.origin}${window.location.pathname}`;
    if (mode === 'daily' && dateKey) {
      return `${base}#play=${gameId}:daily:${dateKey}`;
    }
    if (seedCode) {
      return `${base}#play=${gameId}:${mode}:${size}:${seedCode}`;
    }
    return base;
  } catch {
    return '';
  }
}

export function buildResultText({
  gameName,
  gameId,
  mode,
  modeLabel,
  size,
  timeMs,
  hints = 0,
  dateKey = null,
  seedCode = null,
  challengeCode = null,
  emojiGrid = '',
}) {
  const title =
    mode === 'daily' && dateKey
      ? `🧩 Bento • Daily ${gameName} #${getDailyPuzzleNumber(dateKey)} (${dateKey})`
      : `🧩 Bento • ${gameName} (${modeLabel})`;

  const flawless = hints === 0 ? 'Flawless ✨' : `${hints} hint${hints === 1 ? '' : 's'}`;
  const statsLine = `⏱️ ${formatTime(timeMs)} • ${size}×${size} • ${flawless}`;
  const codeLine = challengeCode ? `Code: ${challengeCode}` : '';
  const url = buildShareLink({ gameId, mode, size, seedCode, dateKey });

  return [title, statsLine, emojiGrid, codeLine, url].filter(Boolean).join('\n');
}

export async function shareResult(text) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ text });
      return true;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return false;
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast('Result copied to clipboard!');
      return true;
    }
  } catch {
    // Fallback below
  }

  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Result copied to clipboard!');
  } catch {
    showToast('Could not copy automatically.');
  }
  ta.remove();
  return true;
}
