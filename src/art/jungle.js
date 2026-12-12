// Jungle / "Canopée" biome — pistachio greens, umbrella trees, vines, birds.
import { paintTree, paintVine, paintLeaf, leafPath, blurFill, tiled, qpt, circlesPath } from './common.js';
import { TAU, rng } from '../util.js';
import { paintBird } from './shared.js';

const C = {
  far: { trunk: '#a6cfb2', canopy: '#acd5b8', light: '#bcdec4' },
  mid: { trunk: '#88bc99', canopy: '#8fc39f', light: '#a3cfae', shade: '#7fb491' },
  near: { trunk: '#6a9f7a', canopy: '#72aa84', light: '#88bb97', shade: '#5f9670' },
  vineMid: '#7db28d',
  vineNear: '#5f9a6d',
  bark: '#6c6447',
  barkLight: '#8a8159',
  leaf: '#5c9d5e',
  leafLight: '#8cc57f',
  vein: '#4a8350',
  bird: '#3e695b',
  fore: '#3f7c5b',
};

export const palette = {
  skyTop: '#d4edd9',
  skyBottom: '#b5dbc1',
  glow: '#fff6cf',
  glowStrength: 0.6,
  mist: '#e4f3df',
  mistDensity: 0.42,
  ray: '#fff1c2',
  rayStrength: 0.42,
  skyRef: '#e9f7ea',
  rim: '#2f6a5a',
  vignette: '#2e5d4c',
  vigStrength: 0.22,
  ink: 'dark',
  particles: 'pollen',
  layerFog: [0.1, 0.08, 0.04],
};

function farLayer(ctx, W, H, r) {
  for (let i = 0; i < 11; i++) {
    const x = r() * W, y = (i / 11) * H + r() * 60, s = 42 + r() * 26;
    const seed = (r() * 1e9) | 0;
    tiled(H, y, s * 6, (yy) => paintTree(ctx, rng(seed), x, yy, s, C.far, { len: 5 }));
  }
}

function midLayer(ctx, W, H, r) {
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : 0;
    const x = side ? W - 10 - r() * 120 : 10 + r() * 120;
    const y = (i / 8) * H + r() * 80, s = 68 + r() * 30;
    const rr = (r() * 1e9) | 0;
    tiled(H, y, s * 6, (yy) => {
      const rs = rng(rr);
      paintTree(ctx, rs, x, yy, s, C.mid, { len: 5 });
      for (let v = 0; v < 2; v++) {
        const vx = x + (rs() - 0.5) * s * 1.4, len = 120 + rs() * 200, sw = (rs() - 0.5) * 30;
        paintVine(ctx, (t) => [vx + Math.sin(t * 3) * sw, yy + t * len], 1.6, C.vineMid, null, null, rs);
      }
    });
  }
}

function nearLayer(ctx, W, H, r) {
  for (let i = 0; i < 4; i++) {
    const side = i % 2;
    const x = side ? W + 10 - r() * 50 : -10 + r() * 50;
    const y = (i / 4) * H + r() * 150, s = 115 + r() * 35;
    const seed = (r() * 1e9) | 0;
    tiled(H, y, s * 6, (yy) => {
      const rs = rng(seed);
      paintTree(ctx, rs, x, yy, s, C.near, { len: 5.5 });
      // looping vines hanging from the canopy
      for (let v = 0; v < 3; v++) {
        const x1 = x + (side ? -1 : 1) * (20 + rs() * 90);
        const x2 = x1 + (side ? -1 : 1) * (40 + rs() * 110);
        const dip = 90 + rs() * 220;
        const a = [x1, yy + 10], b = [x2, yy + 20 + rs() * 30], c = [(x1 + x2) / 2, yy + dip];
        paintVine(ctx, (t) => qpt(a, c, b, t), 2.4, C.vineNear, null, null, rs);
      }
      for (let v = 0; v < 2; v++) {
        const vx = x + (side ? -1 : 1) * (30 + rs() * 120), len = 200 + rs() * 260;
        paintVine(ctx, (t) => [vx + Math.sin(t * 4 + v) * 10, yy + t * len], 2.2, C.vineNear, '#6aa673', null, rs, 0.09, 0.9);
      }
    });
  }
}

function foreLayer(ctx, W, H, r, ppu) {
  for (let i = 0; i < 4; i++) {
    const side = i % 2;
    const bx = side ? W + 30 : -30;
    const by = (i / 4) * H + r() * 200;
    const n = 3 + ((r() * 3) | 0);
    const leaves = [];
    for (let j = 0; j < n; j++) {
      const ang = side ? Math.PI + (r() - 0.5) * 1.2 - 0.3 : (r() - 0.5) * 1.2 - 0.3;
      leaves.push([bx, by + (r() - 0.5) * 120, 140 + r() * 90, 40 + r() * 20, ang]);
    }
    tiled(H, by, 260, (yy) => {
      blurFill(ctx, 9 * ppu, 'rgba(58,118,86,0.92)', () => {
        ctx.beginPath();
        for (const L of leaves) {
          const [x, y, len, wid, ang] = L;
          ctx.save();
          ctx.translate(x, y - by + yy);
          ctx.rotate(ang);
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.9, len, 0);
          ctx.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.25, wid, 0, 0);
          ctx.restore();
        }
      });
    });
  }
}

export const layers = {
  far: { scale: 0.42, paint: farLayer },
  mid: { scale: 0.55, paint: midLayer },
  near: { scale: 0.72, paint: nearLayer },
  fore: { scale: 0.45, paint: foreLayer },
};

// ---------------------------------------------------------------- sprites

function leafCluster(ctx, r, x, y, n, size, baseAng) {
  for (let i = 0; i < n; i++) {
    const a = baseAng + (r() - 0.5) * 2.4;
    const L = size * (0.75 + r() * 0.5);
    paintLeaf(ctx, x, y, L, L * 0.36, a, C.leaf, C.leafLight, C.vein);
  }
}

function branch(ctx, w, h, r) {
  const p0 = [0, 62], p1 = [150, 50], p2 = [292, 72];
  const N = 30;
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = qpt(p0, p1, p2, t);
    const th = 9.5 * (1 - t) + 1.6;
    top.push([p[0], p[1] - th]);
    bot.push([p[0], p[1] + th * 0.9]);
  }
  const g = ctx.createLinearGradient(0, 40, 0, 80);
  g.addColorStop(0, C.barkLight);
  g.addColorStop(1, C.bark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(top[0][0], top[0][1]);
  for (const p of top) ctx.lineTo(p[0], p[1]);
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  ctx.fill();
  // twigs
  ctx.strokeStyle = C.bark;
  ctx.lineCap = 'round';
  const twigs = [[110, 54, 160, 22], [190, 58, 235, 96], [235, 62, 262, 36]];
  for (const [ax, ay, bx, by] of twigs) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, ay, bx, by);
    ctx.stroke();
  }
  leafCluster(ctx, r, 160, 22, 6, 24, -1.2);
  leafCluster(ctx, r, 235, 96, 5, 22, 1.1);
  leafCluster(ctx, r, 262, 36, 5, 20, -0.6);
  leafCluster(ctx, r, 290, 72, 6, 24, 0.1);
  // moss spots
  ctx.fillStyle = 'rgba(120,170,100,0.55)';
  for (let i = 0; i < 9; i++) {
    const t = r() * 0.8;
    const p = qpt(p0, p1, p2, t);
    ctx.beginPath();
    ctx.ellipse(p[0], p[1] - 7 * (1 - t), 6 + r() * 6, 2.2, 0, 0, TAU);
    ctx.fill();
  }
  return [
    { s: [0, 62, 150, 54, 8] },
    { s: [150, 54, 288, 72, 4.5] },
    { c: [160, 26, 12] },
    { c: [234, 92, 11] },
    { c: [262, 38, 10] },
    { c: [292, 72, 13] },
  ];
}

function vineHang(ctx, w, h, r) {
  const f = (t) => [w / 2 + Math.sin(t * 7.5) * 7 * t, t * (h - 14)];
  paintVine(ctx, f, 3.2, '#5b956a', '#6aab6c', '#8cc57f', r, 0.055, 1.25);
  // end leaves
  const e = f(1);
  leafCluster(ctx, r, e[0], e[1] - 4, 4, 16, Math.PI / 2);
  const out = [];
  const pts = [0, 0.25, 0.5, 0.75, 1].map(f);
  for (let i = 0; i < pts.length - 1; i++) out.push({ s: [pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 5] });
  out.push({ c: [e[0], e[1] + 2, 9] });
  return out;
}

function vineSag(ctx, w, h, r) {
  const a = [0, 14], c = [150, 230], b = [268, 30];
  const s1 = (t) => qpt(a, c, b, t);
  paintVine(ctx, s1, 3.4, '#5b956a', '#6aab6c', '#8cc57f', r, 0.05, 1.2);
  const d0 = b, d1 = [292, 70], d2 = [286, h - 16];
  const s2 = (t) => qpt(d0, d1, d2, t);
  paintVine(ctx, s2, 3, '#5b956a', '#6aab6c', '#8cc57f', r, 0.12, 1.1);
  // knot of leaves at the top joint
  leafCluster(ctx, r, b[0], b[1], 7, 20, -0.5);
  leafCluster(ctx, r, d2[0], d2[1], 4, 15, Math.PI / 2);
  const out = [];
  const pts = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(s1);
  for (let i = 0; i < pts.length - 1; i++) out.push({ s: [pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 5] });
  const p2 = [0, 0.5, 1].map(s2);
  out.push({ s: [p2[0][0], p2[0][1], p2[1][0], p2[1][1], 4.5] }, { s: [p2[1][0], p2[1][1], p2[2][0], p2[2][1], 4.5] });
  out.push({ c: [b[0], b[1], 12] });
  return out;
}

function bigLeaf(ctx, w, h, r) {
  // stem
  ctx.strokeStyle = '#5a8f55';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 76);
  ctx.quadraticCurveTo(30, 74, 58, 62);
  ctx.stroke();
  const ang = -0.16, len = 150, wid = 44;
  leafPath(ctx, 56, 62, len, wid, ang);
  const g = ctx.createLinearGradient(60, 20, 90, 110);
  g.addColorStop(0, '#8ccb7e');
  g.addColorStop(0.55, '#5fa25f');
  g.addColorStop(1, '#4b8a52');
  ctx.fillStyle = g;
  ctx.fill();
  // veins
  ctx.save();
  ctx.translate(56, 62);
  ctx.rotate(ang);
  ctx.strokeStyle = 'rgba(60,120,70,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.quadraticCurveTo(len * 0.5, -3, len * 0.96, 0);
  ctx.stroke();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(60,120,70,0.5)';
  for (let i = 1; i < 9; i++) {
    const x = (i / 9) * len * 0.9;
    const ww = wid * Math.sin((i / 9) * Math.PI) * 0.85;
    ctx.beginPath();
    ctx.moveTo(x, -1);
    ctx.quadraticCurveTo(x + 10, -ww * 0.5, x + 20, -ww);
    ctx.moveTo(x, 1);
    ctx.quadraticCurveTo(x + 10, ww * 0.5, x + 20, ww);
    ctx.stroke();
  }
  // light sheen
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.ellipse(len * 0.45, -wid * 0.35, len * 0.3, wid * 0.18, -0.05, 0, TAU);
  ctx.fill();
  ctx.restore();
  const ex = 56 + Math.cos(ang) * len, ey = 62 + Math.sin(ang) * len;
  return [
    { s: [0, 76, 56, 62, 4] },
    { s: [70, 60, 56 + Math.cos(ang) * len * 0.82, 62 + Math.sin(ang) * len * 0.82, 21] },
    { c: [ex - 8, ey + 1, 8] },
  ];
}

function ground(ctx, w, h, r) {
  const topY = 46, botY = 158;
  const top = [], bot = [];
  for (let x = 0; x <= w - 30; x += 6) {
    top.push([x, topY + Math.sin(x * 0.05) * 3 + (r() - 0.5) * 3]);
    bot.push([x, botY + Math.sin(x * 0.033 + 1) * 6 + (r() - 0.5) * 6]);
  }
  ctx.beginPath();
  ctx.moveTo(top[0][0], top[0][1]);
  for (const p of top) ctx.lineTo(p[0], p[1]);
  // rounded broken edge (the hole side)
  ctx.bezierCurveTo(w - 10, topY + 4, w - 2, 90, w - 14, 112);
  ctx.bezierCurveTo(w - 22, 130, w - 26, 150, w - 40, botY);
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, '#6f8f52');
  g.addColorStop(0.12, '#6a6a45');
  g.addColorStop(0.45, '#56493a');
  g.addColorStop(1, '#382f26');
  ctx.fillStyle = g;
  ctx.fill();
  // strata
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(30,25,20,0.25)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    const yy = 80 + k * 18;
    for (let x = 0; x <= w; x += 10) ctx.lineTo(x, yy + Math.sin(x * 0.03 + k) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(25,22,18,0.35)';
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.ellipse(r() * w, 75 + r() * 80, 3 + r() * 6, 2 + r() * 3, r(), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // hanging roots
  ctx.strokeStyle = '#4a3d2d';
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const x = r() * (w - 50);
    const len = 10 + r() * 34;
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, botY - 4);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 12, botY + len * 0.5, x + (r() - 0.5) * 16, botY + len);
    ctx.stroke();
  }
  // grass & ferns on top
  for (let x = 4; x < w - 20; x += 5 + r() * 6) {
    const hh = 6 + r() * 12;
    ctx.strokeStyle = r() < 0.5 ? '#6fae66' : '#5c9a59';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const y0 = topY + Math.sin(x * 0.05) * 3;
    ctx.moveTo(x, y0 + 2);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 6, y0 - hh * 0.6, x + (r() - 0.5) * 10, y0 - hh);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const x = 20 + r() * (w - 70);
    leafCluster(ctx, r, x, topY, 5, 16, -Math.PI / 2);
  }
  return [
    { s: [0, 100, w - 64, 100, 54] },
    { c: [w - 50, 96, 50] },
  ];
}

function butterfly(ctx, w, h, r, f) {
  const cx = w / 2, cy = h / 2;
  const span = f ? 0.35 : 1;
  ctx.fillStyle = '#f7efc6';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * 5 * span, cy - 2, 5.5 * span + 0.5, 5, s * 0.4, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + s * 4 * span, cy + 4, 4 * span + 0.4, 3.4, -s * 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#5b6a4a';
  ctx.fillRect(cx - 0.7, cy - 5, 1.4, 11);
  return [];
}

export const sprites = {
  branch: { w: 300, h: 130, paint: branch },
  vineHang: { w: 60, h: 430, paint: vineHang },
  vineSag: { w: 310, h: 170, paint: vineSag },
  bigLeaf: { w: 215, h: 110, paint: bigLeaf },
  ground: { w: 470, h: 210, paint: ground },
  bird: { w: 50, h: 34, frames: 2, paint: (c, w, h, r, f) => paintBird(c, w, h, f, C.bird) },
  butterfly: { w: 24, h: 20, frames: 2, paint: butterfly },
};
