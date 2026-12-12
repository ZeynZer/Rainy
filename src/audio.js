// Generative, chill soundtrack + synthesized sound effects (WebAudio, no files).
import { BIOMES } from './biomes.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null;
    this.soundOn = true;
    this.musicOn = true;
    this.biome = 'sky';
    this.combo = 0;
    this.chordIdx = 0;
    this.nextChord = 0;
    this.nextNote = 0;
    this.intensity = 0;
  }

  // Must be called from a user gesture.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(3.2, 2.4);
    this.revGain = ctx.createGain();
    this.revGain.gain.value = 0.55;
    this.reverb.connect(this.revGain).connect(this.master);

    this.music = ctx.createGain();
    this.music.gain.value = this.musicOn ? 0.5 : 0;
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 2200;
    this.music.connect(this.musicFilter);
    this.musicFilter.connect(this.master);
    this.musicFilter.connect(this.reverb);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.soundOn ? 0.8 : 0;
    this.sfx.connect(this.master);
    this.sfxRev = ctx.createGain();
    this.sfxRev.gain.value = 0.35;
    this.sfx.connect(this.sfxRev).connect(this.reverb);

    // ambient wind / rain bed
    this.noiseBuf = this._noise(2);
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    n.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 600;
    this.windFilter.Q.value = 0.6;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    n.connect(this.windFilter).connect(this.wind).connect(this.music);
    n.start();

    this.nextChord = ctx.currentTime + 0.1;
    this.nextNote = ctx.currentTime + 1.5;
    this._timer = setInterval(() => this._schedule(), 120);
  }

  _impulse(sec, decay) {
    const ctx = this.ctx, len = (ctx.sampleRate * sec) | 0;
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  _noise(sec) {
    const ctx = this.ctx, len = (ctx.sampleRate * sec) | 0;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02; // brown-ish
      d[i] = last * 3.5 + w * 0.15;
    }
    return b;
  }

  setSound(on) {
    this.soundOn = on;
    if (this.sfx) this.sfx.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.music) this.music.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.3);
  }

  setBiome(id) {
    if (this.biome === id) return;
    this.biome = id;
    if (!this.ctx) return;
    const m = BIOMES[id].music;
    const t = this.ctx.currentTime;
    this.musicFilter.frequency.setTargetAtTime(900 + m.bright * 2200, t, 2);
    this.revGain.gain.setTargetAtTime(id === 'cave' || id === 'crystal' ? 0.85 : 0.55, t, 2);
    this.windFilter.frequency.setTargetAtTime(id === 'sky' ? 900 : id === 'cave' ? 260 : 500, t, 2);
    this.chime(true);
  }

  // 0 = menu, 1 = playing (more wind)
  setIntensity(v) {
    this.intensity = v;
    if (!this.ctx) return;
    this.wind.gain.setTargetAtTime(0.012 + v * 0.03, this.ctx.currentTime, 0.8);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const m = BIOMES[this.biome].music;
    while (this.nextChord < now + 0.5) {
      const chord = m.chords[this.chordIdx % m.chords.length];
      this.chordIdx++;
      const dur = 9;
      chord.forEach((iv, k) => this._pad(mtof(m.root - 12 + iv), this.nextChord + k * 0.08, dur, k));
      this._pad(mtof(m.root - 24 + chord[0]), this.nextChord, dur, 9);
      this.nextChord += dur * 0.78;
    }
    while (this.nextNote < now + 0.5) {
      // sparse "raindrop" melody on the pentatonic scale
      const sc = m.scale;
      const oct = Math.random() < 0.3 ? 24 : 12;
      const note = m.root + oct + sc[(Math.random() * sc.length) | 0];
      this._pluck(mtof(note), this.nextNote, 0.05 + Math.random() * 0.04, this.music);
      if (Math.random() < 0.35) this._pluck(mtof(note + 7), this.nextNote + 0.18, 0.03, this.music);
      this.nextNote += 0.9 + Math.random() * 2.4;
    }
  }

  _pad(freq, t, dur, k) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    const peak = k === 9 ? 0.05 : 0.032;
    g.gain.linearRampToValueAtTime(peak, t + 2.6);
    g.gain.setValueAtTime(peak, t + dur - 3);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900 + k * 120;
    g.connect(f).connect(this.music);
    for (const det of [-6, 5]) {
      const o = ctx.createOscillator();
      o.type = k === 9 ? 'sine' : 'triangle';
      o.frequency.value = freq;
      o.detune.value = det + (Math.random() - 0.5) * 4;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }

  _pluck(freq, t, vol, dest) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o2.type = 'sine';
    o.frequency.value = freq;
    o2.frequency.value = freq * 2.01;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(dest);
    o.start(t);
    o2.start(t);
    o.stop(t + 1.7);
    o2.stop(t + 1.7);
  }

  // ---------------- SFX
  collect(combo) {
    if (!this.ctx) return;
    const m = BIOMES[this.biome].music;
    const sc = m.scale;
    const idx = Math.min(combo, 14);
    const note = m.root + 12 + sc[idx % sc.length] + 12 * Math.floor(idx / sc.length);
    const t = this.ctx.currentTime;
    this._pluck(mtof(note), t, 0.14, this.sfx);
    // tiny "bloop"
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(mtof(note) * 0.5, t);
    o.frequency.exponentialRampToValueAtTime(mtof(note) * 1.5, t + 0.07);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.15);
  }

  _noiseBurst(t, dur, f0, f1, vol, q = 1) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  splash(big) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noiseBurst(t, big ? 0.7 : 0.35, 3200, 500, big ? 0.9 : 0.5, 0.8);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(big ? 260 : 380, t);
    o.frequency.exponentialRampToValueAtTime(big ? 60 : 120, t + 0.25);
    g.gain.setValueAtTime(big ? 0.35 : 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.4);
    if (big) {
      // a few falling droplets
      for (let i = 0; i < 5; i++) this._pluck(mtof(84 + ((Math.random() * 12) | 0)), t + 0.15 + i * 0.09, 0.03, this.sfx);
    }
  }

  whoosh() {
    if (!this.ctx) return;
    this._noiseBurst(this.ctx.currentTime, 0.35, 600, 2400, 0.22, 1.5);
  }

  chime(soft) {
    if (!this.ctx) return;
    const m = BIOMES[this.biome].music;
    const t = this.ctx.currentTime + 0.05;
    [0, 4, 7, 12].forEach((iv, i) => this._pluck(mtof(m.root + 12 + iv), t + i * 0.12, soft ? 0.05 : 0.09, this.sfx));
  }

  tap() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + 0.04);
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.1);
  }

  chirp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 2 + ((Math.random() * 3) | 0); i++) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const tt = t + i * 0.11;
      const f = 2600 + Math.random() * 1400;
      o.frequency.setValueAtTime(f, tt);
      o.frequency.exponentialRampToValueAtTime(f * 1.4, tt + 0.06);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(0.02, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08);
      o.connect(g).connect(this.sfx);
      o.start(tt);
      o.stop(tt + 0.1);
    }
  }

  drip() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = 900 + Math.random() * 700;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.05);
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.15);
  }

  // Continuous water rush while riding a waterfall.
  setRush(on) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (!this.rush) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      n.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.value = 0;
      n.connect(f).connect(g).connect(this.sfx);
      n.start();
      this.rush = g;
    }
    this.rush.gain.cancelScheduledValues(t);
    this.rush.gain.setTargetAtTime(on ? 0.35 : 0, t, on ? 0.25 : 0.4);
  }

  split() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._pluck(mtof(79), t, 0.06, this.sfx);
    this._pluck(mtof(86), t + 0.06, 0.06, this.sfx);
    this._noiseBurst(t, 0.18, 2400, 900, 0.12, 2);
  }

  merge() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._pluck(mtof(86), t, 0.05, this.sfx);
    this._pluck(mtof(74), t + 0.07, 0.07, this.sfx);
  }
}
