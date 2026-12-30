// Play Hub / Multi-Game Menu View

import { getAllGames } from '../games/registry.js';
import { getTodayKey, formatDatePretty, parseChallengeCode } from '../core/prng.js';
import {
  loadState,
  getDaySummary,
  getDailyStreak,
  getSettings,
  updateSettings,
} from '../core/storage.js';
import { getDailyZipConfig } from '../games/zip/engine.js';
import { getDailyQueensConfig } from '../games/queens/engine.js';
import { getDailyTangoConfig } from '../games/tango/engine.js';
import { getDailyBridgesConfig } from '../games/bridges/engine.js';
import { getDailyArrowsConfig } from '../games/arrows/engine.js';
import { ICONS, formatTime, showToast, escapeHtml } from '../core/ui.js';

export function renderHubView(container, appActions) {
  const today = getTodayKey();
  const daySummary = getDaySummary(today);
  const streak = getDailyStreak();
  const state = loadState();
  const games = getAllGames();
  const zipDailyCfg = getDailyZipConfig(today);
  const queensDailyCfg = getDailyQueensConfig(today);
  const tangoDailyCfg = getDailyTangoConfig(today);
  const bridgesDailyCfg = getDailyBridgesConfig(today);
  const arrowsDailyCfg = getDailyArrowsConfig(today);
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const effectiveDark = document.documentElement.dataset.mode === 'dark';

  const resume = state.lastActive;

  container.innerHTML = `
    <div class="page-header">
      <div class="brand-lockup">
        <img class="brand-icon" src="./icons/icon-192.png" alt="Bento" width="40" height="40">
        <div>
          <h1 class="brand-title">Bento</h1>
          <div class="brand-sub">Daily Logic Arcade</div>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn" type="button" id="hub-offline-btn" title="Offline & iPhone Guide" aria-label="Save for Offline">
          <span class="offline-dot ${isOffline ? 'offline' : ''}"></span>
        </button>
        <button class="icon-btn" type="button" id="hub-theme-toggle" title="Toggle Dark Mode" aria-label="Toggle Light or Dark Mode">
          ${
            effectiveDark
              ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
              : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`
          }
        </button>
      </div>
    </div>

    <section class="daily-hero">
      <div class="daily-hero-top">
        <div>
          <div class="daily-kicker">${daySummary.bothDone ? '🍱 Full Bento Complete!' : `Today's Dailies • ${daySummary.doneCount} / ${daySummary.totalGames}`}</div>
          <h2 class="daily-date-title">${escapeHtml(formatDatePretty(today))}</h2>
          <p class="daily-sub">Same seeded boards for all friends — works offline!</p>
        </div>
        <div class="streak-chip" title="Daily Play Streak">
          🔥 ${streak.current}d
        </div>
      </div>

      <div class="daily-quick-row">
        <button class="daily-launch-btn ${daySummary.zip ? 'done' : ''}" type="button" id="hub-daily-zip">
          <div>
            <span class="daily-launch-name">⚡ Zip</span>
            <span class="daily-launch-meta">
              ${daySummary.zip ? `✓ ${formatTime(daySummary.zip.timeMs)}` : `${zipDailyCfg.size}×${zipDailyCfg.size} • ${zipDailyCfg.label}`}
            </span>
          </div>
          <div class="daily-launch-icon">${daySummary.zip ? '✓' : '→'}</div>
        </button>

        <button class="daily-launch-btn ${daySummary.queens ? 'done' : ''}" type="button" id="hub-daily-queens">
          <div>
            <span class="daily-launch-name">👑 Queens</span>
            <span class="daily-launch-meta">
              ${daySummary.queens ? `✓ ${formatTime(daySummary.queens.timeMs)}` : `${queensDailyCfg.size}×${queensDailyCfg.size} • ${queensDailyCfg.label}`}
            </span>
          </div>
          <div class="daily-launch-icon">${daySummary.queens ? '✓' : '→'}</div>
        </button>

        <button class="daily-launch-btn ${daySummary.tango ? 'done' : ''}" type="button" id="hub-daily-tango">
          <div>
            <span class="daily-launch-name">☀️ Tango</span>
            <span class="daily-launch-meta">
              ${daySummary.tango ? `✓ ${formatTime(daySummary.tango.timeMs)}` : `${tangoDailyCfg.size}×${tangoDailyCfg.size} • ${tangoDailyCfg.label}`}
            </span>
          </div>
          <div class="daily-launch-icon">${daySummary.tango ? '✓' : '→'}</div>
        </button>

        <button class="daily-launch-btn ${daySummary.bridges ? 'done' : ''}" type="button" id="hub-daily-bridges">
          <div>
            <span class="daily-launch-name">🌉 Bridges</span>
            <span class="daily-launch-meta">
              ${daySummary.bridges ? `✓ ${formatTime(daySummary.bridges.timeMs)}` : `${bridgesDailyCfg.size}×${bridgesDailyCfg.size} • ${bridgesDailyCfg.label}`}
            </span>
          </div>
          <div class="daily-launch-icon">${daySummary.bridges ? '✓' : '→'}</div>
        </button>

        <button class="daily-launch-btn ${daySummary.arrows ? 'done' : ''}" type="button" id="hub-daily-arrows" style="grid-column: span 2;">
          <div>
            <span class="daily-launch-name">🏹 Daily Arrows Labyrinth</span>
            <span class="daily-launch-meta">
              ${daySummary.arrows ? `✓ Solved in ${formatTime(daySummary.arrows.timeMs)}` : `${arrowsDailyCfg.W}×${arrowsDailyCfg.H} • ${arrowsDailyCfg.label}`}
            </span>
          </div>
          <div class="daily-launch-icon">${daySummary.arrows ? '✓' : '→'}</div>
        </button>
      </div>
    </section>

    ${
      resume
        ? `<button class="resume-banner" type="button" id="hub-resume">
             <div class="resume-left">
               <div class="resume-dot">${ICONS.play}</div>
               <div>
                 <span class="resume-title">Resume ${escapeHtml(resume.label || resume.gameId)}</span>
                 <span class="resume-sub">Pick up right where you left off</span>
               </div>
             </div>
             <span class="pill-badge accent">Continue</span>
           </button>`
        : ''
    }

    <div class="section-label">
      <span>Games &amp; Modes</span>
      <span>${games.length} Ready</span>
    </div>

    <div class="games-stack">
      ${games
        .map((game) => {
          const gs = state.stats[game.id] || { solved: 0, blitzBestScore: 0 };
          return `
            <article class="game-hub-card">
              <div class="game-hub-header">
                <div class="game-hub-art ${game.artClass}">
                  <div style="width: 30px; height: 30px;">${game.iconHtml}</div>
                </div>
                <div class="game-hub-info">
                  <div class="game-hub-name-row">
                    <h3 class="game-hub-name">${escapeHtml(game.name)}</h3>
                    <span class="pill-badge">${gs.solved} solved</span>
                  </div>
                  <p class="game-hub-desc">${escapeHtml(game.tagline)}</p>
                </div>
              </div>

              <div class="mode-pills-grid">
                ${game.modes
                  .map(
                    (m, idx) => `
                      <button
                        class="mode-pill-btn ${idx === 0 ? 'primary' : ''}"
                        type="button"
                        data-launch-game="${game.id}"
                        data-launch-mode="${m.id}"
                      >
                        ${escapeHtml(m.label)}
                      </button>`
                  )
                  .join('')}
              </div>

              <div class="game-hub-footer">
                <span>${gs.blitzBestScore > 0 ? `🔥 Blitz Best: ${gs.blitzBestScore} pts` : '♾️ Unlimited generated boards'}</span>
                <span>5 modes</span>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>

    <div class="section-label">
      <span>Friend Challenge Code</span>
      <span>Same Board</span>
    </div>

    <div class="card">
      <div style="font-size: 13px; color: var(--text-muted);">
        Got a puzzle code from a friend (e.g. <code>ZIP-CLA-6-K8M2Q</code>)? Enter it to race on the exact same board.
      </div>
      <form class="code-row" id="hub-code-form">
        <input class="text-input" id="hub-code-input" type="text" placeholder="ZIP-CLA-6-XXXXX" autocomplete="off" autocapitalize="characters">
        <button class="btn btn-primary btn-sm" type="submit" style="min-height: 44px; padding: 0 16px;">Play</button>
      </form>
    </div>
  `;

  container.querySelector('#hub-daily-zip').addEventListener('click', () => {
    appActions.launchGame('zip', { mode: 'daily', dateKey: today });
  });

  container.querySelector('#hub-daily-queens').addEventListener('click', () => {
    appActions.launchGame('queens', { mode: 'daily', dateKey: today });
  });

  container.querySelector('#hub-daily-tango').addEventListener('click', () => {
    appActions.launchGame('tango', { mode: 'daily', dateKey: today });
  });

  container.querySelector('#hub-daily-bridges').addEventListener('click', () => {
    appActions.launchGame('bridges', { mode: 'daily', dateKey: today });
  });

  container.querySelector('#hub-daily-arrows').addEventListener('click', () => {
    appActions.launchGame('arrows', { mode: 'daily', dateKey: today });
  });

  container.querySelector('#hub-offline-btn').addEventListener('click', () => {
    appActions.openInstallGuide();
  });

  container.querySelector('#hub-theme-toggle').addEventListener('click', () => {
    const nextAppearance = effectiveDark ? 'light' : 'dark';
    updateSettings({ appearance: nextAppearance });
    appActions.applyTheme();
    renderHubView(container, appActions);
  });

  container.querySelector('#hub-resume')?.addEventListener('click', () => {
    if (!resume) return;
    appActions.launchGame(resume.gameId, {
      mode: resume.mode,
      dateKey: resume.dateKey,
      size: resume.size,
      seedCode: resume.seedCode,
      resume: true,
    });
  });

  container.querySelectorAll('[data-launch-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gameId = btn.dataset.launchGame;
      const launchMode = btn.dataset.launchMode;
      appActions.launchGame(gameId, { mode: launchMode, dateKey: today });
    });
  });

  container.querySelector('#hub-code-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector('#hub-code-input');
    const parsed = parseChallengeCode(input.value);
    if (!parsed) {
      showToast('Invalid code format. Try e.g. ZIP-CLA-6-A4F9K');
      return;
    }
    appActions.launchGame(parsed.gameId, {
      mode: parsed.mode,
      size: parsed.size,
      seedCode: parsed.seedCode,
    });
  });
}
