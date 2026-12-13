// Small DOM helpers shared by the screens.

import { esc } from './util.js';

export function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/** 0–10 scale. Calls onPick(n). */
export function scale(el, { value = null, low = 'Calm', high = 'Overwhelmed', onPick }) {
  el.innerHTML = `<div class="scale" role="group">${Array.from({ length: 11 }, (_, i) =>
    `<button type="button" data-v="${i}" class="${value === i ? 'on' : ''}" aria-pressed="${value === i}">${i}</button>`).join('')}</div>
    <div class="scale-ends"><span>${esc(low)}</span><span>${esc(high)}</span></div>`;
  el.querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      el.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      onPick(Number(b.dataset.v));
    };
  });
}

/** 0–100% in steps of 20. */
export function percent(el, { value = null, onPick }) {
  el.innerHTML = `<div class="pct" role="group">${[0, 20, 40, 60, 80, 100].map((v) =>
    `<button type="button" data-v="${v}" class="${value === v ? 'on' : ''}">${v}%</button>`).join('')}</div>`;
  el.querySelectorAll('button').forEach((b) => {
    b.onclick = () => { el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onPick(Number(b.dataset.v)); };
  });
}

/** A row of options; onPick(value). options: [[value, label]] */
export function choice(el, options, { value = null, onPick, cls = 'seg3' } = {}) {
  el.innerHTML = `<div class="${cls}" role="group">${options.map(([v, l]) =>
    `<button type="button" data-v="${esc(v)}" class="${value === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
  el.querySelectorAll('button').forEach((b) => {
    b.onclick = () => { el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onPick(b.dataset.v); };
  });
}

// ---------------- speech synthesis (questions read aloud) ----------------

let voice = null;
function pickVoice() {
  if (typeof speechSynthesis === 'undefined') return null;
  const vs = speechSynthesis.getVoices();
  return vs.find((v) => v.lang === 'en-GB' && /google|natural/i.test(v.name)) || vs.find((v) => v.lang === 'en-GB') || vs.find((v) => v.lang?.startsWith('en')) || null;
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); };

export const canSpeak = () => typeof speechSynthesis !== 'undefined';

/** Read text aloud; resolves when finished (or after a timeout). */
export function say(text, { rate = 1, pitch = 1 } = {}) {
  if (!canSpeak()) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      voice ||= pickVoice();
      if (voice) u.voice = voice;
      u.lang = voice?.lang || 'en-GB';
      u.rate = rate;
      u.pitch = pitch;
      const done = () => { clearTimeout(t); resolve(); };
      const t = setTimeout(done, 1500 + text.length * 90);
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
    } catch { resolve(); }
  });
}

export function stopSpeaking() {
  try { if (canSpeak()) speechSynthesis.cancel(); } catch { /* ignore */ }
}

// ---------------- charts ----------------

/**
 * A simple line chart: faint raw points, a bold smoothed line, an optional dashed baseline.
 * points: [{x: index, y}] ; smooth: [y] same length ; opts: {base, yLabel, invert}
 */
export function lineChart(values, smooth, { base = null, fmt = (v) => String(Math.round(v)), height = 150 } = {}) {
  const pts = values.map((y, i) => ({ i, y })).filter((p) => p.y != null && Number.isFinite(p.y));
  if (pts.length < 2) return '<p class="muted small">Not enough data yet.</p>';
  const W = 320, H = height, L = 34, R = 8, T = 10, B = 18;
  const ys = [...pts.map((p) => p.y), ...smooth.filter((v) => v != null), ...(base != null ? [base] : [])];
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.1;
  lo -= pad; hi += pad;
  const n = values.length;
  const x = (i) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = smooth.map((v, i) => (v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`)).filter(Boolean).join(' ');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">
    <line class="axis" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/>
    <text class="tick" x="${L - 4}" y="${y(hi - pad) + 4}" text-anchor="end">${esc(fmt(hi - pad))}</text>
    <text class="tick" x="${L - 4}" y="${y(lo + pad) + 4}" text-anchor="end">${esc(fmt(lo + pad))}</text>
    ${base != null ? `<line class="base" x1="${L}" x2="${W - R}" y1="${y(base)}" y2="${y(base)}"/>` : ''}
    ${pts.map((p) => `<circle class="dot" cx="${x(p.i).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="3"/>`).join('')}
    <polyline class="line" points="${line}"/>
    <text class="tick" x="${L}" y="${H - 4}">first</text><text class="tick" x="${W - R}" y="${H - 4}" text-anchor="end">latest</text>
  </svg></div>`;
}

/** Simple vertical bars. items: [{label, value, alt}] */
export function barChart(items, { max = null, height = 120, fmt = (v) => String(v) } = {}) {
  if (!items.length) return '<p class="muted small">Not enough data yet.</p>';
  const W = 320, H = height, B = 18, T = 14;
  const m = max ?? Math.max(1, ...items.map((d) => d.value || 0));
  const bw = (W / items.length) * 0.66;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">
    <line class="axis" x1="0" y1="${H - B}" x2="${W}" y2="${H - B}"/>
    ${items.map((d, i) => {
      const cx = (W / items.length) * (i + 0.5);
      const h = ((d.value || 0) / m) * (H - B - T);
      return `<rect class="bar${d.alt ? ' alt' : ''}" x="${(cx - bw / 2).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>
        ${d.value ? `<text class="tick" x="${cx}" y="${(H - B - h - 3).toFixed(1)}" text-anchor="middle">${esc(fmt(d.value))}</text>` : ''}
        <text class="tick" x="${cx}" y="${H - 4}" text-anchor="middle">${esc(d.label)}</text>`;
    }).join('')}
  </svg></div>`;
}

/** Fill {name} placeholders with the user's name (or a neutral fallback). */
/** Fill in your name for distanced self-talk. With no name set, "{name}, you know this" becomes "You know this". */
export function personal(text, name) {
  const n = name?.trim();
  if (n) return String(text).replaceAll('{name}', n);
  return String(text).replace(/\{name\}, (\w)/g, (_, c) => c.toUpperCase()).replaceAll('{name}', 'you');
}
