// Reminders: an empty Web Push from a GitHub Actions cron (scripts/push.mjs) wakes the service worker,
// which shows a short "pocket" item this app left in IndexedDB: a question to answer out loud in one
// sentence, or a breathing nudge. Nothing about you leaves the phone: the push carries no content.

export const VAPID_PUBLIC = 'BJTsmU5gXTy0KmOpzY5MnltLZltN4oHOel7gqOcBWyFMIdFY9s0bFXJwR3WSPYjr80W6eTsh0uGzGHwrg_baF4w';

const DB = 'composure-pocket';

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    fn(t.objectStore('kv'));
    t.oncomplete = () => { db.close(); resolve(); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

/** Leave the next pocket items, and whether today's session is done, where the service worker can find them. */
export async function syncPocket(items, doneDay) {
  if (typeof indexedDB === 'undefined') return;
  await tx('readwrite', (s) => { s.put(items, 'list'); s.put(doneDay || '', 'doneDay'); });
}

export const pushSupported = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(b64url) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function subscribe() {
  if (!pushSupported()) throw new Error('This browser does not support notifications. Use Chrome.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them in Chrome: ⋮ → Settings → Site settings → Notifications.');
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription())
    || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });
}

export async function unsubscribe() {
  const sub = await currentSubscription();
  if (sub) await sub.unsubscribe();
}

/** Show a reminder right now, through the same service-worker code the real pushes use. */
export async function testReminder() {
  const reg = await navigator.serviceWorker.ready;
  reg.active?.postMessage({ type: 'reminder-test' });
}
