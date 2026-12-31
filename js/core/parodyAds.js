// Hilarious 100% Offline Animated Parody "Rewarded Ads" Player (Strictly Opt-In!)
// Features: J/K-Beauty Skincare, Artisanal Pretzels, Math Army Runner Fail, King Pin Rescue & IQ 999 Playable

import { getSettings } from './storage.js';
import { openModal, closeModal, showToast } from './ui.js';
import { playBonus, playBump, playStep } from './audio.js';

let adRotationIndex = Math.floor(Math.random() * 5);

const AD_CATALOG = [
  {
    id: 'skincare',
    badge: 'SPONSORED • J/K-BEAUTY',
    brand: 'GLOW-SAN 17-STEP ESSENCE™',
    tagline: '99.9% Snail Mucin & Dewdrop Cloud Serum. Step 14 of 17 for poreless Glass Skin & flawless logic.',
    cta: 'Add to 17-Step Routine ($0.00)',
    ctaJoke: '✨ Your skin is now 14% dewier (scientifically unverified).',
    durationSec: 4,
    interactive: false,
  },
  {
    id: 'pretzels',
    badge: 'SPONSORED • BAKERY RESERVE',
    brand: 'PRETZEL KING SUPREME™',
    tagline: 'Hot. Soft. Aggressively salted. Twisted tighter than a 10×10 Zip board. Cheese dip sold separately.',
    cta: 'Order 47 Warm Pretzels',
    ctaJoke: '🥨 47 imaginary pretzels are currently baking in Airplane Mode.',
    durationSec: 4,
    interactive: false,
  },
  {
    id: 'mathrunner',
    badge: 'PLAYABLE AD • DEFINITELY REAL',
    brand: 'ARMY MATH CLASH 3D',
    tagline: 'ONLY 0.002% CAN BEAT LEVEL 1!! (Our demo player chose -999 on purpose to make you mad.)',
    cta: 'INSTALL NOW (Just Kidding)',
    ctaJoke: '😂 Nice try — this app has zero real ads!',
    durationSec: 4,
    interactive: false,
  },
  {
    id: 'pinrescue',
    badge: 'SPONSORED • ROYAL DRAMA',
    brand: 'KING RESCUE: LAVA EDITION',
    tagline: 'HE IS LITERALLY STANDING NEXT TO LAVA!! Pull the right pin! Why is this so hard?!',
    cta: 'SAVE THE KING NOW',
    ctaJoke: '👑 The King survived purely through the power of fake advertising.',
    durationSec: 4,
    interactive: false,
  },
  {
    id: 'iq999',
    badge: 'INTERACTIVE AD • TRY NOW!',
    brand: 'BENTO SORT: IMPOSSIBLE MODE',
    tagline: 'Tap the red ball to move it to the empty tube! 99.8% FAIL THIS TEST!!',
    cta: 'CLAIM CERTIFIED GENIUS',
    ctaJoke: '🧠 IQ 420 verified by the Institute of Fake Ads.',
    durationSec: 4,
    interactive: true,
  },
];

function drawSkincareScene(ctx, w, h, t) {
  // Soft pastel sakura/pearl glass-skin backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#FFF1F7');
  bg.addColorStop(0.5, '#FDE7F3');
  bg.addColorStop(1, '#E0F2FE');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Shimmering aura rings behind serum bottle
  const pulse = 1 + Math.sin(t * 3.5) * 0.08;
  ctx.save();
  ctx.translate(w / 2, h * 0.54);
  for (let r = 3; r >= 1; r--) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 30 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(244, 114, 182, ${0.08 * (4 - r)})`;
    ctx.fill();
  }

  // Glossy dropper serum bottle
  const bob = Math.sin(t * 2.6) * 5;
  ctx.translate(0, bob);

  // Bottle body (frosted glass)
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#F472B6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-26, -24, 52, 68, 12);
  ctx.fill();
  ctx.stroke();

  // Golden serum liquid inside
  const liqGrad = ctx.createLinearGradient(0, -5, 0, 42);
  liqGrad.addColorStop(0, '#FDE68A');
  liqGrad.addColorStop(1, '#F9A8D4');
  ctx.fillStyle = liqGrad;
  ctx.beginPath();
  ctx.roundRect(-22, -4, 44, 44, 9);
  ctx.fill();

  // Minimalist Japanese-inspired label
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(-18, 4, 36, 26);
  ctx.fillStyle = '#9D174D';
  ctx.font = '800 9px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GLOW', 0, 15);
  ctx.font = '700 7px -apple-system, system-ui, sans-serif';
  ctx.fillText('17-STEP', 0, 25);

  // Bottle neck + dropper cap
  ctx.fillStyle = '#FBCFE8';
  ctx.fillRect(-12, -36, 24, 12);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(-9, -54, 18, 19, 6);
  ctx.fill();

  // Falling glowing dew drop
  const dropY = -62 + ((t * 48) % 36);
  const dropA = Math.max(0, 1 - ((t * 48) % 36) / 36);
  ctx.fillStyle = `rgba(56, 189, 248, ${dropA})`;
  ctx.beginPath();
  ctx.arc(38, dropY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating 4-point k-beauty sparkles
  for (let i = 0; i < 10; i++) {
    const sx = ((i * 73 + t * 22) % (w - 24)) + 12;
    const sy = ((i * 41 + Math.sin(t * 2 + i) * 18) % (h - 30)) + 15;
    const sc = 4 + Math.sin(t * 5 + i) * 2.5;
    ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#EC4899';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sc);
    ctx.lineTo(sx + sc * 0.35, sy - sc * 0.35);
    ctx.lineTo(sx + sc, sy);
    ctx.lineTo(sx + sc * 0.35, sy + sc * 0.35);
    ctx.lineTo(sx, sy + sc);
    ctx.lineTo(sx - sc * 0.35, sy + sc * 0.35);
    ctx.lineTo(sx - sc, sy);
    ctx.lineTo(sx - sc * 0.35, sy - sc * 0.35);
    ctx.closePath();
    ctx.fill();
  }

  // Top floating tagline pill
  ctx.fillStyle = 'rgba(157, 23, 77, 0.88)';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 86, 10, 172, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 10px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✨ GLASS SKIN GUARANTEED ✨', w / 2, 24);
}

function drawPretzelScene(ctx, w, h, t) {
  // Warm golden bakery backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#FEF3C7');
  bg.addColorStop(1, '#FDBA74');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Rotating radiant sunburst beams
  ctx.save();
  ctx.translate(w / 2, h * 0.53);
  ctx.rotate(t * 0.4);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -180);
    ctx.lineTo(14, -180);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Giant bouncing golden-baked pretzel!
  ctx.save();
  ctx.translate(w / 2, h * 0.54 + Math.sin(t * 3.2) * 4);
  ctx.rotate(Math.sin(t * 1.8) * 0.12);
  const scale = 1 + Math.sin(t * 4) * 0.04;
  ctx.scale(scale, scale);

  // Pretzel twist strokes (outer dark crust + warm baked center)
  const drawTwist = (color, lw) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-44, 24);
    ctx.bezierCurveTo(-68, -28, -14, -56, 0, -14);
    ctx.bezierCurveTo(14, -56, 68, -28, 44, 24);
    ctx.bezierCurveTo(26, 48, -26, 48, -44, 24);
    ctx.stroke();

    // Crossed knot arms
    ctx.beginPath();
    ctx.moveTo(-36, 16);
    ctx.quadraticCurveTo(0, -16, 36, 16);
    ctx.stroke();
  };

  drawTwist('#78350F', 22);
  drawTwist('#B45309', 17);
  drawTwist('#D97706', 11);

  // Coarse white sea-salt crystals right on the pretzel!
  const salts = [[-36, -12], [-18, -28], [0, -10], [22, -26], [38, -8], [-22, 24], [18, 26], [0, 34]];
  ctx.fillStyle = '#FFFBEB';
  for (const [sx, sy] of salts) {
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  }
  ctx.restore();

  // Falling coarse salt flakes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 16; i++) {
    const sx = (i * 53 + 20) % w;
    const sy = (i * 37 + t * 42) % h;
    ctx.fillRect(sx, sy, 4, 4);
  }

  ctx.fillStyle = '#78350F';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 90, 10, 180, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 10px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🥨 MAXIMUM SALT • ZERO ADS 🥨', w / 2, 24);
}

function drawMathRunnerScene(ctx, w, h, t) {
  const cycle = t % 3.6;

  // Road backdrop
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, w, h);

  // Perspective bridge track
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(w * 0.25, 24);
  ctx.lineTo(w * 0.75, 24);
  ctx.lineTo(w * 0.92, h);
  ctx.lineTo(w * 0.08, h);
  ctx.closePath();
  ctx.fill();

  // Center lane dashes scrolling down
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 12]);
  ctx.lineDashOffset = -t * 90;
  ctx.beginPath();
  ctx.moveTo(w / 2, 24);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Two absurd gates: LEFT = x100 (blue), RIGHT = -999 (red)
  const gateY = 46 + Math.min(1, cycle / 2.1) * (h * 0.48);
  const gateW = w * 0.31;

  ctx.fillStyle = 'rgba(37, 99, 235, 0.88)';
  ctx.fillRect(w * 0.16, gateY, gateW, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 16px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('× 100', w * 0.16 + gateW / 2, gateY + 23);

  ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
  ctx.fillRect(w * 0.53, gateY, gateW, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('- 999', w * 0.53 + gateW / 2, gateY + 23);

  // Squad deliberately steered RIGHT into -999 by cartoon finger!
  const steer = Math.min(1, Math.max(0, (cycle - 0.5) / 1.1));
  const squadX = w * 0.45 + steer * (w * 0.24);
  const squadY = h * 0.78;
  const hitBadGate = cycle > 2.15;

  if (!hitBadGate) {
    ctx.fillStyle = '#38BDF8';
    for (let i = 0; i < 7; i++) {
      const ox = ((i % 3) - 1) * 10;
      const oy = Math.floor(i / 3) * 9;
      ctx.beginPath();
      ctx.arc(squadX + ox, squadY + oy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px -apple-system, system-ui, sans-serif';
    ctx.fillText('12', squadX, squadY - 12);
  } else {
    // Dramatic red FAIL banner!
    ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 84, h * 0.40, 168, 44, 12);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px -apple-system, system-ui, sans-serif';
    ctx.fillText('FAIL!! 😱', w / 2, h * 0.40 + 30);
  }

  // Cartoon finger dragging player into doom
  ctx.font = '26px -apple-system, system-ui, sans-serif';
  ctx.fillText('👆', squadX + 12, squadY + 34);
}

function drawPinRescueScene(ctx, w, h, t) {
  const cycle = t % 3.6;

  // Stone dungeon backdrop
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, w, h);

  // Chambers
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(24, 24, w - 48, h - 48);

  // Left top chamber: GOLD 💰
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(32, 32, w * 0.34, 42);
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('💰💰', 32 + w * 0.17, 60);

  // Right top chamber: BUBBLING LAVA 🌋
  const lavaPull = Math.min(1, Math.max(0, (cycle - 0.7) / 0.8));
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(w * 0.56, 32, w * 0.34, 42 + lavaPull * 66);
  ctx.fillStyle = '#FB923C';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.62 + i * 24, 52 + Math.sin(t * 6 + i) * 5, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left pin (stays closed)
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(24, 78);
  ctx.lineTo(w * 0.46, 78);
  ctx.stroke();

  // Right pin (pulled OUT by clueless finger!)
  const pinSlide = lavaPull * 85;
  ctx.strokeStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(w * 0.54 + pinSlide, 78);
  ctx.lineTo(w - 16 + pinSlide, 78);
  ctx.stroke();

  // Tiny stick king at bottom right
  ctx.font = '26px sans-serif';
  ctx.fillText(cycle > 1.55 ? '🥵' : '👑', w * 0.72, h * 0.76);
  ctx.font = '22px sans-serif';
  ctx.fillText('👆', w * 0.76 + pinSlide * 0.5, 96);

  if (cycle > 1.75) {
    ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 92, h * 0.42, 184, 38, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 17px -apple-system, system-ui, sans-serif';
    ctx.fillText('WHY IS THIS SO HARD?!', w / 2, h * 0.42 + 25);
  }
}

function drawIqPlayableScene(ctx, w, h, t, solved) {
  ctx.fillStyle = '#1E1B4B';
  ctx.fillRect(0, 0, w, h);

  // Two absurdly simple test tubes
  const t1x = w * 0.34;
  const t2x = w * 0.66;
  const ty = h * 0.28;

  for (const tx of [t1x, t2x]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(tx - 20, ty, 40, 86, [4, 4, 20, 20]);
    ctx.stroke();
  }

  // Single bright red ball
  const bx = solved ? t2x : t1x;
  const by = solved ? ty + 66 : ty + 66 + Math.sin(t * 6) * 4;
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(bx, by, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  if (!solved) {
    ctx.font = '24px sans-serif';
    ctx.fillText('👆', t2x + 4, ty + 30 + Math.sin(t * 5) * 6);
    ctx.fillStyle = '#FACC15';
    ctx.font = '900 13px -apple-system, system-ui, sans-serif';
    ctx.fillText('TAP ANYWHERE TO MOVE BALL!', w / 2, 24);
  } else {
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 84, h * 0.38, 168, 44, 12);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 19px -apple-system, system-ui, sans-serif';
    ctx.fillText('IQ: 420 🧠 GENIUS', w / 2, h * 0.38 + 29);
  }
}

/**
 * Plays a 4-second hilarious animated Parody Ad (unless user turned Parody Ads off in Settings!),
 * then invokes `onReward()`.
 */
export function showParodyRewardAd({ rewardLabel = 'Claim Reward', onReward, forcePreview = false } = {}) {
  if (!forcePreview && getSettings().parodyAds === false) {
    if (onReward) onReward();
    return;
  }

  const ad = AD_CATALOG[adRotationIndex % AD_CATALOG.length];
  adRotationIndex++;

  let rafId = null;
  let countdownTimer = null;
  let remaining = ad.durationSec;
  let iqSolved = false;
  let claimed = false;

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (countdownTimer) clearInterval(countdownTimer);
    rafId = null;
    countdownTimer = null;
  };

  openModal({
    title: ad.brand,
    dismissible: false,
    bodyHtml: `
      <div class="parody-ad-wrap">
        <div class="parody-ad-top">
          <span class="pill-badge warning">${ad.badge}</span>
          <span class="pill-badge" id="pad-countdown">⏳ ${remaining}s</span>
        </div>

        <div class="parody-canvas-box">
          <canvas id="pad-canvas" width="320" height="175"></canvas>
        </div>

        <p class="parody-tagline">${ad.tagline}</p>

        <div style="display:flex; flex-direction:column; gap:8px;">
          <button class="btn btn-secondary btn-sm btn-full" type="button" id="pad-fake-cta">${ad.cta}</button>
          <button class="btn btn-primary btn-full" type="button" id="pad-claim" disabled>
            Wait ${remaining}s…
          </button>
        </div>
      </div>
    `,
    onMount: (sheet) => {
      const canvas = sheet.querySelector('#pad-canvas');
      const ctx = canvas.getContext('2d');
      const cdEl = sheet.querySelector('#pad-countdown');
      const claimBtn = sheet.querySelector('#pad-claim');
      const fakeCta = sheet.querySelector('#pad-fake-cta');

      const unlockClaim = () => {
        remaining = 0;
        if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
        cdEl.textContent = '✓ Ready';
        cdEl.className = 'pill-badge success';
        claimBtn.disabled = false;
        claimBtn.textContent = `✓ ${rewardLabel}`;
      };

      fakeCta.addEventListener('click', () => {
        playBump();
        showToast(ad.ctaJoke, 'default', 2400);
      });

      if (ad.interactive) {
        canvas.style.cursor = 'pointer';
        canvas.addEventListener('click', () => {
          if (iqSolved) return;
          iqSolved = true;
          playBonus();
          unlockClaim();
        });
      }

      claimBtn.addEventListener('click', () => {
        if (claimed) return;
        claimed = true;
        cleanup();
        closeModal();
        playStep(8);
        if (onReward) onReward();
      });

      countdownTimer = setInterval(() => {
        remaining--;
        if (remaining <= 0) {
          unlockClaim();
        } else {
          cdEl.textContent = `⏳ ${remaining}s`;
          claimBtn.textContent = `Wait ${remaining}s…`;
        }
      }, 1000);

      const t0 = performance.now();
      const loop = (now) => {
        rafId = requestAnimationFrame(loop);
        const t = (now - t0) / 1000;
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        if (ad.id === 'skincare') drawSkincareScene(ctx, w, h, t);
        else if (ad.id === 'pretzels') drawPretzelScene(ctx, w, h, t);
        else if (ad.id === 'mathrunner') drawMathRunnerScene(ctx, w, h, t);
        else if (ad.id === 'pinrescue') drawPinRescueScene(ctx, w, h, t);
        else drawIqPlayableScene(ctx, w, h, t, iqSolved);
      };
      rafId = requestAnimationFrame(loop);
    },
  });
}
