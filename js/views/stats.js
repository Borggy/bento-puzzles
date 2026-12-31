// Scores, Personal Records, Streaks & Achievements View

import { loadState, getDailyStreak, ACHIEVEMENTS } from '../core/storage.js';
import { formatTime, escapeHtml } from '../core/ui.js';

function formatRecordLabel(key) {
  if (key.startsWith('chess_')) return `Chess ${key.slice(6)}×${key.slice(6)}`;
  if (key.startsWith('fort_')) return `Fortress ${key.slice(5)}×${key.slice(5)}`;
  if (key.startsWith('signs_')) return `Signs Only ${key.slice(6)}×${key.slice(6)}`;
  if (key.startsWith('nosigns_')) return `No Signs ${key.slice(8)}×${key.slice(8)}`;
  if (key.startsWith('triple_')) return `Triple Span ${key.slice(7)}×${key.slice(7)}`;
  if (key.startsWith('mystery_')) return `Mystery ${key.slice(8)}×${key.slice(8)}`;
  if (key.startsWith('camp_')) return `Campaign (${key.slice(5)}w)`;
  if (key.startsWith('win_')) return `Winnable Draw-${key.slice(4)}`;
  if (key.startsWith('vegas_')) return `Vegas Draw-${key.slice(6)}`;
  if (key.startsWith('tight_')) return `Tight ${key.slice(6)} Colors`;
  if (key.startsWith('sprint_')) return `Sprint ${key.slice(7)}L`;
  if (key.startsWith('cheese_')) return `Cheese ${key.slice(7)}L`;
  return `${key}×${key} Grid`;
}

export function renderStatsView(container) {
  const st = loadState();
  const streak = getDailyStreak();
  const gameList = [
    { id: 'zip', label: '⚡ Zip Records', stats: st.stats.zip },
    { id: 'queens', label: '👑 Queens Records', stats: st.stats.queens },
    { id: 'tango', label: '☀️ Tango Records', stats: st.stats.tango },
    { id: 'bridges', label: '🌉 Bridges Records', stats: st.stats.bridges },
    { id: 'arrows', label: '🏹 Arrows Records', stats: st.stats.arrows },
    { id: 'solitaire', label: '🃏 Solitaire Records', stats: st.stats.solitaire },
    { id: 'ballsort', label: '🧪 Ball Sort Records', stats: st.stats.ballsort },
    { id: 'tetris', label: '🧱 Tetris Records', stats: st.stats.tetris },
    { id: 'golf', label: '⛳ Puzzle Golf Records', stats: st.stats.golf },
    { id: 'hive', label: '🐝 Letter Hive Records', stats: st.stats.hive },
  ];
  const totalSolved = gameList.reduce((acc, g) => acc + (g.stats?.solved || 0), 0);
  const totalFlawless = gameList.reduce((acc, g) => acc + (g.stats?.flawless || 0), 0);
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
        <div class="stat-value">🍱 ${streak.fullSweeps || 0}</div>
        <div class="stat-label">Full Bento Days</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">${flawlessPct}%</div>
        <div class="stat-label">Flawless (0 Hints)</div>
      </div>
    </div>

    ${gameList
      .map(
        (g) => `
          <div class="section-label">
            <span>${g.label}</span>
            <span>${g.stats.solved} solved${g.stats.solved > 0 ? ` • Avg ${formatTime(g.stats.totalTimeMs / g.stats.solved)}` : ''}</span>
          </div>
          <div class="card">
            ${renderRecords(g.stats)}
          </div>
        `
      )
      .join('')}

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
