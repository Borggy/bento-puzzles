// Shared UI Helpers: Toasts, Bottom-Sheet Modals, Time Formatting & Crisp Inline Icons

export function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function showToast(message, variant = 'default', duration = 2400) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-8px)';
    el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duration);
}

export function showAchievementToasts(badges = []) {
  badges.forEach((badge, i) => {
    setTimeout(() => {
      showToast(`${badge.emoji} Unlocked: ${badge.name}`, 'achievement', 3200);
    }, i * 500);
  });
}

let activeModalCleanup = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  if (activeModalCleanup) {
    activeModalCleanup();
    activeModalCleanup = null;
  }
}

export function openModal({ title, bodyHtml, onMount = null, dismissible = true }) {
  closeModal();
  const root = document.getElementById('modal-root');
  if (!root) return;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-header">
        <h2 class="modal-title">${escapeHtml(title)}</h2>
        ${
          dismissible
            ? `<button class="icon-btn" type="button" data-close-modal aria-label="Close">
                 ${ICONS.close}
               </button>`
            : ''
        }
      </div>
      <div class="modal-body">${bodyHtml}</div>
    </div>
  `;

  if (dismissible) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
        closeModal();
      }
    });
  }

  const onKey = (e) => {
    if (dismissible && e.key === 'Escape') closeModal();
  };
  window.addEventListener('keydown', onKey);
  activeModalCleanup = () => window.removeEventListener('keydown', onKey);

  root.appendChild(backdrop);
  if (onMount) onMount(backdrop.querySelector('.modal-sheet'));
}

export const ICONS = {
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>`,
  clear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
  hint: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2h6c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z"/></svg>`,
  shuffle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
  help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  crown: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.5L4.8 7.6c.15-.8 1.13-1.08 1.66-.48l3.15 3.55L11.2 5.4c.32-.78 1.28-.78 1.6 0l1.59 5.27 3.15-3.55c.53-.6 1.51-.32 1.66.48L21 17.5a1 1 0 0 1-.98 1.18H3.98A1 1 0 0 1 3 17.5ZM4.5 20.5a1 1 0 0 1 1-1h13a1 1 0 1 1 0 2h-13a1 1 0 0 1-1-1Z"/></svg>`,
  xMark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>`,
  zipLogo: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 8h16v8H8v8h16"/><circle cx="8" cy="8" r="3" fill="currentColor" stroke="none"/><circle cx="24" cy="24" r="3" fill="currentColor" stroke="none"/></svg>`,
  tangoLogo: `<svg viewBox="0 0 32 32" fill="none"><circle cx="11" cy="11" r="4.5" fill="currentColor"/><path d="M11 3.5v2M11 16.5v2M3.5 11h2M16.5 11h2M5.7 5.7l1.4 1.4M14.9 14.9l1.4 1.4M16.3 5.7l-1.4 1.4M7.1 14.9l-1.4 1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M25.5 22.8A6.2 6.2 0 1 1 18.7 16a5 5 0 0 0 6.8 6.8Z" fill="currentColor"/></svg>`,
  bridgesLogo: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="11" y1="8.5" x2="21" y2="8.5"/><line x1="11" y1="11.5" x2="21" y2="11.5"/><line x1="9" y1="14" x2="9" y2="20"/><line x1="13" y1="23" x2="20" y2="23"/><circle cx="9" cy="10" r="4" fill="currentColor" stroke="none"/><circle cx="23" cy="10" r="4" fill="currentColor" stroke="none"/><circle cx="9" cy="23" r="4" fill="currentColor" stroke="none"/><circle cx="23" cy="23" r="4" fill="currentColor" stroke="none"/></svg>`,
  arrowsLogo: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 23V12h15"/><polyline points="17 7 23 12 17 17"/><path d="M25 22H14"/><polyline points="18 18 13 22 18 26"/></svg>`,
  solitaireLogo: `<svg viewBox="0 0 32 32" fill="none"><rect x="6" y="4" width="20" height="24" rx="4" stroke="currentColor" stroke-width="2.4"/><path d="M16 10.5c-2.6 3-5.2 4.8-5.2 7.2a2.9 2.9 0 0 0 5.2 1.8 2.9 2.9 0 0 0 5.2-1.8c0-2.4-2.6-4.2-5.2-7.2Z" fill="currentColor"/><path d="M16 19.5v3.5M13.5 23h5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  ballsortLogo: `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="5" width="9" height="22" rx="4.5" stroke="currentColor" stroke-width="2.3"/><rect x="18" y="5" width="9" height="22" rx="4.5" stroke="currentColor" stroke-width="2.3"/><circle cx="9.5" cy="21" r="2.7" fill="currentColor"/><circle cx="9.5" cy="14" r="2.7" fill="currentColor" opacity="0.65"/><circle cx="22.5" cy="21" r="2.7" fill="currentColor"/><circle cx="22.5" cy="14" r="2.7" fill="currentColor"/></svg>`,
  tetrisLogo: `<svg viewBox="0 0 32 32" fill="currentColor"><rect x="12" y="6" width="8" height="8" rx="1.8"/><rect x="4" y="14" width="8" height="8" rx="1.8"/><rect x="12" y="14" width="8" height="8" rx="1.8"/><rect x="20" y="14" width="8" height="8" rx="1.8"/></svg>`,
  golfLogo: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="13" y1="5" x2="13" y2="24"/><path d="M13 6l12 4-12 4" fill="currentColor"/><ellipse cx="13" cy="25.5" rx="7.5" ry="2.6"/><circle cx="24" cy="22.5" r="2.8" fill="currentColor" stroke="none"/></svg>`,
  hiveLogo: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><polygon points="16,10 21,13 21,19 16,22 11,19 11,13" fill="currentColor"/><polygon points="16,3 21,6 21,10 16,13 11,10 11,6" opacity="0.65"/><polygon points="21,13 26,16 26,22 21,25 16,22 16,16" opacity="0.65"/><polygon points="11,13 16,16 16,22 11,25 6,22 6,16" opacity="0.65"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`,
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
  sun: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="6.8" fill="currentColor"/><g stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="16" y1="3.5" x2="16" y2="6.4"/><line x1="16" y1="25.6" x2="16" y2="28.5"/><line x1="3.5" y1="16" x2="6.4" y2="16"/><line x1="25.6" y1="16" x2="28.5" y2="16"/><line x1="7.2" y1="7.2" x2="9.3" y2="9.3"/><line x1="22.7" y1="22.7" x2="24.8" y2="24.8"/><line x1="24.8" y1="7.2" x2="22.7" y2="9.3"/><line x1="9.3" y1="22.7" x2="7.2" y2="24.8"/></g></svg>`,
  moon: `<svg viewBox="0 0 32 32" fill="currentColor"><path d="M25.6 20.6A10.4 10.4 0 0 1 11.4 6.4a10.4 10.4 0 1 0 14.2 14.2Z"/></svg>`,
  autoX: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L19 9l-4.2 3.2L16 17l-4-2.6L8 17l1.2-4.8L5 9l5.1-1.4L12 3z"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
};
