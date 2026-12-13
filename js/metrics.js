// Speech metrics, all pure (no DOM), so they are tested with `node --test`.
//
// Two sources:
//  1. Loudness frames from the microphone (computed on the phone, no key needed):
//     time to first word, pauses, long pauses, speaking time.
//  2. A transcript (optional: OpenRouter Whisper or the phone's recogniser):
//     words, words per minute, fillers, hedges.
// Thresholds: silent pauses count from 250 ms (De Jong & Bosker 2013); a long pause is 1 s or more;
// a "blank" is 2 s or more (recovered if you were speaking again within 5 s).

export const FRAME_MS = 50;          // one loudness reading every 50 ms
export const PAUSE_MS = 250;
export const LONG_PAUSE_MS = 1000;
export const BLANK_MS = 2000;
export const RECOVER_MS = 5000;

/**
 * Decide which frames are speech. `rms` is an array of loudness values (0–1), one per FRAME_MS.
 * The noise floor is estimated from the quietest fifth of frames, so it adapts to the room.
 * Short blips (< 100 ms) are ignored and gaps under PAUSE_MS are bridged.
 */
export function voiced(rms, { frameMs = FRAME_MS, minLevel = 0.006, ratio = 3 } = {}) {
  if (!rms.length) return [];
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.2)] || 0;
  const thr = Math.max(minLevel, floor * ratio);
  let v = rms.map((x) => x > thr);
  // drop isolated blips shorter than 100 ms (clicks, taps)
  const minRun = Math.max(1, Math.round(100 / frameMs));
  v = fillRuns(v, true, minRun, false);
  // bridge gaps shorter than a pause (stop consonants, breaths between words)
  const minGap = Math.max(1, Math.round(PAUSE_MS / frameMs));
  v = fillRuns(v, false, minGap, true, true);
  return v;
}

/** Replace runs of `value` shorter than `min` frames with `to`. interiorOnly: leave leading/trailing runs. */
function fillRuns(arr, value, min, to, interiorOnly = false) {
  const out = arr.slice();
  let i = 0;
  while (i < out.length) {
    if (out[i] !== value) { i++; continue; }
    let j = i;
    while (j < out.length && out[j] === value) j++;
    const interior = i > 0 && j < out.length;
    if (j - i < min && (!interiorOnly || interior)) for (let k = i; k < j; k++) out[k] = to;
    i = j;
  }
  return out;
}

/**
 * Timing from loudness frames.
 * Returns {latencyMs, speakingMs, totalMs, pauses, longPauses, blanks, unrecovered, longestPauseMs, runs, meanRunMs}
 * latencyMs: from start of recording (or `cueAtMs`) to the first speech. null if no speech.
 */
export function timing(rms, { frameMs = FRAME_MS, cueAtMs = 0 } = {}) {
  const v = voiced(rms, { frameMs });
  const first = v.indexOf(true);
  const totalMs = rms.length * frameMs;
  if (first < 0) {
    return { latencyMs: null, speakingMs: 0, totalMs, pauses: 0, longPauses: 0, blanks: 0, unrecovered: 0, longestPauseMs: 0, runs: 0, meanRunMs: 0 };
  }
  const last = v.lastIndexOf(true);
  let pauses = 0, longPauses = 0, blanks = 0, unrecovered = 0, longest = 0, runs = 0, speakingFrames = 0;
  let i = first;
  while (i <= last) {
    let j = i;
    while (j <= last && v[j] === v[i]) j++;
    const ms = (j - i) * frameMs;
    if (v[i]) { runs++; speakingFrames += j - i; }
    else {
      pauses++;
      if (ms >= LONG_PAUSE_MS) longPauses++;
      if (ms >= BLANK_MS) { blanks++; if (ms > RECOVER_MS) unrecovered++; }
      longest = Math.max(longest, ms);
    }
    i = j;
  }
  return {
    latencyMs: Math.max(0, first * frameMs - cueAtMs),
    speakingMs: speakingFrames * frameMs,
    totalMs,
    pauses, longPauses, blanks, unrecovered, longestPauseMs: longest,
    runs, meanRunMs: runs ? Math.round((speakingFrames * frameMs) / runs) : 0,
  };
}

// ---------------- transcript ----------------

// Fillers: sounds and stock phrases that fill time without adding meaning.
// "like" only counts when it isn't a verb or comparison ("I like", "looks like", "like this").
const FILLER_SOUNDS = /\b(u+m+|u+h+m*|e+r+m*|a+h+|h+m+|mm+)\b/g;
const FILLER_PHRASES = [
  /\byou know\b/g, /\bi mean\b/g, /\bkind of\b/g, /\bsort of\b/g, /\bbasically\b/g, /\bliterally\b/g,
  /\bactually\b/g, /\bto be honest\b/g,
];
const LIKE_FILLER = /(^|[,.;]\s*|\b(?:was|is|it's|and|but|so|just|um|uh)\s+)like\b(?!\s+(?:this|that|a|an|the|to|it|him|her|them|you|me|us)\b)/g;
const HEDGES = [
  /\bi think\b/g, /\bi guess\b/g, /\bmaybe\b/g, /\bperhaps\b/g, /\bprobably\b/g, /\bi suppose\b/g,
  /\bkind of\b/g, /\bsort of\b/g, /\bi'm not sure\b/g, /\bjust\b/g, /\bpossibly\b/g, /\bi feel like\b/g,
];

const norm = (t) => String(t || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const countAll = (text, res) => res.reduce((n, re) => n + (text.match(re) || []).length, 0);

export function wordCount(text) {
  const t = norm(text);
  return t ? (t.match(/[a-z0-9']+/g) || []).length : 0;
}

/**
 * Words, fillers and hedges in a transcript.
 * Note: speech recognisers often tidy fillers away, so treat the count as a lower bound.
 */
export function analyseTranscript(text) {
  const t = norm(text);
  const words = wordCount(t);
  const sounds = (t.match(FILLER_SOUNDS) || []).length;
  const phrases = countAll(t, FILLER_PHRASES);
  const likes = (t.match(LIKE_FILLER) || []).length;
  const fillers = sounds + phrases + likes;
  const hedges = countAll(t, HEDGES);
  // repeated words straight after each other ("I I think", "the the") = restarts
  const restarts = (t.match(/\b([a-z']+)\s+\1\b/g) || []).filter((m) => !/^(that that|had had|very very)$/.test(m)).length;
  return {
    words, fillers, hedges, restarts,
    fillersPer100: words ? round1((fillers / words) * 100) : 0,
    hedgesPer100: words ? round1((hedges / words) * 100) : 0,
  };
}

/** Words per minute over speaking time (articulation-ish rate) and over the whole answer. */
export function rates(words, { speakingMs, totalMs }) {
  return {
    wpmSpeaking: speakingMs > 2000 ? Math.round(words / (speakingMs / 60000)) : null,
    wpmOverall: totalMs > 2000 ? Math.round(words / (totalMs / 60000)) : null,
  };
}

// ---------------- self-rating ----------------

/**
 * The six-line self-rubric, each 0–2 (written in the app's own words).
 * A rep "succeeds" at 8/12 or more. Composure is rated by you, never by the AI.
 */
export const RUBRIC = [
  { id: 'point', label: 'Point first', hint: 'Your answer was in the first sentence.' },
  { id: 'structure', label: 'Clear shape', hint: 'A listener could follow it (e.g. "First… The reason… For example…").' },
  { id: 'relevance', label: 'Answered it', hint: 'You answered the question actually asked.' },
  { id: 'example', label: 'Concrete', hint: 'At least one real example, number or story.' },
  { id: 'ending', label: 'Clean close', hint: 'You landed a last line and stopped. No "so yeah…".' },
  { id: 'composure', label: 'Composure', hint: 'You stayed steady, or recovered calmly from a stumble.' },
];

export const RUBRIC_LEVELS = ['Not yet', 'Partly', 'Yes'];
export const RUBRIC_MAX = RUBRIC.length * 2;
export const SUCCESS = 8;

/** Total of the rubric (0–12), or null if not every line is rated. */
export function rubricScore(ratings) {
  const vals = RUBRIC.map((r) => ratings?.[r.id]);
  if (vals.some((x) => !(x >= 0 && x <= 2))) return null;
  return vals.reduce((a, b) => a + b, 0);
}

// ---------------- trends ----------------

export function median(xs) {
  const v = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Rolling median over the last `n` values at each point (smooths day-to-day noise). */
export function rollingMedian(xs, n = 7) {
  return xs.map((_, i) => median(xs.slice(Math.max(0, i - n + 1), i + 1)));
}

/** Compare the recent median with your own baseline (the first `n` values). */
export function vsBaseline(xs, n = 5) {
  const v = xs.filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (v.length < n + 3) return null;
  const base = median(v.slice(0, n));
  const now = median(v.slice(-n));
  return { base, now, change: now - base };
}

const round1 = (x) => Math.round(x * 10) / 10;
