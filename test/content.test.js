import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, LESSON_BY_ID, FRAMEWORKS, FRAMEWORK_BY_ID, SITUATIONS, RESCUES, PHASES, PHRASES, allCards, FEELINGS, EVIDENCE } from '../js/content.js';
import { PROMPTS, PHASE_SITUATIONS, SITUATION_LESSON, SITUATION_FRAMEWORK, MISSIONS, BENCHMARKS, FOLLOW_UPS, pocketItems, ANALOGY_WORDS, CONVICTION } from '../js/prompts.js';
import { personal } from '../js/ui.js';
import { rng } from '../js/util.js';

const unique = (xs, what) => assert.equal(new Set(xs).size, xs.length, `duplicate ${what}`);

test('ids are unique', () => {
  unique(LESSONS.map((l) => l.id), 'lesson');
  unique(FRAMEWORKS.map((f) => f.id), 'framework');
  unique(SITUATIONS.map((s) => s.id), 'situation');
  unique(RESCUES.map((r) => r.id), 'rescue');
  unique(allCards().map((c) => c.id), 'card');
});

test('lessons are complete and their phases run 1 to 5 in order', () => {
  assert.ok(LESSONS.every(Boolean), 'every id in ORDER exists');
  for (const l of LESSONS) {
    assert.ok(l.title && l.body?.length && l.try, `lesson ${l.id} has title, body and a try-it`);
    assert.ok(EVIDENCE[l.evidence], `lesson ${l.id} evidence grade`);
    if (l.framework) assert.ok(FRAMEWORK_BY_ID.has(l.framework), `lesson ${l.id} framework`);
  }
  const phases = LESSONS.map((l) => l.phase);
  assert.deepEqual(phases, [...phases].sort((a, b) => a - b));
  assert.deepEqual([...new Set(phases)], PHASES.map((p) => p.id));
  for (const p of PHASES) assert.ok(p.name && p.weeks && p.blurb);
});

test('frameworks: steps, a model answer, a known situation', () => {
  const sit = new Set(SITUATIONS.map((s) => s.id));
  for (const f of FRAMEWORKS) {
    assert.ok(f.steps.length >= 2 && f.steps.length <= 5, `${f.id} steps`);
    assert.ok(f.model?.q && f.model?.a, `${f.id} model`);
    assert.ok(sit.has(f.situation), `${f.id} situation`);
  }
  for (const s of SITUATIONS) for (const f of s.frameworks) assert.ok(FRAMEWORK_BY_ID.has(f), `${s.id} → ${f}`);
});

test('cards point at real lessons and have a question and answer', () => {
  for (const c of allCards()) {
    assert.ok(c.q && c.a, `card ${c.id}`);
    if (c.lesson != null) assert.ok(LESSON_BY_ID.has(c.lesson), `card ${c.id} lesson ${c.lesson}`);
  }
  assert.ok(allCards().some((c) => c.id === 'reset'), 'the reset card exists (it is capped)');
});

test('every situation has prompts at levels 1–3 and a lesson and framework', () => {
  for (const s of SITUATIONS) {
    const ps = PROMPTS[s.id];
    assert.ok(ps?.length >= 6, `${s.id} prompts`);
    for (const lvl of [1, 2, 3]) assert.ok(ps.some((p) => p.level === lvl), `${s.id} level ${lvl}`);
    assert.ok(LESSON_BY_ID.has(SITUATION_LESSON[s.id]), `${s.id} lesson`);
    assert.ok(FRAMEWORK_BY_ID.has(SITUATION_FRAMEWORK[s.id]), `${s.id} framework`);
  }
  for (const p of PHASES) assert.ok(PHASE_SITUATIONS[p.id]?.length, `phase ${p.id} situations`);
});

test('rescues have short steps with a reason each', () => {
  for (const r of RESCUES) {
    assert.ok(r.steps.length >= 3 && r.steps.length <= 7, r.id);
    for (const s of r.steps) assert.ok(s.do && s.why, r.id);
  }
});

test('{name} is filled in, or falls back to "You"', () => {
  const texts = [...RESCUES.flatMap((r) => r.steps.map((s) => s.do)), ...LESSONS.flatMap((l) => [...l.body, l.try])];
  assert.ok(texts.some((t) => t.includes('{name}')), 'distanced self-talk uses the name');
  assert.equal(personal('{name}, you know this.', 'Sam'), 'Sam, you know this.');
  assert.equal(personal('{name}, you know this.', '  '), 'You know this.');
  assert.equal(personal('"{name}, you’re getting angry."', ''), '"You’re getting angry."');
  for (const t of texts) assert.ok(!/you, you|You is|you is/i.test(personal(t, '')), t);
  assert.ok(!texts.some((t) => /\{(?!name\})/.test(t)), 'no other placeholders');
});

test('other content lists are filled', () => {
  for (const [name, xs] of Object.entries({ PHRASES, FEELINGS, MISSIONS, BENCHMARKS, ANALOGY_WORDS, CONVICTION })) assert.ok(xs.length >= 4, name);
  for (const k of ['general', 'story', 'challenged', 'conflict']) assert.ok(FOLLOW_UPS[k]?.length, k);
});

test('reminder items: mostly one-sentence questions, a couple of breath nudges', () => {
  const items = pocketItems(rng(7));
  assert.equal(items.length, 8);
  assert.equal(items.filter((i) => i.kind === 'breath').length, 2);
  assert.ok(items.every((i) => i.text.length > 5 && i.text.length < 160));
});
