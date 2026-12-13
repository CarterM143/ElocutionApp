// Small shared helpers (no DOM except where noted).

export const DAY_MS = 86400000;

/** Day key 'YYYY-MM-DD'. The day rolls over at 4am, so a late-night session counts for that evening. */
export function todayKey(date = new Date()) {
  const d = new Date(date.getTime() - 4 * 3600000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Whole days since 1970 in local time (rolling over at 4am). Used for review scheduling. */
export function dayNumber(date = new Date()) {
  const d = new Date(date.getTime() - 4 * 3600000);
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / DAY_MS);
}

export function keyToDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function dayToKey(n) {
  const d = new Date(n * DAY_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Monday-based week number (days since epoch / 7, aligned to Monday). */
export const weekOf = (day) => Math.floor((day + 3) / 7);

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Deterministic pseudo-random generator (mulberry32), so a day's choices are stable and testable. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const pick = (arr, rand = Math.random) => arr[Math.floor(rand() * arr.length)];

export function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const fmtSec = (s) => {
  const v = Math.max(0, Math.round(s));
  return v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v}s`;
};

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** Gentle vibration if the device supports it (used as an eyes-closed breathing cue). */
export function buzz(pattern) {
  try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ }
}
