// Jungle / "Canopée" biome — pistachio greens, umbrella trees, vines, birds.
import { paintTree, paintVine, paintLeaf, leafPath, blurFill, tiled, qpt, circlesPath } from './common.js';
import { TAU, rng } from '../util.js';
import { paintBird } from './shared.js';
import { monstera, palmFrond, fern, flower, bromeliad } from './tropical.js';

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
  outline: '#0a2618',
  outlineStrength: 0.78,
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
  particles: 'jungle',
  layerFog: [0.28, 0.24, 0.16],
};

function farLayer(ctx, W, H, r) {
  for (let i = 0; i < 16; i++) {
    const x = r() * W, y = (i / 16) * H + r() * 60, s = 40 + r() * 28;
    const seed = (r() * 1e9) | 0;
    tiled(H, y, s * 6, (yy) => paintTree(ctx, rng(seed), x, yy, s, C.far, { len: 5 }));
  }
}

function palm(ctx, rs, x, y, s, trunk, frond, frondLight) {
  // slender curved trunk going down, crown of fronds at (x,y)
  ctx.strokeStyle = trunk;
  ctx.lineCap = 'round';
  ctx.lineWidth = s * 0.07;
  const lean = (rs() - 0.5) * s * 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean, y + s * 2, x + lean * 0.4, y + s * 4.5);
  ctx.stroke();
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.55 + (rs() - 0.5) * 0.2;
    palmFrond(ctx, x, y, s * (0.9 + rs() * 0.3), a, 0.5 + rs() * 0.3, frond, frondLight, rs);
  }
}

function midLayer(ctx, W, H, r) {
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : 0;
    const x = side ? W - 10 - r() * 120 : 10 + r() * 120;
    const y = (i / 9) * H + r() * 80, s = 68 + r() * 30;
    const rr = (r() * 1e9) | 0;
    tiled(H, y, s * 6, (yy) => {
      const rs = rng(rr);
      paintTree(ctx, rs, x, yy, s, C.mid, { len: 5 });
      for (let v = 0; v < 3; v++) {
        const vx = x + (rs() - 0.5) * s * 1.4, len = 120 + rs() * 240, sw = (rs() - 0.5) * 30;
        paintVine(ctx, (t) => [vx + Math.sin(t * 3) * sw, yy + t * len], 1.6, C.vineMid, null, null, rs);
      }
    });
  }
  // palms in between
  for (let i = 0; i < 6; i++) {
    const x = r() < 0.5 ? r() * 110 : W - r() * 110;
    const y = (i / 6) * H + r() * 100, s = 60 + r() * 25;
    const rr = (r() * 1e9) | 0;
    tiled(H, y, s * 5, (yy) => palm(ctx, rng(rr), x, yy, s, '#86b897', '#86bd96', '#9acaa7'));
  }
}

// Dense wall of tropical foliage along one edge (seamless).
function foliageWall(ctx, W, H, r, side, deep) {
  const dir = side ? -1 : 1;
  const x0 = side ? W + 6 : -6;
  const shades = deep
    ? [['#4f8c60', '#6aa877', '#3f7550'], ['#5a9668', '#78b382', '#467d55'], ['#467f57', '#5f9b6c', '#376a48']]
    : [['#6ea780', '#86ba95', '#5d9570'], ['#78b089', '#90c29e', '#669d78']];
  const step = deep ? 46 : 60;
  for (let y = 0; y < H; y += step * (0.7 + r() * 0.6)) {
    const kind = r();
    const sh = shades[(r() * shades.length) | 0];
    const len = (deep ? 70 : 55) + r() * (deep ? 70 : 50);
    const ang = (side ? Math.PI : 0) + (r() - 0.5) * 1.3;
    const seed = (r() * 1e9) | 0;
    tiled(H, y, len + 40, (yy) => {
      const rs = rng(seed);
      if (kind < 0.42) monstera(ctx, x0, yy, len, ang + (rs() - 0.5) * 0.6, sh[0], sh[1], sh[2], rs);
      else if (kind < 0.7) palmFrond(ctx, x0, yy, len * 1.2, ang, 0.4, sh[0], sh[1], rs);
      else if (kind < 0.9) fern(ctx, x0, yy, len * 0.8, ang, sh[0], rs);
      else {
        monstera(ctx, x0, yy, len * 0.8, ang, sh[0], sh[1], sh[2], rs);
        flower(ctx, x0 + dir * len * 0.35, yy - 8, 8 + rs() * 5, '#e9849b', '#f6b4bf', '#b8475e', rs() * 6);
      }
    });
  }
  // a few bromeliads and flowers tucked into the wall
  for (let i = 0; i < (deep ? 9 : 5); i++) {
    const y = r() * H, x = x0 + dir * (10 + r() * 30);
    const red = r() < 0.5;
    tiled(H, y, 30, (yy) => {
      if (red) bromeliad(ctx, x, yy, 16, '#5d9a68', '#e2574e');
      else flower(ctx, x, yy, 9, '#f0a456', '#f8cf8e', '#c0602a', 1);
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
  foliageWall(ctx, W, H, r, 0, false);
  foliageWall(ctx, W, H, r, 1, false);
}

function foreLayer(ctx, W, H, r, ppu) {
  for (let i = 0; i < 5; i++) {
    const side = i % 2;
    const bx = side ? W + 40 : -40;
    const by = (i / 5) * H + r() * 160;
    const n = 3 + ((r() * 3) | 0);
    const leaves = [];
    for (let j = 0; j < n; j++) {
      const ang = side ? Math.PI + (r() - 0.5) * 1.1 - 0.2 : (r() - 0.5) * 1.1 - 0.2;
      leaves.push([bx, by + (r() - 0.5) * 120, 120 + r() * 70, 36 + r() * 16, ang]);
    }
    tiled(H, by, 240, (yy) => {
      blurFill(ctx, 9 * ppu, 'rgba(48,104,74,0.9)', () => {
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

function trunk(ctx, w, h, r) {
  const cx = w / 2, hw = 24;
  const g = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
  g.addColorStop(0, '#8d855f');
  g.addColorStop(0.45, '#6f6849');
  g.addColorStop(1, '#4f4a35');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let y = 0; y <= h; y += 10) ctx.lineTo(cx - hw - Math.sin(y * 0.03) * 2, y);
  for (let y = h; y >= 0; y -= 10) ctx.lineTo(cx + hw + Math.sin(y * 0.025 + 1) * 2, y);
  ctx.fill();
  // bark grooves
  ctx.strokeStyle = 'rgba(40,36,24,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) {
    const x = cx - hw + 6 + i * 7.5;
    ctx.beginPath();
    for (let y = 0; y <= h; y += 14) ctx.lineTo(x + Math.sin(y * 0.05 + i) * 2, y);
    ctx.stroke();
  }
  // wrapping liana
  ctx.strokeStyle = '#5b956a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let y = 0; y <= h; y += 4) ctx.lineTo(cx + Math.sin(y * 0.035) * (hw + 1), y);
  ctx.stroke();
  // moss and epiphytes
  for (let i = 0; i < 7; i++) {
    const y = 30 + r() * (h - 60);
    const sd = r() < 0.5 ? -1 : 1;
    ctx.fillStyle = 'rgba(110,165,95,0.8)';
    ctx.beginPath();
    ctx.ellipse(cx + sd * hw * 0.5, y, 10 + r() * 8, 5, 0, 0, TAU);
    ctx.fill();
  }
  bromeliad(ctx, cx - hw + 2, h * 0.3, 18, '#5d9a68', '#e2574e');
  fern(ctx, cx + hw - 2, h * 0.62, 26, -0.5, '#5f9d62', r);
  flower(ctx, cx - hw + 4, h * 0.8, 8, '#f0a456', '#f8cf8e', '#c0602a', 2);
  return [{ s: [cx, 8, cx, h - 8, hw - 1] }];
}

function mossBranch(ctx, w, h, r) {
  const p0 = [0, 70], p1 = [150, 56], p2 = [292, 80];
  const top = [], bot = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const p = qpt(p0, p1, p2, t);
    const th = 13 * (1 - t) + 2.5;
    top.push([p[0], p[1] - th]);
    bot.push([p[0], p[1] + th * 0.9]);
  }
  const g = ctx.createLinearGradient(0, 50, 0, 90);
  g.addColorStop(0, C.barkLight);
  g.addColorStop(1, '#5a5339');
  ctx.fillStyle = g;
  ctx.beginPath();
  top.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.fill();
  // thick moss on top
  ctx.strokeStyle = '#7fb56b';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  top.slice(0, 26).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1] + 2) : ctx.moveTo(p[0], p[1] + 2)));
  ctx.stroke();
  // hanging moss strands
  ctx.strokeStyle = 'rgba(120,170,105,0.85)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) {
    const t = r() * 0.85;
    const p = qpt(p0, p1, p2, t);
    const L = 10 + r() * 34;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1] + 8);
    ctx.quadraticCurveTo(p[0] + 3, p[1] + L * 0.5, p[0] - 2, p[1] + L);
    ctx.stroke();
  }
  bromeliad(ctx, 70, 52, 20, '#5d9a68', '#e2574e');
  bromeliad(ctx, 190, 52, 16, '#5d9a68', '#f08a3c');
  flower(ctx, 245, 60, 9, '#e9849b', '#f6b4bf', '#b8475e', 0.5);
  leafCluster(ctx, r, 290, 80, 6, 24, 0.2);
  return [
    { s: [0, 70, 150, 62, 12] },
    { s: [150, 62, 288, 80, 6] },
    { c: [70, 40, 13] },
    { c: [190, 42, 11] },
    { c: [292, 80, 14] },
  ];
}

function palmSprite(ctx, w, h, r) {
  const pts = palmFrond(ctx, 0, 40, w * 0.98, 0.02, 0.32, '#5b9a5e', '#7cb873', r);
  palmFrond(ctx, 0, 52, w * 0.7, 0.35, 0.5, '#4f8c55', '#6aa968', r);
  const out = [];
  for (let i = 0; i < pts.length - 4; i += 4) out.push({ s: [pts[i][0], pts[i][1] + 10, pts[i + 4][0], pts[i + 4][1] + 10, 14] });
  return out;
}

function flowerVine(ctx, w, h, r) {
  const L = h - 46;
  const f = (t) => [w / 2 + Math.sin(t * 6) * 5 * t, t * L];
  paintVine(ctx, f, 3, '#5b956a', '#6aab6c', '#8cc57f', r, 0.07, 1.1);
  const e = f(1);
  leafCluster(ctx, r, e[0], e[1] - 6, 5, 18, Math.PI / 2);
  flower(ctx, e[0], e[1] + 14, 22, '#ef7d8f', '#ffc2c8', '#b13c55', Math.PI / 2 + 0.3);
  const pts = [0, 0.33, 0.66, 1].map(f);
  const out = [];
  for (let i = 0; i < 3; i++) out.push({ s: [pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 4.5] });
  out.push({ c: [e[0], e[1] + 18, 22] });
  return out;
}

function web(ctx, w, h, r) {
  const cx = w / 2, cy = h / 2, R = w * 0.46;
  ctx.strokeStyle = 'rgba(250,255,245,0.85)';
  ctx.lineWidth = 1.1;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    ctx.stroke();
  }
  for (let k = 1; k < 9; k++) {
    const rr = (k / 9) * R;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const sag = rr * 0.93;
      const mid = (i + 0.5) / n * TAU;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else ctx.quadraticCurveTo(cx + Math.cos(mid - TAU / n) * sag, cy + Math.sin(mid - TAU / n) * sag, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.stroke();
  }
  // dew beads
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU, rr = r() * R;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.3, 0, TAU);
    ctx.fill();
  }
  // anchor threads
  ctx.strokeStyle = 'rgba(250,255,245,0.6)';
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.7, cy - R * 0.7);
  ctx.lineTo(0, 0);
  ctx.moveTo(cx + R * 0.7, cy - R * 0.7);
  ctx.lineTo(w, 0);
  ctx.stroke();
  // spider
  ctx.fillStyle = '#2d3a2c';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 4, 5.5, 0, 0, TAU);
  ctx.arc(cx, cy - 4, 3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2d3a2c';
  ctx.lineWidth = 1.1;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + s * 7, cy - 6 + i * 4, cx + s * 10, cy - 2 + i * 5);
    ctx.stroke();
  }
  return [{ c: [cx, cy, R * 0.8] }];
}

function toucan(ctx, w, h, r, f) {
  const cx = w * 0.45, cy = h * 0.55;
  ctx.fillStyle = '#1f2a26';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 12, 6, -0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy);
  ctx.lineTo(cx - 22, cy - 3);
  ctx.lineTo(cx - 21, cy + 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 11, cy - 3, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff6d6';
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy, 4, 3.5, 0, 0, TAU);
  ctx.fill();
  // beak
  const g = ctx.createLinearGradient(cx + 14, 0, cx + 30, 0);
  g.addColorStop(0, '#f7c23a');
  g.addColorStop(0.7, '#f08a2c');
  g.addColorStop(1, '#d9472e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx + 14, cy - 7);
  ctx.quadraticCurveTo(cx + 28, cy - 8, cx + 31, cy - 1);
  ctx.quadraticCurveTo(cx + 24, cy + 1, cx + 14, cy - 1);
  ctx.fill();
  ctx.fillStyle = '#7fd3e8';
  ctx.beginPath();
  ctx.arc(cx + 12, cy - 4, 1.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1f2a26';
  ctx.beginPath();
  if (f === 0) {
    ctx.moveTo(cx - 6, cy - 2);
    ctx.quadraticCurveTo(cx - 8, cy - 15, cx - 16, cy - 18);
    ctx.quadraticCurveTo(cx + 2, cy - 13, cx + 5, cy - 2);
  } else {
    ctx.moveTo(cx - 6, cy);
    ctx.quadraticCurveTo(cx - 6, cy + 11, cx - 14, cy + 15);
    ctx.quadraticCurveTo(cx + 3, cy + 9, cx + 5, cy + 1);
  }
  ctx.fill();
  return [{ c: [cx + 4, cy - 1, 12] }];
}

function fallRock(ctx, w, h, r) {
  // mossy rock outcrop from the wall; water spills off its tip
  const g = ctx.createLinearGradient(0, 20, 0, h);
  g.addColorStop(0, '#7d8a6a');
  g.addColorStop(0.3, '#646b55');
  g.addColorStop(1, '#3f4436');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.bezierCurveTo(60, 18, 140, 26, w - 6, 40);
  ctx.quadraticCurveTo(w, 52, w - 14, 64);
  ctx.bezierCurveTo(w - 50, 80, 120, 96, 60, h - 6);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#86bd74';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.bezierCurveTo(60, 20, 140, 28, w - 16, 40);
  ctx.stroke();
  // wet sheen near the lip
  ctx.fillStyle = 'rgba(220,245,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(w - 40, 42, 34, 4, 0.1, 0, TAU);
  ctx.fill();
  fern(ctx, 40, 26, 30, -1.6, '#5f9d62', r);
  bromeliad(ctx, 110, 26, 16, '#5d9a68', '#e2574e');
  monstera(ctx, 10, 50, 46, 0.4, '#4f8c60', '#6aa877', '#3f7550', r);
  return [{ s: [0, 50, w - 30, 46, 24] }];
}

export const sprites = {
  branch: { w: 300, h: 130, paint: branch },
  vineHang: { w: 60, h: 430, paint: vineHang },
  vineSag: { w: 310, h: 170, paint: vineSag },
  bigLeaf: { w: 215, h: 110, paint: bigLeaf },
  ground: { w: 470, h: 210, paint: ground },
  bird: { w: 50, h: 34, frames: 2, paint: (c, w, h, r, f) => paintBird(c, w, h, f, C.bird) },
  butterfly: { w: 24, h: 20, frames: 2, paint: butterfly },
  trunk: { w: 70, h: 520, paint: trunk, half: 24 },
  mossBranch: { w: 300, h: 140, paint: mossBranch },
  palm: { w: 270, h: 150, paint: palmSprite },
  flowerVine: { w: 64, h: 330, paint: flowerVine },
  web: { w: 120, h: 120, paint: web, half: 46 },
  toucan: { w: 60, h: 36, frames: 2, paint: toucan },
  fallRock: { w: 190, h: 110, paint: fallRock },
};
