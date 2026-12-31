// Settings View — Themes, Light/Dark/System, Board Density, Accessibility, Offline PWA & Backup

import {
  getSettings,
  updateSettings,
  exportBackupJson,
  importBackupJson,
  resetAllProgress,
} from '../core/storage.js';
import { openModal, closeModal, showToast, escapeHtml } from '../core/ui.js';
import { showParodyRewardAd } from '../core/parodyAds.js';

export const THEME_OPTIONS = [
  { id: 'nordic', name: 'Nordic', dots: ['#4F46E5', '#F97316', '#10B981'] },
  { id: 'matcha', name: 'Matcha', dots: ['#2D6A4F', '#D97706', '#C25E3E'] },
  { id: 'sunset', name: 'Sunset', dots: ['#EA580C', '#F43F5E', '#9333EA'] },
  { id: 'cyber', name: 'Cyber', dots: ['#0891B2', '#3B82F6', '#A855F7'] },
  { id: 'sakura', name: 'Sakura', dots: ['#DB2777', '#F472B6', '#F59E0B'] },
  { id: 'ink', name: 'Ink', dots: ['#18181B', '#D97706', '#A1A1AA'] },
];

export function renderSettingsView(container, appActions) {
  const s = getSettings();
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const swReady = appActions.isOfflineCached();

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Settings</h1>
        <div class="brand-sub">Customize themes, gameplay &amp; offline mode</div>
      </div>
    </div>

    <div class="section-label"><span>Appearance &amp; Theme</span></div>
    <div class="card settings-group">
      <div class="setting-row">
        <div>
          <div class="setting-title">Color Mode</div>
          <div class="setting-desc">Light, Dark, or follow iPhone system setting</div>
        </div>
        <div class="segmented" role="radiogroup" aria-label="Color Mode">
          ${['light', 'dark', 'system']
            .map(
              (m) => `
                <button type="button" class="${s.appearance === m ? 'active' : ''}" data-appearance="${m}">
                  ${m[0].toUpperCase() + m.slice(1)}
                </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="setting-row" style="flex-direction: column; align-items: stretch;">
        <div>
          <div class="setting-title">Color Palette</div>
          <div class="setting-desc">Updates UI, Zip ribbons &amp; Queens color zones</div>
        </div>
        <div class="theme-grid">
          ${THEME_OPTIONS.map(
            (t) => `
              <button type="button" class="theme-swatch ${s.theme === t.id ? 'active' : ''}" data-theme-pick="${t.id}">
                <div class="swatch-dots">
                  ${t.dots.map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join('')}
                </div>
                <span>${escapeHtml(t.name)}</span>
              </button>`
          ).join('')}
        </div>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Tile Style</div>
          <div class="setting-desc">Rounded playful tiles or crisp classic borders</div>
        </div>
        <div class="segmented">
          <button type="button" class="${s.density === 'soft' ? 'active' : ''}" data-density="soft">Soft</button>
          <button type="button" class="${s.density === 'crisp' ? 'active' : ''}" data-density="crisp">Crisp</button>
        </div>
      </div>
    </div>

    <div class="section-label"><span>Gameplay &amp; Accessibility</span></div>
    <div class="card settings-group">
      <div class="setting-row">
        <div>
          <div class="setting-title">Queens Auto-X</div>
          <div class="setting-desc">Automatically mark × in rows, columns, zones &amp; touching tiles</div>
        </div>
        <button type="button" class="switch ${s.autoX ? 'on' : ''}" data-toggle="autoX" aria-pressed="${s.autoX}"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Queens Tap Order</div>
          <div class="setting-desc">Choose what single tap places first</div>
        </div>
        <div class="segmented">
          <button type="button" class="${s.queensTapMode === 'x-first' ? 'active' : ''}" data-tapmode="x-first">× → ♛</button>
          <button type="button" class="${s.queensTapMode === 'queen-first' ? 'active' : ''}" data-tapmode="queen-first">♛ → ×</button>
        </div>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Colorblind Symbols</div>
          <div class="setting-desc">Distinct shapes inside Queens zones &amp; Ball Sort spheres</div>
        </div>
        <button type="button" class="switch ${s.colorblindPatterns ? 'on' : ''}" data-toggle="colorblindPatterns" aria-pressed="${s.colorblindPatterns}"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Solitaire Card Draw</div>
          <div class="setting-desc">Draw 1 card (default) or classic 3 cards per tap</div>
        </div>
        <div class="segmented">
          <button type="button" class="${s.solitaireDraw !== 3 ? 'active' : ''}" data-soldraw="1">Draw 1</button>
          <button type="button" class="${s.solitaireDraw === 3 ? 'active' : ''}" data-soldraw="3">Draw 3</button>
        </div>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Solitaire 4 Ace Spots</div>
          <div class="setting-desc">Place foundations on top-left (default) or top-right</div>
        </div>
        <div class="segmented">
          <button type="button" class="${s.solitaireLayout !== 'right' ? 'active' : ''}" data-sollayout="left">Top Left</button>
          <button type="button" class="${s.solitaireLayout === 'right' ? 'active' : ''}" data-sollayout="right">Top Right</button>
        </div>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Show Live Timer</div>
          <div class="setting-desc">Hide timer for relaxed Zen play (still saves best times)</div>
        </div>
        <button type="button" class="switch ${s.showTimer ? 'on' : ''}" data-toggle="showTimer" aria-pressed="${s.showTimer}"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Sound Effects</div>
          <div class="setting-desc">Soft synthesized marimba notes &amp; chimes (works offline)</div>
        </div>
        <button type="button" class="switch ${s.sound ? 'on' : ''}" data-toggle="sound" aria-pressed="${s.sound}"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Haptic Tap Feedback</div>
          <div class="setting-desc">Gentle vibration pulse where supported</div>
        </div>
        <button type="button" class="switch ${s.haptics ? 'on' : ''}" data-toggle="haptics" aria-pressed="${s.haptics}"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-title">Parody Reward Ads (For Fun)</div>
          <div class="setting-desc">Silly 4s fake ads (skincare, pretzels &amp; mobile game fails) for optional +1 heart or +1 tube</div>
        </div>
        <button type="button" class="switch ${s.parodyAds !== false ? 'on' : ''}" data-toggle="parodyAds" aria-pressed="${s.parodyAds !== false}"></button>
      </div>

      <div class="setting-row" style="justify-content:center;">
        <button class="btn btn-secondary btn-sm btn-full" type="button" id="set-preview-ad">🎬 Watch a Fake Ad Preview (5 Rotations)</button>
      </div>
    </div>

    <div class="section-label"><span>Offline &amp; iPhone App</span></div>
    <div class="card">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px;">
        <div class="pill-badge ${swReady ? 'success' : 'warning'}">
          <span class="offline-dot ${isOnline ? '' : 'offline'}"></span>
          ${swReady ? 'Offline Cache Ready' : 'Caching Assets...'}
        </div>
        <span class="pill-badge">${isStandalone ? 'Home Screen App' : isOnline ? 'Online' : 'Airplane Mode'}</span>
      </div>
      <p style="margin:0 0 12px; font-size:13px; color:var(--text-muted); line-height:1.45;">
        Add Bento to your iPhone Home Screen so you can launch it full-screen and play Daily &amp; Endless puzzles even in Airplane Mode.
      </p>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
        <button class="btn btn-primary btn-sm" type="button" id="set-install-guide">iPhone Install Guide</button>
        <button class="btn btn-secondary btn-sm" type="button" id="set-refresh-cache">Refresh Cache</button>
      </div>
    </div>

    <div class="section-label"><span>Backup &amp; Data</span></div>
    <div class="card">
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:8px;">
        <button class="btn btn-secondary btn-sm" type="button" id="set-export">Export Backup</button>
        <button class="btn btn-secondary btn-sm" type="button" id="set-import">Import Backup</button>
      </div>
      <button class="btn btn-danger btn-sm btn-full" type="button" id="set-reset">Reset All Scores &amp; Streaks</button>
    </div>
  `;

  container.querySelectorAll('[data-appearance]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ appearance: btn.dataset.appearance });
      appActions.applyTheme();
      renderSettingsView(container, appActions);
    });
  });

  container.querySelectorAll('[data-theme-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ theme: btn.dataset.themePick });
      appActions.applyTheme();
      renderSettingsView(container, appActions);
    });
  });

  container.querySelectorAll('[data-density]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ density: btn.dataset.density });
      appActions.applyTheme();
      renderSettingsView(container, appActions);
    });
  });

  container.querySelectorAll('[data-tapmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ queensTapMode: btn.dataset.tapmode });
      renderSettingsView(container, appActions);
    });
  });

  container.querySelectorAll('[data-soldraw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ solitaireDraw: Number(btn.dataset.soldraw) });
      renderSettingsView(container, appActions);
    });
  });

  container.querySelectorAll('[data-sollayout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ solitaireLayout: btn.dataset.sollayout });
      renderSettingsView(container, appActions);
    });
  });

  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.toggle;
      const next = !getSettings()[key];
      updateSettings({ [key]: next });
      appActions.applyTheme();
      renderSettingsView(container, appActions);
    });
  });

  container.querySelector('#set-preview-ad')?.addEventListener('click', () => {
    showParodyRewardAd({
      rewardLabel: 'Close Preview',
      forcePreview: true,
    });
  });

  container.querySelector('#set-install-guide').addEventListener('click', () => {
    appActions.openInstallGuide();
  });

  container.querySelector('#set-refresh-cache').addEventListener('click', async () => {
    await appActions.refreshOfflineCache();
    renderSettingsView(container, appActions);
  });

  container.querySelector('#set-export').addEventListener('click', () => {
    const json = exportBackupJson();
    openModal({
      title: 'Export Save Backup',
      bodyHtml: `
        <p style="margin-top:0;">Copy this JSON backup or download it to save your streaks, scores, and achievements.</p>
        <textarea class="text-input" id="backup-export-ta" style="width:100%; height:140px; padding:10px; font-family:monospace; font-size:11px;" readonly>${escapeHtml(json)}</textarea>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
          <button class="btn btn-primary btn-sm" type="button" id="backup-copy">Copy Text</button>
          <button class="btn btn-secondary btn-sm" type="button" id="backup-download">Download .json</button>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#backup-copy').addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(json);
            showToast('Backup copied!');
          } catch {
            sheet.querySelector('#backup-export-ta').select();
            document.execCommand('copy');
            showToast('Backup copied!');
          }
        });
        sheet.querySelector('#backup-download').addEventListener('click', () => {
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'bento-puzzles-backup.json';
          a.click();
          URL.revokeObjectURL(url);
          showToast('Backup downloaded!');
        });
      },
    });
  });

  container.querySelector('#set-import').addEventListener('click', () => {
    openModal({
      title: 'Import Save Backup',
      bodyHtml: `
        <p style="margin-top:0;">Paste a previously exported Bento backup JSON below to restore your progress.</p>
        <textarea class="text-input" id="backup-import-ta" placeholder='{"version":1,...}' style="width:100%; height:140px; padding:10px; font-family:monospace; font-size:11px;"></textarea>
        <button class="btn btn-primary btn-full" type="button" id="backup-apply" style="margin-top:12px;">Restore Save</button>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#backup-apply').addEventListener('click', () => {
          const raw = sheet.querySelector('#backup-import-ta').value.trim();
          try {
            importBackupJson(raw);
            appActions.applyTheme();
            closeModal();
            showToast('Progress restored!');
            renderSettingsView(container, appActions);
          } catch (err) {
            showToast(err.message || 'Invalid backup JSON.');
          }
        });
      },
    });
  });

  container.querySelector('#set-reset').addEventListener('click', () => {
    openModal({
      title: 'Reset All Progress?',
      bodyHtml: `
        <p style="margin-top:0;">This clears all solved counts, daily records, best times, streaks, and unlocked achievements. Your theme preferences will stay intact.</p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:14px;">
          <button class="btn btn-secondary" type="button" data-close-modal>Cancel</button>
          <button class="btn btn-danger" type="button" id="confirm-reset-btn">Reset Everything</button>
        </div>
      `,
      onMount: (sheet) => {
        sheet.querySelector('#confirm-reset-btn').addEventListener('click', () => {
          resetAllProgress();
          closeModal();
          showToast('Scores and streaks cleared.');
        });
      },
    });
  });
}
