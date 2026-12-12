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

function branchAt(W, b, key, y, len, sd, extra = {}) {
  const def = BIOMES[b].art.sprites[key];
  const s = len / def.w;
  const x = sd ? VW + 6 - (def.w * s) / 2 : -6 + (def.w * s) / 2;
  return mk(W, b, key, x, y + (def.h * s) / 2, { s, flip: sd === 1, ...extra });
}

const MAXLEN = VW - 125; // always leave a comfortable gap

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
      w: 2, min: 0.12,
      f(W, y) {
        const gap = range(125, 160);
        const gx = range(70 + gap / 2, VW - 70 - gap / 2);
        const s = 0.95;
        mk(W, 'sky', 'stormCloud', gx - gap / 2 - 85 * s, y + 60, { s });
        mk(W, 'sky', 'stormCloud', gx + gap / 2 + 85 * s, y + 80, { s, flip: true });
        W.trail(y - 40, gx, 4, 120, 0);
        return 150;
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
      w: 4, min: 0,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN, range(180, 230 + d * 70));
        const o = branchAt(W, 'jungle', 'branch', y, len, sd);
        W.trail(y - 30, sd ? range(60, VW - len - 10) : range(len + 10, VW - 60), 5, 130, 0.5);
        return 130 * o.s;
      },
    },
    {
      w: 3, min: 0.22,
      f(W, y, d) {
        const gap = range(130, 165 - d * 15);
        const gx = range(60 + gap / 2, VW - 60 - gap / 2);
        const L = gx - gap / 2, R = VW - (gx + gap / 2);
        branchAt(W, 'jungle', 'branch', y, L + 6, 0);
        branchAt(W, 'jungle', 'branch', y + range(0, 70), R + 6, 1);
        W.trail(y - 60, gx, 4, 100, 0);
        return 200;
      },
    },
    {
      w: 3, min: 0.1,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN + 20, range(220, 270));
        const br = branchAt(W, 'jungle', 'branch', y, len, sd);
        const by = y + 62 * br.s;
        const nv = 1 + (Math.random() < 0.4 + d * 0.3 ? 1 : 0);
        let maxL = 0;
        for (let i = 0; i < nv; i++) {
          const t = nv === 1 ? range(0.5, 0.8) : i ? range(0.72, 0.85) : range(0.35, 0.5);
          const vx = sd ? VW - len * t : len * t;
          const vs = range(0.55, 0.85);
          mk(W, 'jungle', 'vineHang', vx, by, { pivot: true, s: vs, amp: range(0.05, 0.12 + d * 0.06), om: range(1, 1.8) });
          maxL = Math.max(maxL, 430 * vs);
        }
        return 62 * br.s + maxL;
      },
    },
    {
      w: 3, min: 0.05,
      f(W, y, d) {
        const sd = side();
        const def = BIOMES.jungle.art.sprites.vineSag;
        const s = Math.min((VW - 115) / def.w, range(0.9, 1.15));
        mk(W, 'jungle', 'vineSag', sd ? VW - (def.w * s) / 2 : (def.w * s) / 2, y + (def.h * s) / 2, { s, flip: sd === 1 });
        W.trail(y + 40, sd ? 55 : VW - 55, 4, 120, 0);
        return def.h * s;
      },
    },
    {
      w: 3, min: 0,
      f(W, y) {
        const sd = side();
        const len = range(190, 255);
        const o = branchAt(W, 'jungle', 'bigLeaf', y, len, sd, { upd: bobUpd });
        o.baseY = o.y;
        return 110 * o.s;
      },
    },
    {
      w: 2, min: 0.08,
      f(W, y, d) {
        const n = 1 + (Math.random() < 0.3 + d * 0.4 ? 1 : 0);
        for (let i = 0; i < n; i++) W.bird('jungle', y + i * 80 + 20);
        if (Math.random() < 0.5) W.butterfly(y + 40);
        return n * 80 + 40;
      },
    },
    {
      w: 2, min: 0.45,
      f(W, y) {
        // slalom: alternate sides
        let yy = y;
        let sd = side();
        for (let i = 0; i < 3; i++) {
          branchAt(W, 'jungle', 'branch', yy, range(215, MAXLEN), sd);
          yy += 175;
          sd = 1 - sd;
        }
        return yy - y;
      },
    },
  ],

  // ---------------- CAVE
  cave: [
    {
      w: 4, min: 0,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN, range(180, 235 + d * 40));
        const o = branchAt(W, 'cave', 'ledge', y, len, sd);
        W.trail(y - 20, sd ? range(60, VW - len - 10) : range(len + 10, VW - 60), 5, 130, 0.5);
        return 160 * o.s;
      },
    },
    {
      w: 3, min: 0.2,
      f(W, y, d) {
        const gap = range(132, 165 - d * 15);
        const gx = range(60 + gap / 2, VW - 60 - gap / 2);
        branchAt(W, 'cave', 'ledge', y, gx - gap / 2 + 6, 0);
        branchAt(W, 'cave', 'ledge', y + range(10, 80), VW - gx - gap / 2 + 6, 1);
        W.trail(y - 50, gx, 4, 100, 0);
        return 220;
      },
    },
    {
      w: 3, min: 0.1,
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
      w: 3, min: 0,
      f(W, y, d) {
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
    {
      w: 2, min: 0.5,
      f(W, y) {
        const gap = range(135, 160);
        const gx = range(70 + gap / 2, VW - 70 - gap / 2);
        const s = 0.85;
        mk(W, 'cave', 'pillar', gx - gap / 2 - 18, y + 230 * s, { s });
        mk(W, 'cave', 'pillar', gx + gap / 2 + 18, y + 230 * s + range(-40, 40), { s, flip: true });
        W.trail(y + 60, gx, 6, 280, 0.2);
        return 460 * s;
      },
    },
  ],

  // ---------------- CRYSTAL
  crystal: [
    {
      w: 4, min: 0,
      f(W, y, d) {
        const sd = side();
        const len = Math.min(MAXLEN, range(180, 235 + d * 40));
        const o = branchAt(W, 'crystal', 'crystalSide', y, len, sd);
        W.trail(y - 20, sd ? range(60, VW - len - 10) : range(len + 10, VW - 60), 5, 130, 0.5);
        return 170 * o.s;
      },
    },
    {
      w: 3, min: 0.2,
      f(W, y, d) {
        const gap = range(132, 165 - d * 15);
        const gx = range(60 + gap / 2, VW - 60 - gap / 2);
        branchAt(W, 'crystal', 'crystalSide', y, gx - gap / 2 + 6, 0);
        branchAt(W, 'crystal', 'crystalSide', y + range(10, 70), VW - gx - gap / 2 + 6, 1);
        W.trail(y - 50, gx, 4, 100, 0);
        return 230;
      },
    },
    {
      w: 3, min: 0,
      f(W, y, d) {
        const n = 2 + ((Math.random() * (1.5 + d * 1.5)) | 0);
        const slots = [60, 140, 220, 300, 340].sort(() => Math.random() - 0.5);
        for (let i = 0; i < n; i++) {
          mk(W, 'crystal', 'shard', slots[i] + range(-15, 15), y + i * 85 + 50, {
            spin: range(-1.2, 1.2), upd: driftUpd, vx: range(-18, 18), s: range(0.85, 1.15),
          });
        }
        return n * 85 + 60;
      },
    },
    {
      w: 3, min: 0,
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
      w: 2, min: 0.45,
      f(W, y) {
        const x = range(110, VW - 110);
        mk(W, 'crystal', 'crystalColumn', x, y + 200, { s: 0.85 });
        const ox = x < VW / 2 ? x + range(110, 150) : x - range(110, 150);
        mk(W, 'crystal', 'shard', ox, y + 260, { spin: 1, s: 1 });
        return 400;
      },
    },
  ],
};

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
  }

  reset(camY, VH, opts = {}) {
    this.obs.length = 0;
    this.dew.length = 0;
    this.fx.length = 0;
    this.splash.length = 0;
    this.done.clear();
    this.events.length = 0;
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
    const dir = Math.random() < 0.5 ? 1 : -1;
    const speed = range(55, 105);
    // start so that it crosses the screen roughly when reaching the drop
    mk(this, b, 'bird', dir > 0 ? range(-60, 80) : range(VW - 80, VW + 60), y, {
      vx: dir * speed, flip: dir < 0, upd: driftUpd, fps: 7, anim: true, sound: 'chirp',
    });
  }

  bat(y) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    mk(this, 'cave', 'bat', dir > 0 ? range(-40, 90) : range(VW - 90, VW + 40), y, {
      vx: dir * range(60, 110), upd: (o, dt) => { driftUpd(o, dt); waveUpd(o, dt); }, fps: 10, anim: true,
    });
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
    const h = pat.f(this, y, d, b);
    const gap = lerp(330, 175, Math.min(d, 1)) * range(0.85, 1.15);
    // little gifts in the gaps
    if (Math.random() < 0.35) this.trail(y + h + gap * 0.25, range(60, VW - 60), 3, gap * 0.4, 0.4);
    this.nextY = y + h + gap;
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
