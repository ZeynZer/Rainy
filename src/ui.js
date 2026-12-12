// DOM user interface: menus, HUD, sheets, toasts.
import { t, lang } from './i18n.js';
import { BIOMES, ORDER } from './biomes.js';

const $ = (s) => document.querySelector(s);
const fmtKm = (m) => (m / 1000).toFixed(2) + ' km';

function dropSvg(skin) {
  const [r, g, b] = skin.tint.map((v) => Math.round(v * 255));
  const id = 'g' + skin.id;
  const irid = skin.irid > 0.5
    ? `<stop offset="0" stop-color="#ffd6f2"/><stop offset=".5" stop-color="#bfe8ff"/><stop offset="1" stop-color="#c9ffd9"/>`
    : `<stop offset="0" stop-color="rgb(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${Math.min(255, b + 40)})"/><stop offset="1" stop-color="rgb(${r * 0.62 | 0},${g * 0.72 | 0},${b * 0.72 | 0})"/>`;
  return `<svg viewBox="0 0 40 54"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".4" y2="1">${irid}</linearGradient></defs>
  <path d="M20 2 C20 2 4 24 4 34 a16 16 0 0 0 32 0 C36 24 20 2 20 2z" fill="url(#${id})" stroke="rgba(30,80,70,.35)" stroke-width="1.2"/>
  <ellipse cx="13.5" cy="30" rx="3.2" ry="5.5" fill="#fff" opacity=".8" transform="rotate(25 13.5 30)"/>
  <circle cx="26" cy="43" r="1.8" fill="#fff" opacity=".45"/></svg>`;
}

export class UI {
  constructor() {
    this.quality = 'high';
    this.handlers = {};
    this.hapticsOn = true;
    for (const el of document.querySelectorAll('[data-t]')) {
      const v = t[el.dataset.t];
      if (typeof v === 'string') el.textContent = v;
    }
    document.documentElement.lang = lang;
    this.el = {
      loading: $('#loading'), menu: $('#menu'), hud: $('#hud'), pause: $('#pause'), over: $('#over'),
      collection: $('#collection'), settings: $('#settings'), toast: $('#toast'), hint: $('#hint'),
      dist: $('#hud-dist'), best: $('#menu-best'), admin: $('#admin'), mult: $('#hud-mult'),
    };
    const on = (sel, ev, fn) => $(sel).addEventListener(ev, (e) => { e.stopPropagation(); fn(e); });
    const tap = (sel, name) => on(sel, 'click', () => { this.emit('tap'); this.emit(name); });
    tap('#btn-play', 'play');
    tap('#btn-retry', 'retry');
    tap('#btn-over-menu', 'menu');
    tap('#btn-pause-menu', 'menu');
    tap('#btn-pause', 'pause');
    tap('#btn-resume', 'resume');
    tap('#btn-share', 'share');
    tap('#btn-settings', 'openSettings');
    tap('#btn-collection', 'openCollection');
    tap('#btn-install', 'install');
    tap('#btn-reset', 'reset');
    tap('#btn-admin', 'openAdmin');
    for (const c of document.querySelectorAll('.close')) c.addEventListener('click', () => { this.emit('tap'); this.closeSheets(); });
    for (const w of document.querySelectorAll('.sheet-wrap')) w.addEventListener('click', (e) => { if (e.target === w) this.closeSheets(); });
    $('#hint-text').textContent = matchMedia('(pointer: coarse)').matches ? t.hint : t.hintDesk;
    // Prevent UI touches from steering the drop
    for (const s of document.querySelectorAll('.screen')) {
      s.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .sheet, label')) e.stopPropagation(); });
    }
  }

  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name, arg) { for (const f of this.handlers[name] || []) f(arg); }

  show(name) { this.el[name].classList.add('show'); }
  hide(name) { this.el[name].classList.remove('show'); }

  ready() { this.hide('loading'); }

  showMenu(save) {
    this.hideAll();
    this.el.best.textContent = save.best > 0 ? `${t.best} : ${fmtKm(save.best)}` : '';
    this.show('menu');
  }

  hideAll() {
    for (const k of ['menu', 'hud', 'pause', 'over', 'collection', 'settings', 'admin']) this.hide(k);
  }

  showHud(hint) {
    this.hideAll();
    this.setDistance(0);
    this.setMult(1);
    this.show('hud');
    this.el.hint.classList.toggle('show', !!hint);
  }

  hideHint() { this.el.hint.classList.remove('show'); }
  hideHud() { this.hide('hud'); }

  setDistance(m) { this.el.dist.textContent = fmtKm(m); }

  setInk(ink) {
    document.body.classList.toggle('ink-light', ink === 'light');
  }

  setBg(css) {
    document.documentElement.style.setProperty('--bg', css);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = css;
  }

  toast(title, sub = '') {
    const el = this.el.toast;
    el.querySelector('.toast-title').textContent = title;
    el.querySelector('.toast-sub').textContent = sub;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  showPause() { this.show('pause'); }
  hidePause() { this.hide('pause'); }

  setMult(n) {
    this.el.mult.textContent = '×' + n;
    this.el.mult.classList.toggle('on', n > 1);
  }

  showAdminChip(v) { $('#btn-admin').classList.toggle('hidden', !v); }
  setFps(txt) { $('#admin-fps').textContent = txt; }

  openAdmin(game, teleports, onClose) {
    const A = game.admin;
    const bind = (id, key) => {
      const el = $(id);
      el.checked = A[key];
      el.onchange = () => { A[key] = el.checked; if (key === 'god') game.cheated = true; this.emit('adminChange'); };
    };
    bind('#adm-god', 'god');
    bind('#adm-hit', 'hitbox');
    bind('#adm-fps', 'fps');
    const seg = $('#adm-speed');
    const paint = () => { for (const b of seg.children) b.classList.toggle('on', +b.dataset.v === A.speed); };
    paint();
    for (const b of seg.children) b.onclick = () => { this.emit('tap'); A.speed = +b.dataset.v; if (A.speed !== 1) game.cheated = true; paint(); };
    const tp = $('#adm-tp');
    tp.innerHTML = '';
    for (const T of teleports) {
      const b = document.createElement('button');
      b.className = 'chip glass';
      b.textContent = t.tp[T.id];
      b.onclick = () => { this.emit('tap'); this.hide('admin'); onClose(); game.teleport(T.m, T); };
      tp.appendChild(b);
    }
    $('#adm-fall').onclick = () => { this.emit('tap'); this.hide('admin'); onClose(); game.spawnFall(); };
    $('#adm-dew').onclick = () => { this.emit('tap'); game.addDew(10); };
    $('#adm-split').onclick = () => { this.emit('tap'); this.hide('admin'); onClose(); game.toggleSplit(); };
    this.adminClose = onClose;
    this.show('admin');
  }

  showGameOver({ m, best, isBest, dew, unlocked, cheated }) {
    this.hide('hud');
    $('#over-dist').textContent = fmtKm(m);
    $('#over-best').textContent = `${t.best} ${fmtKm(best)}`;
    $('#over-badge').classList.toggle('on', isBest);
    $('#over-dew').textContent = dew ? `+ ${dew} ${t.dew}` : '';
    $('#over-unlock').textContent = cheated ? t.adminRun : unlocked.length ? `✦ ${unlocked.map((s) => t.skins[s.id]).join(', ')} ✦` : '';
    this.lastShare = m;
    this.show('over');
  }

  openCollection(save, skins, onPick) {
    const box = $('#skins');
    box.innerHTML = '';
    for (const s of skins) {
      const locked = save.best < s.req;
      const b = document.createElement('button');
      b.className = 'skin' + (locked ? ' locked' : '') + (save.skin === s.id ? ' sel' : '');
      b.innerHTML = `${dropSvg(s)}<div class="nm">${t.skins[s.id]}</div><div class="rq">${locked ? `${t.locked} ${(s.req / 1000).toFixed(1)} km` : save.skin === s.id ? t.selected : '&nbsp;'}</div>`;
      b.addEventListener('click', () => {
        this.emit('tap');
        if (locked) {
          b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 280 });
          return;
        }
        onPick(s.id);
        this.openCollection(save, skins, onPick);
      });
      box.appendChild(b);
    }
    const bx = $('#biomes');
    bx.innerHTML = '';
    for (const id of ORDER) {
      const B = BIOMES[id];
      const known = save.discovered.includes(id);
      const d = document.createElement('div');
      d.className = 'biome' + (known ? '' : ' locked') + (id === 'sky' || id === 'jungle' ? ' dark-text' : '');
      d.style.background = `linear-gradient(160deg, ${B.swatch[0]}, ${B.swatch[1]})`;
      d.innerHTML = `<div class="nm">${known ? B.name[lang] : '???'}</div><div class="st">${known ? t.discovered : t.undiscovered}</div>`;
      bx.appendChild(d);
    }
    $('#stats').innerHTML = `
      <div class="stat"><b>${save.runs}</b><span>${t.runs}</span></div>
      <div class="stat"><b>${(save.totalDistance / 1000).toFixed(1)}</b><span>km · ${t.total}</span></div>
      <div class="stat"><b>${save.totalDew}</b><span>${t.totalDew}</span></div>`;
    this.show('collection');
  }

  openSettings(save, onChange) {
    const s = save.settings;
    const adm = $('#set-admin');
    adm.checked = !!s.admin;
    adm.onchange = () => { s.admin = adm.checked; onChange(); };
    const music = $('#set-music'), sound = $('#set-sound'), hap = $('#set-haptics');
    music.checked = s.music;
    sound.checked = s.sound;
    hap.checked = s.haptics;
    music.onchange = () => { s.music = music.checked; onChange(); };
    sound.onchange = () => { s.sound = sound.checked; onChange(); };
    hap.onchange = () => { s.haptics = hap.checked; onChange(); };
    const seg = $('#set-quality');
    const paint = () => { for (const b of seg.children) b.classList.toggle('on', b.dataset.v === s.quality); };
    paint();
    for (const b of seg.children) b.onclick = () => { this.emit('tap'); s.quality = b.dataset.v; paint(); onChange(); };
    this.show('settings');
  }

  closeSheets() {
    this.hide('collection');
    this.hide('settings');
    if (this.el.admin.classList.contains('show')) {
      this.hide('admin');
      if (this.adminClose) this.adminClose();
    }
  }

  haptic(pattern) {
    if (!this.hapticsOn || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch { /* ignore */ }
  }

  showInstall(v) { $('#btn-install').classList.toggle('hidden', !v); }
}
