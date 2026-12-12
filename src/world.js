// Obstacles, collectibles, particles and procedural level patterns.
import { BIOMES, locate, nextBoundary } from './biomes.js';
import { clamp, lerp, range, pick, distSeg, TAU } from './util.js';

export const U = 25; // world units per metre
export const VW = 400;

// ------------------------------------------------------------ obstacle helpers
function mk(world, b, key, x, y, o = {}) {
  const def = BIOMES[b].art.sprites[key];
  const ob = {
    b, key, x, y,
    w: def.w, h: def.h,
    frames: def.frames || 0,
    s: o.s ?? 1,
    flip: o.flip ? -1 : 1,
    rot: o.rot ?? 0,
    alpha: o.alpha ?? 1,
    layer: o.layer ?? 'main',
    harmless: !!o.harmless,
    fog: o.fog ?? 0,
    t: Math.random() * 10,
    fps: o.fps ?? 9,
    anim: !!o.anim,
    variant: o.variant ?? 0,
    vx: o.vx ?? 0,
    vy: o.vy ?? 0,
    spin: o.spin ?? 0,
    upd: o.upd ?? null,
    near: false,
    flash: 0,
    shapes: null,
    sound: o.sound ?? null,
  };
  if (o.pivot) {
    ob.px = x;
    ob.py = y;
    ob.amp = o.amp ?? 0.1;
    ob.om = o.om ?? 1.3;
    ob.ph = Math.random() * TAU;
    ob.upd = swingUpd;
    swingUpd(ob, 0);
  }
  world.obs.push(ob);
  return ob;
}

function swingUpd(o) {
  const a = Math.sin(o.t * o.om + o.ph) * o.amp;
  o.rot = a;
  const L = (o.h * o.s) / 2;
  o.x = o.px - Math.sin(a) * L;
  o.y = o.py + Math.cos(a) * L;
}

function flutterUpd(o, dt) {
  o.x += Math.sin(o.t * 1.7) * 30 * dt + o.vx * dt;
  o.y += Math.cos(o.t * 2.3) * 20 * dt;
}

function waveUpd(o, dt) {
  o.y += Math.sin(o.t * 4) * 40 * dt;
}

// ------------------------------------------------------------ patterns
// Each pattern: (W, y, diff, b) -> height consumed. W = world.
const side = () => (Math.random() < 0.5 ? 0 : 1);
const def = (b, key) => BIOMES[b].art.sprites[key];

function branchAt(W, b, key, y, len, sd, extra = {}) {
  const d = def(b, key);
  const s = len / d.w;
  const x = sd ? VW + 6 - (d.w * s) / 2 : -6 + (d.w * s) / 2;
  return mk(W, b, key, x, y + (d.h * s) / 2, { s, flip: sd === 1, ...extra });
}

// Side piece whose vertical centre sits at cy.
function sideAt(W, b, key, cy, len, sd, extra = {}) {
  const d = def(b, key);
  const s = len / d.w;
  const o = branchAt(W, b, key, cy - (d.h * s) / 2, len, sd, extra);
  if (key === 'bigLeaf') {
    o.upd = bobUpd;
    o.baseY = o.y;
  }
  return o;
}

const MAXLEN = VW - 125; // always leave a comfortable gap

// What each biome can build with.
const KIT = {
  sky: { side: [], split: ['stormCloud'], hang: [], fly: ['bird'], float: ['hail', 'stormCloud'] },
  jungle: { side: ['branch', 'mossBranch', 'bigLeaf', 'palm', 'branch'], split: ['trunk', 'web', 'trunk'], hang: ['vineHang', 'flowerVine'], fly: ['bird', 'toucan'], float: ['web'] },
  cave: { side: ['ledge', 'mushShelf', 'ledge'], split: ['pillar', 'stalactite', 'boulder'], hang: ['roots'], fly: ['bat'], float: ['boulder', 'stalactite'] },
  crystal: { side: ['crystalSide'], split: ['crystalColumn', 'geode', 'cluster'], hang: [], fly: [], float: ['shard', 'cluster', 'geode'] },
};

function splitScale(b, key) {
  const d = def(b, key);
  return d.h > 300 ? range(0.55, 0.78) : range(0.9, 1.12);
}

// A wall piece reaching `len` from wall sd, centred at cy, using the biome kit.
function wallPiece(W, b, cy, len, sd) {
  const K = KIT[b];
  if (len < 40) return;
  if (K.side.length) {
    sideAt(W, b, pick(K.side), cy, Math.min(len, MAXLEN + 60), sd);
  } else {
    // sky: a storm cloud pushed against the wall
    const s = clamp(len / 140, 0.7, 1.2);
    mk(W, b, 'stormCloud', sd ? VW - len + 70 * s : len - 70 * s, cy, { s, flip: sd === 1 });
  }
}

function floatUpd(o, dt) {
  o.x += o.vx * dt;
  if (o.bob) o.y = o.baseY + Math.sin(o.t * 1.3) * o.bob;
}

function placeFloat(W, b, key, x, y, extra = {}) {
  const o = mk(W, b, key, x, y, { s: range(0.85, 1.1), spin: key === 'shard' || key === 'cluster' ? range(-1, 1) : 0, upd: floatUpd, ...extra });
  o.baseY = o.y;
  o.bob = key === 'hail' ? 0 : 4;
  return o;
}

// Generic, biome-agnostic choice patterns -------------------------------------
const GENERIC = [
  {
    // FORK: a small risky gap with a reward on one side, a wide safe one on the other
    name: 'fork', w: 5, min: 0.05,
    f(W, y, d, b) {
      const K = KIT[b];
      const key = pick(K.split);
      const s = splitScale(b, key);
      const sd = def(b, key);
      const half = (sd.half || sd.w * 0.4) * s;
      const small = range(80, 98) - d * 6, big = range(140, 185);
      const smallLeft = Math.random() < 0.5;
      const gL = smallLeft ? small : big, gR = smallLeft ? big : small;
      let rest = VW - gL - gR - 2 * half;
      let a, c;
      if (rest < 0) return 0;
      if (rest < 140) {
        a = smallLeft ? 0 : rest;
      } else a = range(70, rest - 70);
      c = rest - a;
      const sx = a + gL + half;
      const cy = y + (sd.h * s) / 2;
      mk(W, b, key, sx, cy, { s, flip: Math.random() < 0.5 });
      wallPiece(W, b, cy, a + 4, 0);
      wallPiece(W, b, cy, c + 4, 1);
      const sxSmall = smallLeft ? a + gL / 2 : sx + half + gR / 2;
      W.trail(cy - 150, sxSmall, 6, 260, 0);
      return sd.h * s;
    },
  },
  {
    // ZIGZAG corridor
    name: 'zigzag', w: 3, min: 0.25,
    f(W, y, d, b) {
      const n = 4 + ((Math.random() * (1 + d * 2)) | 0);
      let sd = side();
      const step = range(150, 175) - d * 15;
      for (let i = 0; i < n; i++) {
        const len = range(0.52, 0.66) * VW;
        wallPiece(W, b, y + i * step + 40, len, sd);
        // dew in the open part
        const ox = sd ? (VW - len) / 2 : len + (VW - len) / 2;
        W.trail(y + i * step + 10, ox, 2, 60, 0);
        sd = 1 - sd;
      }
      return n * step;
    },
  },
  {
    // FUNNEL: both walls converge to a narrow throat, then open again
    name: 'funnel', w: 3, min: 0.15,
    f(W, y, d, b) {
      const gx = range(130, VW - 130);
      const gaps = [230, 165, 112 - d * 8, 175];
      const step = 115;
      gaps.forEach((g, i) => {
        wallPiece(W, b, y + i * step + 40, gx - g / 2, 0);
        wallPiece(W, b, y + i * step + 40, VW - gx - g / 2, 1);
      });
      W.trail(y, gx, 7, gaps.length * step, 0);
      return gaps.length * step + 40;
    },
  },
  {
    // TRIPLE: two splitters make three lanes of different widths
    name: 'triple', w: 3, min: 0.3,
    f(W, y, d, b) {
      const K = KIT[b];
      const keys = [pick(K.split), pick(K.split)];
      const ss = keys.map((k) => splitScale(b, k));
      const halves = keys.map((k, i) => (def(b, k).half || def(b, k).w * 0.4) * ss[i]);
      const lanes = [range(85, 120), range(85, 120), 0];
      lanes[2] = VW - lanes[0] - lanes[1] - 2 * halves[0] - 2 * halves[1];
      if (lanes[2] < 80) return 0;
      lanes.sort(() => Math.random() - 0.5);
      const x1 = lanes[0] + halves[0];
      const x2 = x1 + halves[0] + lanes[1] + halves[1];
      const h1 = def(b, keys[0]).h * ss[0], h2 = def(b, keys[1]).h * ss[1];
      const H = Math.max(h1, h2);
      mk(W, b, keys[0], x1, y + H / 2 + range(-20, 20), { s: ss[0] });
      mk(W, b, keys[1], x2, y + H / 2 + range(-20, 20), { s: ss[1], flip: true });
      // the narrowest lane holds the treasure
      const mins = lanes.indexOf(Math.min(...lanes));
      const cx = mins === 0 ? lanes[0] / 2 : mins === 1 ? x1 + halves[0] + lanes[1] / 2 : x2 + halves[1] + lanes[2] / 2;
      W.trail(y + H / 2 - 100, cx, 5, 200, 0);
      return H;
    },
  },
  {
    // SCATTER: a field of floating hazards with guaranteed free lanes
    name: 'scatter', w: 3, min: 0.1,
    f(W, y, d, b) {
      const K = KIT[b];
      if (!K.float.length) return 0;
      const lanesX = [55, 145, 255, 345];
      const rows = 3 + ((Math.random() * 2) | 0);
      const step = 125;
      for (let r = 0; r < rows; r++) {
        const free = new Set([(Math.random() * 4) | 0]);
        free.add((Math.random() * 4) | 0);
        let used = 0;
        for (let l = 0; l < 4; l++) {
          if (free.has(l) || used >= 2) continue;
          used++;
          placeFloat(W, b, pick(K.float), lanesX[l] + range(-18, 18), y + r * step + range(0, 40), { vx: range(-12, 12) });
        }
        const fl = [...free][0];
        W.trail(y + r * step - 20, lanesX[fl], 2, 50, 0);
      }
      return rows * step;
    },
  },
  {
    // GAUNTLET: swinging hanging things under a long wall piece
    name: 'gauntlet', w: 3, min: 0.2,
    f(W, y, d, b) {
      const K = KIT[b];
      if (!K.hang.length || !K.side.length) return 0;
      const sd = side();
      const len = range(0.62, 0.7) * VW;
      const key = b === 'jungle' ? pick(['branch', 'mossBranch']) : K.side[0];
      const br = branchAt(W, b, key, y, len, sd);
      const by = y + def(b, key).h * br.s * 0.5;
      const n = 2 + (Math.random() < 0.5 ? 1 : 0);
      let maxL = 0;
      for (let i = 0; i < n; i++) {
        const t = 0.3 + (i / Math.max(1, n - 1)) * 0.55;
        const hx = sd ? VW - len * t : len * t;
        const hk = pick(K.hang);
        const vs = range(0.6, 0.85);
        mk(W, b, hk, hx, by, { pivot: true, s: vs, amp: range(0.18, 0.3), om: range(1.4, 2), });
        maxL = Math.max(maxL, def(b, hk).h * vs);
      }
      // reward under the swinging ones, safe path along the open side
      W.trail(by + 40, sd ? VW - len * 0.55 : len * 0.55, 4, maxL * 0.8, 0);
      return def(b, key).h * br.s * 0.5 + maxL;
    },
  },
  {
    // GATE + CREATURE: a two-sided gate while something flies through the gap
    name: 'gateFly', w: 2, min: 0.35,
    f(W, y, d, b) {
      const K = KIT[b];
      if (!K.fly.length) return 0;
      const gap = range(150, 185);
      const gx = range(70 + gap / 2, VW - 70 - gap / 2);
      wallPiece(W, b, y + 60, gx - gap / 2, 0);
      wallPiece(W, b, y + 60, VW - gx - gap / 2, 1);
      W.flyer(b, pick(K.fly), y + 150);
      return 220;
    },
  },
  {
    // FLOCK: a V formation crossing
    name: 'flock', w: 2, min: 0.15,
    f(W, y, d, b) {
      const K = KIT[b];
      if (!K.fly.length) return 0;
      const key = pick(K.fly);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const x0 = dir > 0 ? range(-80, 40) : range(VW - 40, VW + 80);
      const vx = dir * range(60, 90);
      const n = 3 + ((Math.random() * 2) | 0);
      for (let i = 0; i < n; i++) {
        const k = i - (n - 1) / 2;
        W.flyer(b, key, y + 40 + Math.abs(k) * 34, { x: x0 - dir * Math.abs(k) * 34 + k * 0, vx });
      }
      return 40 + n * 34 + 60;
    },
  },
];

const P = {
  // ---------------- SKY
  sky: [
    {
      w: 3, min: 0,
      f(W, y) {
        const n = 1 + side();
        for (let i = 0; i < n; i++) {
          mk(W, 'sky', 'cloudPuff', range(30, VW - 30), y + i * 90 + 50, {
            harmless: true, layer: 'back', s: range(0.6, 1.1), alpha: 0.92, variant: i % 2,
          });
        }
        W.trail(y + 30, range(80, VW - 80), 6, 160);
        return 160;
      },
    },
    {
      w: 3, min: 0,
      f(W, y, d) {
        const s = range(0.8, 1.05 + d * 0.15);
        mk(W, 'sky', 'stormCloud', range(80, VW - 80), y + 65 * s, { s, upd: driftUpd, vx: range(-14, 14) });
        return 130 * s;
      },
    },
    {
      // storm cloud with a periodic lightning strike underneath (watch the flicker!)
      w: 3, min: 0.05,
      f(W, y) {
        const x = range(90, VW - 90);
        const c = mk(W, 'sky', 'stormCloud', x, y + 60, { s: 0.95 });
        const bolt = mk(W, 'sky', 'bolt', x + range(-10, 10), y + 60 + 50 + 120, { harmless: true, alpha: 0, upd: boltUpd });
        bolt.cloud = c;
        bolt.t = Math.random() * 2.6;
        return 60 + 50 + 240;
      },
    },
    {
      w: 2, min: 0.05,
      f(W, y, d) {
        const n = 2 + ((Math.random() * (2 + d * 2)) | 0);
        for (let i = 0; i < n; i++) {
          mk(W, 'sky', 'hail', range(30, VW - 30), y + i * 70 + range(0, 40), {
            vy: -range(50, 110), spin: range(-3, 3), s: range(0.9, 1.3),
          });
        }
        return n * 70 + 60;
      },
    },
    {
      w: 2, min: 0,
      f(W, y) {
        const n = 1 + ((Math.random() * 2) | 0);
        for (let i = 0; i < n; i++) W.bird('sky', y + i * 60 + 20);
        return n * 60 + 50;
      },
    },
  ],

  // ---------------- JUNGLE
  jungle: [
    {
      w: 2, min: 0,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN, range(180, 230 + d * 70));
        const o = branchAt(W, 'jungle', pick(['branch', 'mossBranch', 'palm']), y, len, sd);
        W.trail(y - 30, sd ? range(60, VW - len - 10) : range(len + 10, VW - 60), 5, 130, 0.5);
        return o.h * o.s;
      },
    },
    {
      w: 2, min: 0.1,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN + 20, range(220, 270));
        const key = pick(['branch', 'mossBranch']);
        const br = branchAt(W, 'jungle', key, y, len, sd);
        const by = y + 62 * br.s;
        const nv = 1 + (Math.random() < 0.4 + d * 0.3 ? 1 : 0);
        let maxL = 0;
        for (let i = 0; i < nv; i++) {
          const t = nv === 1 ? range(0.5, 0.8) : i ? range(0.72, 0.85) : range(0.35, 0.5);
          const vx = sd ? VW - len * t : len * t;
          const vs = range(0.55, 0.85);
          const hk = Math.random() < 0.35 ? 'flowerVine' : 'vineHang';
          mk(W, 'jungle', hk, vx, by, { pivot: true, s: vs, amp: range(0.05, 0.12 + d * 0.06), om: range(1, 1.8) });
          maxL = Math.max(maxL, def('jungle', hk).h * vs);
        }
        return 62 * br.s + maxL;
      },
    },
    {
      w: 2, min: 0.05,
      f(W, y) {
        const sd = side();
        const d0 = def('jungle', 'vineSag');
        const s = Math.min((VW - 115) / d0.w, range(0.9, 1.15));
        mk(W, 'jungle', 'vineSag', sd ? VW - (d0.w * s) / 2 : (d0.w * s) / 2, y + (d0.h * s) / 2, { s, flip: sd === 1 });
        W.trail(y + 40, sd ? 55 : VW - 55, 4, 120, 0);
        return d0.h * s;
      },
    },
    {
      w: 2, min: 0.08,
      f(W, y, d) {
        const n = 1 + (Math.random() < 0.3 + d * 0.4 ? 1 : 0);
        for (let i = 0; i < n; i++) W.flyer('jungle', Math.random() < 0.4 ? 'toucan' : 'bird', y + i * 80 + 20);
        if (Math.random() < 0.6) W.butterfly(y + 40);
        return n * 80 + 40;
      },
    },
    {
      // web strung across a gap between two branches
      w: 2, min: 0.2,
      f(W, y) {
        const gap = range(200, 240);
        const gx = range(60 + gap / 2, VW - 60 - gap / 2);
        sideAt(W, 'jungle', 'branch', y + 60, gx - gap / 2 + 8, 0);
        sideAt(W, 'jungle', 'branch', y + 60, VW - gx - gap / 2 + 8, 1);
        const wx = gx + (Math.random() < 0.5 ? -1 : 1) * range(35, 55);
        mk(W, 'jungle', 'web', wx, y + 62, { s: 0.85 });
        return 160;
      },
    },
    {
      // waterfall: ride it to rest
      w: 2.2, min: 0, fall: true,
      f(W, y) {
        if (y - W.lastFall < 420 * U || W.reserve || !W.loc || W.loc.local < 230 || W.loc.len - W.loc.local < 190) return 0;
        W.lastFall = y;
        const sd = side();
        const len = range(110, 160);
        const rock = branchAt(W, 'jungle', 'fallRock', y, len, sd);
        const fx = sd ? VW - len - 16 : len + 16;
        const y0 = y + 44 * rock.s;
        const L = range(2700, 3400);
        W.falls.push({ x: fx, y0, y1: y0 + L, w: 46 });
        W.reserve = { x: fx, half: 46, y0: y0 - 40, y1: y0 + L + 150 };
        for (let k = 1; k * 160 < L - 200; k++) W.dew.push({ x: fx, y: y0 + k * 160, ph: Math.random() * TAU, taken: false, inFall: true });
        return 140;
      },
    },
  ],

  // ---------------- CAVE
  cave: [
    {
      w: 2, min: 0,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN, range(180, 235 + d * 40));
        const o = branchAt(W, 'cave', pick(['ledge', 'mushShelf']), y, len, sd);
        W.trail(y - 20, sd ? range(60, VW - len - 10) : range(len + 10, VW - 60), 5, 130, 0.5);
        return o.h * o.s;
      },
    },
    {
      w: 2, min: 0.1,
      f(W, y) {
        const sd = side();
        const len = Math.min(MAXLEN + 10, range(215, 260));
        const br = branchAt(W, 'cave', 'ledge', y, len, sd);
        const rx = sd ? VW - len * range(0.45, 0.7) : len * range(0.45, 0.7);
        const rs = range(0.7, 1);
        mk(W, 'cave', 'roots', rx, y + 70 * br.s, { pivot: true, s: rs, amp: range(0.03, 0.08), om: 1.1 });
        return 70 * br.s + 330 * rs;
      },
    },
    {
      w: 2, min: 0,
      f(W, y) {
        const s = range(0.75, 0.95);
        const x = range(80, VW - 80);
        mk(W, 'cave', 'pillar', x, y + 230 * s, { s, flip: Math.random() < 0.5 });
        W.trail(y + 40, x < VW / 2 ? range(x + 70, VW - 40) : range(40, x - 70), 6, 300, 0.4);
        return 460 * s;
      },
    },
    {
      w: 2, min: 0.05,
      f(W, y, d) {
        const n = 1 + ((Math.random() * (1.5 + d * 1.5)) | 0);
        for (let i = 0; i < n; i++) W.bat(y + i * 70 + 20);
        return n * 70 + 40;
      },
    },
  ],

  // ---------------- CRYSTAL
  crystal: [
    {
      w: 2, min: 0,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN, range(180, 235 + d * 40));
        const o = branchAt(W, 'crystal', 'crystalSide', y, len, sd);
        W.trail(y - 20, sd ? range(60, VW - len - 10) : range(len + 10, VW - 60), 5, 130, 0.5);
        return 170 * o.s;
      },
    },
    {
      w: 2, min: 0,
      f(W, y) {
        const s = range(0.75, 0.95);
        const x = range(80, VW - 80);
        mk(W, 'crystal', 'crystalColumn', x, y + 220 * s, { s });
        W.trail(y + 40, x < VW / 2 ? range(x + 70, VW - 40) : range(40, x - 70), 6, 300, 0.4);
        return 440 * s;
      },
    },
    {
      w: 2, min: 0.1,
      f(W, y) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        mk(W, 'crystal', 'geode', dir > 0 ? -60 : VW + 60, y + 50, { vx: dir * range(45, 75), spin: dir * 0.4, upd: driftUpd, s: range(0.9, 1.15) });
        return 130;
      },
    },
    {
      // orbiting shards around a cluster
      w: 2, min: 0.3,
      f(W, y) {
        const cx = range(130, VW - 130), cy = y + 110;
        mk(W, 'crystal', 'cluster', cx, cy, { spin: 0.6 });
        const n = 2;
        for (let i = 0; i < n; i++) {
          const o = mk(W, 'crystal', 'shard', cx, cy, { s: 0.75, upd: orbitUpd });
          o.cx = cx;
          o.cy = cy;
          o.orR = 95;
          o.orA = (i / n) * TAU;
          o.orW = 1.1;
        }
        return 230;
      },
    },
  ],
};

for (const b in P) {
  for (const g of GENERIC) {
    if (g.name === 'gauntlet' && !KIT[b].hang.length) continue;
    if ((g.name === 'gateFly' || g.name === 'flock') && !KIT[b].fly.length) continue;
    if (g.name === 'scatter' && !KIT[b].float.length) continue;
    P[b].push(g);
  }
}

function orbitUpd(o, dt) {
  o.orA += o.orW * dt;
  o.x = o.cx + Math.cos(o.orA) * o.orR;
  o.y = o.cy + Math.sin(o.orA) * o.orR * 0.7;
  o.rot = o.orA + Math.PI / 2;
}

function boltUpd(o) {
  const period = 2.6;
  const ph = o.t % period;
  if (o.cloud) o.x = o.cloud.x;
  if (ph < 1.6) {
    o.alpha = 0;
    o.harmless = true;
  } else if (ph < 2.05) {
    o.alpha = Math.random() < 0.5 ? 0.25 : 0.05; // warning flicker
    o.harmless = true;
    if (o.cloud) o.cloud.flash = 0.35;
  } else {
    o.alpha = 1;
    o.harmless = false;
    if (o.cloud) o.cloud.flash = 1;
  }
}

function driftUpd(o, dt) {
  o.x += o.vx * dt;
  if (o.key === 'stormCloud') {
    if (Math.random() < dt * 0.25) o.flash = 1;
  }
}

function bobUpd(o) {
  o.rot = Math.sin(o.t * 1.4) * 0.05 * o.flip;
  o.y = o.baseY + Math.sin(o.t * 1.1) * 3;
}

// ------------------------------------------------------------ World
export class World {
  constructor(game) {
    this.game = game;
    this.obs = [];
    this.dew = [];
    this.fx = [];      // world-space effects (sparkles, rings)
    this.splash = [];  // world-space splash droplets (rendered as drops)
    this.amb = [];     // screen-space ambient particles
    this.done = new Set();
    this.events = [];
    this.falls = [];   // waterfalls {x, y0, y1, w}
    this.reserve = null;
    this.lastFall = -1e9;
  }

  reset(camY, VH, opts = {}) {
    this.obs.length = 0;
    this.dew.length = 0;
    this.fx.length = 0;
    this.splash.length = 0;
    this.done.clear();
    this.events.length = 0;
    this.falls.length = 0;
    this.reserve = null;
    this.lastFall = -1e9;
    this.nextY = camY + (opts.startGap ?? VH * 1.05);
    this.VH = VH;
    this.origin = opts.origin ?? 0; // world y of distance 0
  }

  difficulty(m) {
    const cycle = Math.floor(m / 4570);
    return clamp(m / 3200, 0, 1) + Math.min(cycle * 0.12, 0.35);
  }

  // ---------- spawning helpers used by patterns
  trail(y, x, n, len, amp = 0.6) {
    const ph = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1);
      const xx = clamp(x + Math.sin(ph + t * 3.2) * 45 * amp, 25, VW - 25);
      this.dew.push({ x: xx, y: y + t * len, ph: Math.random() * TAU, taken: false, mx: 0 });
    }
  }

  bird(b, y) {
    return this.flyer(b, 'bird', y);
  }

  // Any flying creature crossing the screen.
  flyer(b, key, y, o = {}) {
    if (key === 'bat') return this.bat(y, o);
    const dir = o.vx ? Math.sign(o.vx) : Math.random() < 0.5 ? 1 : -1;
    const speed = key === 'toucan' ? range(70, 115) : range(55, 105);
    const ob = mk(this, b, key, o.x ?? (dir > 0 ? range(-60, 80) : range(VW - 80, VW + 60)), y, {
      vx: o.vx ?? dir * speed, flip: dir < 0, upd: driftUpd, fps: key === 'toucan' ? 6 : 7, anim: true, sound: 'chirp',
    });
    ob.flyer = true;
    return ob;
  }

  bat(y, o = {}) {
    const dir = o.vx ? Math.sign(o.vx) : Math.random() < 0.5 ? 1 : -1;
    const ob = mk(this, 'cave', 'bat', o.x ?? (dir > 0 ? range(-40, 90) : range(VW - 90, VW + 40)), y, {
      vx: o.vx ?? dir * range(60, 110), upd: (q, dt) => { driftUpd(q, dt); waveUpd(q, dt); }, fps: 10, anim: true,
    });
    ob.flyer = true;
    return ob;
  }

  // Force a waterfall to start just below y (admin / tests).
  forceFall(y) {
    this.lastFall = -1e9;
    this.reserve = null;
    const pat = P.jungle.find((p) => p.fall);
    const keep = this.loc;
    this.loc = { local: 500, len: 5000 };
    const h = pat.f(this, y, 0, 'jungle');
    this.loc = keep;
    this.nextY = Math.max(this.nextY, y + h + 120);
  }

  fallAt(x, y) {
    for (const f of this.falls) {
      if (y > f.y0 + 10 && y < f.y1 - 40 && Math.abs(x - f.x) < f.w * 0.55) return f;
    }
    return null;
  }

  butterfly(y) {
    mk(this, 'jungle', 'butterfly', range(40, VW - 40), y, {
      harmless: true, layer: 'main', upd: flutterUpd, vx: range(-15, 15), fps: 12, anim: true, s: 1,
    });
  }

  // ---------- main spawn loop
  spawn(camY) {
    const limit = camY + this.VH + 350;
    let guard = 0;
    while (this.nextY < limit && guard++ < 20) this._spawnOne();
  }

  _spawnOne() {
    const y = this.nextY;
    const m = Math.max(0, (y - this.origin) / U);
    const nb = nextBoundary(m);
    const by = nb.at * U + this.origin;
    if (!this.done.has(nb.at) && y > by - 1000) {
      this.done.add(nb.at);
      this._transition(nb, by);
      return;
    }
    const loc = locate(m);
    // quiet zone right after a cycle restart
    if (loc.id === 'sky' && loc.local < 60 && loc.cycle > 0) {
      this.nextY += 150;
      return;
    }
    const b = loc.id;
    this.loc = loc;
    const d = this.difficulty(m);
    const list = P[b].filter((p) => d >= p.min);
    let tot = 0;
    for (const p of list) tot += p.w;
    let k = Math.random() * tot;
    let pat = list[0];
    for (const p of list) {
      k -= p.w;
      if (k <= 0) {
        pat = p;
        break;
      }
    }
    const before = this.obs.length, dewBefore = this.dew.length;
    let h = pat.f(this, y, d, b);
    if (!h) {
      // pattern declined (e.g. no room): fall back to the first simple one
      h = P[b][0].f(this, y, d, b) || 120;
    }
    this._applyReserve(before, dewBefore, y + h);
    const gap = lerp(330, 175, Math.min(d, 1)) * range(0.85, 1.15);
    // little gifts in the gaps
    if (Math.random() < 0.35) this.trail(y + h + gap * 0.25, range(60, VW - 60), 3, gap * 0.4, 0.4);
    this.nextY = y + h + gap;
  }

  // Keep the waterfall lane clear of solid obstacles.
  _applyReserve(from, dewFrom, yEnd) {
    const R = this.reserve;
    if (!R) return;
    if (this.nextY > R.y1) {
      this.reserve = null;
      return;
    }
    for (let i = this.obs.length - 1; i >= from; i--) {
      const o = this.obs[i];
      if (o.flyer || o.harmless && o.key !== 'bolt') continue;
      const hw = (o.w * o.s) / 2, hh = (o.h * o.s) / 2;
      const ext = o.px !== undefined ? o.h * o.s : 0; // hanging things swing
      if (o.y + hh < R.y0 || o.y - hh > R.y1) continue;
      if (o.x + hw + ext * 0.3 > R.x - R.half && o.x - hw - ext * 0.3 < R.x + R.half) this.obs.splice(i, 1);
    }
    for (let i = this.dew.length - 1; i >= dewFrom; i--) {
      const dw = this.dew[i];
      if (!dw.inFall && dw.y > R.y0 && dw.y < R.y1 && Math.abs(dw.x - R.x) < R.half + 10) this.dew.splice(i, 1);
    }
    if (yEnd > R.y1) this.reserve = null;
  }

  _transition(nb, by) {
    const key = nb.from + '>' + nb.to;
    if (key === 'jungle>cave' || key === 'cave>crystal') {
      const b = nb.from;
      const spr = b === 'jungle' ? 'ground' : 'shelf';
      const def = BIOMES[b].art.sprites[spr];
      const hole = 120;
      const hx = range(110, VW - 110);
      mk(this, b, spr, hx - hole / 2 - def.w / 2 + 6, by, {});
      mk(this, b, spr, hx + hole / 2 + def.w / 2 - 6, by, { flip: true });
      this.trail(by - 240, hx, 5, 200, 0);
      this.events.push({ y: by, type: 'hole' });
      this.nextY = by + def.h / 2 + 300;
    } else if (key === 'sky>jungle') {
      // entering the canopy: leaves on both sides
      const L = branchAt(this, 'jungle', 'bigLeaf', by - 60, range(150, 190), 0, { upd: bobUpd });
      L.baseY = L.y;
      const R = branchAt(this, 'jungle', 'bigLeaf', by + 40, range(150, 190), 1, { upd: bobUpd });
      R.baseY = R.y;
      this.trail(by - 200, VW / 2, 6, 300, 0.3);
      this.nextY = by + 280;
    } else {
      // crystal > sky : the spring. Light floods in, then the sky again.
      this.events.push({ y: by, type: 'spring' });
      this.trail(by - 300, VW / 2, 8, 260, 0.2);
      this.nextY = by + 520;
    }
  }

  // ---------- update
  update(dt, camY) {
    const top = camY - 250, bottom = camY + this.VH + 600;
    for (let i = this.obs.length - 1; i >= 0; i--) {
      const o = this.obs[i];
      o.t += dt;
      if (o.vy) o.y += o.vy * dt;
      if (o.spin) o.rot += o.spin * dt;
      if (o.upd) o.upd(o, dt);
      if (o.flash > 0) o.flash = Math.max(0, o.flash - dt * 3);
      const ext = Math.max(o.w, o.h) * o.s * 0.6;
      if (o.y + ext < top || o.x < -400 || o.x > VW + 400) this.obs.splice(i, 1);
    }
    for (let i = this.falls.length - 1; i >= 0; i--) if (this.falls[i].y1 < top) this.falls.splice(i, 1);
    for (let i = this.dew.length - 1; i >= 0; i--) {
      const d = this.dew[i];
      d.ph += dt * 3;
      if (d.y < top || d.taken) this.dew.splice(i, 1);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += (f.g || 0) * dt;
      f.vx *= 1 - dt * (f.drag || 0);
      f.vy *= 1 - dt * (f.drag || 0);
      if (f.life <= 0) this.fx.splice(i, 1);
    }
    for (let i = this.splash.length - 1; i >= 0; i--) {
      const s = this.splash[i];
      s.life -= dt;
      s.vy += 520 * dt;
      s.vx *= 1 - dt * 0.8;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0 || s.y > bottom) this.splash.splice(i, 1);
    }
  }

  // Returns {hit: obstacle|null, clearance: min distance to nearest solid, nearOb}
  collide(px, py, r) {
    let best = 1e9, nearOb = null;
    for (const o of this.obs) {
      if (o.harmless) continue;
      const ext = Math.max(o.w, o.h) * o.s * 0.75 + r + 40;
      if (Math.abs(o.y - py) > ext || Math.abs(o.x - px) > ext + 100) continue;
      if (!o.shapes) {
        const m = this.game.renderer.sprite(o.b, o.frames ? o.key + '0' : o.key);
        if (!m) continue;
        o.shapes = m.shapes;
      }
      // into local space
      let dx = px - o.x, dy = py - o.y;
      const c = Math.cos(-o.rot), s = Math.sin(-o.rot);
      let lx = dx * c - dy * s, ly = dx * s + dy * c;
      lx /= o.s * o.flip;
      ly /= o.s;
      const rr = r / o.s;
      for (const sh of o.shapes) {
        let d;
        if (sh.c) {
          const ex = lx - sh.c[0], ey = ly - sh.c[1];
          d = Math.sqrt(ex * ex + ey * ey) - sh.c[2] - rr;
        } else {
          const q = sh.s;
          d = distSeg(lx, ly, q[0], q[1], q[2], q[3]) - q[4] - rr;
        }
        d *= o.s;
        if (d < best) {
          best = d;
          nearOb = o;
        }
        if (d < 0) return { hit: o, clearance: d, nearOb: o };
      }
    }
    return { hit: null, clearance: best, nearOb };
  }
}

export { P as PATTERNS };
