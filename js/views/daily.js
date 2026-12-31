// Monthly Daily Archive Calendar View — Play Any Past Day's Seeded Puzzles Offline!

import { getTodayKey, formatDateKey, formatDatePretty, getDailyPuzzleNumber } from '../core/prng.js';
import { getDaySummary, getDailyStreak } from '../core/storage.js';
import { getDailyZipConfig } from '../games/zip/engine.js';
import { getDailyQueensConfig } from '../games/queens/engine.js';
import { getDailyTangoConfig } from '../games/tango/engine.js';
import { getDailyBridgesConfig } from '../games/bridges/engine.js';
import { getDailyArrowsConfig } from '../games/arrows/engine.js';
import { getDailySolitaireConfig } from '../games/solitaire/engine.js';
import { getDailyBallSortConfig } from '../games/ballsort/engine.js';
import { getDailyTetrisConfig } from '../games/tetris/engine.js';
import { getDailyGolfConfig } from '../games/golf/engine.js';
import { getDailyHiveConfig } from '../games/hive/engine.js';
import { formatTime, escapeHtml } from '../core/ui.js';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function renderDailyView(container, appActions) {
  const todayKey = getTodayKey();
  const [todayY, todayM] = todayKey.split('-').map(Number);

  let viewYear = todayY;
  let viewMonth = todayM - 1; // 0-indexed
  let selectedDate = todayKey;

  function render() {
    const streak = getDailyStreak();
    const monthDate = new Date(viewYear, viewMonth, 1);
    const monthLabel = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const firstWeekday = monthDate.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const isCurrentMonth = viewYear === todayY && viewMonth === todayM - 1;

    const selSummary = getDaySummary(selectedDate);
    const zipCfg = getDailyZipConfig(selectedDate);
    const queensCfg = getDailyQueensConfig(selectedDate);
    const tangoCfg = getDailyTangoConfig(selectedDate);
    const bridgesCfg = getDailyBridgesConfig(selectedDate);
    const arrowsCfg = getDailyArrowsConfig(selectedDate);
    const solitaireCfg = getDailySolitaireConfig(selectedDate);
    const ballsortCfg = getDailyBallSortConfig(selectedDate);
    const tetrisCfg = getDailyTetrisConfig(selectedDate);
    const golfCfg = getDailyGolfConfig(selectedDate);
    const hiveCfg = getDailyHiveConfig(selectedDate);
    const puzzleNum = getDailyPuzzleNumber(selectedDate);

    let dayCellsHtml = '';
    for (let i = 0; i < firstWeekday; i++) {
      dayCellsHtml += `<div class="calendar-day empty"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dk = formatDateKey(new Date(viewYear, viewMonth, d));
      const isFuture = dk > todayKey;
      const isToday = dk === todayKey;
      const isSelected = dk === selectedDate;
      const summary = getDaySummary(dk);

      const classes = [
        'calendar-day',
        isFuture ? 'future' : '',
        isToday ? 'today' : '',
        isSelected ? 'selected' : '',
        summary.bothDone ? 'both-done' : '',
      ]
        .filter(Boolean)
        .join(' ');

      dayCellsHtml += `
        <button class="${classes}" type="button" data-date="${dk}" ${isFuture ? 'disabled' : ''}>
          <span>${d}</span>
          <span class="day-dots">
            ${summary.zip ? '<span class="day-dot zip"></span>' : ''}
            ${summary.queens ? '<span class="day-dot queens"></span>' : ''}
            ${summary.tango ? '<span class="day-dot tango"></span>' : ''}
            ${summary.bridges ? '<span class="day-dot bridges"></span>' : ''}
            ${summary.arrows ? '<span class="day-dot arrows"></span>' : ''}
            ${summary.solitaire ? '<span class="day-dot solitaire"></span>' : ''}
            ${summary.ballsort ? '<span class="day-dot ballsort"></span>' : ''}
            ${summary.tetris ? '<span class="day-dot tetris"></span>' : ''}
            ${summary.golf ? '<span class="day-dot golf"></span>' : ''}
            ${summary.hive ? '<span class="day-dot hive"></span>' : ''}
          </span>
        </button>
      `;
    }

    const rows = [
      { id: 'zip', emoji: '⚡', name: 'Daily Zip', sizeText: `${zipCfg.size}×${zipCfg.size}`, cfg: zipCfg, done: selSummary.zip },
      { id: 'queens', emoji: '👑', name: 'Daily Queens', sizeText: `${queensCfg.size}×${queensCfg.size}`, cfg: queensCfg, done: selSummary.queens },
      { id: 'tango', emoji: '☀️', name: 'Daily Tango', sizeText: `${tangoCfg.size}×${tangoCfg.size}`, cfg: tangoCfg, done: selSummary.tango },
      { id: 'bridges', emoji: '🌉', name: 'Daily Bridges', sizeText: `${bridgesCfg.size}×${bridgesCfg.size}`, cfg: bridgesCfg, done: selSummary.bridges },
      { id: 'arrows', emoji: '🏹', name: 'Daily Arrows', sizeText: `${arrowsCfg.W}×${arrowsCfg.H}`, cfg: arrowsCfg, done: selSummary.arrows },
      { id: 'golf', emoji: '⛳', name: 'Daily Puzzle Golf', sizeText: '3 Holes', cfg: golfCfg, done: selSummary.golf },
      { id: 'hive', emoji: '🐝', name: 'Daily Letter Hive', sizeText: '7 Letters', cfg: hiveCfg, done: selSummary.hive },
      { id: 'solitaire', emoji: '🃏', name: 'Daily Solitaire', sizeText: 'Klondike', cfg: solitaireCfg, done: selSummary.solitaire },
      { id: 'ballsort', emoji: '🧪', name: 'Daily Ball Sort', sizeText: `${ballsortCfg.colors} Colors`, cfg: ballsortCfg, done: selSummary.ballsort },
      { id: 'tetris', emoji: '🧱', name: 'Daily Tetris', sizeText: 'Seeded Bag', cfg: tetrisCfg, done: selSummary.tetris },
    ];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Daily Archive</h1>
          <div class="brand-sub">Every day is date-seeded &amp; works offline</div>
        </div>
        <div class="pill-badge accent">🔥 ${streak.current}d Streak</div>
      </div>

      <div class="card calendar-card">
        <div class="calendar-nav">
          <button class="icon-btn" type="button" id="cal-prev" aria-label="Previous Month">‹</button>
          <div class="calendar-month">${escapeHtml(monthLabel)}</div>
          <button class="icon-btn" type="button" id="cal-next" aria-label="Next Month" ${isCurrentMonth ? 'disabled' : ''}>›</button>
        </div>

        <div class="calendar-weekdays">
          ${WEEKDAYS.map((w) => `<div class="calendar-weekday">${w}</div>`).join('')}
        </div>

        <div class="calendar-days">
          ${dayCellsHtml}
        </div>
      </div>

      <div class="section-label">
        <span>${escapeHtml(formatDatePretty(selectedDate))}</span>
        <span>Puzzle #${puzzleNum}</span>
      </div>

      <div class="card selected-day-panel">
        ${rows
          .map(
            (r) => `
              <div class="archive-game-row">
                <div>
                  <div style="font-weight: 800; font-size: 15px;">${r.emoji} ${r.name}</div>
                  <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                    ${r.sizeText} ${escapeHtml(r.cfg.label)}
                    ${r.done ? ` • Solved in ${formatTime(r.done.timeMs)}` : ''}
                  </div>
                </div>
                <button class="btn ${r.done ? 'btn-secondary' : 'btn-primary'} btn-sm" type="button" data-arch-play="${r.id}">
                  ${r.done ? 'Replay' : 'Play'}
                </button>
              </div>`
          )
          .join('')}
      </div>
    `;

    container.querySelector('#cal-prev').addEventListener('click', () => {
      viewMonth--;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear--;
      }
      render();
    });

    container.querySelector('#cal-next').addEventListener('click', () => {
      if (isCurrentMonth) return;
      viewMonth++;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear++;
      }
      render();
    });

    container.querySelectorAll('[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDate = btn.dataset.date;
        render();
      });
    });

    container.querySelectorAll('[data-arch-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appActions.launchGame(btn.dataset.archPlay, { mode: 'daily', dateKey: selectedDate });
      });
    });
  }

  render();
}
