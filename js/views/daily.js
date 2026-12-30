// Monthly Daily Archive Calendar View — Play Any Past Day's Seeded Puzzles Offline!

import { getTodayKey, formatDateKey, formatDatePretty, getDailyPuzzleNumber } from '../core/prng.js';
import { getDaySummary, getDailyStreak } from '../core/storage.js';
import { getDailyZipConfig } from '../games/zip/engine.js';
import { getDailyQueensConfig } from '../games/queens/engine.js';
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
          </span>
        </button>
      `;
    }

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
        <div class="archive-game-row">
          <div>
            <div style="font-weight: 800; font-size: 15px;">⚡ Daily Zip</div>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
              ${zipCfg.size}×${zipCfg.size} ${escapeHtml(zipCfg.label)}
              ${selSummary.zip ? ` • Solved in ${formatTime(selSummary.zip.timeMs)}` : ''}
            </div>
          </div>
          <button class="btn ${selSummary.zip ? 'btn-secondary' : 'btn-primary'} btn-sm" type="button" id="arch-play-zip">
            ${selSummary.zip ? 'Replay' : 'Play'}
          </button>
        </div>

        <div class="archive-game-row">
          <div>
            <div style="font-weight: 800; font-size: 15px;">👑 Daily Queens</div>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
              ${queensCfg.size}×${queensCfg.size} ${escapeHtml(queensCfg.label)}
              ${selSummary.queens ? ` • Solved in ${formatTime(selSummary.queens.timeMs)}` : ''}
            </div>
          </div>
          <button class="btn ${selSummary.queens ? 'btn-secondary' : 'btn-primary'} btn-sm" type="button" id="arch-play-queens">
            ${selSummary.queens ? 'Replay' : 'Play'}
          </button>
        </div>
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

    container.querySelector('#arch-play-zip').addEventListener('click', () => {
      appActions.launchGame('zip', { mode: 'daily', dateKey: selectedDate });
    });

    container.querySelector('#arch-play-queens').addEventListener('click', () => {
      appActions.launchGame('queens', { mode: 'daily', dateKey: selectedDate });
    });
  }

  render();
}
