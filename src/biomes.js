// Biome sequence: a raindrop's journey through the water cycle.
import * as sky from './art/sky.js';
import * as jungle from './art/jungle.js';
import * as cave from './art/cave.js';
import * as crystal from './art/crystal.js';
import { hex, mix3, clamp, smooth } from './util.js';

export const BIOMES = {
  sky: {
    id: 'sky', art: sky, length: 320,
    name: { fr: 'Les Nuages', en: 'The Clouds' },
    swatch: ['#cbe9d9', '#fbf2d6'],
    music: { root: 62, scale: [0, 2, 4, 7, 9], bright: 1.0, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]] },
  },
  jungle: {
    id: 'jungle', art: jungle, length: 1550,
    name: { fr: 'La Canopée', en: 'The Canopy' },
    swatch: ['#b5dbc1', '#5c9d5e'],
    music: { root: 57, scale: [0, 2, 4, 7, 9], bright: 0.85, chords: [[0, 7, 12, 16], [5, 12, 16, 19], [9, 12, 16, 21], [7, 11, 14, 19]] },
  },
  cave: {
    id: 'cave', art: cave, length: 1350,
    name: { fr: 'Les Grottes', en: 'The Caves' },
    swatch: ['#1f3c3a', '#bff7c6'],
    music: { root: 52, scale: [0, 3, 5, 7, 10], bright: 0.5, chords: [[0, 7, 10, 15], [5, 12, 15, 19], [3, 10, 14, 19], [-2, 5, 10, 14]] },
  },
  crystal: {
    id: 'crystal', art: crystal, length: 1350,
    name: { fr: 'Les Cristaux', en: 'The Crystals' },
    swatch: ['#1b3a52', '#86d2e6'],
    music: { root: 59, scale: [0, 2, 4, 6, 9], bright: 0.75, chords: [[0, 4, 7, 14], [2, 6, 9, 16], [-3, 4, 9, 12], [4, 7, 11, 18]] },
  },
};

export const ORDER = ['sky', 'jungle', 'cave', 'crystal'];
export const CYCLE = ORDER.reduce((a, id) => a + BIOMES[id].length, 0);
export const BLEND = 45; // metres of cross-fade either side of a boundary

// Colour grade per cycle (time of day): day, golden hour, night.
export const GRADES = [
  { mul: [1, 1, 1], add: [0, 0, 0], sat: 1 },
  { mul: [1.07, 0.95, 0.82], add: [0.035, 0.012, -0.005], sat: 1.06 },
  { mul: [0.62, 0.72, 0.92], add: [0.0, 0.015, 0.05], sat: 0.82 },
];
export const CYCLE_NAMES = {
  fr: ['', 'Heure dorée', 'Nuit'],
  en: ['', 'Golden hour', 'Night'],
};

export function gradeFor(cycle) {
  if (cycle <= 0) return GRADES[0];
  return GRADES[1 + ((cycle - 1) % 2)];
}

// Where are we for a given distance (metres)?
export function locate(m) {
  const cycle = Math.floor(m / CYCLE);
  let local = m - cycle * CYCLE;
  let i = 0;
  while (local >= BIOMES[ORDER[i]].length) {
    local -= BIOMES[ORDER[i]].length;
    i++;
  }
  const id = ORDER[i];
  const len = BIOMES[id].length;
  let a = id, b = id, t = 0, toCycle = cycle;
  if (local > len - BLEND) {
    b = ORDER[(i + 1) % ORDER.length];
    t = (local - (len - BLEND)) / (BLEND * 2);
    if (i === ORDER.length - 1) toCycle = cycle + 1;
  } else if (local < BLEND && (i > 0 || cycle > 0)) {
    a = ORDER[(i + ORDER.length - 1) % ORDER.length];
    t = 0.5 + local / (BLEND * 2);
  }
  return { id, index: i, local, len, cycle, a, b, t: smooth(clamp(t, 0, 1)), rawT: t, toCycle };
}

// Distance (m) at which the biome after the one containing m begins.
export function nextBoundary(m) {
  const cycle = Math.floor(m / CYCLE);
  let acc = cycle * CYCLE;
  for (const id of ORDER) {
    acc += BIOMES[id].length;
    if (acc > m) return { at: acc, from: id, to: ORDER[(ORDER.indexOf(id) + 1) % ORDER.length] };
  }
  return { at: acc, from: 'crystal', to: 'sky' };
}

const KEYS = ['skyTop', 'skyBottom', 'glow', 'mist', 'ray', 'skyRef', 'rim', 'vignette', 'outline'];
const NUMS = ['glowStrength', 'mistDensity', 'rayStrength', 'vigStrength', 'outlineStrength'];
const cache = {};
function pal(id) {
  if (cache[id]) return cache[id];
  const p = BIOMES[id].art.palette;
  const o = {};
  for (const k of KEYS) o[k] = hex(p[k]);
  for (const k of NUMS) o[k] = p[k];
  o.ink = p.ink;
  o.particles = p.particles;
  o.layerFog = p.layerFog || [0, 0, 0];
  return (cache[id] = o);
}

export function blendPalette(a, b, t, out) {
  const A = pal(a), B = pal(b);
  for (const k of KEYS) out[k] = mix3(A[k], B[k], t, out[k] || [0, 0, 0]);
  for (const k of NUMS) out[k] = A[k] + (B[k] - A[k]) * t;
  out.layerFog = mix3(A.layerFog, B.layerFog, t, out.layerFog || [0, 0, 0]);
  out.ink = t < 0.5 ? A.ink : B.ink;
  out.particles = t < 0.5 ? A.particles : B.particles;
  return out;
}
