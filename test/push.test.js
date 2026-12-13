import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { parseSubscriptions, vapidJwt, VAPID_PUBLIC } from '../scripts/push.mjs';
import { VAPID_PUBLIC as APP_PUBLIC } from '../js/notify.js';

const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/abc${n}`, expirationTime: null, keys: { p256dh: 'x', auth: 'y' } });

test('the app and the push script use the same public key', () => {
  assert.equal(APP_PUBLIC, VAPID_PUBLIC);
  assert.equal(Buffer.from(VAPID_PUBLIC, 'base64url').length, 65);
});

test('parseSubscriptions: one code, a JSON list, codes one per line, or bare URLs', () => {
  assert.deepEqual(parseSubscriptions(''), []);
  assert.deepEqual(parseSubscriptions(JSON.stringify(sub(1))), [sub(1).endpoint]);
  assert.deepEqual(parseSubscriptions(JSON.stringify([sub(1), sub(2)])), [sub(1).endpoint, sub(2).endpoint]);
  assert.deepEqual(parseSubscriptions(`${JSON.stringify(sub(1))}\n${JSON.stringify(sub(2))}`), [sub(1).endpoint, sub(2).endpoint]);
  assert.deepEqual(parseSubscriptions(`${sub(3).endpoint}\n${sub(3).endpoint}`), [sub(3).endpoint]);
  assert.deepEqual(parseSubscriptions('{"endpoint":"http://insecure"}'), []);
});

test('vapidJwt: ES256-signed for the push service origin, valid 12 hours', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const d = privateKey.export({ format: 'jwk' }).d;
  const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-65).toString('base64url');
  const jwt = vapidJwt('https://fcm.googleapis.com/fcm/send/abc', d, 1000, pub);
  const [h, p, s] = jwt.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url')), { typ: 'JWT', alg: 'ES256' });
  const payload = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(payload.aud, 'https://fcm.googleapis.com');
  assert.equal(payload.exp, 1000 + 12 * 3600);
  assert.match(payload.sub, /^(mailto:|https:)/);
  const ok = crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  assert.ok(ok, 'signature verifies');
});
