// Draws the app icons (PNG) with no dependencies: a soft ring with a centre dot ("breathe, then speak").
// Run: npm run icons   → icons/icon-192.png, icon-512.png, icon-maskable-512.png, badge-96.png, icon.svg

import zlib from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const BG = [30, 58, 95];      // #1e3a5f
const FG = [255, 255, 255];

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const clamp = (x) => Math.max(0, Math.min(1, x));

/**
 * Coverage of each shape at a point (in a 100×100 design space), anti-aliased over `px` units.
 * opts.full: background fills the whole square (maskable); opts.scale shrinks the mark into the safe zone.
 */
function draw(size, { full = false, scale = 1, badge = false } = {}) {
  const out = Buffer.alloc(size * size * 4);
  const px = 100 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) * px - 50) / scale + 50;
      const v = ((y + 0.5) * px - 50) / scale + 50;
      const ux = (x + 0.5) * px, vy = (y + 0.5) * px;
      // rounded-square background
      let bg = 1;
      if (!full) {
        const r = 22, qx = Math.abs(ux - 50) - (50 - r), qy = Math.abs(vy - 50) - (50 - r);
        const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
        bg = clamp(0.5 - d / px);
      }
      const dist = Math.hypot(u - 50, v - 50);
      const ring = clamp(0.5 - (Math.abs(dist - 31) - 4.2) / (px / scale));
      const dot = clamp(0.5 - (dist - 9.5) / (px / scale));
      const fg = Math.max(ring, dot);
      const i = (y * size + x) * 4;
      if (badge) { // monochrome notification badge: white mark on transparent
        out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; out[i + 3] = Math.round(fg * 255);
        continue;
      }
      for (let k = 0; k < 3; k++) out[i + k] = Math.round(BG[k] * (1 - fg) + FG[k] * fg);
      out[i + 3] = Math.round(bg * 255);
    }
  }
  return out;
}

mkdirSync('icons', { recursive: true });
writeFileSync('icons/icon-192.png', png(192, draw(192)));
writeFileSync('icons/icon-512.png', png(512, draw(512)));
writeFileSync('icons/icon-maskable-512.png', png(512, draw(512, { full: true, scale: 0.72 })));
writeFileSync('icons/badge-96.png', png(96, draw(96, { badge: true })));
writeFileSync('icons/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#1e3a5f"/><circle cx="50" cy="50" r="31" fill="none" stroke="#fff" stroke-width="8.4"/><circle cx="50" cy="50" r="9.5" fill="#fff"/></svg>\n`);
console.log('icons written');
