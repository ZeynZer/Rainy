// Bootstrap: wiring renderer, game, UI, input, PWA.
import { Renderer } from './renderer.js';
import { Game, SKINS } from './game.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import * as store from './storage.js';
import { VW } from './world.js';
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
let drag = null;
const unitsPerPx = () => VW / cssW;

app.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.target.closest('button, .sheet, label')) return;
  if (game.state === 'paused') return;
  drag = { id: e.pointerId, x: e.clientX };
  if (e.pointerType === 'mouse') game.moveTo((e.clientX - app.getBoundingClientRect().left) * unitsPerPx());
});

window.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType === 'mouse') {
      const rect = app.getBoundingClientRect();
      const before = game.p.tx;
      game.moveTo((e.clientX - rect.left) * unitsPerPx());
      hintTravel += Math.abs(game.p.tx - before);
    } else {
      if (!drag || e.pointerId !== drag.id) return;
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      let dx = 0;
      for (const ce of events.length ? events : [e]) {
        dx += ce.clientX - drag.x;
        drag.x = ce.clientX;
      }
      game.moveBy(dx * unitsPerPx() * 1.2);
      hintTravel += Math.abs(dx * unitsPerPx());
    }
    if (!save.tutorial && hintTravel > 90 && game.state === 'play') {
      save.tutorial = true;
      persist();
      ui.hideHint();
    }
  },
  { passive: true },
);
const endDrag = (e) => {
  if (drag && e.pointerId === drag.id) drag = null;
};
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'q') game.keys.left = true;
  else if (k === 'ArrowRight' || k === 'd') game.keys.right = true;
  else if (k === ' ' || k === 'Enter') {
    if (game.state === 'menu' && !document.querySelector('.sheet-wrap.show')) ui.emit('play');
    else if (game.state === 'over') ui.emit('retry');
    else if (game.state === 'paused') ui.emit('resume');
  } else if (k === 'Escape' || k === 'p') {
    if (game.state === 'play') ui.emit('pause');
    else if (game.state === 'paused') ui.emit('resume');
    else ui.closeSheets();
  }
  if (game.keys.left || game.keys.right) {
    hintTravel += 12;
    if (!save.tutorial && hintTravel > 90 && game.state === 'play') {
      save.tutorial = true;
      persist();
      ui.hideHint();
    }
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'q') game.keys.left = false;
  else if (k === 'ArrowRight' || k === 'd') game.keys.right = false;
});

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
let ema = 1 / 60, slowT = 0, fastT = 0, bgT = 0;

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
