// Cave / "Grottes" biome — deep teal rock, bioluminescent mushrooms, fireflies.
import { blurFill, tiled, periodicNoise, radialGlow } from './common.js';
import { TAU, rng } from '../util.js';
import { paintBat } from './shared.js';

export const palette = {
  outline: '#f2d9a0',
  outlineStrength: 0.5,
  skyTop: '#1f3c3a',
  skyBottom: '#122927',
  glow: '#7fd9b8',
  glowStrength: 0.35,
  mist: '#2d5650',
  mistDensity: 0.38,
  ray: '#a7f0d0',
  rayStrength: 0.22,
  skyRef: '#7fc9b2',
  rim: '#0d2321',
  vignette: '#06110f',
  vigStrength: 0.45,
  ink: 'light',
  particles: 'fireflies',
  layerFog: [0.25, 0.18, 0.08],
};

function wall(ctx, W, H, r, side, depth, color, rim, stal) {
  const n = periodicNoise(r, H, 5);
  const n2 = periodicNoise(r, H, 3);
  const base = depth;
  const pts = [];
  for (let y = 0; y <= H; y += 4) {
    const x = base + n(y) * depth * 0.55 + Math.max(0, n2(y)) * depth * 0.6;
    pts.push([side ? W - x : x, y]);
  }
  ctx.beginPath();
  ctx.moveTo(side ? W + 5 : -5, 0);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(side ? W + 5 : -5, H);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }
  // stalactites hanging from bulges
  if (stal) {
    ctx.fillStyle = color;
    for (let i = 4; i < pts.length - 4; i += 6) {
      const prev = pts[i - 3], p = pts[i], next = pts[i + 3];
      const out = side ? -1 : 1;
      // local maximum = tip of a bulge
      if ((p[0] - prev[0]) * out > 0 && (next[0] - p[0]) * out < 0 && r() < 0.8) {
        const len = 18 + r() * stal;
        const wdt = 5 + r() * 6;
        ctx.beginPath();
        ctx.moveTo(p[0] - out * 14, p[1] - 2);
        ctx.quadraticCurveTo(p[0] + out * wdt * 0.2, p[1] + len * 0.3, p[0] + out * 2, p[1] + len);
        ctx.quadraticCurveTo(p[0] - out * wdt, p[1] + len * 0.2, p[0] - out * 24, p[1] + 4);
        ctx.fill();
      }
    }
  }
  return pts;
}

function farLayer(ctx, W, H, r, ppu) {
  wall(ctx, W, H, r, 0, 70, '#2a4c47', null, 30);
  wall(ctx, W, H, r, 1, 70, '#2a4c47', null, 30);
  for (let i = 0; i < 18; i++) {
    const x = 40 + r() * (W - 80), y = r() * H, rad = 6 + r() * 10;
    tiled(H, y, 30, (yy) => radialGlow(ctx, x, yy, rad, 'rgba(140,230,190,0.5)'));
  }
}

function column(ctx, x, y0, len, wdt, color, rim, r) {
  const n = periodicNoise(r, len, 3);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let y = 0; y <= len; y += 6) ctx.lineTo(x - wdt * (0.8 + n(y) * 0.3), y0 + y);
  for (let y = len; y >= 0; y -= 6) ctx.lineTo(x + wdt * (0.8 - n(y + 37) * 0.3), y0 + y);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = 0; y <= len; y += 6) ctx.lineTo(x - wdt * (0.8 + n(y) * 0.3) + 2, y0 + y);
  ctx.stroke();
}

function midLayer(ctx, W, H, r) {
  // full-height columns (tile seamlessly by construction)
  for (let i = 0; i < 2; i++) {
    const x = i ? W * (0.72 + r() * 0.2) : W * (0.08 + r() * 0.2);
    column(ctx, x, 0, H, 22 + r() * 10, '#21403c', '#2f5a53', rng((r() * 1e9) | 0));
  }
  wall(ctx, W, H, r, 0, 42, '#1f3d3a', '#2f5a53', 40);
  wall(ctx, W, H, r, 1, 42, '#1f3d3a', '#2f5a53', 40);
}

function mushrooms(ctx, x, y, r, n, dir) {
  for (let i = 0; i < n; i++) {
    const mx = x + dir * i * (7 + r() * 5), s = 4 + r() * 5;
    const bright = r() < 0.6;
    const col = bright ? '#bff7c6' : '#9fe8ff';
    radialGlow(ctx, mx, y - s, s * 3.6, bright ? 'rgba(191,247,198,0.45)' : 'rgba(159,232,255,0.45)');
    ctx.strokeStyle = '#4f7d72';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(mx, y);
    ctx.lineTo(mx + dir * 1.5, y - s);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(mx + dir * 1.5, y - s, s, s * 0.55, 0, Math.PI, TAU);
    ctx.fill();
  }
}

function nearLayer(ctx, W, H, r) {
  for (const side of [0, 1]) {
    const pts = wall(ctx, W, H, r, side, 30, '#152c2a', '#2c524b', 60);
    for (let i = 10; i < pts.length - 10; i += 18 + ((r() * 20) | 0)) {
      const p = pts[i];
      mushrooms(ctx, p[0] + (side ? -6 : 6), p[1], r, 2 + ((r() * 3) | 0), side ? -1 : 1);
    }
  }
}

function foreLayer(ctx, W, H, r, ppu) {
  for (let i = 0; i < 4; i++) {
    const side = i % 2, x = side ? W + 30 : -30, y = (i / 4) * H + r() * 200;
    const rx = 70 + r() * 50, ry = 120 + r() * 80;
    tiled(H, y, ry + 30, (yy) => {
      blurFill(ctx, 10 * ppu, 'rgba(8,22,20,0.9)', () => {
        ctx.beginPath();
        ctx.ellipse(x, yy, rx, ry, 0.3, 0, TAU);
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
function ledge(ctx, w, h, r) {
  const top = [], bot = [];
  for (let x = 0; x <= w - 20; x += 8) {
    const t = x / (w - 20);
    top.push([x, 46 + Math.sin(x * 0.06) * 3 + t * 6 + (r() - 0.5) * 3]);
    bot.push([x, 88 - t * 22 + Math.sin(x * 0.09) * 4]);
  }
  ctx.beginPath();
  ctx.moveTo(0, top[0][1]);
  for (const p of top) ctx.lineTo(p[0], p[1]);
  ctx.quadraticCurveTo(w, 56, w - 22, 70);
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 40, 0, 90);
  g.addColorStop(0, '#3c6559');
  g.addColorStop(0.25, '#2b4845');
  g.addColorStop(1, '#1b3230');
  ctx.fillStyle = g;
  ctx.fill();
  // moss
  ctx.strokeStyle = '#5c8a62';
  ctx.lineWidth = 3;
  ctx.beginPath();
  top.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  // stalactites
  ctx.fillStyle = '#1e3533';
  const shapes = [{ s: [0, 66, w - 40, 62, 21] }, { c: [w - 30, 60, 13] }];
  const xs = [30, 70, 120, 165, 205];
  for (const x of xs) {
    const t = x / w;
    const y0 = 88 - t * 22;
    const len = 26 + r() * 40 * (1 - t * 0.6);
    const wd = 7 + r() * 5;
    ctx.beginPath();
    ctx.moveTo(x - wd, y0 - 3);
    ctx.quadraticCurveTo(x - wd * 0.3, y0 + len * 0.5, x, y0 + len);
    ctx.quadraticCurveTo(x + wd * 0.3, y0 + len * 0.5, x + wd, y0 - 3);
    ctx.fill();
    shapes.push({ s: [x, y0, x, y0 + len * 0.75, 4] });
  }
  mushrooms(ctx, 40, top[5][1], r, 3, 1);
  mushrooms(ctx, 170, top[21][1], r, 2, 1);
  return shapes;
}

function pillar(ctx, w, h, r) {
  const n = periodicNoise(r, h, 4);
  const cx = w / 2;
  const left = [], right = [];
  for (let y = 0; y <= h; y += 6) {
    const k = Math.min(1, Math.min(y, h - y) / 40);
    const ww = (18 + n(y) * 6 + 6) * (0.4 + 0.6 * k);
    left.push([cx - ww, y]);
    right.push([cx + ww * 0.92, y]);
  }
  ctx.beginPath();
  left.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#3e6a5f');
  g.addColorStop(0.35, '#284541');
  g.addColorStop(1, '#162b29');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,35,32,0.5)';
  ctx.lineWidth = 1.5;
  for (let y = 30; y < h; y += 26 + r() * 30) {
    ctx.beginPath();
    ctx.moveTo(cx - 20, y);
    ctx.quadraticCurveTo(cx, y + 4, cx + 20, y - 2);
    ctx.stroke();
  }
  mushrooms(ctx, cx - 18, h * 0.35, r, 2, -1);
  mushrooms(ctx, cx + 16, h * 0.7, r, 2, 1);
  return [{ s: [cx, 14, cx, h - 14, 18] }];
}

function roots(ctx, w, h, r) {
  const shapes = [];
  for (let i = 0; i < 5; i++) {
    const x0 = w / 2 + (r() - 0.5) * 20, len = h * (0.55 + r() * 0.43);
    const sw = (r() - 0.5) * 40;
    const f = (t) => [x0 + Math.sin(t * 3 + i) * sw * t, t * len];
    ctx.strokeStyle = i % 2 ? '#3f3d2f' : '#4c4838';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.5 - i * 0.35;
    ctx.beginPath();
    for (let k = 0; k <= 30; k++) {
      const p = f(k / 30);
      k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke();
    const e = f(1);
    radialGlow(ctx, e[0], e[1], 9, 'rgba(200,255,170,0.8)');
    ctx.fillStyle = '#e6ffc0';
    ctx.beginPath();
    ctx.arc(e[0], e[1], 2, 0, TAU);
    ctx.fill();
    const a = f(0.33), b = f(0.66);
    shapes.push({ s: [x0, 0, a[0], a[1], 4] }, { s: [a[0], a[1], b[0], b[1], 4] }, { s: [b[0], b[1], e[0], e[1], 4] });
  }
  return shapes;
}

function shelf(ctx, w, h, r) {
  const topY = 44, botY = 160;
  ctx.beginPath();
  ctx.moveTo(0, topY);
  for (let x = 0; x <= w - 34; x += 8) ctx.lineTo(x, topY + Math.sin(x * 0.07) * 4 + (r() - 0.5) * 4);
  ctx.lineTo(w - 6, topY + 20);
  ctx.lineTo(w - 18, 90);
  ctx.lineTo(w - 8, 120);
  ctx.lineTo(w - 30, botY);
  for (let x = w - 40; x >= 0; x -= 8) ctx.lineTo(x, botY + Math.sin(x * 0.05) * 6 + (r() - 0.5) * 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, '#3a6459');
  g.addColorStop(0.15, '#2a4744');
  g.addColorStop(1, '#152a2a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(10,25,24,0.4)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const x = r() * w, y = topY + 10 + r() * 100;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10 + r() * 20, y + (r() - 0.5) * 16);
    ctx.lineTo(x + 20 + r() * 20, y + (r() - 0.5) * 20);
    ctx.stroke();
  }
  ctx.restore();
  // blue crystals foreshadowing the next biome
  for (let i = 0; i < 9; i++) {
    const x = 10 + r() * (w - 60);
    const y = botY + Math.sin(x * 0.05) * 6 - 2;
    const L = 10 + r() * 22, wd = 3 + r() * 3;
    radialGlow(ctx, x, y + L * 0.5, L, 'rgba(140,220,255,0.45)');
    ctx.fillStyle = r() < 0.5 ? '#8fdcf0' : '#b3a6f5';
    ctx.beginPath();
    ctx.moveTo(x - wd, y);
    ctx.lineTo(x, y + L);
    ctx.lineTo(x + wd, y);
    ctx.fill();
  }
  mushrooms(ctx, 30, topY, r, 3, 1);
  mushrooms(ctx, 210, topY, r, 3, 1);
  return [{ s: [0, 102, w - 60, 102, 54] }, { c: [w - 48, 98, 50] }];
}

function stalactite(ctx, w, h, r) {
  const cx = w / 2;
  // rock chunk
  ctx.fillStyle = '#26423f';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = Math.PI + (i / 11) * Math.PI;
    const k = (0.85 + r() * 0.15) * w * 0.48;
    ctx.lineTo(cx + Math.cos(a) * k, 46 + Math.sin(a) * 40);
  }
  ctx.lineTo(w - 2, 60);
  ctx.lineTo(2, 60);
  ctx.closePath();
  ctx.fill();
  const shapes = [{ s: [cx - 28, 34, cx + 28, 34, 26] }];
  const spikes = [[cx, h - 8, 15], [cx - 24, h * 0.62, 10], [cx + 22, h * 0.7, 11]];
  for (const [x, tipY, wd] of spikes) {
    const g = ctx.createLinearGradient(x - wd, 0, x + wd, 0);
    g.addColorStop(0, '#3e6a5f');
    g.addColorStop(0.5, '#25433f');
    g.addColorStop(1, '#16302d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - wd, 50);
    ctx.quadraticCurveTo(x - wd * 0.35, (50 + tipY) / 2, x, tipY);
    ctx.quadraticCurveTo(x + wd * 0.35, (50 + tipY) / 2, x + wd, 50);
    ctx.fill();
    radialGlow(ctx, x, tipY - 2, 10, 'rgba(180,255,220,0.8)');
    shapes.push({ s: [x, 55, x, tipY - 10, wd * 0.45] });
  }
  return shapes;
}

function boulder(ctx, w, h, r) {
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = '#2a4744';
  ctx.beginPath();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU, k = (0.84 + r() * 0.16);
    ctx.lineTo(cx + Math.cos(a) * w * 0.46 * k, cy + Math.sin(a) * h * 0.46 * k);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(70,115,100,0.7)';
  ctx.beginPath();
  ctx.ellipse(cx - 8, cy - 10, w * 0.3, h * 0.18, -0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5c8a62';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy - h * 0.36, w * 0.3, 5, 0, 0, TAU);
  ctx.fill();
  mushrooms(ctx, cx - 14, cy - h * 0.36, r, 3, 1);
  return [{ c: [cx, cy, Math.min(w, h) * 0.42] }];
}

function mushShelf(ctx, w, h, r) {
  // giant glowing shelf fungi growing out of the wall
  const shapes = [];
  const caps = [[0, 40, w * 0.95, 26], [0, 78, w * 0.7, 20], [0, 108, w * 0.45, 16]];
  ctx.fillStyle = '#1d3533';
  ctx.fillRect(0, 20, 18, h - 30);
  for (const [x, y, len, th] of caps) {
    radialGlow(ctx, x + len * 0.6, y + th * 0.6, len * 0.5, 'rgba(160,255,210,0.35)');
    const g = ctx.createLinearGradient(0, y - th, 0, y + th);
    g.addColorStop(0, '#b9f5cf');
    g.addColorStop(0.45, '#6fc8a4');
    g.addColorStop(1, '#2c6b5c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y - th * 0.6);
    ctx.bezierCurveTo(x + len * 0.5, y - th * 1.4, x + len * 1.02, y - th * 0.6, x + len, y + th * 0.25);
    ctx.quadraticCurveTo(x + len * 0.5, y + th * 0.7, x, y + th * 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,50,0.4)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 8, y + th * 0.3);
      ctx.lineTo(x + len * (i / 6), y + th * 0.4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(230,255,240,0.8)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(x + len * (0.2 + r() * 0.7), y - th * (0.2 + r() * 0.6), 1.5 + r() * 1.5, 0, TAU);
      ctx.fill();
    }
    shapes.push({ s: [x, y, x + len - th * 0.6, y - th * 0.1, th * 0.75] });
  }
  return shapes;
}

export const sprites = {
  ledge: { w: 280, h: 160, paint: ledge },
  pillar: { w: 70, h: 460, paint: pillar, half: 22 },
  roots: { w: 100, h: 330, paint: roots },
  shelf: { w: 470, h: 200, paint: shelf },
  stalactite: { w: 100, h: 250, paint: stalactite, half: 40 },
  boulder: { w: 96, h: 84, paint: boulder, half: 40 },
  mushShelf: { w: 240, h: 130, paint: mushShelf },
  bat: { w: 54, h: 32, frames: 2, paint: (c, w, h, r, f) => paintBat(c, w, h, f, '#0f2421', '#d8ffb0') },
};
