// Bootstrap: wiring renderer, game, UI, input, PWA.
import { Renderer } from './renderer.js';
import { Game, SKINS, TELEPORTS } from './game.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import * as store from './storage.js';
import { VW, U } from './world.js';
import { t } from './i18n.js';
import { css } from './util.js';

const ui = new UI();
const save = store.load();
const persist = () => store.save(save);
const app = document.getElementById('app');
const canvas = document.getElementById('gl');

let renderer;
try {
  renderer = new Renderer(canvas);
} catch (e) {
  console.error(e);
  ui.hide('loading');
  document.getElementById('nogl').classList.add('show');
  throw e;
}

const audio = new Audio();
const game = new Game(renderer, audio, ui, save, persist);
window.__rainy = game; // handy for debugging

// ------------------------------------------------------------ resolution & quality
const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
const LEVELS = [...new Set([baseDpr, baseDpr * 0.8, baseDpr * 0.66, 1, 0.8].map((v) => Math.round(Math.max(0.75, Math.min(baseDpr, v)) * 100) / 100))].sort((a, b) => b - a);
let level = 0;
let cssW = 0, cssH = 0;

function currentDpr() {
  const q = save.settings.quality;
  if (q === 'high') return baseDpr;
  if (q === 'low') return Math.min(baseDpr, 1.25);
  return LEVELS[level];
}

function resize() {
  const r = app.getBoundingClientRect();
  cssW = r.width;
  cssH = r.height;
  const dpr = currentDpr();
  const VH = (VW * cssH) / cssW;
  renderer.resize(Math.round(cssW * dpr), Math.round(cssH * dpr), VW, VH);
  game.resize(VH);
}

function applySettings() {
  const s = save.settings;
  audio.setMusic(s.music);
  audio.setSound(s.sound);
  ui.hapticsOn = s.haptics;
  ui.quality = s.quality === 'low' ? 'low' : 'high';
  game.admin.on = !!s.admin;
  if (!s.admin) Object.assign(game.admin, { god: false, hitbox: false, fps: false, speed: 1 });
  ui.showAdminChip(!!s.admin);
  dbgOn(game.admin.on && game.admin.hitbox);
  resize();
  persist();
}

// ------------------------------------------------------------ wake lock
let wakeLock = null;
async function lockScreen(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    /* not allowed */
  }
}

// ------------------------------------------------------------ UI events
let hintTravel = 0;
ui.on('tap', () => audio.tap());
ui.on('play', () => {
  audio.unlock();
  applySettings();
  game.start();
  hintTravel = 0;
  ui.showHud(!save.tutorial);
  lockScreen(true);
});
ui.on('retry', () => {
  audio.unlock();
  ui.hideAll();
  game.quickStart();
  ui.showHud(false);
  lockScreen(true);
});
ui.on('menu', () => {
  game.toMenu();
  ui.showMenu(save);
  lockScreen(false);
});
ui.on('pause', () => {
  game.pause();
  ui.showPause();
});
ui.on('resume', () => {
  game.resume();
  ui.hidePause();
});
ui.on('openSettings', () => ui.openSettings(save, applySettings));
ui.on('openAdmin', () => {
  const wasPlaying = game.state === 'play' || game.state === 'start';
  if (wasPlaying) game.pause();
  ui.openAdmin(game, TELEPORTS, () => {
    if (game.state === 'paused') game.resume();
    ui.hidePause();
    if (!document.getElementById('hud').classList.contains('show')) ui.showHud(false);
  });
});
ui.on('adminChange', () => dbgOn(game.admin.on && game.admin.hitbox));
ui.on('openCollection', () =>
  ui.openCollection(save, SKINS, (id) => {
    save.skin = id;
    persist();
  }),
);
ui.on('share', async () => {
  const km = ((ui.lastShare || 0) / 1000).toFixed(2);
  const text = t.shareText(km);
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) await navigator.share({ title: 'Rainy', text, url });
    else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      ui.toast('✓', '');
    }
  } catch {
    /* cancelled */
  }
});
ui.on('reset', () => {
  if (confirm(t.resetConfirm)) {
    localStorage.clear();
    location.reload();
  }
});

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  ui.showInstall(true);
});
ui.on('install', async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice.catch(() => {});
  deferredInstall = null;
  ui.showInstall(false);
});

// ------------------------------------------------------------ input
// Every touch pointer steers one drop with relative motion. When the drop is
// split, a finger landing left of the pair takes the left drop, the other one
// the right drop, so two thumbs control both drops at once.
const pointers = new Map(); // pointerId -> { x, y, drop, t0, x0, y0 }
const unitsPerPx = () => VW / cssW;
let lastTap = { t: 0, x: 0, y: 0 };

function noteTravel(dx) {
  hintTravel += Math.abs(dx);
  if (!save.tutorial && hintTravel > 90 && game.state === 'play') {
    save.tutorial = true;
    persist();
    ui.hideHint();
  }
}

function takenDrops(except) {
  const s = new Set();
  for (const [id, p] of pointers) if (id !== except && p.drop) s.add(p.drop);
  return s;
}

function localX(e) {
  return (e.clientX - app.getBoundingClientRect().left) * unitsPerPx();
}

app.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.target.closest('button, .sheet, label')) return;
  if (game.state === 'paused') return;
  const x = localX(e);
  const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), drop: null };
  if (e.pointerType !== 'mouse') p.drop = game.dropForPointer(x, takenDrops(e.pointerId));
  pointers.set(e.pointerId, p);
  if (e.pointerType === 'mouse') game.mouseTo(x);
});

window.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType === 'mouse') {
      const x = localX(e);
      const p = pointers.get(e.pointerId);
      if (p && game.admin.on && game.admin.speed === 0) {
        game.roam(-(e.clientY - p.y) * unitsPerPx() * 2.5);
        p.y = e.clientY;
      }
      const before = game.drops.map((d) => d.tx).join();
      game.mouseTo(x);
      if (before !== game.drops.map((d) => d.tx).join()) noteTravel(8);
      return;
    }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    let dx = 0, dy = 0;
    for (const ce of events.length ? events : [e]) {
      dx += ce.clientX - p.x;
      dy += ce.clientY - p.y;
      p.x = ce.clientX;
      p.y = ce.clientY;
    }
    // the drop this finger owned may have merged or burst
    if (!game.drops.includes(p.drop)) p.drop = game.dropForPointer(localX(e), takenDrops(e.pointerId));
    game.moveBy(dx * unitsPerPx() * 1.2, p.drop);
    if (game.admin.on && game.admin.speed === 0) game.roam(-dy * unitsPerPx() * 2.5);
    noteTravel(dx * unitsPerPx());
  },
  { passive: true },
);

const endPointer = (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (e.type !== 'pointerup') return;
  // double tap (quick, still taps, only one finger involved) -> split / merge
  const now = performance.now();
  const still = Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 14;
  if (still && now - p.t0 < 260 && pointers.size === 0) {
    if (now - lastTap.t < 330 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 70) {
      lastTap.t = 0;
      game.toggleSplit();
    } else lastTap = { t: now, x: e.clientX, y: e.clientY };
  }
};
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);
// desktop double-click (mouse taps are handled above too; avoid double toggles)
app.addEventListener('dblclick', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  const k = e.key;
  const K = game.keys;
  if (k === 'ArrowLeft') K.left = true;
  else if (k === 'ArrowRight') K.right = true;
  else if (k === 'a' || k === 'q' || k === 'A' || k === 'Q') K.left2 = true;
  else if (k === 'd' || k === 'D') K.right2 = true;
  else if ((k === 's' || k === 'S') && !e.repeat) game.toggleSplit();
  else if (k === ' ' || k === 'Enter') {
    if (game.state === 'menu' && !document.querySelector('.sheet-wrap.show')) ui.emit('play');
    else if (game.state === 'over') ui.emit('retry');
    else if (game.state === 'paused' && !document.getElementById('admin').classList.contains('show')) ui.emit('resume');
  } else if (k === 'Escape' || k === 'p') {
    if (document.querySelector('.sheet-wrap.show')) ui.closeSheets();
    else if (game.state === 'play') ui.emit('pause');
    else if (game.state === 'paused') ui.emit('resume');
  }
  if (K.left || K.right || K.left2 || K.right2) noteTravel(12);
});
window.addEventListener('keyup', (e) => {
  const k = e.key;
  const K = game.keys;
  if (k === 'ArrowLeft') K.left = false;
  else if (k === 'ArrowRight') K.right = false;
  else if (k === 'a' || k === 'q' || k === 'A' || k === 'Q') K.left2 = false;
  else if (k === 'd' || k === 'D') K.right2 = false;
});

// ------------------------------------------------------------ admin overlay (hitboxes)
const dbg = document.getElementById('dbg');
const dctx = dbg.getContext('2d');
function dbgOn(v) {
  dbg.classList.toggle('hidden', !v);
  if (!v) dctx.clearRect(0, 0, dbg.width, dbg.height);
}
function drawHitboxes() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (dbg.width !== Math.round(cssW * dpr)) {
    dbg.width = Math.round(cssW * dpr);
    dbg.height = Math.round(cssH * dpr);
  }
  const k = (cssW / VW) * dpr;
  dctx.setTransform(1, 0, 0, 1, 0, 0);
  dctx.clearRect(0, 0, dbg.width, dbg.height);
  dctx.setTransform(k, 0, 0, k, 0, 0);
  dctx.lineWidth = 1.2;
  const cam = game.camY;
  for (const o of game.world.obs) {
    if (!o.shapes) {
      const m = renderer.sprite(o.b, o.frames ? o.key + '0' : o.key);
      if (m) o.shapes = m.shapes;
    }
    if (!o.shapes) continue;
    const sy = o.y - cam;
    if (sy < -400 || sy > game.VH + 400) continue;
    dctx.save();
    dctx.translate(o.x, sy);
    dctx.rotate(o.rot);
    dctx.scale(o.s * o.flip, o.s);
    dctx.strokeStyle = o.harmless ? 'rgba(120,200,255,.5)' : 'rgba(255,60,90,.9)';
    dctx.lineWidth = 1.2 / o.s;
    for (const sh of o.shapes) {
      dctx.beginPath();
      if (sh.c) dctx.arc(sh.c[0], sh.c[1], sh.c[2], 0, Math.PI * 2);
      else {
        const [ax, ay, bx, by, r] = sh.s;
        const a = Math.atan2(by - ay, bx - ax);
        dctx.arc(ax, ay, r, a + Math.PI / 2, a - Math.PI / 2);
        dctx.arc(bx, by, r, a - Math.PI / 2, a + Math.PI / 2);
        dctx.closePath();
      }
      dctx.stroke();
    }
    dctx.restore();
  }
  dctx.strokeStyle = 'rgba(80,170,255,.9)';
  for (const f of game.world.falls) dctx.strokeRect(f.x - f.w / 2, f.y0 - cam, f.w, f.y1 - f.y0);
  dctx.strokeStyle = 'rgba(255,255,255,.95)';
  for (const d of game.drops) {
    dctx.beginPath();
    dctx.arc(d.x, game.p.y - cam, game.rOf(d) * 0.86, 0, Math.PI * 2);
    dctx.stroke();
  }
  dctx.fillStyle = 'rgba(255,255,255,.85)';
  dctx.font = '10px sans-serif';
  dctx.fillText(`${game.meters().toFixed(0)} m · ${game.loc ? game.loc.id : ''} · obs ${game.world.obs.length}`, 8, game.VH - 12);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.state === 'play' || game.state === 'start') {
      game.pause();
      ui.showPause();
    }
    audio.suspend();
    persist();
  } else {
    audio.resume();
  }
});
window.addEventListener('pagehide', persist);
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

// ------------------------------------------------------------ main loop
let last = performance.now();
let ema = 1 / 60, slowT = 0, fastT = 0, bgT = 0, fpsEma = 1 / 60, fpsT = 0;

let halted = false;
window.__halt = (v) => (halted = v); // debug: freeze rendering (used for screenshots)

function frame(now) {
  requestAnimationFrame(frame);
  if (halted) return;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  if (dt <= 0) return;
  game.update(dt);
  game.render();

  if (game.admin.on) {
    fpsEma += (dt - fpsEma) * 0.08;
    fpsT -= dt;
    if (fpsT <= 0) {
      fpsT = 0.4;
      ui.setFps(game.admin.fps ? `${Math.round(1 / fpsEma)} fps · ${game.meters().toFixed(0)} m` : '');
    }
    if (game.admin.hitbox) drawHitboxes();
  }
  if (!save.splitTip && game.state === 'play' && save.tutorial && game.meters() > 140) {
    save.splitTip = true;
    persist();
    ui.toast('✦', t.splitHint);
  }

  // adaptive resolution (auto quality) while playing
  if (save.settings.quality === 'auto' && game.state === 'play') {
    ema += (dt - ema) * 0.05;
    if (ema > 1 / 48) {
      slowT += dt;
      fastT = 0;
      if (slowT > 1.5) {
        slowT = 0;
        if (level < LEVELS.length - 1) {
          level++;
          resize();
        } else ui.quality = 'low';
        ema = 1 / 60;
      }
    } else {
      slowT = Math.max(0, slowT - dt);
    }
  }
  // tint the page around the game column with the current sky
  bgT -= dt;
  if (bgT <= 0 && game.pal.skyBottom) {
    bgT = 0.5;
    ui.setBg(css(game.pal.skyTop));
  }
}

// ------------------------------------------------------------ boot
async function boot() {
  resize();
  renderer.setArtResolution((cssW * Math.min(baseDpr, 2)) / VW);
  applySettings();
  if (await renderer.workerOk) {
    await Promise.all([renderer.requestBiome('sky'), renderer.requestBiome('jungle')]);
  }
  game.toMenu();
  game.update(0.016);
  game.render();
  ui.ready();
  ui.showMenu(save);
  requestAnimationFrame((t0) => {
    last = t0;
    requestAnimationFrame(frame);
  });
}

// let the loader paint first
requestAnimationFrame(() => setTimeout(boot, 30));

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
