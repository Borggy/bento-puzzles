// Bento App Entry — Router, Theme Manager, Deep Links & Offline PWA Lifecycle

// Register all games in the modular hub
import './games/zip/index.js';
import './games/queens/index.js';
import './games/tango/index.js';
import './games/bridges/index.js';
import './games/arrows/index.js';
import './games/solitaire/index.js';
import './games/ballsort/index.js';
import './games/tetris/index.js';
import './games/golf/index.js';
import './games/hive/index.js';

import { getGame } from './games/registry.js';
import { getSettings } from './core/storage.js';
import { openModal, showToast } from './core/ui.js';
import { renderHubView } from './views/hub.js';
import { renderDailyView } from './views/daily.js';
import { renderStatsView } from './views/stats.js';
import { renderSettingsView } from './views/settings.js';

const mainView = document.getElementById('main-view');
const bottomNav = document.getElementById('bottom-nav');
const metaThemeColor = document.getElementById('meta-theme-color');

let currentTab = 'hub';
let unmountActiveGame = null;
let swCachedReady = false;
let swRegistration = null;

const darkMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function applyTheme() {
  const s = getSettings();
  const root = document.documentElement;
  const resolvedMode =
    s.appearance === 'system'
      ? darkMedia && darkMedia.matches
        ? 'dark'
        : 'light'
      : s.appearance;

  root.dataset.theme = s.theme || 'nordic';
  root.dataset.mode = resolvedMode;
  root.dataset.density = s.density || 'soft';
  root.dataset.patterns = String(Boolean(s.colorblindPatterns));

  // Sync iOS status bar / Safari chrome theme color
  requestAnimationFrame(() => {
    const computed = getComputedStyle(root).getPropertyValue('--theme-meta').trim();
    if (computed && metaThemeColor) {
      metaThemeColor.setAttribute('content', computed);
    }
  });
}

if (darkMedia && darkMedia.addEventListener) {
  darkMedia.addEventListener('change', () => {
    if (getSettings().appearance === 'system') applyTheme();
  });
}

function openInstallGuide() {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  openModal({
    title: 'Play Offline on iPhone',
    bodyHtml: `
      ${
        isStandalone
          ? `<div class="pill-badge success" style="margin-bottom:10px;">✓ Installed as Home Screen App</div>`
          : `<div class="pill-badge accent" style="margin-bottom:10px;">Works in Airplane Mode ✈️</div>`
      }
      <p style="margin-top:0;">
        Bento caches the entire game engine on your device and generates Daily &amp; Endless puzzles right on your phone — no Wi-Fi or cell signal needed!
      </p>
      <div class="guide-steps">
        <div class="guide-step">
          <div class="guide-step-num">1</div>
          <div>Open this site in <strong>Safari</strong> on your iPhone while online once.</div>
        </div>
        <div class="guide-step">
          <div class="guide-step-num">2</div>
          <div>Tap the <strong>Share</strong> button (square with up arrow) at the bottom of Safari.</div>
        </div>
        <div class="guide-step">
          <div class="guide-step-num">3</div>
          <div>Scroll down and tap <strong>"Add to Home Screen"</strong>, then tap <strong>Add</strong>.</div>
        </div>
        <div class="guide-step">
          <div class="guide-step-num">4</div>
          <div>Launch <strong>Bento</strong> from your Home Screen anytime — full-screen &amp; 100% offline!</div>
        </div>
      </div>
    `,
  });
}

async function refreshOfflineCache() {
  if (!('serviceWorker' in navigator)) {
    showToast('Offline cache unavailable in this browser.');
    return;
  }
  try {
    const reg = swRegistration || (await navigator.serviceWorker.getRegistration());
    if (reg) {
      await reg.update();
      swCachedReady = true;
      showToast('Offline cache verified & up to date!');
    } else {
      showToast('Service worker is initializing...');
    }
  } catch {
    showToast('Currently offline — using cached version.');
  }
}

function cleanupGame() {
  if (unmountActiveGame) {
    unmountActiveGame();
    unmountActiveGame = null;
  }
  mainView.classList.remove('game-active');
  bottomNav.classList.remove('hidden');
}

function updateNavHighlight(tab) {
  bottomNav.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
}

function navigate(tab) {
  cleanupGame();
  currentTab = tab;
  updateNavHighlight(tab);
  mainView.scrollTop = 0;

  if (tab === 'hub') renderHubView(mainView, appActions);
  else if (tab === 'daily') renderDailyView(mainView, appActions);
  else if (tab === 'stats') renderStatsView(mainView, appActions);
  else if (tab === 'settings') renderSettingsView(mainView, appActions);
}

function launchGame(gameId, options = {}) {
  const descriptor = getGame(gameId);
  if (!descriptor) {
    showToast(`Unknown game: ${gameId}`);
    return;
  }
  cleanupGame();
  mainView.classList.add('game-active');
  bottomNav.classList.add('hidden');
  unmountActiveGame = descriptor.mount(mainView, options, appActions);
}

const appActions = {
  navigate,
  launchGame,
  applyTheme,
  openInstallGuide,
  refreshOfflineCache,
  isOfflineCached: () => swCachedReady,
};

// Bottom Nav Events
bottomNav.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    navigate(btn.dataset.tab);
  });
});

// Parse optional deep-link hash from shared friend URLs:
// #play=zip:daily:2026-12-30  OR  #play=queens:chess:8:K8M2Q
function handleDeepLinkHash() {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#play=')) return false;
  const spec = hash.slice(6).split(':');
  const [gameId, mode, third, fourth] = spec;
  if (!getGame(gameId)) return false;

  // Clean hash cleanly without reload
  try {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // Ignore
  }

  if (mode === 'daily' && third) {
    launchGame(gameId, { mode: 'daily', dateKey: third });
    return true;
  }
  if (third && fourth) {
    launchGame(gameId, { mode, size: Number(third) || 6, seedCode: fourth });
    return true;
  }
  return false;
}

// Register Offline Service Worker
async function registerOfflineWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    swRegistration = reg;
    if (reg.active) swCachedReady = true;

    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated') {
          swCachedReady = true;
          if (hadController) {
            showToast('✨ Bento updated! Refresh to load latest.', 'achievement', 4000);
          }
        }
      });
    });

    navigator.serviceWorker.ready.then(() => {
      swCachedReady = true;
    });
  } catch {
    // Local file:// or unsupported environment — app still runs smoothly!
  }
}

window.addEventListener('online', () => {
  showToast('Back online');
  if (currentTab === 'hub' && !unmountActiveGame) renderHubView(mainView, appActions);
});

window.addEventListener('offline', () => {
  showToast('Offline mode active — keep playing!');
  if (currentTab === 'hub' && !unmountActiveGame) renderHubView(mainView, appActions);
});

// Prevent iOS Safari double-tap-to-zoom & pinch-zoom glitches during rapid tapping
document.addEventListener('dblclick', (e) => {
  if (e.target && e.target.closest('input, textarea')) return;
  e.preventDefault();
}, { passive: false });

document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });

let lastTouchEndTime = 0;
document.addEventListener(
  'touchend',
  (e) => {
    // Allow rapid clicks on standard buttons/inputs (protected by CSS touch-action: manipulation)
    if (e.target && e.target.closest('button, a, input, textarea, select, label')) return;
    const now = Date.now();
    if (now - lastTouchEndTime <= 340) {
      e.preventDefault();
    }
    lastTouchEndTime = now;
  },
  { passive: false }
);

// Boot!
applyTheme();
registerOfflineWorker();
if (!handleDeepLinkHash()) {
  navigate('hub');
}
