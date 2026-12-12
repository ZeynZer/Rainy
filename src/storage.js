// Persistent progress & settings (localStorage).
const KEY = 'rainy.save.v1';

const DEFAULT = {
  best: 0,          // metres
  totalDew: 0,
  totalDistance: 0, // metres
  runs: 0,
  skin: 'clear',
  discovered: ['sky'],
  bestCycle: 0,
  tutorial: false,
  settings: { sound: true, music: true, haptics: true, quality: 'auto', admin: false },
};

export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return structuredClone(DEFAULT);
    return { ...structuredClone(DEFAULT), ...raw, settings: { ...DEFAULT.settings, ...(raw.settings || {}) } };
  } catch {
    return structuredClone(DEFAULT);
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode */
  }
}
