// Canvas2D painting helpers used to procedurally generate every layer and sprite.
import { TAU } from '../util.js';

export function makeCanvas(w, h) {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  if (typeof document === 'undefined') return new OffscreenCanvas(W, H);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

// Draw something that must wrap vertically on a tile of height H.
export function tiled(H, y, ext, fn) {
  fn(y);
  if (y - ext < 0) fn(y + H);
  if (y + ext > H) fn(y - H);
}

export function circlesPath(ctx, list) {
  ctx.beginPath();
  for (const c of list) {
    ctx.moveTo(c[0] + c[2], c[1]);
    ctx.arc(c[0], c[1], c[2], 0, TAU);
  }
}

// Fill a path with a gaussian blur, using the shadow trick (works on every browser,
// unlike ctx.filter which Safari lacked for a long time).
export function blurFill(ctx, blurPx, color, pathFn) {
  ctx.save();
  const m = ctx.getTransform();
  const off = 4000;
  ctx.shadowColor = color;
  ctx.shadowBlur = blurPx;
  ctx.shadowOffsetX = off * m.a;
  ctx.shadowOffsetY = 0;
  ctx.translate(-off, 0);
  ctx.fillStyle = color;
  pathFn();
  ctx.fill();
  ctx.restore();
}

// Two-tone lumpy silhouette: light rim on top, base body, optional shade at bottom.
export function lumpy(ctx, list, base, light, shade, lift) {
  if (light) {
    ctx.save();
    ctx.translate(0, -lift);
    ctx.fillStyle = light;
    circlesPath(ctx, list);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = base;
  circlesPath(ctx, list);
  ctx.fill();
  if (shade) {
    ctx.save();
    ctx.beginPath();
    for (const c of list) {
      ctx.moveTo(c[0] + c[2], c[1]);
      ctx.arc(c[0], c[1], c[2], 0, TAU);
    }
    ctx.clip();
    ctx.translate(0, lift * 1.6);
    ctx.fillStyle = shade;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.restore();
  }
}

// Flat-topped "umbrella" canopy made of overlapping circles, like the reference art.
export function canopyCircles(r, cx, cy, w, h) {
  const list = [];
  const n = Math.max(5, Math.round(w / (h * 0.42)));
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const edge = 1 - Math.pow(Math.abs(t - 0.5) * 2, 2.2);
    const x = cx + (t - 0.5) * w;
    const rad = h * (0.26 + 0.28 * edge) * (0.85 + r() * 0.3);
    const y = cy + h * 0.12 - edge * h * 0.12 + (r() - 0.5) * h * 0.1;
    list.push([x, y, rad]);
  }
  const m = Math.round(n * 0.7);
  for (let i = 0; i < m; i++) {
    const t = 0.15 + r() * 0.7;
    const edge = 1 - Math.pow(Math.abs(t - 0.5) * 2, 2);
    list.push([cx + (t - 0.5) * w, cy - h * 0.12 * edge - r() * h * 0.08, h * (0.24 + r() * 0.16) * (0.6 + edge * 0.5)]);
  }
  return list;
}

// An acacia-like jungle tree. (x,y) = canopy centre; trunk goes downwards.
export function paintTree(ctx, r, x, y, s, col, opts = {}) {
  const len = s * (opts.len ?? 3.2 + r() * 1.8);
  const w = s * (0.07 + r() * 0.04);
  const lean = (r() - 0.5) * s * 0.35;
  ctx.fillStyle = col.trunk;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.55, y);
  ctx.quadraticCurveTo(x + lean * 0.4 - w * 0.9, y + len * 0.5, x + lean - w * 1.5, y + len);
  ctx.lineTo(x + lean + w * 1.5, y + len);
  ctx.quadraticCurveTo(x + lean * 0.4 + w * 0.9, y + len * 0.5, x + w * 0.55, y);
  ctx.closePath();
  ctx.fill();

  const cw = s * (1.5 + r() * 0.8);
  const lobes = 2 + ((r() * 2) | 0);
  const all = [];
  ctx.strokeStyle = col.trunk;
  ctx.lineCap = 'round';
  for (let i = 0; i < lobes; i++) {
    const t = lobes === 1 ? 0.5 : i / (lobes - 1);
    const lx = x + (t - 0.5) * cw * 0.62 + (r() - 0.5) * s * 0.12;
    const mid = 1 - Math.abs(t - 0.5) * 2;
    const ly = y - s * 0.12 * mid - r() * s * 0.08 + (1 - mid) * s * 0.08;
    ctx.lineWidth = w * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.45);
    ctx.quadraticCurveTo(x + (lx - x) * 0.2, y + s * 0.1, lx, ly + s * 0.05);
    ctx.stroke();
    const lw = (cw / lobes) * (1.25 + mid * 0.35);
    all.push(...canopyCircles(r, lx, ly, lw, s * (0.38 + mid * 0.1)));
  }
  lumpy(ctx, all, col.canopy, col.light, null, s * 0.07);
  if (col.shade) {
    // subtle underside shading
    ctx.save();
    circlesPath(ctx, all);
    ctx.clip();
    ctx.fillStyle = col.shade;
    ctx.beginPath();
    for (const c of all) {
      ctx.moveTo(c[0] + c[2], c[1] + s * 0.16);
      ctx.arc(c[0], c[1] + s * 0.16, c[2], 0, TAU);
    }
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.restore();
  }
  return all;
}

// Pointed leaf path (base at origin pointing along +x after rotation).
export function leafPath(ctx, x, y, len, wid, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.9, len, 0);
  ctx.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.25, wid, 0, 0);
  ctx.closePath();
  ctx.restore();
}

export function paintLeaf(ctx, x, y, len, wid, ang, base, light, vein) {
  leafPath(ctx, x, y, len, wid, ang);
  if (light) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const g = ctx.createLinearGradient(x - sa * wid, y + ca * wid, x + sa * wid, y - ca * wid);
    g.addColorStop(0, base);
    g.addColorStop(1, light);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = base;
  }
  ctx.fill();
  if (vein) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.strokeStyle = vein;
    ctx.lineWidth = Math.max(0.6, wid * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(len * 0.04, 0);
    ctx.quadraticCurveTo(len * 0.5, -wid * 0.08, len * 0.92, 0);
    ctx.stroke();
    ctx.restore();
  }
}

// Quadratic bezier point helper
export function qpt(a, c, b, t) {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}

// A hanging vine stroke with small leaves along a cubic/quadratic path given as sampler fn(t)->[x,y].
export function paintVine(ctx, sample, width, color, leafCol, leafLight, r, leafEvery = 0.07, leafSize = 1) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.beginPath();
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const p = sample(i / N);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
  if (!leafCol) return;
  let side = 1;
  for (let t = 0.05 + r() * leafEvery; t < 0.97; t += leafEvery * (0.7 + r() * 0.6)) {
    const p = sample(t), q = sample(Math.min(1, t + 0.01));
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const L = (6 + r() * 5) * leafSize;
    paintLeaf(ctx, p[0], p[1], L, L * 0.38, ang + side * (0.9 + r() * 0.4), leafCol, leafLight, null);
    side = -side;
  }
}

// Seamless (vertically periodic) 1D noise from integer-frequency sines.
export function periodicNoise(r, H, octaves = 4) {
  const terms = [];
  for (let i = 0; i < octaves; i++) {
    const f = Math.round(1 + r() * 2) * Math.pow(2, i);
    terms.push([f, r() * TAU, 1 / Math.pow(1.8, i)]);
  }
  const norm = terms.reduce((a, t) => a + t[2], 0);
  return (y) => {
    let v = 0;
    for (const [f, ph, a] of terms) v += Math.sin((y / H) * TAU * f + ph) * a;
    return v / norm;
  };
}

export function radialGlow(ctx, x, y, rad, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Generic fluffy cloud as list of circles
export function cloudCircles(r, cx, cy, w, h) {
  const list = [];
  const n = Math.max(4, Math.round(w / (h * 0.5)));
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const edge = Math.sin(t * Math.PI);
    list.push([cx + (t - 0.5) * w * 0.85, cy + h * 0.15 - edge * h * 0.1, h * (0.25 + edge * 0.25) * (0.8 + r() * 0.4)]);
  }
  for (let i = 0; i < n * 0.8; i++) {
    const t = 0.2 + r() * 0.6;
    const edge = Math.sin(t * Math.PI);
    list.push([cx + (t - 0.5) * w * 0.8, cy - h * 0.12 * edge - r() * h * 0.1, h * (0.25 + r() * 0.22) * edge + h * 0.08]);
  }
  return list;
}

// Faceted crystal prism, base at (x,y) pointing at angle ang.
export function paintCrystal(ctx, x, y, len, wid, ang, cols) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const tip = len, sh = len * 0.78;
  // left facet
  ctx.beginPath();
  ctx.moveTo(0, -wid);
  ctx.lineTo(sh, -wid);
  ctx.lineTo(tip, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = cols.light;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(tip, 0);
  ctx.lineTo(sh, wid);
  ctx.lineTo(0, wid);
  ctx.closePath();
  ctx.fillStyle = cols.base;
  ctx.fill();
  // central ridge highlight
  ctx.strokeStyle = cols.edge;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = Math.max(0.6, wid * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(tip, 0);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // tip facet shading
  ctx.beginPath();
  ctx.moveTo(sh, wid);
  ctx.lineTo(tip, 0);
  ctx.lineTo(sh, -wid);
  ctx.closePath();
  ctx.fillStyle = cols.tip || cols.light;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.restore();
}

// Jagged rock silhouette following a polyline (top edge), filled downward to yBottom
export function rockPoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
