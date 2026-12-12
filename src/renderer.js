// WebGL2 renderer: parallax layers, sprites, refractive drops, post-processing.
import { createGL, program, texture, dataTexture, framebuffer, deleteFramebuffer } from './gl.js';
import * as S from './shaders.js';
import { buildAtlas, paintLayer } from './art/atlas.js';
import { fxSprites } from './art/shared.js';
import { BIOMES } from './biomes.js';
import { rng } from './util.js';

export const TILE_H = 1400;
const PARALLAX = { far: 0.16, mid: 0.36, near: 0.62, fore: 1.45 };
const SPR_F = 16;
const DROP_F = 16;

function noiseData(size) {
  // Tileable value-noise fbm, 2 independent channels.
  const out = new Uint8Array(size * size * 4);
  const chan = (seed, oct) => {
    const r = rng(seed);
    const res = [];
    for (let o = 0; o < oct; o++) {
      const g = 4 << o;
      const grid = new Float32Array(g * g);
      for (let i = 0; i < grid.length; i++) grid[i] = r();
      res.push({ g, grid, amp: 1 / (1 << o) });
    }
    const v = new Float32Array(size * size);
    let mx = -1e9, mn = 1e9;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let s = 0;
        for (const { g, grid, amp } of res) {
          const fx = (x / size) * g, fy = (y / size) * g;
          const x0 = Math.floor(fx), y0 = Math.floor(fy);
          const tx = fx - x0, ty = fy - y0;
          const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          const at = (i, j) => grid[((j + g) % g) * g + ((i + g) % g)];
          const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
          s += (a + (b - a) * sx + (c - a + (d - c - b + a) * sx) * sy) * amp;
        }
        v[y * size + x] = s;
        mx = Math.max(mx, s);
        mn = Math.min(mn, s);
      }
    for (let i = 0; i < v.length; i++) v[i] = (v[i] - mn) / (mx - mn);
    return v;
  };
  const a = chan(11, 5), b = chan(29, 4);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = a[i] * 255;
    out[i * 4 + 1] = b[i] * 255;
    out[i * 4 + 2] = 0;
    out[i * 4 + 3] = 255;
  }
  return out;
}

class SpriteLayer {
  constructor(cap) {
    this.cap = cap;
    this.data = new Float32Array(cap * SPR_F);
    this.tex = new Array(cap);
    this.n = 0;
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = createGL(canvas));
    if (!gl) throw new Error('WebGL2 indisponible');
    this.progs = {
      sky: program(gl, S.FULL_VS, S.SKY_FS),
      layer: program(gl, S.FULL_VS, S.LAYER_FS),
      mist: program(gl, S.FULL_VS, S.MIST_FS),
      rays: program(gl, S.FULL_VS, S.RAYS_FS),
      sprite: program(gl, S.SPRITE_VS, S.SPRITE_FS),
      drop: program(gl, S.DROP_VS, S.DROP_FS),
      screen: program(gl, S.FULL_VS, S.SCREEN_FS),
      overlay: program(gl, S.FULL_VS, S.OVERLAY_FS),
      fall: program(gl, S.FALL_VS, S.FALL_FS),
    };
    // fullscreen triangle-strip quad
    this.fsVao = gl.createVertexArray();
    gl.bindVertexArray(this.fsVao);
    const fsb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fsb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // instanced quads
    this.cornerBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
    this.spriteVao = this._instVao(SPR_F, 4096);
    this.dropVao = this._instVao(DROP_F, 256);

    this.layers = { back: new SpriteLayer(512), main: new SpriteLayer(1024), fx: new SpriteLayer(1024) };
    this.drops = new Float32Array(256 * DROP_F);
    this.dropN = 0;

    this.noise = dataTexture(gl, 256, 256, noiseData(256));
    this.biomeTex = {};
    this._initWorker();
    this.scene = null;
    this.ppu = 2;
    gl.bindVertexArray(null);
  }

  _instVao(floats, cap) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, cap * floats * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, floats * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    vao.buf = buf;
    vao.floats = floats;
    return vao;
  }

  _pointInstances(vao, offsetInstances) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, vao.buf);
    const stride = vao.floats * 4;
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride, offsetInstances * stride + i * 16);
  }

  resize(pxW, pxH, VW, VH) {
    const gl = this.gl;
    this.canvas.width = pxW;
    this.canvas.height = pxH;
    this.VW = VW;
    this.VH = VH;
    if (!this.scene || this.scene.w !== pxW || this.scene.h !== pxH) {
      deleteFramebuffer(gl, this.scene);
      this.scene = framebuffer(gl, pxW, pxH);
    }
  }

  _initWorker() {
    this.worker = null;
    this.workerOk = new Promise((resolve) => {
      try {
        const w = new Worker(new URL('./artworker.js', import.meta.url), { type: 'module' });
        const timer = setTimeout(() => resolve(false), 4000);
        w.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'ready') {
            clearTimeout(timer);
            if (m.ok) this.worker = w;
            else w.terminate();
            resolve(m.ok);
          } else this._onArt(m);
        };
        w.onerror = () => {
          clearTimeout(timer);
          this.worker = null;
          resolve(false);
        };
      } catch {
        resolve(false);
      }
    });
  }

  _rawTexture(m, opts = {}) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.buf));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, opts.repeatT ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  _onArt(m) {
    const e = this.biomeTex[m.id];
    if (!e || e.ready || !e.async) return; // unloaded meanwhile, or painted synchronously
    if (m.type === 'layer') {
      e.layers[m.name] = this._rawTexture(m, { repeatT: true });
    } else if (m.type === 'atlas') {
      e.atlas = this._rawTexture(m);
      e.map = m.map;
      e.ready = true;
      if (e.resolve) e.resolve();
    } else if (m.type === 'error') {
      console.warn('art worker failed for', m.id, m.message);
      delete this.biomeTex[m.id];
    }
  }

  // Asynchronous load through the worker; resolves when the biome is drawable.
  requestBiome(id) {
    const cur = this.biomeTex[id];
    if (cur) return cur.promise || Promise.resolve();
    if (!this.worker) return null;
    const e = (this.biomeTex[id] = { ready: false, async: true, layers: {} });
    e.promise = new Promise((res) => (e.resolve = res));
    this.worker.postMessage({ id, ppu: this.ppu, tileH: TILE_H, W: 400 });
    return e.promise;
  }

  setArtResolution(ppu) {
    this.ppu = Math.max(1, Math.min(2.6, ppu));
    if (!this.fx) {
      const a = buildAtlas(fxSprites, Math.max(2, this.ppu), 5);
      this.fx = { tex: texture(this.gl, a.canvas), map: a.map };
    }
  }

  hasBiome(id) {
    return !!(this.biomeTex[id] && this.biomeTex[id].ready);
  }

  // Returns a list of steps; each is cheap enough (~10-60ms) to run in an idle frame.
  biomeSteps(id) {
    if (this.biomeTex[id]) return [];
    const gl = this.gl;
    const art = BIOMES[id].art;
    const entry = (this.biomeTex[id] = { ready: false, layers: {} });
    const steps = [];
    const seedBase = { sky: 101, jungle: 202, cave: 303, crystal: 404 }[id];
    let k = 0;
    for (const name of ['far', 'mid', 'near', 'fore']) {
      const seed = seedBase + k++ * 17;
      steps.push(() => {
        const c = paintLayer(art.layers[name], 400, TILE_H, this.ppu, seed);
        entry.layers[name] = texture(gl, c, { wrapT: gl.REPEAT });
      });
    }
    steps.push(() => {
      const a = buildAtlas(art.sprites, this.ppu, seedBase);
      entry.atlas = texture(gl, a.canvas);
      entry.map = a.map;
      entry.ready = true;
    });
    return steps;
  }

  loadBiomeNow(id) {
    const cur = this.biomeTex[id];
    if (cur && cur.ready) return;
    if (cur && cur.async) {
      const gl = this.gl;
      for (const k in cur.layers) gl.deleteTexture(cur.layers[k]);
      delete this.biomeTex[id];
      for (const s of this.biomeSteps(id)) s();
      const n = this.biomeTex[id];
      if (cur.resolve) cur.resolve();
      return n;
    }
    for (const s of this.biomeSteps(id)) s();
  }

  unloadBiome(id) {
    const e = this.biomeTex[id];
    if (!e || !e.ready) return;
    const gl = this.gl;
    for (const k in e.layers) gl.deleteTexture(e.layers[k]);
    if (e.atlas) gl.deleteTexture(e.atlas);
    delete this.biomeTex[id];
  }

  isPending(id) {
    const e = this.biomeTex[id];
    return !!(e && !e.ready);
  }

  sprite(id, key) {
    const e = this.biomeTex[id];
    return e && e.ready ? e.map[key] : null;
  }

  // ---- per-frame queues
  begin() {
    this.layers.back.n = this.layers.main.n = this.layers.fx.n = 0;
    this.dropN = 0;
  }

  // Push a sprite. layer: 'back' | 'main' | 'fx'. atlas = biome id or 'fx'.
  push(layer, atlas, key, x, y, w, h, rot = 0, alpha = 1, fog = 0, flash = 0, r = 1, g = 1, b = 1, outline = 0) {
    const L = this.layers[layer];
    if (L.n >= L.cap) return;
    let tex, m;
    if (atlas === 'fx') {
      tex = this.fx.tex;
      m = this.fx.map[key];
    } else {
      const e = this.biomeTex[atlas];
      if (!e || !e.ready) return;
      tex = e.atlas;
      m = e.map[key];
    }
    if (!m) return;
    const o = L.n * SPR_F, d = L.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = w; d[o + 3] = h;
    d[o + 4] = m.u0; d[o + 5] = m.v0; d[o + 6] = m.u1; d[o + 7] = m.v1;
    d[o + 8] = rot; d[o + 9] = alpha; d[o + 10] = fog; d[o + 11] = flash;
    d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = outline;
    L.tex[L.n] = tex;
    L.n++;
  }

  drop(x, y, r, shape, rot, sx, sy, alpha, tint, irid, glow, wobble, seed) {
    if (this.dropN >= 256) return;
    const o = this.dropN * DROP_F, d = this.drops;
    d[o] = x; d[o + 1] = y; d[o + 2] = r; d[o + 3] = shape;
    d[o + 4] = rot; d[o + 5] = sx; d[o + 6] = sy; d[o + 7] = alpha;
    d[o + 8] = tint[0]; d[o + 9] = tint[1]; d[o + 10] = tint[2]; d[o + 11] = irid;
    d[o + 12] = glow; d[o + 13] = wobble; d[o + 14] = seed; d[o + 15] = 0;
    this.dropN++;
  }

  _full(prog) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.bindVertexArray(this.fsVao);
  }

  _grade(u, G) {
    const gl = this.gl;
    gl.uniform3fv(u.uGradeMul, G.mul);
    gl.uniform3fv(u.uGradeAdd, G.add);
    gl.uniform1f(u.uSat, G.sat);
  }

  _layer(tex, scroll, alpha, fog, fogAmt, graded, G) {
    if (!tex || alpha <= 0.003) return;
    const gl = this.gl, P = this.progs.layer, u = P.u;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform1f(u.uScroll, ((scroll % TILE_H) + TILE_H) % TILE_H);
    gl.uniform1f(u.uTileH, TILE_H);
    gl.uniform2f(u.uView, this.VW, this.VH);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform3fv(u.uFog, fog);
    gl.uniform1f(u.uFogAmt, fogAmt);
    gl.uniform1f(u.uGraded, graded ? 1 : 0);
    if (graded) this._grade(u, G);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  _sprites(L, fog, outline) {
    if (!L.n) return;
    const gl = this.gl, P = this.progs.sprite;
    gl.useProgram(P.p);
    if (outline) gl.uniform4f(P.u.uOutline, outline[0], outline[1], outline[2], outline[3]);
    else gl.uniform4f(P.u.uOutline, 0, 0, 0, 0);
    gl.bindVertexArray(this.spriteVao);
    gl.uniform2f(P.u.uView, this.VW, this.VH);
    gl.uniform3fv(P.u.uFog, fog);
    gl.uniform1i(P.u.uTex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteVao.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.data, 0, L.n * SPR_F);
    gl.activeTexture(gl.TEXTURE0);
    let start = 0;
    while (start < L.n) {
      const tex = L.tex[start];
      let end = start + 1;
      while (end < L.n && L.tex[end] === tex) end++;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      this._pointInstances(this.spriteVao, start);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, end - start);
      start = end;
    }
  }

  _falls(F) {
    const gl = this.gl, P = this.progs.fall, u = P.u;
    gl.useProgram(P.p);
    gl.bindVertexArray(this.fsVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.uniform1i(u.uNoise, 0);
    gl.uniform2f(u.uView, this.VW, this.VH);
    gl.uniform1f(u.uTime, F.time);
    gl.uniform3fv(u.uTint, [0.36, 0.7, 0.72]);
    for (const f of F.falls) {
      const y0 = Math.max(f.sy0, -20), y1 = Math.min(f.sy1, this.VH + 20);
      if (y1 <= y0) continue;
      gl.uniform4f(u.uRect, f.x - f.w * 0.75, y0, f.x + f.w * 0.75, y1);
      gl.uniform1f(u.uTopOff, y0 - f.sy0);
      gl.uniform1f(u.uH, y1 - y0);
      gl.uniform1f(u.uLen, f.sy1 - f.sy0);
      gl.uniform1f(u.uAlpha, f.alpha ?? 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  /**
   * F: { time, camY, a, b, t, pal, grade, blur, dim, flash, quality, extraScroll }
   */
  render(F) {
    const gl = this.gl;
    const { pal, grade: G } = F;
    const VW = this.VW, VH = this.VH;
    const src = [-0.15, -0.12];
    const hi = F.quality !== 'low';

    // ---------------- scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fb);
    gl.viewport(0, 0, this.scene.w, this.scene.h);
    gl.disable(gl.BLEND);
    let P = this.progs.sky;
    this._full(P);
    gl.uniform3fv(P.u.uTop, pal.skyTop);
    gl.uniform3fv(P.u.uBottom, pal.skyBottom);
    gl.uniform3fv(P.u.uGlow, pal.glow);
    gl.uniform1f(P.u.uGlowStrength, pal.glowStrength);
    gl.uniform2f(P.u.uView, VW, VH);
    gl.uniform2f(P.u.uSrc, src[0], src[1]);
    gl.uniform1f(P.u.uTime, F.time);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.uniform1i(P.u.uNoise, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const A = this.biomeTex[F.a], B = this.biomeTex[F.b];
    const wa = F.a === F.b ? 1 : 1 - F.t, wb = F.a === F.b ? 0 : F.t;
    const cam = F.camY;
    const drawSet = (name, fogAmt) => {
      if (A && A.ready) this._layer(A.layers[name], cam * PARALLAX[name], wa, pal.mist, fogAmt, false, G);
      if (B && B.ready && wb > 0) this._layer(B.layers[name], cam * PARALLAX[name], wb, pal.mist, fogAmt, false, G);
    };
    this._full(this.progs.layer);
    // During a cross-fade the farthest layers sink into the mist to hide the swap.
    const swapFog = (F.a !== F.b ? Math.sin(F.t * Math.PI) : 0) * 0.6;
    const lf = pal.layerFog || [0, 0, 0];
    drawSet('far', Math.min(1, swapFog + lf[0]));
    drawSet('mid', Math.min(1, swapFog * 0.8 + lf[1]));

    if (hi) {
      P = this.progs.mist;
      this._full(P);
      gl.bindTexture(gl.TEXTURE_2D, this.noise);
      gl.uniform1i(P.u.uNoise, 0);
      gl.uniform3fv(P.u.uColor, pal.mist);
      gl.uniform1f(P.u.uDensity, pal.mistDensity + swapFog * 0.4);
      const s = cam / VW;
      gl.uniform2f(P.u.uOff1, (F.time * 0.006) % 1, (s * 0.19) % 1);
      gl.uniform2f(P.u.uOff2, (-F.time * 0.011) % 1, (s * 0.42) % 1);
      gl.uniform2f(P.u.uView, VW, VH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    this._full(this.progs.layer);
    drawSet('near', Math.min(1, swapFog * 0.5 + lf[2]));

    gl.blendFunc(gl.ONE, gl.ONE);
    if (hi && pal.rayStrength > 0.01) {
      P = this.progs.rays;
      this._full(P);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.noise);
      gl.uniform1i(P.u.uNoise, 0);
      gl.uniform3fv(P.u.uColor, pal.ray);
      gl.uniform1f(P.u.uStrength, pal.rayStrength);
      gl.uniform1f(P.u.uTime, F.time);
      gl.uniform2f(P.u.uView, VW, VH);
      gl.uniform2f(P.u.uSrc, src[0], src[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const ol = [pal.outline[0], pal.outline[1], pal.outline[2], pal.outlineStrength];
    this._sprites(this.layers.back, pal.mist, ol);
    this._sprites(this.layers.main, pal.mist, ol);
    if (F.falls && F.falls.length) this._falls(F);
    gl.blendFunc(gl.ONE, gl.ONE);
    this._sprites(this.layers.fx, pal.mist);

    // ---------------- composite to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    P = this.progs.screen;
    this._full(P);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.scene.tex);
    gl.uniform1i(P.u.uScene, 0);
    gl.uniform2f(P.u.uTexel, 1 / this.scene.w, 1 / this.scene.h);
    gl.uniform1f(P.u.uBlur, F.blur * (this.scene.w / 400) * 4);
    gl.uniform1f(P.u.uGrain, hi ? 0.022 : 0);
    gl.uniform1f(P.u.uTime, F.time);
    this._grade(P.u, G);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.dropN) {
      P = this.progs.drop;
      gl.useProgram(P.p);
      gl.bindVertexArray(this.dropVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dropVao.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.drops, 0, this.dropN * DROP_F);
      this._pointInstances(this.dropVao, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.scene.tex);
      gl.uniform1i(P.u.uScene, 0);
      gl.uniform2f(P.u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform2f(P.u.uView, VW, VH);
      gl.uniform1f(P.u.uPx, VW / this.canvas.width);
      gl.uniform3fv(P.u.uSkyRef, pal.skyRef);
      gl.uniform3fv(P.u.uRim, pal.rim);
      gl.uniform1f(P.u.uTime, F.time);
      this._grade(P.u, G);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.dropN);
    }

    // foreground (blurred leaves etc.)
    this._full(this.progs.layer);
    const foreA = F.foreAlpha ?? 0.72;
    if (A && A.ready) this._layer(A.layers.fore, cam * PARALLAX.fore, wa * foreA, pal.mist, 0, true, G);
    if (B && B.ready && wb > 0) this._layer(B.layers.fore, cam * PARALLAX.fore, wb * foreA, pal.mist, 0, true, G);

    P = this.progs.overlay;
    this._full(P);
    gl.uniform4f(P.u.uVig, pal.vignette[0], pal.vignette[1], pal.vignette[2], pal.vigStrength);
    gl.uniform4f(P.u.uDim, F.dimColor[0], F.dimColor[1], F.dimColor[2], F.dim);
    gl.uniform4f(P.u.uFlash, F.flashColor[0], F.flashColor[1], F.flashColor[2], F.flash);
    gl.uniform1f(P.u.uAspect, VW / VH);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }
}
