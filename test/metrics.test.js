import test from 'node:test';
import assert from 'node:assert/strict';
import { voiced, timing, analyseTranscript, wordCount, rates, rubricScore, RUBRIC, RUBRIC_MAX, SUCCESS, median, rollingMedian, FRAME_MS } from '../js/metrics.js';

// Build an RMS trace: [[level, ms], ...] at 50 ms frames
const trace = (...parts) => parts.flatMap(([lvl, ms]) => Array(Math.round(ms / FRAME_MS)).fill(lvl));
const QUIET = 0.002;
const LOUD = 0.08;

test('voiced: speech above the floor counts, short blips are dropped, short gaps are bridged', () => {
  const v = voiced(trace([QUIET, 1000], [LOUD, 50], [QUIET, 1000], [LOUD, 500], [QUIET, 150], [LOUD, 500], [QUIET, 1000]));
  const on = v.map((x) => (x ? 1 : 0)).join('');
  assert.equal(v.slice(0, 20).some(Boolean), false, 'silence is not voiced');
  assert.equal(v[20], false, 'a 50 ms blip is dropped');
  // the 150 ms gap between the two 500 ms runs is bridged into one run
  assert.match(on, /^0+1{23}0+$/);
});

test('timing: latency, pauses, blanks and recovery', () => {
  // 1.5 s before speaking; speak 2 s; pause 0.5 s; speak 1 s; blank 2.5 s; speak 1 s; silence to end (6 s, unrecovered)
  const rms = trace([QUIET, 1500], [LOUD, 2000], [QUIET, 500], [LOUD, 1000], [QUIET, 2500], [LOUD, 1000], [QUIET, 6000]);
  const t = timing(rms);
  assert.equal(t.latencyMs, 1500);
  assert.equal(t.speakingMs, 4000);
  assert.equal(t.pauses, 2);
  assert.equal(t.longPauses, 1);
  assert.equal(t.blanks, 1);
  assert.equal(t.longestPauseMs, 2500);
  assert.equal(t.unrecovered, 0, 'trailing silence after the last word is not a pause');
});

test('timing: latency counts from the cue, and no speech at all is handled', () => {
  const rms = trace([QUIET, 3000], [LOUD, 1000], [QUIET, 500]);
  assert.equal(timing(rms, { cueAtMs: 1000 }).latencyMs, 2000);
  const none = timing(trace([QUIET, 3000]));
  assert.equal(none.latencyMs, null);
  assert.equal(none.speakingMs, 0);
});

test('analyseTranscript: fillers, hedges and restarts', () => {
  const a = analyseTranscript('Um so I think, like, the plan is is basically fine, you know. Uh, I mean it works.');
  assert.ok(a.fillers >= 3, `fillers ${a.fillers}`);
  assert.ok(a.hedges >= 1, `hedges ${a.hedges}`);
  assert.ok(a.restarts >= 1, `restarts ${a.restarts}`);
  assert.equal(a.words, wordCount('Um so I think, like, the plan is is basically fine, you know. Uh, I mean it works.'));
  const clean = analyseTranscript('I would like to recommend the second option because it is cheaper.');
  assert.equal(clean.fillers, 0, '"would like to" is not a filler');
  assert.equal(analyseTranscript('').words, 0);
});

test('rates: words per minute while speaking and overall', () => {
  const r = rates(150, { speakingMs: 60000, totalMs: 90000 });
  assert.equal(r.wpmSpeaking, 150);
  assert.equal(r.wpmOverall, 100);
});

test('rubric: needs every line, totals 0–12', () => {
  assert.equal(RUBRIC.length, 6);
  assert.equal(RUBRIC_MAX, 12);
  assert.ok(SUCCESS > RUBRIC_MAX / 2 && SUCCESS <= RUBRIC_MAX);
  const all = Object.fromEntries(RUBRIC.map((r) => [r.id, 2]));
  assert.equal(rubricScore(all), 12);
  const partial = { ...all };
  delete partial[RUBRIC[0].id];
  assert.equal(rubricScore(partial), null);
  assert.equal(rubricScore(Object.fromEntries(RUBRIC.map((r) => [r.id, 0]))), 0);
});

test('median and rolling median', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
  assert.deepEqual(rollingMedian([1, 9, 2, 8, 3], 3), [1, 5, 2, 8, 3]);
});
