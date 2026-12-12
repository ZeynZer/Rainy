// Packs procedurally painted sprites into one texture atlas, and paints parallax layers.
import { makeCanvas } from './common.js';
import { rng } from '../util.js';

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function buildAtlas(defs, ppu, seed = 1) {
  const PAD = 3;
  const items = [];
  for (const name in defs) {
    const d = defs[name];
    const frames = d.frames || 1;
    for (let f = 0; f < frames; f++) {
      items.push({
        key: frames > 1 ? name + f : name,
        d, f,
        pw: Math.ceil(d.w * ppu) + PAD * 2,
        ph: Math.ceil(d.h * ppu) + PAD * 2,
      });
    }
  }
  items.sort((a, b) => b.ph - a.ph);
  const maxW = 2048;
  let x = 0, y = 0, rowH = 0, usedW = 0;
  for (const it of items) {
    if (x + it.pw > maxW) {
      x = 0;
      y += rowH;
      rowH = 0;
    }
    it.x = x;
    it.y = y;
    x += it.pw;
    usedW = Math.max(usedW, x);
    rowH = Math.max(rowH, it.ph);
  }
  const W = usedW, H = y + rowH;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const map = {};
  for (const it of items) {
    ctx.save();
    ctx.translate(it.x + PAD, it.y + PAD);
    ctx.scale(ppu, ppu);
    ctx.beginPath();
    ctx.rect(-PAD / ppu * 0.5, -PAD / ppu * 0.5, it.d.w + PAD / ppu, it.d.h + PAD / ppu);
    ctx.clip();
    const shapes = it.d.paint(ctx, it.d.w, it.d.h, rng(seed + hash(it.key)), it.f) || [];
    ctx.restore();
    const cx = it.d.w / 2, cy = it.d.h / 2;
    map[it.key] = {
      u0: (it.x + PAD) / W,
      v0: (it.y + PAD) / H,
      u1: (it.x + PAD + it.d.w * ppu) / W,
      v1: (it.y + PAD + it.d.h * ppu) / H,
      w: it.d.w,
      h: it.d.h,
      shapes: shapes.map((s) => (s.c ? { c: [s.c[0] - cx, s.c[1] - cy, s.c[2]] } : { s: [s.s[0] - cx, s.s[1] - cy, s.s[2] - cx, s.s[3] - cy, s.s[4]] })),
    };
  }
  return { canvas, map };
}

export function paintLayer(def, W, H, ppu, seed) {
  const s = ppu * def.scale;
  const canvas = makeCanvas(W * s, H * s);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / W, canvas.height / H);
  def.paint(ctx, W, H, rng(seed), s);
  return canvas;
}
