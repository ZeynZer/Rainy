// Tropical foliage painters shared by the jungle layers and sprites.
import { TAU } from '../util.js';
import { paintLeaf, leafPath, makeCanvas } from './common.js';

// Big split monstera-like leaf, base at (x,y) pointing at angle ang.
export function monstera(ctx, x, y, len, ang, base, light, vein, r) {
  const wid = len * 0.42;
  const k = Math.max(0.5, Math.abs(ctx.getTransform().a));
  const tw = len * 1.04, th = wid * 2.3;
  const tc = makeCanvas(tw * k, th * k);
  const c = tc.getContext('2d');
  c.scale(k, k);
  c.translate(0, th / 2);
  // stem
  c.strokeStyle = vein;
  c.lineWidth = Math.max(1, len * 0.03);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(len * 0.22, 0);
  c.stroke();
  c.beginPath();
  c.moveTo(len * 0.2, 0);
  c.bezierCurveTo(len * 0.25, -wid * 1.1, len * 0.85, -wid * 1.05, len, 0);
  c.bezierCurveTo(len * 0.85, wid * 1.05, len * 0.25, wid * 1.1, len * 0.2, 0);
  const g = c.createLinearGradient(0, -wid, 0, wid);
  g.addColorStop(0, light);
  g.addColorStop(1, base);
  c.fillStyle = g;
  c.fill();
  // fenestrations cut from the edge
  c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = '#000';
  c.fillStyle = '#000';
  const n = 5;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const t = 0.32 + (i / n) * 0.55;
      const ex = len * t, ey = s * wid * Math.sin(Math.PI * ((t - 0.2) / 0.8)) * 1.02;
      c.beginPath();
      c.moveTo(ex - len * 0.01, ey * 1.05);
      c.quadraticCurveTo(ex + len * 0.02, ey * 0.55, ex + len * 0.035, ey * 0.28);
      c.lineWidth = len * 0.022;
      c.stroke();
      if (r() < 0.5) {
        c.beginPath();
        c.ellipse(ex - len * 0.04, ey * 0.45, len * 0.018, wid * 0.08, 0, 0, TAU);
        c.fill();
      }
    }
  }
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = vein;
  c.globalAlpha = 0.6;
  c.lineWidth = Math.max(0.8, len * 0.015);
  c.beginPath();
  c.moveTo(len * 0.2, 0);
  c.quadraticCurveTo(len * 0.6, -wid * 0.06, len * 0.97, 0);
  c.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(tc, 0, -th / 2, tw, th);
  ctx.restore();
}

// Palm frond: arched rachis with drooping leaflets. Returns rachis sample fn.
export function palmFrond(ctx, x, y, len, ang, droop, base, light, r) {
  const pts = [];
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push([x + dx * len * t, y + dy * len * t + droop * len * t * t]);
  }
  ctx.strokeStyle = base;
  ctx.lineWidth = Math.max(1, len * 0.018);
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  for (let i = 2; i < pts.length - 1; i++) {
    const t = i / 24;
    const p = pts[i], q = pts[i + 1];
    const d = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const L = len * 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + len * 0.04;
    for (const s of [-1, 1]) {
      // leaflets fan out then droop with gravity
      let la = d + s * 0.85;
      la += (Math.PI / 2 - la) * 0.25;
      paintLeaf(ctx, p[0], p[1], L, L * 0.12, la, s > 0 ? base : light, null, null);
    }
  }
  return pts;
}

export function fern(ctx, x, y, len, ang, col, r) {
  for (let k = 0; k < 5; k++) {
    const a = ang + (k - 2) * 0.32 + (r() - 0.5) * 0.15;
    const L = len * (0.7 + r() * 0.35);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(0.8, L * 0.02);
    ctx.beginPath();
    ctx.moveTo(x, y);
    const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    const cx = x + Math.cos(a) * L * 0.5, cy = y + Math.sin(a) * L * 0.5 - L * 0.15;
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey;
      const ll = L * 0.16 * (1 - t * 0.7);
      paintLeaf(ctx, px, py, ll, ll * 0.3, a - 1.1, col, null, null);
      paintLeaf(ctx, px, py, ll, ll * 0.3, a + 1.1, col, null, null);
    }
  }
}

// Hibiscus-like flower (5 petals)
export function flower(ctx, x, y, size, petal, petalLight, heart, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    ctx.save();
    ctx.rotate(a);
    const g = ctx.createRadialGradient(0, 0, size * 0.1, 0, size * 0.5, size);
    g.addColorStop(0, heart);
    g.addColorStop(0.35, petal);
    g.addColorStop(1, petalLight);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * 0.55, -size * 0.2, size * 1.05, size * 0.15, size * 0.95, size * 0.55);
    ctx.bezierCurveTo(size * 0.7, size * 0.75, size * 0.25, size * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = '#f6e27a';
  ctx.lineWidth = size * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size * 0.55, size * 0.35);
  ctx.stroke();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.arc(size * 0.58, size * 0.37, size * 0.08, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Bromeliad rosette (spiky leaves + red bract)
export function bromeliad(ctx, x, y, size, leaf, bract) {
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.38;
    paintLeaf(ctx, x, y, size * (1 - Math.abs(i - 3) * 0.12), size * 0.13, a, leaf, null, null);
  }
  ctx.fillStyle = bract;
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * 0.25;
    leafPath(ctx, x, y - size * 0.1, size * 0.55, size * 0.1, a);
    ctx.fill();
  }
}
