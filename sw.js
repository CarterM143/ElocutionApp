// Service worker: network-first (so updates show up straight away), cache fallback for offline.
// Also shows reminder notifications when an empty push arrives (sent by .github/workflows/reminder.yml).
const CACHE = 'composure-v1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/store.js', 'js/util.js', 'js/plan.js', 'js/metrics.js', 'js/audio.js', 'js/breathe.js',
  'js/content.js', 'js/prompts.js', 'js/session.js', 'js/drills.js', 'js/toolkit.js', 'js/progress.js',
  'js/journal.js', 'js/settings.js', 'js/sync.js', 'js/notify.js', 'js/openrouter.js', 'js/coach.js', 'js/ui.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/badge-96.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});

// ---------------- reminders ----------------
// The app leaves a few short "pocket" items in the 'composure-pocket' database (see js/notify.js):
// a quick question to answer out loud in one sentence, or a breathing nudge. The push itself is empty.

const TITLE = 'Composure';
const ICON = 'icons/icon-192.png';
const BADGE = 'icons/badge-96.png';

function pdb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('composure-pocket', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function kv(mode, fn) {
  const db = await pdb();
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    let out;
    fn(t.objectStore('kv'), (v) => { out = v; });
    t.oncomplete = () => { db.close(); resolve(out); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

/** Next pocket item (rotating), plus whether today's session is already done. */
function nextItem() {
  return kv('readwrite', (s, set) => {
    const list = s.get('list');
    const n = s.get('next');
    const done = s.get('doneDay');
    n.onsuccess = () => {
      const items = list.result || [];
      const i = n.result || 0;
      s.put(i + 1, 'next');
      set({ item: items.length ? items[i % items.length] : null, doneDay: done.result || '' });
    };
  });
}

function dayKey(d = new Date()) {
  const x = new Date(d.getTime() - 4 * 3600000);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

async function showReminder() {
  const { item, doneDay } = await nextItem();
  const sessionDone = doneDay === dayKey();
  let body;
  if (item?.kind === 'rep') body = `Quick rep: answer out loud in one sentence.\n${item.text}`;
  else if (item?.kind === 'breath') body = item.text;
  else body = 'Twenty minutes for today?';
  if (!sessionDone && item) body += '\n\nToday\'s session is still waiting.';
  return self.registration.showNotification(TITLE, {
    body, tag: 'reminder', renotify: true, icon: ICON, badge: BADGE,
    actions: [{ action: 'open', title: sessionDone ? 'Open' : 'Start session' }],
    data: { url: sessionDone ? './#/home' : './#/session' },
  });
}

async function openApp(url) {
  const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (wins.length) {
    await wins[0].focus();
    return wins[0].navigate ? wins[0].navigate(url).catch(() => {}) : undefined;
  }
  return self.clients.openWindow(url);
}

self.addEventListener('push', (e) => {
  e.waitUntil(showReminder());
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'reminder-test') e.waitUntil(showReminder());
});

self.addEventListener('notificationclick', (e) => {
  const url = e.notification.data?.url || './#/home';
  e.notification.close();
  e.waitUntil(openApp(url));
});
