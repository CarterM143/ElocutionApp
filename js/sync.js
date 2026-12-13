// Sync between your devices through a secret GitHub Gist.
//
// Each device keeps working offline. When it syncs, it downloads the gist, merges it with what's on the
// device, saves the result locally and uploads it again. Merging (not overwriting) means you can practise
// on your phone and tablet in any order.
//
// Never synced: the GitHub token, your OpenRouter key, recordings.
// Secret gists are unlisted but not encrypted: anyone with the exact link could read them.

import { SYNCED } from './store.js';

const API = 'https://api.github.com';
export const SYNC_FILE = 'composure-sync.json';
const DESCRIPTION = 'Composure sync';
const LISTS = ['reps', 'sessions', 'journal', 'plans', 'stories', 'checkins'];

export const pickSettings = (s) => Object.fromEntries(SYNCED.filter((k) => k in s).map((k) => [k, s[k]]));

// ---------------- snapshot & merge (pure, tested) ----------------

export function snapshot(st, now = Date.now()) {
  return {
    app: 'composure-sync', version: 1, updated: now,
    settingsAt: st.settings.settingsAt || 0,
    settings: pickSettings(st.settings),
    startedAt: st.startedAt || 0,
    lessons: st.lessons || {},
    cards: st.cards || {},
    ...Object.fromEntries(LISTS.map((k) => [k, st[k] || []])),
    deleted: st.deleted || [],
  };
}

const stamp = (x) => x.updatedAt || x.at || 0;

/** Union by id; the more recently updated copy wins; anything deleted on either device stays gone. */
function mergeList(a = [], b = [], gone) {
  const byId = new Map();
  for (const x of [...a, ...b]) {
    if (!x || gone.has(x.id)) continue;
    const prev = byId.get(x.id);
    if (!prev || stamp(x) > stamp(prev)) byId.set(x.id, x);
  }
  return [...byId.values()].sort((x, y) => (x.at || 0) - (y.at || 0));
}

function mergeCards(a = {}, b = {}) {
  const out = { ...a };
  for (const [id, c] of Object.entries(b)) {
    const p = out[id];
    if (!p || (c.last || 0) > (p.last || 0) || ((c.last || 0) === (p.last || 0) && (c.reps || 0) > (p.reps || 0))) out[id] = c;
  }
  return out;
}

function mergeLessons(a = {}, b = {}) {
  const out = { ...a };
  for (const [id, at] of Object.entries(b)) out[id] = out[id] ? Math.min(out[id], at) : at;
  return out;
}

/** preferRemoteSettings: a device joining for the first time takes the synced settings. */
export function merge(local, remote, { preferRemoteSettings = false } = {}) {
  if (!remote) return local;
  const deleted = [...new Set([...(local.deleted || []), ...(remote.deleted || [])])];
  const gone = new Set(deleted);
  const remoteSettingsWin = remote.settings && (preferRemoteSettings || (remote.settingsAt || 0) > (local.settingsAt || 0));
  const starts = [local.startedAt, remote.startedAt].filter(Boolean);
  return {
    ...local,
    updated: Math.max(local.updated || 0, remote.updated || 0),
    settingsAt: remoteSettingsWin ? remote.settingsAt : local.settingsAt,
    settings: remoteSettingsWin ? { ...local.settings, ...remote.settings } : local.settings,
    startedAt: starts.length ? Math.min(...starts) : 0,
    lessons: mergeLessons(local.lessons, remote.lessons),
    cards: mergeCards(local.cards, remote.cards),
    ...Object.fromEntries(LISTS.map((k) => [k, mergeList(local[k], remote[k], gone)])),
    deleted,
  };
}

// ---------------- GitHub Gist API ----------------

export class SyncError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function gh(token, path, { method = 'GET', body, fetchFn = fetch } = {}) {
  let res;
  try {
    res = await fetchFn(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new SyncError('Could not reach GitHub. Are you online?', 0);
  }
  if (!res.ok) {
    const hint = res.status === 401 ? 'The GitHub token was rejected. Check it, or make a new one.'
      : res.status === 403 || res.status === 404 ? 'The token can\'t use gists. Give it the Gists (read and write) permission.'
        : `GitHub said ${res.status}.`;
    throw new SyncError(hint, res.status);
  }
  return res.status === 204 ? null : res.json();
}

/** Find this app's gist on the account, or make a new secret one. */
export async function findOrCreateGist(token, { fetchFn = fetch, initial } = {}) {
  for (let page = 1; page <= 10; page++) {
    const list = await gh(token, `/gists?per_page=100&page=${page}`, { fetchFn });
    const hit = (list || []).find((g) => g.files && g.files[SYNC_FILE]);
    if (hit) return { id: hit.id, created: false };
    if (!list || list.length < 100) break;
  }
  const g = await gh(token, '/gists', {
    method: 'POST', fetchFn,
    body: { description: DESCRIPTION, public: false, files: { [SYNC_FILE]: { content: JSON.stringify(initial || {}) } } },
  });
  return { id: g.id, created: true };
}

export async function readGist(token, id, { fetchFn = fetch } = {}) {
  const g = await gh(token, `/gists/${id}`, { fetchFn });
  const f = g?.files?.[SYNC_FILE];
  if (!f) return null;
  let text = f.content;
  if (f.truncated && f.raw_url) {
    const r = await fetchFn(f.raw_url);
    if (!r.ok) throw new SyncError('Could not download the sync file from GitHub.', r.status);
    text = await r.text();
  }
  try {
    const j = JSON.parse(text || '{}');
    return j.app === 'composure-sync' ? j : null;
  } catch { return null; }
}

export function writeGist(token, id, data, { fetchFn = fetch } = {}) {
  return gh(token, `/gists/${id}`, { method: 'PATCH', fetchFn, body: { files: { [SYNC_FILE]: { content: JSON.stringify(data) } } } });
}

export async function checkToken(token, { fetchFn = fetch } = {}) {
  const u = await gh(token, '/user', { fetchFn });
  return u?.login || '';
}

// ---------------- one sync round ----------------

const strip = (snap) => ({ ...snap, updated: 0 });

/** Copy the merged data into the app state and save what changed. Returns true if anything changed. */
export async function applyMerged(st, store, local, merged) {
  let changed = false;
  const keys = ['startedAt', 'lessons', 'cards', ...LISTS, 'deleted'];
  for (const k of keys) {
    if (JSON.stringify(merged[k]) !== JSON.stringify(local[k])) {
      st[k] = merged[k];
      await store.save(k);
      if (k !== 'deleted') changed = true;
    }
  }
  if (merged.settings !== local.settings) {
    Object.assign(st.settings, merged.settings);
    st.settings.settingsAt = merged.settingsAt;
    await store.saveSettings({ fromSync: true });
    changed = true;
  }
  return changed;
}

/** Pull, merge, save locally, push. Returns {changed, created} or null when sync is off. */
export async function runSync(st, store, { fetchFn = fetch, now = Date.now() } = {}) {
  const token = st.settings.syncToken;
  if (!token) return null;
  const first = !st.settings.syncAt;
  let id = st.settings.syncGistId;
  let remote = null;
  if (id) {
    try { remote = await readGist(token, id, { fetchFn }); }
    catch (err) { if (err.status !== 404) throw err; id = ''; }
  }
  if (!id) {
    const r = await findOrCreateGist(token, { fetchFn, initial: snapshot(st, now) });
    id = r.id;
    if (!r.created) remote = await readGist(token, id, { fetchFn });
  }
  const local = snapshot(st, now);
  const merged = merge(local, remote, { preferRemoteSettings: first });
  const changed = await applyMerged(st, store, local, merged);
  if (!remote || JSON.stringify(strip(merged)) !== JSON.stringify(strip(remote))) {
    await writeGist(token, id, { ...merged, updated: now }, { fetchFn });
  }
  st.settings.syncGistId = id;
  st.settings.syncAt = now;
  await store.saveSettings({ fromSync: true });
  return { changed, created: !remote };
}
