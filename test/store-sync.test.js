import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, exportData, parseBackup, DEFAULT_SETTINGS, SYNCED } from '../js/store.js';
import { snapshot, merge, runSync, SYNC_FILE } from '../js/sync.js';

const SECRETS = { apiKey: 'sk-or-v1-secret', syncToken: 'github_pat_secret', syncGistId: 'gist123', syncAt: 5 };

test('backups never contain the API key or GitHub token', () => {
  const st = emptyState({ ...SECRETS, name: 'Sam' });
  st.reps.push({ id: 'r1', at: 1, score: 9 });
  const json = exportData(st);
  for (const v of Object.values(SECRETS)) if (typeof v === 'string') assert.ok(!json.includes(v), `leaked ${v}`);
  const back = JSON.parse(json);
  assert.equal(back.app, 'composure');
  assert.equal(back.settings.name, 'Sam');
  assert.equal(back.reps.length, 1);
});

test('restoring a backup keeps this device\'s own key and token', () => {
  const src = emptyState({ name: 'Sam' });
  src.reps.push({ id: 'r1', at: 1 });
  src.lessons.why = 123;
  const device = emptyState({ apiKey: 'mine', syncToken: 'mytoken' });
  const next = parseBackup(exportData(src), device);
  assert.equal(next.settings.apiKey, 'mine');
  assert.equal(next.settings.syncToken, 'mytoken');
  assert.equal(next.settings.name, 'Sam');
  assert.equal(next.lessons.why, 123);
  assert.equal(next.reps.length, 1);
  assert.equal(next.settings.sessionMinutes, DEFAULT_SETTINGS.sessionMinutes, 'missing settings get defaults');
});

test('restoring rejects files that are not backups', () => {
  assert.throws(() => parseBackup('not json', emptyState()), /valid JSON/);
  assert.throws(() => parseBackup('{"app":"other","reps":[]}', emptyState()), /Not a backup/);
});

test('secrets are never in the synced settings', () => {
  for (const k of ['apiKey', 'syncToken', 'syncGistId', 'syncAt']) assert.ok(!SYNCED.includes(k), k);
  const snap = JSON.stringify(snapshot(emptyState(SECRETS)));
  for (const v of ['sk-or-v1-secret', 'github_pat_secret']) assert.ok(!snap.includes(v));
});

test('merge: union by id, newer edit wins, deletions stick, earliest start wins', () => {
  const a = emptyState({ settingsAt: 10, weeklyGoal: 4 });
  const b = emptyState({ settingsAt: 20, weeklyGoal: 6 });
  a.startedAt = 1000; b.startedAt = 500;
  a.reps = [{ id: 'x', at: 1 }, { id: 'y', at: 2, note: 'old', updatedAt: 2 }];
  b.reps = [{ id: 'y', at: 2, note: 'new', updatedAt: 9 }, { id: 'z', at: 3 }];
  a.journal = [{ id: 'gone', at: 1 }];
  b.deleted = ['gone'];
  a.lessons = { why: 50 }; b.lessons = { why: 40, breath: 60 };
  a.cards = { c1: { id: 'c1', last: 5, rung: 2 } }; b.cards = { c1: { id: 'c1', last: 3, rung: 1 }, c2: { id: 'c2', last: 1 } };
  const m = merge(snapshot(a, 1), snapshot(b, 2));
  assert.deepEqual(m.reps.map((r) => r.id), ['x', 'y', 'z']);
  assert.equal(m.reps[1].note, 'new');
  assert.equal(m.journal.length, 0);
  assert.equal(m.startedAt, 500);
  assert.deepEqual(m.lessons, { why: 40, breath: 60 });
  assert.equal(m.cards.c1.rung, 2, 'the more recently reviewed card wins');
  assert.ok(m.cards.c2);
  assert.equal(m.settings.weeklyGoal, 6, 'newer settings win');
  assert.equal(merge(snapshot(b, 2), snapshot(a, 1)).settings.weeklyGoal, 6, 'either direction');
  assert.equal(merge(snapshot(a, 1), null).reps.length, 2);
});

// A fake GitHub that keeps one gist in memory.
function fakeGitHub() {
  const gists = new Map();
  let n = 0;
  const calls = [];
  const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
  const fetchFn = async (url, opts = {}) => {
    const { pathname, search } = new URL(url);
    const method = opts.method || 'GET';
    calls.push(`${method} ${pathname}`);
    if (!opts.headers?.Authorization?.startsWith('Bearer ')) return res(401, {});
    const body = opts.body ? JSON.parse(opts.body) : null;
    if (pathname === '/gists' && method === 'GET') return res(200, [...gists.entries()].map(([id, g]) => ({ id, description: g.description, files: Object.fromEntries(Object.keys(g.files).map((f) => [f, { filename: f }])) })));
    if (pathname === '/gists' && method === 'POST') {
      const id = `g${++n}`;
      gists.set(id, { description: body.description, files: Object.fromEntries(Object.entries(body.files).map(([f, v]) => [f, v.content])) });
      return res(201, { id });
    }
    const m = pathname.match(/^\/gists\/(\w+)$/);
    if (m) {
      const g = gists.get(m[1]);
      if (!g) return res(404, {});
      if (method === 'GET') return res(200, { id: m[1], files: Object.fromEntries(Object.entries(g.files).map(([f, c]) => [f, { filename: f, content: c, truncated: false }])) });
      if (method === 'PATCH') { for (const [f, v] of Object.entries(body.files)) g.files[f] = v.content; return res(200, { id: m[1] }); }
    }
    void search;
    return res(404, {});
  };
  return { fetchFn, gists, calls };
}

const fakeStore = () => ({ saved: [], save(k) { this.saved.push(k); }, saveSettings() { this.saved.push('settings'); } });

test('sync round trip: phone creates the gist, tablet joins and merges, phone picks up the tablet\'s rep', async () => {
  const gh = fakeGitHub();
  const phone = emptyState({ syncToken: 'tok', weeklyGoal: 6, settingsAt: 100 });
  phone.reps = [{ id: 'p1', at: 1 }];
  phone.sessions = [{ id: 's1', at: 1, day: '2026-12-01' }];
  const r1 = await runSync(phone, fakeStore(), { fetchFn: gh.fetchFn, now: 1000 });
  assert.equal(r1.created, true);
  assert.equal(gh.gists.size, 1);
  assert.ok(phone.settings.syncGistId);
  const stored = [...gh.gists.values()][0].files[SYNC_FILE];
  assert.ok(!stored.includes('tok'), 'token not uploaded');

  const tablet = emptyState({ syncToken: 'tok' });
  tablet.reps = [{ id: 't1', at: 2 }];
  const r2 = await runSync(tablet, fakeStore(), { fetchFn: gh.fetchFn, now: 2000 });
  assert.equal(r2.changed, true);
  assert.equal(tablet.settings.syncGistId, phone.settings.syncGistId, 'found the same gist');
  assert.deepEqual(tablet.reps.map((r) => r.id).sort(), ['p1', 't1']);
  assert.equal(tablet.settings.weeklyGoal, 6, 'a new device takes the synced settings');
  assert.equal(tablet.settings.syncToken, 'tok', 'its own token is kept');

  const r3 = await runSync(phone, fakeStore(), { fetchFn: gh.fetchFn, now: 3000 });
  assert.equal(r3.changed, true);
  assert.deepEqual(phone.reps.map((r) => r.id).sort(), ['p1', 't1']);
  const r4 = await runSync(phone, fakeStore(), { fetchFn: gh.fetchFn, now: 4000 });
  assert.equal(r4.changed, false, 'nothing new the second time');
});

test('sync is off without a token, and a bad token gives a clear error', async () => {
  assert.equal(await runSync(emptyState(), fakeStore()), null);
  const fetchFn = async () => ({ ok: false, status: 401, json: async () => ({}) });
  await assert.rejects(runSync(emptyState({ syncToken: 'bad', syncGistId: 'g1' }), fakeStore(), { fetchFn }), /token was rejected/);
});
