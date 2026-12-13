import test from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, phaseAt, cycleLength, breathsPerMinute, patternForDay } from '../js/breathe.js';

test('cyclic sighing: 10 s cycles with a long out-breath, about 6 a minute', () => {
  const p = PATTERNS.sigh;
  assert.equal(cycleLength(p), 10);
  assert.equal(breathsPerMinute(p), 6);
  const out = p.steps.find((s) => s[0] === 'out')[1];
  const inn = p.steps.filter((s) => s[0] !== 'out').reduce((a, s) => a + s[1], 0);
  assert.ok(out > inn, 'exhale longer than inhale');
});

test('slow breathing is 6 a minute', () => {
  assert.equal(breathsPerMinute(PATTERNS.resonance), 6);
});

test('phaseAt walks through the steps and loops', () => {
  const p = PATTERNS.sigh;
  assert.equal(phaseAt(p, 0).kind, 'in');
  assert.equal(phaseAt(p, 2.6).kind, 'top');
  assert.equal(phaseAt(p, 4).kind, 'out');
  const second = phaseAt(p, 11);
  assert.equal(second.kind, 'in');
  assert.equal(second.cycle, 1);
  // the circle grows on the in-breath and shrinks on the out-breath
  assert.ok(phaseAt(p, 2).size > phaseAt(p, 0.5).size);
  assert.ok(phaseAt(p, 9).size < phaseAt(p, 5).size);
  for (let t = 0; t < 30; t += 0.37) { const s = phaseAt(p, t).size; assert.ok(s >= 0 && s <= 1); }
});

test('the quick reset runs once, then finishes', () => {
  const p = PATTERNS.reset;
  assert.equal(phaseAt(p, 5).done, false);
  assert.equal(phaseAt(p, cycleLength(p) + 1).done, true);
  assert.ok(cycleLength(p) <= 60, 'under a minute');
});

test('auto pattern: mostly sighing, every third session slow breathing', () => {
  assert.equal(patternForDay('auto', 0).id, 'sigh');
  assert.equal(patternForDay('auto', 2).id, 'resonance');
  assert.equal(patternForDay('box', 2).id, 'box');
  assert.equal(patternForDay('nonsense', 0).id, 'sigh');
});
