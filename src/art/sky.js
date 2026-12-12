// Sky / "Nuages" biome — creamy clouds over a mint sky.
import { cloudCircles, circlesPath, blurFill, tiled, lumpy } from './common.js';
import { TAU, rng } from '../util.js';
import { paintBird } from './shared.js';

export const palette = {
  outline: '#1f4a3e',
  outlineStrength: 0.5,
  skyTop: '#cbe9d9',
  skyBottom: '#e2f2e2',
  glow: '#fff6d8',
  glowStrength: 0.4,
  mist: '#f5f5e6',
  mistDensity: 0.3,
  ray: '#fff8dc',
  rayStrength: 0.2,
  skyRef: '#fbfbef',
  rim: '#3d7867',
  vignette: '#5f8f7e',
  vigStrength: 0.12,
  ink: 'dark',
  particles: 'rain',
};

function farLayer(ctx, W, H, r, ppu) {
  for (let i = 0; i < 7; i++) {
    const side = i % 2;
    const x = side ? W - r() * 100 : r() * 100;
    const y = (i / 7) * H + r() * 100;
    const list = cloudCircles(rng((r() * 1e9) | 0), x, y, 220 + r() * 120, 120 + r() * 60);
    tiled(H, y, 200, (yy) => {
      blurFill(ctx, 14 * ppu, 'rgba(250,247,228,0.85)', () => {
        ctx.beginPath();
        for (const c of list) {
          ctx.moveTo(c[0] + c[2], c[1] - y + yy);
          ctx.arc(c[0], c[1] - y + yy, c[2], 0, TAU);
        }
      });
    });
  }
}

function puffy(ctx, list, dy, a = 1) {
  const shifted = list.map((c) => [c[0], c[1] + dy, c[2]]);
  ctx.globalAlpha = a;
  lumpy(ctx, shifted, '#f4eed6', '#fffbea', null, 5);
  // soft shading at the bottom
  ctx.save();
  circlesPath(ctx, shifted);
  ctx.clip();
  let minY = 1e9, maxY = -1e9;
  for (const c of shifted) {
    minY = Math.min(minY, c[1] - c[2]);
    maxY = Math.max(maxY, c[1] + c[2]);
  }
  const g = ctx.createLinearGradient(0, minY, 0, maxY);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(214,214,186,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(-1000, minY, 3000, maxY - minY);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function midLayer(ctx, W, H, r) {
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? W - 30 - r() * 80 : 30 + r() * 80;
    const y = (i / 6) * H + r() * 120;
    const list = cloudCircles(rng((r() * 1e9) | 0), x, y, 160 + r() * 80, 80 + r() * 40);
    tiled(H, y, 120, (yy) => puffy(ctx, list, yy - y, 0.95));
  }
}

function nearLayer(ctx, W, H, r) {
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? W + 20 - r() * 40 : -20 + r() * 40;
    const y = (i / 4) * H + r() * 150;
    const list = cloudCircles(rng((r() * 1e9) | 0), x, y, 230 + r() * 80, 110 + r() * 40);
    tiled(H, y, 150, (yy) => puffy(ctx, list, yy - y, 1));
  }
}

function foreLayer(ctx, W, H, r, ppu) {
  for (let i = 0; i < 3; i++) {
    const x = i % 2 ? W + 40 : -40;
    const y = (i / 3) * H + r() * 200;
    const list = cloudCircles(rng((r() * 1e9) | 0), x, y, 300, 160);
    tiled(H, y, 220, (yy) => {
      blurFill(ctx, 16 * ppu, 'rgba(255,253,242,0.7)', () => {
        ctx.beginPath();
        for (const c of list) {
          ctx.moveTo(c[0] + c[2], c[1] - y + yy);
          ctx.arc(c[0], c[1] - y + yy, c[2], 0, TAU);
        }
      });
    });
  }
}

export const layers = {
  far: { scale: 0.35, paint: farLayer },
  mid: { scale: 0.5, paint: midLayer },
  near: { scale: 0.62, paint: nearLayer },
  fore: { scale: 0.35, paint: foreLayer },
};

function menuCloud(ctx, w, h, r) {
  const cx = w / 2;
  const list = [];
  // scalloped bottom edge
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = -20 + t * (w + 40);
    const dip = Math.sin(t * Math.PI);
    list.push([x, h - 120 + dip * 26 + (r() - 0.5) * 10, 48 + r() * 14 + dip * 10]);
  }
  for (let i = 0; i < 14; i++) list.push([r() * w, 40 + r() * (h - 180), 70 + r() * 60]);
  list.push([cx - 70, h - 120, 70], [cx + 70, h - 116, 72], [cx, h - 96, 64]);
  // glow behind
  blurFill(ctx, 22, 'rgba(255,250,228,0.75)', () => circlesPath(ctx, list));
  lumpy(ctx, list, '#f7f0da', '#fffcef', null, 6);
  // drip nipple
  const nip = new Path2D();
  nip.moveTo(cx - 40, h - 62);
  nip.bezierCurveTo(cx - 10, h - 52, cx - 5, h - 30, cx - 3.5, h - 6);
  nip.quadraticCurveTo(cx, h, cx + 3.5, h - 6);
  nip.bezierCurveTo(cx + 5, h - 30, cx + 10, h - 52, cx + 40, h - 62);
  nip.closePath();
  ctx.fillStyle = '#f7f0da';
  ctx.fill(nip);
  // shading at the bottom (cloud + nipple)
  ctx.save();
  const clip = new Path2D();
  for (const c of list) {
    clip.moveTo(c[0] + c[2], c[1]);
    clip.arc(c[0], c[1], c[2], 0, TAU);
  }
  clip.addPath(nip);
  ctx.clip(clip, 'nonzero');
  const g = ctx.createLinearGradient(0, h - 230, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(222,208,166,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h - 230, w, 230);
  ctx.restore();
  return [];
}

function cloudPuff(ctx, w, h, r, f) {
  const list = cloudCircles(rng(77 + f * 13), w / 2, h / 2 + 6, w * 0.82, h * 0.7);
  puffy(ctx, list, 0, 0.96);
  return [];
}

function stormCloud(ctx, w, h, r) {
  const list = cloudCircles(rng(4242), w / 2, h / 2 + 6, w * 0.78, h * 0.72);
  blurFill(ctx, 8, 'rgba(110,140,132,0.5)', () => circlesPath(ctx, list));
  lumpy(ctx, list, '#7f9e96', '#a6c1b8', null, 5);
  ctx.save();
  circlesPath(ctx, list);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.3, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(60,85,80,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // tiny lightning crack
  ctx.strokeStyle = 'rgba(255,248,200,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.52, h * 0.55);
  ctx.lineTo(w * 0.47, h * 0.72);
  ctx.lineTo(w * 0.54, h * 0.74);
  ctx.lineTo(w * 0.49, h * 0.95);
  ctx.stroke();
  ctx.restore();
  return [
    { c: [w * 0.27, h * 0.6, h * 0.28] },
    { c: [w * 0.5, h * 0.5, h * 0.36] },
    { c: [w * 0.73, h * 0.6, h * 0.28] },
  ];
}

function hail(ctx, w, h) {
  const cx = w / 2, cy = h / 2, rr = w / 2 - 2;
  const g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, rr);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.7, '#d9eff3');
  g.addColorStop(1, '#a9cdd6');
  ctx.fillStyle = g;
  ctx.beginPath();
  // slightly faceted
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const k = rr * (0.88 + ((i * 37) % 7) / 50);
    ctx.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy - 5, 3.5, 2, -0.6, 0, TAU);
  ctx.fill();
  return [{ c: [cx, cy, rr * 0.82] }];
}

function bolt(ctx, w, h, r) {
  const pts = [[w / 2, 0]];
  let x = w / 2;
  for (let y = 18; y < h; y += 16 + r() * 14) {
    x = Math.max(8, Math.min(w - 8, x + (r() - 0.5) * 22));
    pts.push([x, y]);
  }
  pts.push([w / 2 + (r() - 0.5) * 10, h]);
  const path = () => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,240,170,0.35)';
  ctx.lineWidth = 12;
  path();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,210,0.8)';
  ctx.lineWidth = 5;
  path();
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  path();
  ctx.stroke();
  return [{ s: [w / 2, 4, w / 2, h - 4, 10] }];
}

export const sprites = {
  menuCloud: { w: 480, h: 440, paint: menuCloud },
  cloudPuff: { w: 220, h: 110, frames: 2, paint: cloudPuff },
  stormCloud: { w: 210, h: 130, paint: stormCloud, half: 70 },
  hail: { w: 30, h: 30, paint: hail },
  bolt: { w: 44, h: 240, paint: bolt },
  bird: { w: 50, h: 34, frames: 2, paint: (c, w, h, r, f) => paintBird(c, w, h, f, '#4d7a6c') },
};
