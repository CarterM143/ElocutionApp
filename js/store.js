// Persistent state in IndexedDB. Everything lives on this device; Export / Import gives a backup file.
// Your OpenRouter key and GitHub token never go into backups or sync.

const DB_NAME = 'composure';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS = {
  sessionMinutes: 20,     // daily session length (5–30)
  weeklyGoal: 5,          // sessions per week that count as "on track" (no daily streak to break)
  breathPattern: 'auto',  // auto | sigh | resonance | box
  breathMinutes: 5,       // breathing block length in Phase 1 (later sessions use a 2.5-minute reset)
  vibrate: true,          // buzz on breath changes (eyes-closed breathing)
  sound: true,            // soft tones on breath changes and timers
  record: true,           // use the microphone in speaking reps
  phoneTranscript: true,  // free transcript from the phone's recogniser (words per minute; misses most fillers)
  keepAudio: false,       // keep the last few recordings for playback on the Progress screen
  name: '',               // used for distanced self-talk ("{name}, you know this")
  anchor: '',             // the daily routine practice is tied to ("after I park at work")
  onboarded: false,
  pressureCap: 6,         // highest pressure level the app may use (0–6)
  // AI (optional OpenRouter key)
  apiKey: '',             // stays on this device, never exported or synced
  aiTranscribe: false,    // send recordings to Whisper for a verbatim transcript (fillers, pace)
  aiFeedback: false,      // AI coach comments on your answer, after you rate it yourself
  sttModel: 'openai/whisper-large-v3',
  coachModel: 'mistralai/voxtral-small-24b-2507',
  // Sync (GitHub Gist)
  syncToken: '',          // stays on this device, never exported or synced
  syncGistId: '',
  syncAt: 0,
  settingsAt: 0,          // when a synced setting last changed (newest wins across devices)
};

// Settings that follow you between devices.
export const SYNCED = ['sessionMinutes', 'weeklyGoal', 'breathPattern', 'breathMinutes', 'vibrate', 'sound', 'record', 'anchor', 'onboarded',
  'phoneTranscript', 'name', 'pressureCap', 'aiTranscribe', 'aiFeedback', 'sttModel', 'coachModel'];
const syncedJson = (s) => JSON.stringify(SYNCED.map((k) => s[k]));
let lastSynced = '';

const KEYS = ['settings', 'startedAt', 'lessons', 'cards', 'reps', 'sessions', 'journal', 'plans', 'stories', 'checkins', 'deleted'];

let dbPromise;
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('audio')) db.createObjectStore('audio');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(storeName, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const req = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** A fresh, empty state (also used by tests). */
export function emptyState(settings = {}) {
  return {
    settings: { ...DEFAULT_SETTINGS, ...settings },
    startedAt: 0,        // first session (ms)
    lessons: {},         // lessonId -> learnedAt (ms)
    cards: {},           // review cards: id -> {id, rung, due, last, reps, lapses}
    reps: [],            // speaking reps, oldest first
    sessions: [],        // finished sessions
    journal: [],         // real-world moments (after-action reviews)
    plans: [],           // if–then plans
    stories: [],         // your prepared true stories (STAR notes)
    checkins: [],        // weekly check-ins
    deleted: [],         // ids deleted on purpose (so sync doesn't bring them back)
  };
}

export const state = emptyState();

export async function load() {
  const vals = await Promise.all(KEYS.map((k) => run('meta', 'readonly', (s) => s.get(k))));
  const got = Object.fromEntries(KEYS.map((k, i) => [k, vals[i]]));
  const fresh = emptyState(got.settings || {});
  for (const k of KEYS) if (k !== 'settings' && got[k] !== undefined) fresh[k] = got[k];
  Object.assign(state, fresh);
  lastSynced = syncedJson(state.settings);
}

/** Save one part of the state ('reps', 'journal', …). */
export function save(key) {
  if (key === 'settings') return saveSettings();
  if (key === 'reps') state.reps = state.reps.slice(-3000);
  return run('meta', 'readwrite', (s) => s.put(state[key], key));
}

export function saveSettings({ fromSync = false } = {}) {
  const now = syncedJson(state.settings);
  if (now !== lastSynced) {
    if (!fromSync) state.settings.settingsAt = Date.now();
    lastSynced = now;
  }
  return run('meta', 'readwrite', (s) => s.put(state.settings, 'settings'));
}

export async function saveAll() {
  for (const k of KEYS) await save(k);
}

// ---------- recordings (kept only if you turn it on; never in backups or sync) ----------

export function saveAudio(id, blob) {
  return run('audio', 'readwrite', (s) => s.put(blob, id));
}

export function getAudio(id) {
  return run('audio', 'readonly', (s) => s.get(id));
}

/** Keep only the newest `keep` recordings (ids are time-ordered); `protect` ids (benchmarks) are never pruned. */
export async function pruneAudio(keep = 12, protect = []) {
  const safe = new Set(protect);
  const keys = ((await run('audio', 'readonly', (s) => s.getAllKeys())) || []).filter((k) => !safe.has(k));
  const old = keys.sort().slice(0, Math.max(0, keys.length - keep));
  if (old.length) await run('audio', 'readwrite', (s) => { old.forEach((k) => s.delete(k)); });
}

// ---------- backup ----------

/** Backup file contents. The API key and GitHub token are always left out. */
export function exportData(st = state) {
  return JSON.stringify({
    app: 'composure', version: 1, exported: new Date().toISOString(),
    ...Object.fromEntries(KEYS.map((k) => [k, st[k]])),
    settings: { ...st.settings, apiKey: '', syncToken: '', syncGistId: '', syncAt: 0 },
  });
}

/** Parse and check a backup; returns the new state (keeping this device's key and token). Pure. */
export function parseBackup(json, current = state) {
  let data;
  try { data = JSON.parse(json); } catch { throw new Error('That file is not valid JSON.'); }
  if (data?.app !== 'composure' || !Array.isArray(data.reps)) throw new Error('Not a backup file from this app.');
  const next = emptyState({ ...data.settings });
  for (const k of KEYS) if (k !== 'settings' && data[k] !== undefined) next[k] = data[k];
  for (const k of ['apiKey', 'syncToken', 'syncGistId', 'syncAt']) next.settings[k] = current.settings[k];
  return next;
}

export async function importData(json) {
  const next = parseBackup(json);
  Object.assign(state, next);
  await saveAll();
  await load();
}

export async function resetAll() {
  await run('meta', 'readwrite', (s) => s.clear());
  await run('audio', 'readwrite', (s) => s.clear());
  await load();
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* not critical */ }
}
