// Game state machine, player drop, camera, effects.
import { World, U, VW } from './world.js';
import { BIOMES, ORDER, locate, blendPalette, gradeFor, CYCLE, CYCLE_NAMES } from './biomes.js';
import { clamp, lerp, springTo, range, hex, mix3, TAU, smooth } from './util.js';
import { lang } from './i18n.js';

export const SKINS = [
  { id: 'clear', tint: [0.93, 1.0, 0.98], irid: 0, glow: 0.0, req: 0 },
  { id: 'mint', tint: [0.72, 1.0, 0.86], irid: 0, glow: 0.15, req: 500 },
  { id: 'rose', tint: [1.0, 0.78, 0.84], irid: 0, glow: 0.15, req: 1500 },
  { id: 'amber', tint: [1.0, 0.86, 0.55], irid: 0, glow: 0.2, req: 2500 },
  { id: 'aurora', tint: [0.9, 0.95, 1.0], irid: 1, glow: 0.3, req: 4000 },
  { id: 'night', tint: [0.55, 0.6, 0.85], irid: 0.25, glow: 0.35, req: 6500 },
];

const ANCHOR = 0.31;          // drop's resting height on screen (look-ahead below)
const MENU_Y = 0.445;
const MASS_MAX = 2.2;

export class Game {
  constructor(renderer, audio, ui, saveData, persist) {
    this.renderer = renderer;
    this.audio = audio;
    this.ui = ui;
    this.save = saveData;
    this.persist = persist;
    this.world = new World(this);
    this.state = 'menu';
    this.time = 0;
    this.VH = 870;
    this.pal = {};
    this.grade = { mul: [1, 1, 1], add: [0, 0, 0], sat: 1 };
    this.gradeTarget = gradeFor(0);
    this.flash = 0;
    this.flashColor = [1, 1, 1];
    this.dim = 0;
    this.blur = 0;
    this.shake = 0;
    this.timeScale = 1;
    this.keys = { left: false, right: false };
    this.loadQueue = [];
    this.queued = new Set();
    this.amb = [];
    this.p = this._newPlayer();
    this.camY = 0;
    this.cam = { x: 0, v: 0 };
    this.lastLoc = null;
    this.biome = 'sky';
    this.cycle = 0;
    this.hudM = -1;
  }

  _newPlayer() {
    return {
      x: VW / 2, tx: VW / 2, sx: { x: VW / 2, v: 0 },
      y: 0, vy: 0, mass: 1, inv: 0, alive: true,
      squash: { x: 0, v: 0 }, wob: 0, combo: 0, comboT: 0,
      startY: 0, dew: 0, grazes: 0, hits: 0, trailT: 0,
    };
  }

  get r() {
    return 12 + (this.p.mass - 1) * 6.5;
  }

  skin() {
    return SKINS.find((s) => s.id === this.save.skin) || SKINS[0];
  }

  resize(VH) {
    this.VH = VH;
    this.world.VH = VH;
  }

  // ---------------------------------------------------------------- states
  toMenu() {
    this.state = 'menu';
    this.p = this._newPlayer();
    this.p.y = MENU_Y * this.VH;
    this.camY = 0;
    this.cam.x = 0;
    this.cam.v = 0;
    this.world.reset(0, this.VH, { startGap: this.VH * 1.25, origin: MENU_Y * this.VH });
    this.cloud = { y: MENU_Y * this.VH - this.r * 1.55 - 220 + 12 };
    this.timeScale = 1;
    this.dim = 0;
    this.blur = 0;
    this.cycle = 0;
    this.grade = structuredClone(gradeFor(0));
    this.gradeTarget = gradeFor(0);
    this.biome = 'sky';
    this.lastLoc = null;
    this._ensureLoaded(['sky', 'jungle'], true);
    this.audio.setBiome('sky');
    this.audio.setIntensity(0);
    this.ui.setInk('dark');
  }

  start() {
    // detach from the cloud
    this.state = 'start';
    this.stateT = 0;
    this.p.vy = 0;
    this.p.startY = MENU_Y * this.VH;
    this.hudM = -1;
    this.audio.setIntensity(1);
    this.save.runs++;
  }

  quickStart() {
    this._ensureLoaded(['sky', 'jungle'], true);
    this.p = this._newPlayer();
    this.p.y = 0;
    this.p.startY = 0;
    this.p.vy = this._speed(0) * 0.7;
    this.camY = -ANCHOR * this.VH;
    this.cam.x = this.camY;
    this.cam.v = this.p.vy;
    this.cloud = null;
    this.world.reset(this.camY, this.VH, { startGap: this.VH * 0.95, origin: 0 });
    this.state = 'play';
    this.stateT = 0;
    this.timeScale = 1;
    this.dim = 0;
    this.blur = 0;
    this.cycle = 0;
    this.grade = structuredClone(gradeFor(0));
    this.gradeTarget = gradeFor(0);
    this.biome = 'sky';
    this.lastLoc = null;
    this.flash = 1;
    this.flashColor = hex('#f6f7ea');
    this.hudM = -1;
    this.audio.setBiome('sky');
    this.audio.setIntensity(1);
    this.save.runs++;
  }

  pause() {
    if (this.state !== 'play' && this.state !== 'start') return;
    this.prevState = this.state;
    this.state = 'paused';
    this.audio.setIntensity(0);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = this.prevState || 'play';
    this.audio.setIntensity(1);
  }

  meters() {
    return Math.max(0, (this.p.y - this.p.startY) / U);
  }

  _speed(m) {
    const cycle = Math.floor(m / CYCLE);
    return Math.min(330 + 450 * (1 - Math.exp(-m / 1800)) + cycle * 25, 860);
  }

  // ---------------------------------------------------------------- loading
  _ensureLoaded(ids, now = false) {
    for (const id of ids) {
      if (this.renderer.hasBiome(id)) continue;
      if (now) {
        this.renderer.loadBiomeNow(id);
        continue;
      }
      if (this.queued.has(id) || this.renderer.isPending(id)) continue;
      if (this.renderer.worker) {
        this.renderer.requestBiome(id);
      } else {
        this.queued.add(id);
        for (const s of this.renderer.biomeSteps(id)) this.loadQueue.push(s);
        this.loadQueue.push(() => this.queued.delete(id));
      }
    }
  }

  _manageBiomes(loc) {
    const cur = loc.id;
    const next = ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length];
    const keep = new Set([cur, next, loc.a, loc.b]);
    if (this.state === 'over' || this.state === 'menu') {
      keep.add('sky');
      keep.add('jungle');
    }
    this._ensureLoaded([...keep]);
    for (const id of ORDER) {
      if (!keep.has(id) && this.renderer.hasBiome(id) && !this._obsUse(id)) this.renderer.unloadBiome(id);
    }
  }

  _obsUse(id) {
    return this.world.obs.some((o) => o.b === id);
  }

  // ---------------------------------------------------------------- input
  moveBy(dxUnits) {
    if (this.state !== 'play' && this.state !== 'start') return;
    this.p.tx += dxUnits;
    const r = this.r;
    this.p.tx = clamp(this.p.tx, r + 2, VW - r - 2);
  }

  moveTo(xUnits) {
    if (this.state !== 'play' && this.state !== 'start') return;
    const r = this.r;
    this.p.tx = clamp(xUnits, r + 2, VW - r - 2);
  }

  // ---------------------------------------------------------------- update
  update(rawDt) {
    // background loading: one step per frame
    if (this.loadQueue.length) {
      const t0 = performance.now();
      while (this.loadQueue.length && performance.now() - t0 < 6) this.loadQueue.shift()();
    }
    if (this.state === 'paused') return;
    const dt = rawDt * this.timeScale;
    this.time += rawDt;
    const p = this.p;
    const VH = this.VH;

    this.flash = Math.max(0, this.flash - rawDt * 1.6);
    this.shake = Math.max(0, this.shake - rawDt * 3);
    // grade easing
    for (const k of ['mul', 'add']) for (let i = 0; i < 3; i++) this.grade[k][i] = lerp(this.grade[k][i], this.gradeTarget[k][i], 1 - Math.exp(-rawDt * 1.5));
    this.grade.sat = lerp(this.grade.sat, this.gradeTarget.sat, 1 - Math.exp(-rawDt * 1.5));

    const st = this.state;
    if (st === 'menu') {
      p.wob = 0.5;
      p.y = MENU_Y * VH + Math.sin(this.time * 1.3) * 1.5;
      p.x = VW / 2;
      p.sx.x = p.x;
    } else if (st === 'start') {
      this.stateT += dt;
      const t = this.stateT;
      if (t < 0.32) {
        // stretch before letting go
        p.squash.x = smooth(t / 0.32) * 0.28;
      } else {
        if (!this.detached) {
          this.detached = true;
          this.audio.drip();
          p.squash.v = -2.5;
        }
        const target = this._speed(0);
        p.vy = Math.min(target, p.vy + 1100 * dt);
      }
      if (t > 1.6) this.state = 'play';
    } else if (st === 'play') {
      this.stateT += dt;
      const target = this._speed(this.meters());
      p.vy = lerp(p.vy, target, 1 - Math.exp(-dt * 1.2));
    } else if (st === 'dying' || st === 'over') {
      p.vy *= Math.exp(-dt * 2.6);
      this.stateT += rawDt;
      this.timeScale = lerp(this.timeScale, st === 'over' ? 1 : 0.55, 1 - Math.exp(-rawDt * 3));
      this.dim = lerp(this.dim, 0.32, 1 - Math.exp(-rawDt * 2));
      this.blur = lerp(this.blur, 1, 1 - Math.exp(-rawDt * 2));
      if (st === 'dying' && this.stateT > 1.0) {
        this.state = 'over';
        this._finishRun();
      }
    }
    if (st !== 'start') this.detached = st === 'play' ? true : false;

    p.y += p.vy * dt;

    // camera: follows the drop with a spring (smooth start / stop)
    if (st !== 'menu') {
      const camTarget = p.y - ANCHOR * VH;
      const omega = st === 'start' ? 3.2 : 9;
      springTo(this.cam, Math.max(this.cam.x, camTarget), omega, dt);
      if (st === 'play' && this.stateT > 0.8) this.cam.x = Math.max(this.cam.x, camTarget - 40);
      this.camY = this.cam.x;
    }

    // horizontal control
    if (st === 'play' || st === 'start') {
      if (this.keys.left) this.moveBy(-560 * rawDt);
      if (this.keys.right) this.moveBy(560 * rawDt);
      springTo(p.sx, p.tx, 24, rawDt);
      p.x = clamp(p.sx.x, this.r, VW - this.r);
    }
    springTo(p.squash, 0, 11, dt);
    p.inv = Math.max(0, p.inv - dt);
    p.comboT -= dt;
    if (p.comboT <= 0) p.combo = 0;

    // biome / palette
    const m = Math.max(0, (this.camY + ANCHOR * VH - p.startY) / U);
    const loc = locate(st === 'menu' ? 0 : m);
    blendPalette(loc.a, loc.b, loc.t, this.pal);
    this.loc = loc;
    this._manageBiomes(loc);
    const dominant = loc.t < 0.5 ? loc.a : loc.b;
    if (dominant !== this.biome) {
      this.biome = dominant;
      this.audio.setBiome(dominant);
      this.ui.setInk(this.pal.ink);
      if (!this.save.discovered.includes(dominant)) this.save.discovered.push(dominant);
      if (st === 'play') {
        const cyc = Math.floor(m / CYCLE);
        const sub = dominant === 'sky' && cyc > 0 ? (CYCLE_NAMES[lang][1 + ((cyc - 1) % 2)] || '') : '';
        this.ui.toast(BIOMES[dominant].name[lang], sub);
      }
    }

    // world
    if (st === 'play' || st === 'start' || st === 'dying' || st === 'over' || st === 'menu') {
      if (st !== 'menu' || true) this.world.spawn(this.camY);
      this.world.update(dt, this.camY);
    }
    if (st === 'play') this._interact(dt);
    if (st === 'play' || st === 'start') this._trail(dt);

    // events (spring flash at end of a cycle)
    const ev = this.world.events;
    for (let i = ev.length - 1; i >= 0; i--) {
      if (p.y >= ev[i].y) {
        if (ev[i].type === 'spring') {
          this.flash = 1;
          this.flashColor = hex('#f4fbff');
          this.cycle++;
          this.gradeTarget = gradeFor(this.cycle);
          this.audio.chime(false);
        } else if (ev[i].type === 'hole') {
          this.audio.whoosh();
        }
        ev.splice(i, 1);
      }
    }

    this._ambient(rawDt, dt);

    // HUD
    if (st === 'play' || st === 'start') {
      const mm = Math.floor(this.meters() / 10);
      if (mm !== this.hudM) {
        this.hudM = mm;
        this.ui.setDistance(this.meters());
      }
    }
  }

  _interact(dt) {
    const p = this.p, W = this.world;
    const r = this.r;
    // collectibles
    for (const d of W.dew) {
      if (d.taken) continue;
      const dx = p.x - d.x, dy = p.y - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 55) {
        // gentle magnet
        const k = (1 - dist / 55) * 260 * dt;
        d.x += (dx / (dist || 1)) * k;
        d.y += (dy / (dist || 1)) * k;
      }
      if (dist < r + 6) {
        d.taken = true;
        p.mass = Math.min(MASS_MAX, p.mass + 0.065);
        p.dew++;
        p.combo++;
        p.comboT = 1.6;
        p.squash.v += 1.6;
        this.audio.collect(p.combo);
        this.ui.haptic(6);
        for (let i = 0; i < 5; i++) {
          const a = Math.random() * TAU;
          W.fx.push({ key: 'spark', x: d.x, y: d.y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 40, life: 0.5, max: 0.5, size: 10, col: [1, 1, 0.9], drag: 3 });
        }
        W.fx.push({ key: 'ring', x: d.x, y: d.y, vx: 0, vy: 0, life: 0.45, max: 0.45, size: 16, grow: 46, col: [1, 1, 1] });
      }
    }
    // obstacles
    const res = W.collide(p.x, p.y, r * 0.86);
    if (res.hit && p.inv <= 0) {
      this._hit(res.hit);
    } else if (res.nearOb && res.clearance > 0 && res.clearance < 9 && !res.nearOb.near) {
      res.nearOb.near = true;
      p.grazes++;
      this.audio.whoosh();
      for (let i = 0; i < 6; i++) {
        W.fx.push({ key: 'spark', x: p.x + range(-8, 8), y: p.y + range(-6, 10), vx: range(-50, 50), vy: range(-120, -40), life: 0.55, max: 0.55, size: 9, col: [1, 1, 0.85], drag: 2 });
      }
    }
    // occasional ambient sounds when creatures are near
    for (const o of W.obs) {
      if (o.sound === 'chirp' && !o.chirped && Math.abs(o.y - p.y) < this.VH * 0.6) {
        o.chirped = true;
        if (Math.random() < 0.7) this.audio.chirp();
      }
    }
  }

  _splash(n, big) {
    const p = this.p, s = this.skin();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 2.6 : 2);
      const sp = range(120, big ? 380 : 260);
      this.world.splash.push({
        x: p.x + range(-4, 4), y: p.y + range(-6, 4),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (big ? 40 : 0),
        r: range(1.6, big ? 5.2 : 3.6), life: range(0.8, 1.6), seed: Math.random(), tint: s.tint,
      });
    }
    this.world.fx.push({ key: 'ring', x: p.x, y: p.y, vx: 0, vy: 0, life: 0.6, max: 0.6, size: 20, grow: big ? 110 : 60, col: [1, 1, 1] });
  }

  _hit(o) {
    const p = this.p;
    o.flash = 1;
    if (p.mass > 1.3) {
      p.mass = Math.max(1, p.mass - 0.75);
      p.inv = 1.5;
      p.hits++;
      p.squash.v -= 4;
      this.shake = 0.6;
      this._splash(10, false);
      this.audio.splash(false);
      this.ui.haptic(30);
      this.flash = 0.25;
      this.flashColor = [1, 1, 1];
    } else {
      p.alive = false;
      this.state = 'dying';
      this.stateT = 0;
      this.shake = 1;
      this._splash(26, true);
      this.audio.splash(true);
      this.audio.setIntensity(0);
      this.ui.haptic([20, 40, 70]);
      this.ui.hideHud();
    }
  }

  _finishRun() {
    const m = this.meters();
    const s = this.save;
    const isBest = m > s.best;
    const prevBest = s.best;
    if (isBest) s.best = m;
    s.totalDew += this.p.dew;
    s.totalDistance += m;
    // newly unlocked skins
    const unlocked = SKINS.filter((k) => k.req > prevBest && k.req <= s.best);
    this.persist();
    this.ui.showGameOver({ m, best: s.best, isBest: isBest && m > 30, dew: this.p.dew, unlocked });
  }

  _trail(dt) {
    const p = this.p;
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = 0.045;
      this.world.fx.push({
        key: 'dot', x: p.x + range(-2, 2), y: p.y - this.r * 0.6, vx: range(-8, 8), vy: -p.vy * 0.15,
        life: 0.5, max: 0.5, size: this.r * 0.9, col: [1, 1, 1], alpha: 0.18, drag: 1,
      });
    }
  }

  // ---------------------------------------------------------------- ambient particles
  _ambient(rawDt, dt) {
    const target = this.ui.quality === 'low' ? 18 : 42;
    const type = this.pal.particles || 'pollen';
    const VH = this.VH;
    const camV = this.state === 'menu' ? 0 : this.p.vy;
    while (this.amb.length < target) this.amb.push(this._newAmb(type, true));
    for (let i = 0; i < this.amb.length; i++) {
      const a = this.amb[i];
      a.t += rawDt;
      a.x += (a.vx + Math.sin(a.t * a.wf + a.ph) * a.wa) * dt;
      a.y += (a.vy - camV * a.par) * dt;
      a.rot += a.spin * dt;
      if (a.y < -60 || a.y > VH + 60 || a.x < -40 || a.x > VW + 40) {
        this.amb[i] = this._newAmb(type, false, a.y > VH + 60);
      }
    }
  }

  _newAmb(type, anywhere, fromTop) {
    const VH = this.VH;
    const a = { type, x: Math.random() * VW, y: anywhere ? Math.random() * VH : fromTop ? -40 : VH + 40, t: 0, ph: Math.random() * TAU, rot: Math.random() * TAU, spin: 0, vx: 0, vy: 0, wa: 0, wf: 1, par: 0.5 };
    if (type === 'rain') {
      a.key = 'streak'; a.par = range(0.6, 1.1); a.vy = -range(80, 220); a.size = range(18, 36); a.alpha = range(0.15, 0.35); a.col = [1, 1, 1];
    } else if (type === 'pollen') {
      if (Math.random() < 0.25) {
        a.key = 'leaf'; a.size = range(8, 13); a.alpha = range(0.55, 0.85); a.col = [0.45, 0.7, 0.42]; a.spin = range(-3, 3); a.par = range(0.6, 1); a.wa = 40; a.wf = range(0.8, 1.6); a.vy = 30;
      } else {
        a.key = 'dot'; a.size = range(3, 7); a.alpha = range(0.35, 0.75); a.col = [1, 0.97, 0.78]; a.par = range(0.2, 0.9); a.wa = 18; a.wf = range(0.5, 1.4); a.vy = -10;
      }
    } else if (type === 'fireflies') {
      a.key = 'glow'; a.size = range(10, 20); a.alpha = range(0.5, 0.9); a.col = [0.85, 1, 0.55]; a.par = range(0.15, 0.7); a.wa = 26; a.wf = range(0.6, 1.5); a.vx = range(-10, 10);
    } else {
      a.key = 'spark'; a.size = range(6, 13); a.alpha = range(0.5, 0.9); a.col = [0.8, 0.95, 1]; a.par = range(0.2, 0.8); a.wa = 10; a.wf = 1;
    }
    return a;
  }

  // ---------------------------------------------------------------- render
  render() {
    const R = this.renderer;
    const p = this.p;
    const VH = this.VH;
    R.begin();
    const sk = this.shake * this.shake;
    const shx = (Math.random() - 0.5) * 10 * sk, shy = (Math.random() - 0.5) * 8 * sk;
    const cam = this.camY - shy;
    const fog = 0;

    // menu cloud
    if (this.cloud) {
      const y = this.cloud.y - this.camY;
      if (y > -400) R.push('main', 'sky', 'menuCloud', VW / 2 + shx, y, 480, 440, 0, 1);
    }

    for (const o of this.world.obs) {
      const sy = o.y - cam;
      const ext = Math.max(o.w, o.h) * o.s;
      if (sy < -ext || sy > VH + ext) continue;
      let key = o.key;
      if (o.frames) key += o.anim ? Math.floor(o.t * o.fps) % o.frames : o.variant;
      R.push(o.layer, o.b, key, o.x + shx, sy, o.w * o.s * o.flip, o.h * o.s, o.rot, o.alpha, o.fog || fog, o.flash * 0.6);
    }

    // ambient
    for (const a of this.amb) {
      const tw = a.type === 'fireflies' || a.type === 'sparkles' ? 0.55 + 0.45 * Math.sin(a.t * 3 + a.ph) : 1;
      const w = a.key === 'streak' ? a.size * 0.12 : a.size;
      R.push('fx', 'fx', a.key, a.x, a.y, a.key === 'leaf' ? a.size : w, a.key === 'leaf' ? a.size * 0.5 : a.size, a.rot * (a.key === 'leaf' ? 1 : 0), a.alpha * tw, 0, 0, a.col[0], a.col[1], a.col[2]);
    }
    // world fx
    for (const f of this.world.fx) {
      const k = f.life / f.max;
      const size = f.size + (f.grow ? (1 - k) * f.grow : 0);
      R.push('fx', 'fx', f.key, f.x + shx, f.y - cam, size, size, 0, (f.alpha ?? 0.9) * k, 0, 0, f.col[0], f.col[1], f.col[2]);
    }

    // collectibles
    const skin = this.skin();
    for (const d of this.world.dew) {
      const sy = d.y - cam + Math.sin(d.ph) * 2;
      if (sy < -20 || sy > VH + 20) continue;
      R.push('fx', 'fx', 'glow', d.x + shx, sy, 30, 30, 0, 0.42 + 0.15 * Math.sin(d.ph * 1.3), 0, 0, 1, 1, 0.9);
      R.drop(d.x + shx, sy, 6, 0.7, Math.sin(d.ph * 0.5) * 0.12, 1, 1, 1, [0.92, 1, 0.97], 0, 0.6, 0.8, d.ph);
    }
    // splash droplets
    for (const s of this.world.splash) {
      const k = clamp(s.life / 0.4, 0, 1);
      const ang = Math.atan2(s.vx, -s.vy);
      R.drop(s.x + shx, s.y - cam, s.r * k, 0.5, -ang, 1, 1 + Math.min(0.6, Math.hypot(s.vx, s.vy) / 600), 1, s.tint, skin.irid, 0, 0, s.seed);
    }

    // player
    if (p.alive && this.state !== 'over') {
      const blink = p.inv > 0 ? 0.55 + 0.45 * Math.cos(this.time * 30) : 1;
      const vx = p.sx.v;
      const tilt = clamp(vx * 0.0011, -0.45, 0.45);
      const speedK = clamp(p.vy / 900, 0, 1);
      const sy = 1 + speedK * 0.1 + p.squash.x * 0.5;
      const sx = 1 / Math.sqrt(Math.max(0.5, sy)) - p.squash.x * 0.1;
      const y = p.y - cam;
      R.drop(p.x + shx, y, this.r, 1, tilt, sx, sy, blink, skin.tint, skin.irid, 0.2 + skin.glow, 0.6 + Math.abs(p.squash.v) * 0.1 + p.wob, 0.37);
    }

    R.render({
      time: this.time,
      camY: this.camY,
      a: this.loc ? this.loc.a : 'sky',
      b: this.loc ? this.loc.b : 'sky',
      t: this.loc ? this.loc.t : 0,
      pal: this.pal,
      grade: this.grade,
      blur: this.blur,
      dim: this.dim,
      dimColor: this.pal.vignette || [0.2, 0.35, 0.3],
      flash: this.flash * this.flash,
      flashColor: this.flashColor,
      quality: this.ui.quality,
    });
  }
}
