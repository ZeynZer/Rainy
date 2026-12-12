// Paints biome art off the main thread (OffscreenCanvas) so gameplay never stutters.
import { BIOMES } from './biomes.js';
import { buildAtlas, paintLayer } from './art/atlas.js';

const SEEDS = { sky: 101, jungle: 202, cave: 303, crystal: 404 };

function pixels(canvas) {
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  // premultiply alpha (WebGL blending expects it)
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 255) continue;
    const k = a / 255;
    d[i] = d[i] * k;
    d[i + 1] = d[i + 1] * k;
    d[i + 2] = d[i + 2] * k;
  }
  return { w: canvas.width, h: canvas.height, buf: d.buffer };
}

let ok = false;
try {
  ok = !!new OffscreenCanvas(2, 2).getContext('2d') && typeof Path2D !== 'undefined';
} catch {
  ok = false;
}
postMessage({ type: 'ready', ok });

onmessage = (e) => {
  const { id, ppu, tileH, W } = e.data;
  try {
    const art = BIOMES[id].art;
    let k = 0;
    for (const name of ['far', 'mid', 'near', 'fore']) {
      const seed = SEEDS[id] + k++ * 17;
      const c = paintLayer(art.layers[name], W, tileH, ppu, seed);
      const p = pixels(c);
      postMessage({ type: 'layer', id, name, ...p }, [p.buf]);
    }
    const a = buildAtlas(art.sprites, ppu, SEEDS[id]);
    const p = pixels(a.canvas);
    postMessage({ type: 'atlas', id, map: a.map, ...p }, [p.buf]);
  } catch (err) {
    postMessage({ type: 'error', id, message: String(err && err.message) });
  }
};
