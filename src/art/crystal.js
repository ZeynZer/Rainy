// Crystal / "Cristaux" biome — luminous turquoise and lavender crystal caverns.
import { blurFill, tiled, periodicNoise, radialGlow, paintCrystal } from './common.js';
import { TAU, rng } from '../util.js';

export const palette = {
  outline: '#d6eeff',
  outlineStrength: 0.5,
  skyTop: '#1b3a52',
  skyBottom: '#10263b',
  glow: '#9fe3ff',
  glowStrength: 0.55,
  mist: '#2c5a78',
  mistDensity: 0.36,
  ray: '#c4ecff',
  rayStrength: 0.35,
  skyRef: '#bfe9ff',
  rim: '#0b2236',
  vignette: '#050f1c',
  vigStrength: 0.45,
  ink: 'light',
  particles: 'sparkles',
  layerFog: [0.55, 0.5, 0.42],
};

const CY = { base: '#3f8fb0', light: '#86d2e6', edge: '#d6f6ff', tip: '#ffffff' };
const LAV = { base: '#7d72cf', light: '#b2a7f3', edge: '#efeaff', tip: '#ffffff' };

function spires(ctx, W, H, r, side, count, lenR, widR, cols, glow) {
  for (let i = 0; i < count; i++) {
    const y = (i / count) * H + r() * (H / count);
    const len = lenR[0] + r() * (lenR[1] - lenR[0]);
    const wid = widR[0] + r() * (widR[1] - widR[0]);
    const ang = side ? Math.PI + (r() - 0.5) * 1.1 : (r() - 0.5) * 1.1;
    const x = side ? W + 10 : -10;
    const c = typeof cols === 'function' ? cols(r) : cols;
    tiled(H, y, len, (yy) => {
      if (glow) radialGlow(ctx, x + Math.cos(ang) * len * 0.6, yy + Math.sin(ang) * len * 0.6, len * 0.55, glow);
      paintCrystal(ctx, x, yy, len, wid, ang, c);
    });
  }
}

function farLayer(ctx, W, H, r) {
  const f = { base: '#244d66', light: '#2d5d78', edge: '#3a6f8a' };
  spires(ctx, W, H, r, 0, 14, [60, 150], [8, 16], f);
  spires(ctx, W, H, r, 1, 14, [60, 150], [8, 16], f);
  for (let i = 0; i < 20; i++) {
    const x = r() * W, y = r() * H, rad = 4 + r() * 8;
    tiled(H, y, 20, (yy) => radialGlow(ctx, x, yy, rad, 'rgba(170,220,255,0.5)'));
  }
}

function midLayer(ctx, W, H, r) {
  const m = { base: '#2c6884', light: '#4a8eab', edge: '#7cc0d8' };
  const ml = { base: '#4b4f9a', light: '#6c6fbf', edge: '#a3a6e8' };
  spires(ctx, W, H, r, 0, 9, [80, 170], [12, 22], (rr) => (rr() < 0.3 ? ml : m));
  spires(ctx, W, H, r, 1, 9, [80, 170], [12, 22], (rr) => (rr() < 0.3 ? ml : m));
}

function nearLayer(ctx, W, H, r) {
  spires(ctx, W, H, r, 0, 6, [90, 170], [16, 28], (rr) => (rr() < 0.35 ? LAV : CY), 'rgba(140,220,255,0.28)');
  spires(ctx, W, H, r, 1, 6, [90, 170], [16, 28], (rr) => (rr() < 0.35 ? LAV : CY), 'rgba(140,220,255,0.28)');
}

function foreLayer(ctx, W, H, r, ppu) {
  for (let i = 0; i < 4; i++) {
    const side = i % 2, x = side ? W + 20 : -20, y = (i / 4) * H + r() * 200;
    const len = 160 + r() * 80, wid = 30 + r() * 14, ang = side ? Math.PI - 0.4 + r() * 0.8 : -0.4 + r() * 0.8;
    tiled(H, y, len, (yy) => {
      blurFill(ctx, 10 * ppu, 'rgba(14,40,62,0.88)', () => {
        ctx.save();
        ctx.translate(x, yy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, -wid);
        ctx.lineTo(len * 0.78, -wid);
        ctx.lineTo(len, 0);
        ctx.lineTo(len * 0.78, wid);
        ctx.lineTo(0, wid);
        ctx.restore();
      });
    });
  }
}

export const layers = {
  far: { scale: 0.38, paint: farLayer },
  mid: { scale: 0.5, paint: midLayer },
  near: { scale: 0.7, paint: nearLayer },
  fore: { scale: 0.35, paint: foreLayer },
};

// ------------------------------------------------ sprites
function crystalSide(ctx, w, h, r) {
  const shapes = [];
  // rock base on the wall
  ctx.fillStyle = '#163247';
  ctx.beginPath();
  ctx.ellipse(0, h / 2, 34, 62, 0, 0, TAU);
  ctx.fill();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const by = h / 2 + (t - 0.5) * 70;
    const ang = (t - 0.5) * 0.9 + (r() - 0.5) * 0.2;
    const len = (i === 2 ? 0.95 : 0.55 + r() * 0.3) * (w - 10);
    const wid = 11 + r() * 8;
    const cols = r() < 0.35 ? LAV : CY;
    radialGlow(ctx, 10 + Math.cos(ang) * len * 0.6, by + Math.sin(ang) * len * 0.6, len * 0.45, 'rgba(150,225,255,0.3)');
    paintCrystal(ctx, 6, by, len, wid, ang, cols);
    const ex = 6 + Math.cos(ang) * len * 0.82, ey = by + Math.sin(ang) * len * 0.82;
    shapes.push({ s: [6, by, ex, ey, wid * 0.75] });
  }
  return shapes;
}

function shard(ctx, w, h, r) {
  const cx = w / 2;
  radialGlow(ctx, cx, h * 0.45, w * 0.55, 'rgba(170,230,255,0.45)');
  const pts = [[cx, 3], [w - 6, h * 0.42], [cx, h - 3], [6, h * 0.42]];
  ctx.fillStyle = '#5aaecb';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.fill();
  ctx.fillStyle = '#a6e6f5';
  ctx.beginPath();
  ctx.moveTo(cx, 3);
  ctx.lineTo(6, h * 0.42);
  ctx.lineTo(cx, h * 0.5);
  ctx.fill();
  ctx.fillStyle = '#e4fbff';
  ctx.beginPath();
  ctx.moveTo(cx, 3);
  ctx.lineTo(w - 6, h * 0.42);
  ctx.lineTo(cx, h * 0.5);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3a85a8';
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.5);
  ctx.lineTo(w - 6, h * 0.42);
  ctx.lineTo(cx, h - 3);
  ctx.fill();
  return [{ c: [cx, h * 0.36, w * 0.32] }, { c: [cx, h * 0.62, w * 0.24] }];
}

function crystalColumn(ctx, w, h, r) {
  const cx = w / 2, hw = 22;
  radialGlow(ctx, cx, h / 2, w * 0.9, 'rgba(150,220,255,0.18)');
  // hexagonal prism, pointed both ends
  ctx.fillStyle = '#3a86a6';
  ctx.beginPath();
  ctx.moveTo(cx, 2);
  ctx.lineTo(cx + hw, 40);
  ctx.lineTo(cx + hw, h - 40);
  ctx.lineTo(cx, h - 2);
  ctx.lineTo(cx - hw, h - 40);
  ctx.lineTo(cx - hw, 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fcde3';
  ctx.beginPath();
  ctx.moveTo(cx, 2);
  ctx.lineTo(cx - hw, 40);
  ctx.lineTo(cx - hw, h - 40);
  ctx.lineTo(cx, h - 2);
  ctx.lineTo(cx - hw * 0.2, h - 40);
  ctx.lineTo(cx - hw * 0.2, 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,250,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.2, 40);
  ctx.lineTo(cx - hw * 0.2, h - 40);
  ctx.stroke();
  // inner flaws
  ctx.strokeStyle = 'rgba(230,250,255,0.25)';
  for (let i = 0; i < 6; i++) {
    const y = 60 + r() * (h - 120);
    ctx.beginPath();
    ctx.moveTo(cx - hw + 4, y);
    ctx.lineTo(cx + hw - 4, y + (r() - 0.5) * 30);
    ctx.stroke();
  }
  return [{ s: [cx, 16, cx, h - 16, hw * 0.85] }];
}

function geode(ctx, w, h, r) {
  // big floating geode rock with crystal heart
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = '#1a3448';
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, k = (0.82 + r() * 0.18) * w * 0.46;
    ctx.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#244a62';
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.3, h * 0.24, 0, 0, TAU);
  ctx.fill();
  radialGlow(ctx, cx, cy, w * 0.35, 'rgba(170,140,255,0.55)');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    paintCrystal(ctx, cx + Math.cos(a) * w * 0.27, cy + Math.sin(a) * h * 0.2, w * 0.2, 4.5, a + Math.PI, i % 2 ? LAV : CY);
  }
  return [{ c: [cx, cy, w * 0.4] }];
}

function cluster(ctx, w, h, r) {
  const cx = w / 2, cy = h / 2;
  radialGlow(ctx, cx, cy, w * 0.5, 'rgba(180,170,255,0.45)');
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.3;
    paintCrystal(ctx, cx, cy, w * (0.36 + r() * 0.1), 6 + r() * 3, a, i % 2 ? LAV : CY);
  }
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, TAU);
  ctx.fill();
  return [{ c: [cx, cy, w * 0.33] }];
}

export const sprites = {
  crystalSide: { w: 270, h: 170, paint: crystalSide },
  shard: { w: 56, h: 100, paint: shard },
  crystalColumn: { w: 70, h: 440, paint: crystalColumn, half: 20 },
  geode: { w: 110, h: 96, paint: geode, half: 44 },
  cluster: { w: 110, h: 110, paint: cluster, half: 38 },
};
