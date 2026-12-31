// Full-Screen Aggressive Mobile-Game Interstitial Ad Player (100% Offline, Strictly Opt-In!)
// 8 full-bleed vertical animated ads, circular countdown ring, decoy Skip, End Card & in-ad App Store sheet.

import { getSettings } from './storage.js';
import { showToast, escapeHtml } from './ui.js';
import { playBonus, playBump, playStep, playWin, playPlaceQueen } from './audio.js';

let adRotationIndex = Math.floor(Math.random() * 8);

const AD_CATALOG = [
  {
    id: 'skincare',
    appName: 'GLOW-SAN 17-STEP',
    dev: 'Glow-San Tokyo Beauty Co.',
    category: '#1 in Lifestyle',
    rating: '4.9',
    ratingsCount: '914K',
    size: '4.8 GB',
    age: '4+',
    iconEmoji: '✨',
    iconBg: 'linear-gradient(135deg, #F472B6, #FB7185)',
    cta: 'SHOP NOW',
    ctaColor: '#EC4899',
    storeToast: '✨ Step 14 of 17 applied directly to your screen. Glow level +400%.',
    subtitle: '99.9% Snail Mucin · Glass Skin Overnight',
    reviews: [
      { user: '@DewQueen99', text: 'My forehead is now legally classified as a mirror. 17/10.' },
      { user: '@PorelessPatti', text: 'Used all 17 steps before bed and woke up glowing in the dark.' },
    ],
    durationSec: 5,
    interactive: false,
  },
  {
    id: 'pretzels',
    appName: 'PRETZEL KING SUPREME',
    dev: 'Pretzel King Bakery Holdings',
    category: '#1 in Food & Drink',
    rating: '5.0',
    ratingsCount: '1.2M',
    size: '620 MB',
    age: '4+',
    iconEmoji: '🥨',
    iconBg: 'linear-gradient(135deg, #F59E0B, #B45309)',
    cta: 'ORDER NOW',
    ctaColor: '#D97706',
    storeToast: '🥨 47 aggressively salted warm pretzels dispatched via Airplane Mode.',
    subtitle: 'Hot · Soft · Extra Coarse Sea Salt',
    reviews: [
      { user: '@SaltCraver', text: 'Delivered in 0.4 seconds. My phone smells like melted butter.' },
      { user: '@MallWalker88', text: 'Bought the cheese dip subscription. Zero regrets.' },
    ],
    durationSec: 5,
    interactive: false,
  },
  {
    id: 'mathrunner',
    appName: 'ARMY MATH CLASH 3D',
    dev: 'HyperClash Ultra 3D Ltd.',
    category: '#1 in Action',
    rating: '4.8',
    ratingsCount: '682K',
    size: '2.9 GB',
    age: '12+',
    iconEmoji: '⚔️',
    iconBg: 'linear-gradient(135deg, #2563EB, #DC2626)',
    cta: 'INSTALL',
    ctaColor: '#16A34A',
    storeToast: '⚔️ Squad deployed directly into the -999 gate. Good luck.',
    subtitle: 'Only 0.01% Can Reach Pink Level!',
    reviews: [
      { user: '@DefinitelyRealGuy', text: 'I finally beat Level 1 after 14 hours! So addictive!' },
      { user: '@MathPro2000', text: 'Why did the guy in the video pick -999?! Downloading now!!' },
    ],
    durationSec: 5,
    interactive: false,
  },
  {
    id: 'pinrescue',
    appName: 'KING RESCUE: LAVA',
    dev: 'Royal Drama Studios',
    category: '#2 in Strategy',
    rating: '4.7',
    ratingsCount: '530K',
    size: '1.8 GB',
    age: '9+',
    iconEmoji: '👑',
    iconBg: 'linear-gradient(135deg, #F97316, #991B1B)',
    cta: 'SAVE HIM',
    ctaColor: '#EF4444',
    storeToast: '👑 The King stepped back into the lava anyway. Try again!',
    subtitle: 'Pull the Right Pin · Save the Kingdom!',
    reviews: [
      { user: '@RoyalGuard', text: 'HE WAS LITERALLY STANDING NEXT TO LAVA!! 5 stars.' },
      { user: '@PinMaster', text: 'Actual gameplay is 100% definitely pin pulling (trust).' },
    ],
    durationSec: 5,
    interactive: false,
  },
  {
    id: 'iq999',
    appName: 'COLOR SORT: IQ 999',
    dev: 'BrainMax Ultra Puzzles',
    category: '#1 in Trivia',
    rating: '4.9',
    ratingsCount: '410K',
    size: '890 MB',
    age: '4+',
    iconEmoji: '🧪',
    iconBg: 'linear-gradient(135deg, #6366F1, #EC4899)',
    cta: 'PLAY FREE',
    ctaColor: '#10B981',
    storeToast: '🧠 Official Genius Certificate #42069 added to your imagination.',
    subtitle: '99.8% FAIL THIS TEST!! Try Right Now',
    reviews: [
      { user: '@GeniusMind', text: 'I moved the one red ball and Harvard called me immediately.' },
      { user: '@TubeWizard', text: 'My IQ jumped from 94 to 420 in two seconds.' },
    ],
    durationSec: 5,
    interactive: true,
  },
  {
    id: 'frozenmansion',
    appName: 'FROZEN MANSION DRAMA',
    dev: 'Mansion Drama Interactive',
    category: '#1 in Simulation',
    rating: '4.6',
    ratingsCount: '805K',
    size: '3.4 GB',
    age: '12+',
    iconEmoji: '🥶',
    iconBg: 'linear-gradient(135deg, #0284C7, #1E3A8A)',
    cta: 'FIX CABIN',
    ctaColor: '#2563EB',
    storeToast: '❄️ Cabin thermostat upgraded from -420°C to -419°C!',
    subtitle: 'Help Them Survive the -420°C Blizzard!',
    reviews: [
      { user: '@InteriorPro', text: 'Why did they smash the roof during a blizzard?! Downloading immediately.' },
      { user: '@CozyBuilder', text: 'Installed a fireplace and accidentally opened a portal.' },
    ],
    durationSec: 5,
    interactive: false,
  },
  {
    id: 'megacash',
    appName: 'MEGA CASH BLITZ 777',
    dev: 'Totally Legit Riches Inc.',
    category: '#1 in Casino',
    rating: '5.0',
    ratingsCount: '2.4M',
    size: '540 MB',
    age: '17+',
    iconEmoji: '💸',
    iconBg: 'linear-gradient(135deg, #16A34A, #CA8A04)',
    cta: 'CASH OUT',
    ctaColor: '#22C55E',
    storeToast: '💸 $9,999,999.00 deposited into your Imaginary FunBucks™ vault!',
    subtitle: 'Win $9,999,999* (*In Monopoly Coins)',
    reviews: [
      { user: '@BillionaireBob', text: 'Cashed out 47 trillion FunBucks before breakfast!!' },
      { user: '@LuckySpin99', text: 'Zero real dollars earned, 100% dopamine achieved.' },
    ],
    durationSec: 5,
    interactive: false,
  },
  {
    id: 'logicmafia',
    appName: 'LOGIC MAFIA: BOSS 99',
    dev: 'City Boss Syndicate Games',
    category: '#1 in Role Playing',
    rating: '4.8',
    ratingsCount: '1.1M',
    size: '4.1 GB',
    age: '12+',
    iconEmoji: '🕶️',
    iconBg: 'linear-gradient(135deg, #7C3AED, #111827)',
    cta: 'BECOME BOSS',
    ctaColor: '#9333EA',
    storeToast: '🕶️ Promoted from Lv.1 Crook to Lv.99 Boss. That’s how logic works.',
    subtitle: "Lv.1 Crook → Lv.99 Boss · That's How Logic Works",
    reviews: [
      { user: '@BossLevel99', text: 'Picked up a pretzel on the street and instantly got a mansion.' },
      { user: '@CityKing', text: 'Lv.9999 Grandma is way too overpowered. 5 stars.' },
    ],
    durationSec: 5,
    interactive: false,
  },
];

// ─────────────────────────────────────────────────────────────
// 8 Full-Bleed Vertical 360×540 Animated Ad Canvases
// ─────────────────────────────────────────────────────────────

function drawHeaderBanner(ctx, w, y, text, bg = '#EF4444', fg = '#FFFFFF') {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(18, y, w - 36, 38, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '900 15px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, y + 24);
  ctx.restore();
}

function drawStamp(ctx, w, y, text, color = '#DC2626', rot = -0.08) {
  ctx.save();
  ctx.translate(w / 2, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-124, -30, 248, 60, 14);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 26px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, 9);
  ctx.restore();
}

function drawSkincareScene(ctx, w, h, t) {
  // Luxe Japanese / Korean beauty sakura-pearl backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#FDF2F8');
  bg.addColorStop(0.5, '#FCE7F3');
  bg.addColorStop(1, '#E0F2FE');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top sensationalist headline
  drawHeaderBanner(ctx, w, 64, '✨ DERMATOLOGISTS ARE SHOOK ✨', '#BE185D', '#FFFFFF');

  // BEFORE / AFTER split face comparison box!
  const bx = 26;
  const by = 114;
  const bw = w - 52;
  const bh = 148;
  const split = bx + bw * (0.5 + Math.sin(t * 2.1) * 0.36);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 18);
  ctx.clip();

  // BEFORE half (dry beige)
  ctx.fillStyle = '#D6D3D1';
  ctx.fillRect(bx, by, bw, bh);
  // AFTER half (blinding iridescent glass skin!)
  const afterGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  afterGrad.addColorStop(0, '#FBCFE8');
  afterGrad.addColorStop(0.5, '#FFF1F2');
  afterGrad.addColorStop(1, '#BAE6FD');
  ctx.fillStyle = afterGrad;
  ctx.fillRect(split, by, bx + bw - split, bh);

  // Cute stylized face in center
  const cx = w / 2;
  const cy = by + 78;
  // Left (Before) face
  ctx.fillStyle = '#E7E5E4';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  // Right (After) glossy highlight
  ctx.save();
  ctx.beginPath();
  ctx.rect(split, by, bx + bw - split, bh);
  ctx.clip();
  const faceGlow = ctx.createRadialGradient(cx - 12, cy - 16, 4, cx, cy, 52);
  faceGlow.addColorStop(0, '#FFFFFF');
  faceGlow.addColorStop(0.45, '#FFE4E6');
  faceGlow.addColorStop(1, '#F9A8D4');
  ctx.fillStyle = faceGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  // Specular glass-skin beam!
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.ellipse(cx + 18, cy - 14, 12, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eyes + smile
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(cx - 16, cy - 6, 4.5, 0, Math.PI * 2);
  ctx.arc(cx + 16, cy - 6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9D174D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy + 6, 13, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Labels
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.beginPath();
  ctx.roundRect(bx + 10, by + 10, 92, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 10px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEFORE: 0% DEW', bx + 56, by + 24);

  ctx.fillStyle = 'rgba(219,39,119,0.9)';
  ctx.beginPath();
  ctx.roundRect(bx + bw - 114, by + 10, 104, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AFTER: GLASS ✨', bx + bw - 62, by + 24);

  // Sweeping divider line + handle
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(split, by);
  ctx.lineTo(split, by + bh);
  ctx.stroke();
  ctx.fillStyle = '#EC4899';
  ctx.beginPath();
  ctx.arc(split, by + bh / 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 11px sans-serif';
  ctx.fillText('↔', split, by + bh / 2 + 4);
  ctx.restore();

  // Giant floating dropper serum bottle below!
  ctx.save();
  ctx.translate(w / 2, 366 + Math.sin(t * 2.8) * 7);
  const aura = 1 + Math.sin(t * 4) * 0.08;
  for (let r = 3; r >= 1; r--) {
    ctx.beginPath();
    ctx.arc(0, 8, r * 36 * aura, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(236, 72, 153, ${0.08 * (4 - r)})`;
    ctx.fill();
  }

  // Bottle
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#EC4899';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-38, -36, 76, 98, 16);
  ctx.fill();
  ctx.stroke();

  const serGrad = ctx.createLinearGradient(0, -10, 0, 58);
  serGrad.addColorStop(0, '#FDE68A');
  serGrad.addColorStop(1, '#F9A8D4');
  ctx.fillStyle = serGrad;
  ctx.beginPath();
  ctx.roundRect(-32, -8, 64, 64, 12);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(-26, 4, 52, 36);
  ctx.fillStyle = '#9D174D';
  ctx.font = '900 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GLOW-SAN', 0, 19);
  ctx.font = '800 8px -apple-system, system-ui, sans-serif';
  ctx.fillText('STEP 14 / 17', 0, 32);

  // Dropper cap
  ctx.fillStyle = '#FBCFE8';
  ctx.fillRect(-16, -50, 32, 14);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(-12, -74, 24, 25, 8);
  ctx.fill();

  // Falling glowing dew drop
  const dy = -80 + ((t * 58) % 48);
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(54, dy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating sakura petals & sparkles
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 67 + t * 28) % (w - 20)) + 10;
    const sy = ((i * 83 + t * 34) % (h - 110)) + 50;
    ctx.fillStyle = i % 3 === 0 ? '#F472B6' : i % 3 === 1 ? '#F59E0B' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5 + Math.sin(t * 5 + i) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flashing bottom hype pills
  const pulse = 1 + Math.sin(t * 7) * 0.04;
  ctx.save();
  ctx.translate(w / 2, 466);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#9D174D';
  ctx.beginPath();
  ctx.roundRect(-142, -18, 284, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 12px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('99.9% SNAIL MUCIN · CLOUD DEW SERUM', 0, 4);
  ctx.restore();
}

function drawPretzelScene(ctx, w, h, t) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#FEF3C7');
  bg.addColorStop(0.55, '#FDBA74');
  bg.addColorStop(1, '#EA580C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Rotating golden sunburst rays
  ctx.save();
  ctx.translate(w / 2, 265);
  ctx.rotate(t * 0.55);
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 8);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-22, -340);
    ctx.lineTo(22, -340);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawHeaderBanner(ctx, w, 64, '🥨 HOT. SOFT. AGGRESSIVELY SALTED.', '#78350F', '#FEF3C7');

  // Rising steam plumes
  ctx.strokeStyle = 'rgba(255,255,255,0.58)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let s = -1; s <= 1; s++) {
    const sx = w / 2 + s * 46;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const py = 185 - k * 3;
      const px = sx + Math.sin(t * 4 + k * 0.35 + s) * 9;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Gigantic bouncing knotted Bavarian pretzel
  ctx.save();
  ctx.translate(w / 2, 255 + Math.sin(t * 3.8) * 8);
  ctx.rotate(Math.sin(t * 2.1) * 0.13);
  const sc = 1.48 + Math.sin(t * 5) * 0.06;
  ctx.scale(sc, sc);

  const drawKnot = (color, lw) => {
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
    ctx.beginPath();
    ctx.moveTo(-36, 16);
    ctx.quadraticCurveTo(0, -16, 36, 16);
    ctx.stroke();
  };

  drawKnot('#451A03', 24);
  drawKnot('#92400E', 19);
  drawKnot('#D97706', 12);
  drawKnot('#F59E0B', 5);

  // Chunky glistening sea salt crystals
  const salts = [[-36, -12], [-18, -28], [0, -10], [22, -26], [38, -8], [-22, 24], [18, 26], [0, 34], [-42, 8], [42, 10]];
  ctx.fillStyle = '#FFFBEB';
  for (const [sx, sy] of salts) {
    ctx.fillRect(sx - 3.5, sy - 3.5, 7, 7);
  }
  ctx.restore();

  // Animated bubbling molten cheddar cheese dip cup!
  const cupY = 408;
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 58, cupY - 12);
  ctx.lineTo(w / 2 + 58, cupY - 12);
  ctx.lineTo(w / 2 + 44, cupY + 46);
  ctx.lineTo(w / 2 - 44, cupY + 46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Molten cheddar rim
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.ellipse(w / 2, cupY - 12, 58, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cheese bubbles
  ctx.fillStyle = '#FEF08A';
  for (let b = 0; b < 4; b++) {
    const r = 4 + Math.abs(Math.sin(t * 4 + b * 1.6)) * 5;
    ctx.beginPath();
    ctx.arc(w / 2 - 30 + b * 20, cupY - 12 + Math.sin(t * 3 + b) * 3, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#78350F';
  ctx.font = '900 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIQUID GOLD', w / 2, cupY + 20);
  ctx.font = '800 9px -apple-system, system-ui, sans-serif';
  ctx.fillText('CHEDDAR DIP', w / 2, cupY + 34);

  // Flying coarse salt shower
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 24; i++) {
    const sx = (i * 47 + 15) % w;
    const sy = (i * 61 + t * 88) % h;
    ctx.fillRect(sx, sy, 5, 5);
  }

  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.roundRect(24, 464, w - 48, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '900 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚡ 99% OF VIEWERS NOW CRAVE A PRETZEL', w / 2, 483);
}

function drawMathRunnerScene(ctx, w, h, t) {
  const cycle = t % 3.6;
  const hitBad = cycle > 2.15;

  ctx.save();
  if (hitBad && cycle < 2.65) {
    ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
  }

  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, w, h);

  // Classic MOM vs DAD mobile ad split header!
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 56, w / 2, 36);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(w / 2, 56, w / 2, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 14px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOM: LV.999 🧠', w * 0.25, 79);
  ctx.fillText('DAD: LV.1 💀', w * 0.75, 79);

  // 3D perspective bridge
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(w * 0.22, 100);
  ctx.lineTo(w * 0.78, 100);
  ctx.lineTo(w * 0.96, h);
  ctx.lineTo(w * 0.04, h);
  ctx.closePath();
  ctx.fill();

  // Scrolling center dashes
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 16]);
  ctx.lineDashOffset = -t * 160;
  ctx.beginPath();
  ctx.moveTo(w / 2, 100);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Giant Red Boss at top of track
  ctx.font = '56px sans-serif';
  ctx.fillText('👹', w / 2, 154);
  ctx.fillStyle = '#EF4444';
  ctx.font = '900 15px -apple-system, system-ui, sans-serif';
  ctx.fillText('BOSS: 500', w / 2, 174);

  // Giant approaching gates: LEFT = ×100 (blue), RIGHT = -999 (red)
  const prog = Math.min(1, cycle / 2.1);
  const gateY = 175 + prog * 215;
  const gateScale = 0.65 + prog * 0.45;
  const gw = 128 * gateScale;
  const gh = 54 * gateScale;

  ctx.fillStyle = 'rgba(37, 99, 235, 0.92)';
  ctx.fillRect(w / 2 - gw - 8, gateY, gw, gh);
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 3;
  ctx.strokeRect(w / 2 - gw - 8, gateY, gw, gh);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${Math.round(22 * gateScale)}px -apple-system, system-ui, sans-serif`;
  ctx.fillText('× 100', w / 2 - gw / 2 - 8, gateY + gh * 0.65);

  ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
  ctx.fillRect(w / 2 + 8, gateY, gw, gh);
  ctx.strokeStyle = '#FCA5A5';
  ctx.strokeRect(w / 2 + 8, gateY, gw, gh);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('- 999', w / 2 + gw / 2 + 8, gateY + gh * 0.65);

  // Squad deliberately swiped STRAIGHT into -999!
  const steer = Math.min(1, Math.max(0, (cycle - 0.55) / 1.05));
  const sx = w * 0.42 + steer * (w * 0.30);
  const sy = 430;

  if (!hitBad) {
    for (let i = 0; i < 12; i++) {
      const ox = ((i % 4) - 1.5) * 14;
      const oy = Math.floor(i / 4) * 14 + Math.sin(t * 14 + i) * 3;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(sx + ox, sy + oy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px -apple-system, system-ui, sans-serif';
    ctx.fillText('15', sx, sy - 16);
  } else {
    drawStamp(ctx, w, 290, 'FAIL!! 😱', '#DC2626', -0.09);
    drawHeaderBanner(ctx, w, 354, 'WHY DID YOU PICK -999?! 😭', '#FACC15', '#111827');
  }

  // Bouncing cartoon pointer
  ctx.font = '40px sans-serif';
  ctx.fillText('👆', sx + 14, sy + 64);
  ctx.restore();
}

function drawPinRescueScene(ctx, w, h, t) {
  const cycle = t % 3.6;
  const lavaPull = Math.min(1, Math.max(0, (cycle - 0.7) / 0.8));
  const fried = cycle > 1.55;

  ctx.save();
  if (fried && cycle < 2.1) {
    ctx.translate((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
  }

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, w, h);

  drawHeaderBanner(ctx, w, 64, '🔥 SAVE THE KING!! ONLY 1% SOLVE!', '#DC2626', '#FFFFFF');

  // Stone castle dungeon frame
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(24, 118, w - 48, 355, 18);
  ctx.fill();
  ctx.stroke();

  // Center dividing stone wall
  ctx.fillStyle = '#475569';
  ctx.fillRect(w / 2 - 6, 118, 12, 165);

  // Left top chamber: GOLD TREASURE 💰
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(32, 126, w / 2 - 42, 130);
  ctx.font = '38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('💰💎', 32 + (w / 2 - 42) / 2, 204);

  // Right top chamber: BUBBLING LAVA 🌋
  const lavaH = 130 + lavaPull * 175;
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(w / 2 + 10, 126, w / 2 - 42, lavaH);
  ctx.fillStyle = '#FB923C';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(w / 2 + 28 + (i % 3) * 40, 152 + Math.floor(i / 3) * 44 + Math.sin(t * 7 + i) * 7, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left pin (stays closed)
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(18, 266);
  ctx.lineTo(w / 2 - 12, 266);
  ctx.stroke();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(18, 266, 14, 0, Math.PI * 2);
  ctx.fill();

  // Right pin (pulled OUT by clueless finger!)
  const slide = lavaPull * 130;
  ctx.strokeStyle = '#FB923C';
  ctx.beginPath();
  ctx.moveTo(w / 2 + 12 + slide, 266);
  ctx.lineTo(w - 18 + slide, 266);
  ctx.stroke();
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.arc(w - 18 + slide, 266, 14, 0, Math.PI * 2);
  ctx.fill();

  // King trapped at bottom right!
  ctx.font = '56px sans-serif';
  ctx.fillText(fried ? '🥵' : '👑', w * 0.72, 434);
  if (!fried) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(w * 0.48, 344, 118, 34, 12);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 15px -apple-system, system-ui, sans-serif';
    ctx.fillText('HELP ME!!', w * 0.48 + 59, 366);
  }

  // Clueless animated hand pulling the LAVA pin
  ctx.font = '38px sans-serif';
  ctx.fillText('👆', w * 0.8 + slide * 0.45, 304);

  if (cycle > 1.7) {
    drawStamp(ctx, w, 285, 'FAIL!! 🌋', '#DC2626', 0.07);
  }
  ctx.restore();
}

function drawIqPlayableScene(ctx, w, h, t, solved) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1E1B4B');
  bg.addColorStop(1, '#312E81');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawHeaderBanner(
    ctx,
    w,
    64,
    solved ? '🎉 CERTIFIED GENIUS UNLOCKED! 🎉' : '🧠 99.8% FAIL THIS IQ TEST!!',
    solved ? '#10B981' : '#F59E0B',
    solved ? '#FFFFFF' : '#111827'
  );

  ctx.fillStyle = '#E0E7FF';
  ctx.font = '800 15px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    solved ? 'Tap top-right ✕ to claim reward!' : 'TAP ANYWHERE TO SORT THE RED BALL!',
    w / 2,
    132
  );

  // Two gigantic neon glass test tubes
  const t1x = w * 0.31;
  const t2x = w * 0.69;
  const ty = 175;
  const tw = 74;
  const th = 205;

  for (const tx of [t1x, t2x]) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(tx - tw / 2, ty, tw, th, [8, 8, 36, 36]);
    ctx.fill();
    ctx.stroke();
  }

  // Single bright glossy red ball
  const bx = solved ? t2x : t1x;
  const by = solved ? ty + th - 36 : ty + th - 36 + Math.sin(t * 7) * 9;
  const ballGrad = ctx.createRadialGradient(bx - 10, by - 10, 4, bx, by, 28);
  ballGrad.addColorStop(0, '#FCA5A5');
  ballGrad.addColorStop(0.5, '#EF4444');
  ballGrad.addColorStop(1, '#991B1B');
  ctx.fillStyle = ballGrad;
  ctx.beginPath();
  ctx.arc(bx, by, 26, 0, Math.PI * 2);
  ctx.fill();

  if (!solved) {
    // Glowing dashed arrow pointing straight to empty tube
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(t1x, ty - 14);
    ctx.quadraticCurveTo(w / 2, ty - 55, t2x, ty - 14);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '48px sans-serif';
    ctx.fillText('👆', t2x + 6, ty + 78 + Math.sin(t * 6) * 14);

    // Pulsing PLAYABLE badge
    const p = 1 + Math.sin(t * 6) * 0.05;
    ctx.save();
    ctx.translate(w / 2, 444);
    ctx.scale(p, p);
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.roundRect(-126, -24, 252, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px -apple-system, system-ui, sans-serif';
    ctx.fillText('👆 TAP TO PLAY NOW', 0, 7);
    ctx.restore();
  } else {
    drawStamp(ctx, w, 280, 'IQ: 420 🧠', '#10B981', -0.05);
    // Confetti dots
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ['#FACC15', '#38BDF8', '#F472B6', '#34D399'][i % 4];
      ctx.fillRect((i * 49 + t * 50) % w, (i * 73 + t * 120) % h, 8, 8);
    }
  }
}

function drawFrozenMansionScene(ctx, w, h, t) {
  const cycle = t % 3.8;
  const smashed = cycle > 1.75;

  ctx.save();
  if (smashed && cycle < 2.25) {
    ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
  }

  // Freezing blizzard sky
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0C4A6E');
  bg.addColorStop(1, '#38BDF8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawHeaderBanner(ctx, w, 64, '❄️ HELP THEM SURVIVE THE BLIZZARD!', '#0284C7', '#FFFFFF');

  // Thermometer badge top-left
  const temp = smashed ? '-420°C' : '-42°C';
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(22, 114, 112, 34, 12);
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.font = '900 17px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`🌡️ ${temp}`, 78, 137);

  // Rickety wooden cabin
  const cx = w / 2;
  const cy = 268;
  ctx.fillStyle = '#78350F';
  ctx.fillRect(cx - 110, cy - 30, 220, 140);
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 110, cy - 30, 220, 140);

  // Broken window letting snow in
  ctx.fillStyle = '#0EA5E9';
  ctx.fillRect(cx + 32, cy - 8, 52, 48);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 32, cy - 8);
  ctx.lineTo(cx + 68, cy + 40);
  ctx.moveTo(cx + 84, cy + 10);
  ctx.lineTo(cx + 42, cy + 28);
  ctx.stroke();

  // Roof (collapses into snow when smashed!)
  if (!smashed) {
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.moveTo(cx - 130, cy - 28);
    ctx.lineTo(cx, cy - 110);
    ctx.lineTo(cx + 130, cy - 28);
    ctx.closePath();
    ctx.fill();
  } else {
    // Snow avalanche flooding inside cabin!!
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.arc(cx, cy + 75, 118, Math.PI, 0);
    ctx.fill();
  }

  // Shivering homeowner inside
  const shiver = Math.sin(t * 42) * 4;
  ctx.font = '56px sans-serif';
  ctx.fillText(smashed ? '🧊' : '🥶', cx - 32 + shiver, cy + 76);

  // Two absurd choice buttons at bottom!
  const bY = 412;
  // Left choice: FIX WINDOW (ignored!)
  ctx.fillStyle = '#16A34A';
  ctx.beginPath();
  ctx.roundRect(22, bY, 148, 56, 16);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 14px -apple-system, system-ui, sans-serif';
  ctx.fillText('🔧 FIX WINDOW', 96, bY + 33);

  // Right choice: SMASH ROOF (picked!!)
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.roundRect(w - 170, bY, 148, 56, 16);
  ctx.fill();
  ctx.strokeStyle = smashed ? '#FACC15' : '#FFFFFF';
  ctx.lineWidth = smashed ? 5 : 3;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('🔨 SMASH ROOF', w - 96, bY + 33);

  // Clueless finger slamming SMASH ROOF
  const handX = w * 0.52 + Math.min(1, cycle / 1.3) * (w * 0.25);
  const handY = bY + 48 - (cycle > 1.4 && cycle < 1.85 ? 14 : 0);
  ctx.font = '40px sans-serif';
  ctx.fillText('👆', handX, handY + 26);

  // Driving diagonal snowstorm
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 42; i++) {
    const sx = (w - ((i * 59 + t * 180) % w));
    const sy = (i * 43 + t * 210) % h;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (smashed) {
    drawStamp(ctx, w, 250, 'FAIL!! ❄️', '#DC2626', -0.09);
  }
  ctx.restore();
}

function drawMegaCashScene(ctx, w, h, t) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#052E16');
  bg.addColorStop(0.5, '#14532D');
  bg.addColorStop(1, '#022C22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Raining green bills & gold coins
  ctx.font = '26px sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 20; i++) {
    const rx = (i * 63 + 20) % w;
    const ry = (i * 91 + t * 145) % (h + 40) - 20;
    ctx.fillText(i % 2 === 0 ? '💵' : '🪙', rx, ry);
  }

  // Sliding fake iOS bank notification!
  const slideIn = Math.min(1, (t % 3.2) * 3);
  const notifY = 62 + (slideIn - 1) * 40;
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.roundRect(18, notifY, w - 36, 56, 16);
  ctx.fill();
  ctx.fillStyle = '#16A34A';
  ctx.font = '900 12px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏦 BANK ALERT · NOW', 34, notifY + 21);
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 13px -apple-system, system-ui, sans-serif';
  ctx.fillText('+$9,999,999.00 DEPOSITED* (*FunBucks)', 34, notifY + 42);

  // Giant glowing LED cash counter climbing uncontrollably!
  ctx.textAlign = 'center';
  const amount = Math.floor(420000 + (t * 1847291) % 9500000);
  ctx.fillStyle = '#052E16';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(22, 168, w - 44, 108, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#86EFAC';
  ctx.font = '800 12px -apple-system, system-ui, sans-serif';
  ctx.fillText('YOUR IMAGINARY BALANCE', w / 2, 196);
  ctx.fillStyle = '#FACC15';
  ctx.font = '900 34px -apple-system, system-ui, sans-serif';
  ctx.fillText(`$${amount.toLocaleString()}`, w / 2, 246);

  // Slot reels spinning 7-7-7!
  const reelY = 304;
  for (let r = 0; r < 3; r++) {
    const rx = w / 2 + (r - 1) * 92;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(rx - 36, reelY, 72, 82, 14);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#DC2626';
    ctx.font = '900 46px -apple-system, system-ui, sans-serif';
    ctx.fillText('7', rx, reelY + 58);
  }

  // Pulsing CASH OUT CTA inside canvas
  const p = 1 + Math.sin(t * 8) * 0.06;
  ctx.save();
  ctx.translate(w / 2, 444);
  ctx.scale(p, p);
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.roundRect(-130, -26, 260, 52, 26);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 20px -apple-system, system-ui, sans-serif';
  ctx.fillText('💰 CASH OUT $0.00 NOW!', 0, 7);
  ctx.restore();
}

function drawLogicMafiaScene(ctx, w, h, t) {
  const cycle = t % 4.0;
  const stage = cycle < 1.35 ? 0 : cycle < 2.7 ? 1 : 2;

  // Neon crime-city skyline
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(0.6, '#3B0764');
  bg.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // City buildings silhouette
  ctx.fillStyle = '#090D1A';
  const heights = [150, 210, 130, 240, 180, 160, 220, 140];
  for (let i = 0; i < heights.length; i++) {
    ctx.fillRect(i * 46, h - heights[i] - 90, 42, heights[i] + 90);
  }

  drawHeaderBanner(ctx, w, 64, "🕶️ THAT'S HOW LOGIC WORKS!", '#9333EA', '#FFFFFF');

  // Neon street floor
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 385, w, 160);
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 385);
  ctx.lineTo(w, 385);
  ctx.stroke();

  ctx.textAlign = 'center';
  if (stage === 0) {
    // Lv.1 Crook walking toward glowing stack of cash + pretzel
    const px = 88 + (cycle / 1.35) * 85;
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(px - 44, 218, 88, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 13px -apple-system, system-ui, sans-serif';
    ctx.fillText('Lv.1 CROOK', px, 235);
    ctx.font = '68px sans-serif';
    ctx.fillText('🧍', px, 336);

    ctx.font = '46px sans-serif';
    ctx.fillText('💵🥨', 265, 344 + Math.sin(t * 7) * 6);
  } else if (stage === 1) {
    // INSTANT EVOLUTION TO LV.99 BOSS!!
    ctx.save();
    ctx.translate(w / 2, 290);
    ctx.rotate(t * 1.4);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-18, -190);
      ctx.lineTo(18, -190);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 74, 156, 148, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = '900 18px -apple-system, system-ui, sans-serif';
    ctx.fillText('👑 Lv.99 BOSS', w / 2, 179);

    ctx.font = '96px sans-serif';
    ctx.fillText('😎', w / 2, 326);
    ctx.font = '32px sans-serif';
    ctx.fillText('✨ 💎 ✨', w / 2, 376);
  } else {
    // BONKED BY LV.9999 GRANDMA!!
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 96, 146, 192, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 16px -apple-system, system-ui, sans-serif';
    ctx.fillText('⚡ Lv.9999 GRANDMA', w / 2, 169);

    ctx.font = '88px sans-serif';
    ctx.fillText('👵👜', w / 2 + 12, 310);
    ctx.font = '46px sans-serif';
    ctx.fillText('😵', 82, 355);

    drawStamp(ctx, w, 428, 'LEVEL UP NOW!', '#FACC15', -0.05);
  }
}

// ─────────────────────────────────────────────────────────────
// Full-Screen Interstitial Ad Controller
// ─────────────────────────────────────────────────────────────

export function showParodyRewardAd({ rewardLabel = 'Claim Reward', onReward, forcePreview = false } = {}) {
  if (!forcePreview && getSettings().parodyAds === false) {
    if (onReward) onReward();
    return;
  }

  const ad = AD_CATALOG[adRotationIndex % AD_CATALOG.length];
  adRotationIndex++;

  const totalSec = ad.durationSec;
  let remaining = totalSec;
  let iqSolved = false;
  let unlocked = false;
  let claimed = false;
  let adMuted = false;
  let rafId = null;
  let tickTimer = null;

  const overlay = document.createElement('div');
  overlay.className = 'ad-takeover';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', ad.appName);

  const ringCirc = 2 * Math.PI * 14; // r = 14 -> ~88px

  overlay.innerHTML = `
    <div class="ad-stage">
      <canvas class="ad-canvas" id="ad-canvas" width="360" height="540"></canvas>

      <!-- Top Authentic Mobile Ad Chrome -->
      <div class="ad-topbar">
        <div class="ad-top-left">
          <span class="ad-pill-tag">AD</span>
          <button class="ad-chip-btn" type="button" id="ad-mute" aria-label="Toggle Ad Sound">🔊</button>
          <button class="ad-chip-btn" type="button" id="ad-info" aria-label="Ad Information">ⓘ</button>
        </div>

        <div class="ad-top-right">
          <button class="ad-skip-decoy" type="button" id="ad-skip-decoy">Skip ›</button>
          <button class="ad-close-ring" type="button" id="ad-close-btn" aria-label="Close Ad">
            <svg viewBox="0 0 36 36">
              <circle class="ad-ring-bg" cx="18" cy="18" r="14"></circle>
              <circle class="ad-ring-fg" id="ad-ring-fg" cx="18" cy="18" r="14"
                stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="0"></circle>
            </svg>
            <span class="ad-ring-label" id="ad-ring-label">${remaining}</span>
          </button>
        </div>
      </div>

      <!-- Impatient tap warning banner -->
      <div class="ad-warn-banner" id="ad-warn-banner"></div>

      <!-- Iconic Mobile Ad End-Card Overlay (appears at 0s) -->
      <div class="ad-endcard" id="ad-endcard">
        <div class="ad-endcard-reward">✓ Reward Granted — Tap ✕ above or Claim below</div>
        <div class="ad-endcard-icon" style="background:${ad.iconBg};">${ad.iconEmoji}</div>
        <div class="ad-endcard-title">${escapeHtml(ad.appName)}</div>
        <div class="ad-endcard-sub">${escapeHtml(ad.subtitle)}</div>
        <div class="ad-endcard-stars">★★★★★ <span>${ad.rating} (${ad.ratingsCount}) · FREE</span></div>
        <button class="ad-endcard-cta" type="button" id="ad-end-install" style="background:${ad.ctaColor};">
          ${escapeHtml(ad.cta)} — FREE
        </button>
        <button class="ad-endcard-claim" type="button" id="ad-end-claim">
          ✕ ${escapeHtml(rewardLabel)}
        </button>
      </div>

      <!-- Sticky App Store Bottom Banner (During Video) -->
      <div class="ad-bottom-card" id="ad-bottom-card">
        <div class="ad-app-icon" style="background:${ad.iconBg};">${ad.iconEmoji}</div>
        <div class="ad-app-meta">
          <div class="ad-app-name">${escapeHtml(ad.appName)}</div>
          <div class="ad-app-sub">★★★★★ ${ad.rating} · FREE · ${escapeHtml(ad.category)}</div>
        </div>
        <button class="ad-get-btn" type="button" id="ad-get-btn" style="background:${ad.ctaColor};">
          ${escapeHtml(ad.cta)}
        </button>
      </div>

      <!-- Bottom Glowing Progress Bar -->
      <div class="ad-progress-track">
        <div class="ad-progress-fill" id="ad-progress-fill"></div>
      </div>

      <!-- Fake In-App iOS Store Hijack Sheet -->
      <div class="ad-store-sheet" id="ad-store-sheet">
        <div class="ad-store-bar">
          <span class="ad-store-done" id="ad-store-done">Done</span>
          <span class="ad-store-brand">App Store</span>
          <span style="width:40px;"></span>
        </div>
        <div class="ad-store-head">
          <div class="ad-store-icon" style="background:${ad.iconBg};">${ad.iconEmoji}</div>
          <div style="flex:1; min-width:0;">
            <div class="ad-store-title">${escapeHtml(ad.appName)}</div>
            <div class="ad-store-dev">${escapeHtml(ad.dev)}</div>
            <div style="display:flex; align-items:center; gap:8px; margin-top:8px;">
              <button class="ad-store-get" type="button" id="ad-store-get">GET</button>
              <span style="font-size:10px; color:#94A3B8; font-weight:700;">In-App Purchases</span>
            </div>
          </div>
        </div>
        <div class="ad-store-stats">
          <div><strong>${ad.rating} ★</strong><span>${ad.ratingsCount} Ratings</span></div>
          <div><strong>${ad.age}</strong><span>Age</span></div>
          <div><strong>${escapeHtml(ad.category.split(' ')[0])}</strong><span>Chart</span></div>
          <div><strong>${ad.size}</strong><span>Size</span></div>
        </div>
        <div class="ad-store-reviews">
          ${ad.reviews
            .map(
              (r) => `
                <div class="ad-store-review">
                  <div class="ad-store-rev-top"><span>★★★★★</span><span>${escapeHtml(r.user)}</span></div>
                  <p>${escapeHtml(r.text)}</p>
                </div>`
            )
            .join('')}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const canvas = overlay.querySelector('#ad-canvas');
  const ctx = canvas.getContext('2d');
  const ringFg = overlay.querySelector('#ad-ring-fg');
  const ringLabel = overlay.querySelector('#ad-ring-label');
  const closeBtn = overlay.querySelector('#ad-close-btn');
  const skipDecoy = overlay.querySelector('#ad-skip-decoy');
  const warnBanner = overlay.querySelector('#ad-warn-banner');
  const endcard = overlay.querySelector('#ad-endcard');
  const bottomCard = overlay.querySelector('#ad-bottom-card');
  const progFill = overlay.querySelector('#ad-progress-fill');
  const storeSheet = overlay.querySelector('#ad-store-sheet');
  const storeGetBtn = overlay.querySelector('#ad-store-get');
  const muteBtn = overlay.querySelector('#ad-mute');

  let warnTimeout = null;
  const flashWarn = (msg) => {
    warnBanner.textContent = msg;
    warnBanner.classList.add('show');
    closeBtn.classList.remove('shake');
    void closeBtn.offsetWidth;
    closeBtn.classList.add('shake');
    if (warnTimeout) clearTimeout(warnTimeout);
    warnTimeout = setTimeout(() => warnBanner.classList.remove('show'), 1800);
  };

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (tickTimer) clearInterval(tickTimer);
    if (warnTimeout) clearTimeout(warnTimeout);
    rafId = null;
    tickTimer = null;
    overlay.remove();
  };

  const finishAndClaim = () => {
    if (claimed) return;
    claimed = true;
    cleanup();
    if (!adMuted) playStep(9);
    if (onReward) onReward();
  };

  const unlockReward = () => {
    if (unlocked) return;
    unlocked = true;
    remaining = 0;
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    ringFg.style.strokeDashoffset = `${ringCirc.toFixed(1)}`;
    ringLabel.textContent = '✕';
    closeBtn.classList.add('ready');
    skipDecoy.style.display = 'none';
    progFill.style.width = '100%';
    bottomCard.classList.add('hidden');
    endcard.classList.add('show');
    if (!adMuted) playPlaceQueen();
  };

  const openFakeStore = () => {
    if (!adMuted) playStep(4);
    storeGetBtn.textContent = 'GET';
    storeGetBtn.disabled = false;
    storeSheet.classList.add('open');
  };

  muteBtn.addEventListener('click', () => {
    adMuted = !adMuted;
    muteBtn.textContent = adMuted ? '🔇' : '🔊';
  });

  overlay.querySelector('#ad-info').addEventListener('click', () => {
    showToast('ⓘ Bento AdNetwork™ · 100% Local Offline Targeting (We know nothing about you)', 'default', 2600);
  });

  skipDecoy.addEventListener('click', () => {
    if (unlocked) {
      finishAndClaim();
      return;
    }
    if (!adMuted) playBump();
    flashWarn(`⚠️ Reward unlocks in ${remaining}s — keep watching!`);
  });

  closeBtn.addEventListener('click', () => {
    if (!unlocked) {
      if (!adMuted) playBump();
      flashWarn(`⏳ Almost there! ${remaining}s left for your reward…`);
      return;
    }
    finishAndClaim();
  });

  overlay.querySelector('#ad-get-btn').addEventListener('click', openFakeStore);
  overlay.querySelector('#ad-end-install').addEventListener('click', openFakeStore);
  overlay.querySelector('#ad-end-claim').addEventListener('click', finishAndClaim);

  overlay.querySelector('#ad-store-done').addEventListener('click', () => {
    storeSheet.classList.remove('open');
  });

  storeGetBtn.addEventListener('click', () => {
    storeGetBtn.disabled = true;
    storeGetBtn.textContent = '•••';
    if (!adMuted) playBonus();
    setTimeout(() => {
      storeGetBtn.textContent = 'OPEN';
      showToast(ad.storeToast, 'default', 2800);
      setTimeout(() => storeSheet.classList.remove('open'), 650);
    }, 550);
  });

  if (ad.interactive) {
    canvas.style.cursor = 'pointer';
    canvas.addEventListener('click', () => {
      if (iqSolved) return;
      iqSolved = true;
      if (!adMuted) playWin();
      setTimeout(unlockReward, 650);
    });
  }

  // Smooth countdown + animated ring & progress bar
  const startTime = performance.now();
  const totalMs = totalSec * 1000;

  tickTimer = setInterval(() => {
    const elapsed = performance.now() - startTime;
    const left = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
    if (left !== remaining) {
      remaining = left;
      ringLabel.textContent = remaining > 0 ? String(remaining) : '✕';
    }
    if (elapsed >= totalMs) {
      unlockReward();
    }
  }, 150);

  let lastFailSoundCycle = -1;
  const loop = (now) => {
    rafId = requestAnimationFrame(loop);
    const elapsed = now - startTime;
    const t = elapsed / 1000;

    if (!unlocked) {
      const pct = Math.min(1, elapsed / totalMs);
      ringFg.style.strokeDashoffset = (ringCirc * pct).toFixed(1);
      progFill.style.width = `${(pct * 100).toFixed(1)}%`;
    }

    // Comic sound cue when fail stamp slams down (if not muted)
    if (!adMuted && !unlocked && (ad.id === 'mathrunner' || ad.id === 'pinrescue' || ad.id === 'frozenmansion')) {
      const cycIdx = Math.floor(t / 3.6);
      const phase = t % 3.6;
      if (phase > 2.15 && cycIdx !== lastFailSoundCycle) {
        lastFailSoundCycle = cycIdx;
        playBump();
      }
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (ad.id === 'skincare') drawSkincareScene(ctx, w, h, t);
    else if (ad.id === 'pretzels') drawPretzelScene(ctx, w, h, t);
    else if (ad.id === 'mathrunner') drawMathRunnerScene(ctx, w, h, t);
    else if (ad.id === 'pinrescue') drawPinRescueScene(ctx, w, h, t);
    else if (ad.id === 'iq999') drawIqPlayableScene(ctx, w, h, t, iqSolved);
    else if (ad.id === 'frozenmansion') drawFrozenMansionScene(ctx, w, h, t);
    else if (ad.id === 'megacash') drawMegaCashScene(ctx, w, h, t);
    else drawLogicMafiaScene(ctx, w, h, t);
  };

  if (!adMuted) playStep(2);
  rafId = requestAnimationFrame(loop);
}
