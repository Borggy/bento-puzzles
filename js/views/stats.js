// Scores, Personal Records, Streaks & Achievements View

import { loadState, getDailyStreak, ACHIEVEMENTS } from '../core/storage.js';
import { formatTime, escapeHtml } from '../core/ui.js';

function formatRecordLabel(key) {
  if (key.startsWith('chess_')) return `Chess ${key.slice(6)}×${key.slice(6)}`;
  if (key.startsWith('fort_')) return `Fortress ${key.slice(5)}×${key.slice(5)}`;
  return `${key}×${key} Grid`;
}

export function renderStatsView(container) {
  const st = loadState();
  const streak = getDailyStreak();
  const zip = st.stats.zip;
  const queens = st.stats.queens;
  const totalSolved = zip.solved + queens.solved;
  const totalFlawless = zip.flawless + queens.flawless;
  const flawlessPct = totalSolved > 0 ? Math.round((totalFlawless / totalSolved) * 100) : 0;
  const unlockedCount = Object.keys(st.achievements || {}).length;

  const renderRecords = (gameStats) => {
    const entries = Object.entries(gameStats.bestBySize || {}).sort((a, b) => a[0].localeCompare(b[0]));
    if (entries.length === 0 && !gameStats.blitzBestScore) {
      return `<div style="font-size: 13px; color: var(--text-muted); padding: 6px 2px;">Solve puzzles to start recording personal best times!</div>`;
    }
    return `
      <div class="records-list">
        ${
          gameStats.blitzBestScore > 0
            ? `<div class="record-row">
                 <span>🔥 Blitz Rush Best</span>
                 <span class="record-val">${gameStats.blitzBestScore} pts (${gameStats.blitzBestSolved} solved)</span>
               </div>`
            : ''
        }
        ${entries
          .map(
            ([k, ms]) => `
              <div class="record-row">
                <span>${escapeHtml(formatRecordLabel(k))}</span>
                <span class="record-val">${formatTime(ms)}</span>
              </div>`
          )
          .join('')}
      </div>
    `;
  };

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Scores &amp; Trophies</h1>
        <div class="brand-sub">Saved locally on your device</div>
      </div>
      <span class="pill-badge accent">${unlockedCount} / ${ACHIEVEMENTS.length} 🏆</span>
    </div>

    <div class="stat-grid">
      <div class="stat-tile">
        <div class="stat-value">${totalSolved}</div>
        <div class="stat-label">Puzzles Solved</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">🔥 ${streak.current}</div>
        <div class="stat-label">Daily Streak (Best ${streak.best})</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">🌟 ${streak.dailyDoubles}</div>
        <div class="stat-label">Daily Doubles</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">${flawlessPct}%</div>
        <div class="stat-label">Flawless (0 Hints)</div>
      </div>
    </div>

    <div class="section-label">
      <span>⚡ Zip Records</span>
      <span>${zip.solved} solved${zip.solved > 0 ? ` • Avg ${formatTime(zip.totalTimeMs / zip.solved)}` : ''}</span>
    </div>
    <div class="card">
      ${renderRecords(zip)}
    </div>

    <div class="section-label">
      <span>👑 Queens Records</span>
      <span>${queens.solved} solved${queens.solved > 0 ? ` • Avg ${formatTime(queens.totalTimeMs / queens.solved)}` : ''}</span>
    </div>
    <div class="card">
      ${renderRecords(queens)}
    </div>

    <div class="section-label">
      <span>Achievements</span>
      <span>${unlockedCount} / ${ACHIEVEMENTS.length}</span>
    </div>

    <div class="achievements-grid">
      ${ACHIEVEMENTS.map((a) => {
        const isUnlocked = Boolean(st.achievements?.[a.id]);
        return `
          <div class="badge-card ${isUnlocked ? 'unlocked' : ''}">
            <div class="badge-emoji">${a.emoji}</div>
            <div class="badge-name">${escapeHtml(a.name)}</div>
            <div class="badge-desc">${escapeHtml(a.desc)}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
