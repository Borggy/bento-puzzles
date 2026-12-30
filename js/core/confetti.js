// Lightweight Canvas Particle Confetti Celebration

const COLORS = ['#6366F1', '#F97316', '#EC4899', '#10B981', '#FACC15', '#38BDF8', '#A855F7'];

let animId = null;

export function launchConfetti(count = 75) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const particles = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    const speed = 6 + Math.random() * 10;
    return {
      x: w * (0.25 + Math.random() * 0.5),
      y: h * 0.52,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3,
      size: 5 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.28,
      life: 1,
      shape: Math.random() > 0.35 ? 'rect' : 'circle',
    };
  });

  if (animId) cancelAnimationFrame(animId);

  function tick() {
    ctx.clearRect(0, 0, w, h);
    let alive = 0;

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.32; // gravity
      p.vx *= 0.99;
      p.rot += p.vrot;
      p.life -= 0.014;
      if (p.life <= 0 || p.y > h + 30) continue;
      alive++;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (alive > 0) {
      animId = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, w, h);
      animId = null;
    }
  }

  animId = requestAnimationFrame(tick);
}
