// Sprites shared between biomes + the always-loaded FX atlas.
import { TAU } from '../util.js';

export function paintBird(ctx, w, h, f, color) {
  const cx = w * 0.5, cy = h * 0.56;
  ctx.fillStyle = color;
  // body
  ctx.beginPath();
  ctx.ellipse(cx, cy, 11, 4.2, -0.08, 0, TAU);
  ctx.fill();
  // head + beak
  ctx.beginPath();
  ctx.arc(cx + 11, cy - 2.4, 3.6, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 14, cy - 3.4);
  ctx.lineTo(cx + 21, cy - 2);
  ctx.lineTo(cx + 14, cy - 0.8);
  ctx.fill();
  // tail
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 1);
  ctx.lineTo(cx - 20, cy - 5);
  ctx.lineTo(cx - 18, cy + 1);
  ctx.lineTo(cx - 20, cy + 5);
  ctx.lineTo(cx - 9, cy + 2);
  ctx.fill();
  // wings
  ctx.beginPath();
  if (f === 0) {
    ctx.moveTo(cx - 5, cy - 2);
    ctx.quadraticCurveTo(cx - 6, cy - 13, cx - 14, cy - 17);
    ctx.quadraticCurveTo(cx + 2, cy - 12, cx + 5, cy - 2);
  } else {
    ctx.moveTo(cx - 5, cy);
    ctx.quadraticCurveTo(cx - 5, cy + 10, cx - 13, cy + 15);
    ctx.quadraticCurveTo(cx + 3, cy + 9, cx + 5, cy + 1);
  }
  ctx.fill();
  return [{ c: [cx, cy, 10] }];
}

export function paintBat(ctx, w, h, f, color, eye) {
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 5, 6.5, 0, 0, TAU);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 4);
  ctx.lineTo(cx - 3, cy - 10);
  ctx.lineTo(cx - 1, cy - 5);
  ctx.moveTo(cx + 4, cy - 4);
  ctx.lineTo(cx + 3, cy - 10);
  ctx.lineTo(cx + 1, cy - 5);
  ctx.fill();
  const up = f === 0;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 3, cy - 2);
    const tipY = up ? cy - 11 : cy + 8;
    ctx.quadraticCurveTo(cx + s * 12, up ? cy - 14 : cy - 4, cx + s * 24, tipY);
    ctx.lineTo(cx + s * 19, up ? cy - 3 : cy + 6);
    ctx.lineTo(cx + s * 15, up ? cy - 1 : cy + 10);
    ctx.lineTo(cx + s * 9, up ? cy + 1 : cy + 6);
    ctx.lineTo(cx + s * 3, cy + 3);
    ctx.fill();
  }
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(cx - 2, cy - 1.5, 1.1, 0, TAU);
  ctx.arc(cx + 2, cy - 1.5, 1.1, 0, TAU);
  ctx.fill();
  return [{ c: [cx, cy, 10] }];
}

function soft(ctx, w, h, power) {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(power, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export const fxSprites = {
  dot: { w: 16, h: 16, paint: (c, w, h) => soft(c, w, h, 0.45) },
  glow: { w: 48, h: 48, paint: (c, w, h) => soft(c, w, h, 0.2) },
  spark: {
    w: 28, h: 28,
    paint: (c, w, h) => {
      soft(c, w, h, 0.12);
      c.fillStyle = '#fff';
      c.beginPath();
      const cx = w / 2, cy = h / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const rr = i % 2 ? 2 : 13;
        c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      c.fill();
    },
  },
  streak: {
    w: 4, h: 44,
    paint: (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(255,255,255,0.9)');
      c.fillStyle = g;
      c.fillRect(w / 2 - 0.8, 0, 1.6, h);
    },
  },
  ring: {
    w: 48, h: 48,
    paint: (c, w, h) => {
      c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(w / 2, h / 2, w / 2 - 3, 0, TAU);
      c.stroke();
    },
  },
  leaf: {
    w: 20, h: 10,
    paint: (c, w, h) => {
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(1, h / 2);
      c.bezierCurveTo(w * 0.3, -1, w * 0.7, 0, w - 1, h / 2);
      c.bezierCurveTo(w * 0.7, h, w * 0.3, h + 1, 1, h / 2);
      c.fill();
    },
  },
};
