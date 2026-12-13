// Breathing patterns. The timeline logic is pure (tested); the renderer draws an expanding circle,
// with optional buzz and soft tones on each change so it works with eyes closed.
//
// Evidence (see docs/RESEARCH.md):
//  - Cyclic sighing (Balban et al. 2023): double inhale through the nose, long slow exhale through the
//    mouth, 5 min/day. Only arm that beat mindfulness on positive mood and lowered resting breathing rate.
//  - Slow "resonance" breathing ~6 breaths/min (here 4 s in, 6 s out): raises heart-rate variability;
//    HRV-biofeedback meta-analysis g≈0.8 for stress/anxiety (Goessl 2017).
//  - Box breathing 4-4-4-4: widely used by police/military; no evidence it beats a long exhale.

import { esc, buzz } from './util.js';

export const PATTERNS = {
  sigh: {
    id: 'sigh', name: 'Cyclic sighing',
    how: 'Breathe in through your nose, then sip in a little more to fill right up. Let it all out slowly through your mouth.',
    steps: [['in', 2.5, 'Breathe in (nose)'], ['top', 1, 'Sip in a little more'], ['out', 6.5, 'Long, slow out (mouth)']],
  },
  resonance: {
    id: 'resonance', name: 'Slow breathing (6 a minute)',
    how: 'Smooth and quiet, into the belly. In for 4, out for 6. No strain.',
    steps: [['in', 4, 'In'], ['out', 6, 'Out, slowly']],
  },
  box: {
    id: 'box', name: 'Box breathing',
    how: 'In for 4, hold for 4, out for 4, hold for 4.',
    steps: [['in', 4, 'In'], ['hold', 4, 'Hold'], ['out', 4, 'Out'], ['hold', 4, 'Hold']],
  },
  reset: {
    id: 'reset', name: 'Quick reset',
    how: 'Two sighs to dump the tension, then a few slow breaths with a long out-breath.',
    // two cyclic sighs then slow breathing
    steps: [['in', 2.5, 'In (nose)'], ['top', 1, 'Sip in more'], ['out', 6.5, 'Long sigh out'],
      ['in', 2.5, 'In (nose)'], ['top', 1, 'Sip in more'], ['out', 6.5, 'Long sigh out'],
      ['in', 4, 'In'], ['out', 6, 'Out, slowly'], ['in', 4, 'In'], ['out', 6, 'Out, slowly']],
    once: true,
  },
};

export const cycleLength = (p) => p.steps.reduce((a, s) => a + s[1], 0);

/**
 * Where we are at time t (seconds). Returns {kind, label, stepIndex, cycle, progress (0–1 within step),
 * size (0–1 circle size), done}.
 */
export function phaseAt(p, t) {
  const len = cycleLength(p);
  if (p.once && t >= len) return { kind: 'done', label: 'Done', stepIndex: p.steps.length - 1, cycle: 0, progress: 1, size: 0, done: true };
  const cycle = Math.floor(t / len);
  let r = t - cycle * len;
  let size = 0;
  for (let i = 0; i < p.steps.length; i++) {
    const [kind, dur, label] = p.steps[i];
    if (r < dur) {
      const progress = r / dur;
      const start = size;
      const end = kind === 'in' ? 0.85 : kind === 'top' ? 1 : kind === 'out' ? 0 : start;
      return { kind, label, stepIndex: i, cycle, progress, size: start + (end - start) * ease(progress), done: false };
    }
    r -= dur;
    size = kind === 'in' ? 0.85 : kind === 'top' ? 1 : kind === 'out' ? 0 : size;
  }
  return { kind: 'out', label: '', stepIndex: 0, cycle, progress: 1, size: 0, done: false };
}

const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;

/** Breaths per minute for a pattern (counting each in-breath, sip-ins excluded). */
export function breathsPerMinute(p) {
  const ins = p.steps.filter((s) => s[0] === 'in').length;
  return Math.round((ins / cycleLength(p)) * 60 * 10) / 10;
}

/** Which pattern to use for a session: alternate sighing and slow breathing, sighing first. */
export function patternForDay(setting, sessionCount) {
  if (setting && setting !== 'auto' && PATTERNS[setting]) return PATTERNS[setting];
  return sessionCount % 3 === 2 ? PATTERNS.resonance : PATTERNS.sigh;
}

// ---------------- UI ----------------

let audioCtx = null;
function tone(freq, ms = 220, vol = 0.05) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx ||= new AC();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, audioCtx.currentTime);
    g.gain.linearRampToValueAtTime(vol, audioCtx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + ms / 1000 + 0.05);
  } catch { /* no audio */ }
}
export const chime = (freq = 660) => tone(freq, 400, 0.06);

/**
 * Render a breathing exercise into `el`. Returns a cleanup function.
 * opts: {pattern, seconds, settings, onDone(secondsDone), showSkip}
 */
export function renderBreathing(el, { pattern, seconds = 240, settings = {}, onDone, title = '', intro = '' }) {
  const total = pattern.once ? cycleLength(pattern) : seconds;
  el.innerHTML = `
    <div class="breathe">
      ${title ? `<h2>${esc(title)}</h2>` : ''}
      <p class="muted">${esc(intro || pattern.how)}</p>
      <div class="breath-stage" aria-hidden="true"><div class="breath-ring"></div><div class="breath-ball"></div></div>
      <p class="breath-label" aria-live="polite">Get comfortable</p>
      <div class="progress thin"><div style="width:0%"></div></div>
      <p class="muted small center breath-left"></p>
      <div class="row center-row">
        <button class="btn" data-act="pause">Pause</button>
        <button class="btn ghost" data-act="finish">${pattern.once ? 'Skip' : 'Finish early'}</button>
      </div>
    </div>`;
  const ball = el.querySelector('.breath-ball');
  const label = el.querySelector('.breath-label');
  const bar = el.querySelector('.progress > div');
  const left = el.querySelector('.breath-left');
  let t = 0, last = performance.now(), paused = false, lastStep = -1, raf = 0, ended = false;
  const lead = 2; // seconds to settle before the first breath

  const finish = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    onDone?.(Math.max(0, Math.round(t - lead)));
  };

  const frame = (now) => {
    const dt = (now - last) / 1000;
    last = now;
    if (!paused) t += dt;
    const bt = t - lead;
    if (bt >= 0) {
      const ph = phaseAt(pattern, bt);
      if (ph.done || bt >= total) { label.textContent = 'Done'; finish(); return; }
      ball.style.transform = `scale(${0.35 + ph.size * 0.65})`;
      const key = ph.cycle * 100 + ph.stepIndex;
      if (key !== lastStep) {
        lastStep = key;
        label.textContent = ph.label;
        if (settings.vibrate !== false) buzz(ph.kind === 'in' ? 60 : ph.kind === 'out' ? [30, 60, 30] : 20);
        if (settings.sound !== false) tone(ph.kind === 'in' ? 392 : ph.kind === 'top' ? 494 : ph.kind === 'out' ? 294 : 330);
      }
      bar.style.width = `${Math.min(100, (bt / total) * 100)}%`;
      const rem = Math.max(0, Math.ceil(total - bt));
      left.textContent = rem >= 60 ? `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')} left` : `${rem}s left`;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  el.querySelector('[data-act="pause"]').onclick = (e) => {
    paused = !paused;
    e.target.textContent = paused ? 'Resume' : 'Pause';
  };
  el.querySelector('[data-act="finish"]').onclick = finish;
  return () => { ended = true; cancelAnimationFrame(raf); };
}
