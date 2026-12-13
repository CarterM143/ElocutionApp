import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNLOCK_AT, nextLesson, currentPhase, newCard, gradeCard, dueCards, RUNGS, computeTier, allowedTier, varyTier, ceilingTier,
  buildSession, benchmarkDue, weekDays, goalWeeks, daysSinceLast, totals, pressureGap, expectancySummary, cardsForLesson, TIERS,
} from '../js/plan.js';
import { LESSONS } from '../js/content.js';
import { emptyState } from '../js/store.js';
import { rng, dayToKey } from '../js/util.js';

const TODAY = 20800; // a fixed day number
const session = (day, extra = {}) => ({ id: `s${day}-${Math.random()}`, at: day * 86400000, day: dayToKey(day), seconds: 1200, ...extra });
const rep = (tier, score, day, extra = {}) => ({ id: `r${Math.random()}`, type: 'answer', tier, score, day: dayToKey(day), dayNum: day, ...extra });
const withSessions = (n, startDay = TODAY - n) => {
  const st = emptyState();
  for (let i = 0; i < n; i++) st.sessions.push(session(startDay + i));
  return st;
};
const learnAll = (st, upto) => { for (const l of LESSONS.slice(0, upto)) st.lessons[l.id] = 1; return st; };

test('lessons unlock one a session for the first 8, then every 3 sessions', () => {
  assert.equal(UNLOCK_AT.length, LESSONS.length);
  const st = emptyState();
  assert.equal(nextLesson(st).id, LESSONS[0].id, 'first session teaches the first lesson');
  learnAll(st, 8);
  for (let i = 0; i < 8; i++) st.sessions.push(session(TODAY - 10 + i));
  // 8 sessions done, next unlock is at session 10 (the 10th session), so not the 9th
  assert.equal(nextLesson(st), null);
  st.sessions.push(session(TODAY - 1));
  assert.equal(nextLesson(st).id, LESSONS[8].id);
});

test('phase follows the lessons learnt', () => {
  const st = emptyState();
  assert.equal(currentPhase(st), 1);
  learnAll(st, LESSONS.length);
  assert.equal(currentPhase(st), 5);
});

test('review cards: climb the rungs, partial holds, a miss drops one rung (never a reset)', () => {
  let c = newCard('pf-1', TODAY);
  assert.equal(c.due, TODAY + 1);
  c = gradeCard(c, 'good', TODAY + 1);
  assert.equal(c.rung, 1);
  assert.equal(c.due, TODAY + 1 + RUNGS[0]);
  c = gradeCard(c, 'easy', c.due);
  assert.equal(c.rung, 3);
  const before = c.rung;
  const held = gradeCard(c, 'partly', c.due);
  assert.equal(held.rung, before);
  const missed = gradeCard(c, 'missed', c.due);
  assert.equal(missed.rung, before - 1);
  assert.equal(missed.due, c.due + 1);
  assert.equal(missed.lapses, 1);
});

test('rescue and core-framework cards are capped at 21 days', () => {
  let c = newCard('reset', TODAY);
  let day = TODAY;
  for (let i = 0; i < 12; i++) { day = c.due; c = gradeCard(c, 'easy', day); }
  assert.ok(c.due - day <= 21, `gap ${c.due - day}`);
  let d = newCard('fw-explain', TODAY);
  for (let i = 0; i < 12; i++) { day = d.due; d = gradeCard(d, 'easy', day); }
  assert.ok(d.due - day > 21, 'uncapped cards go further');
});

test('due cards: most overdue first, capped so no backlog piles up', () => {
  const st = emptyState();
  for (const c of cardsForLesson('why', TODAY - 30)) st.cards[c.id] = { ...c, due: TODAY - 5 };
  for (const c of cardsForLesson('breath', TODAY - 30)) st.cards[c.id] = { ...c, due: TODAY - 1 };
  const due = dueCards(st, TODAY, 3);
  assert.ok(due.length <= 3);
  assert.ok(due[0].due <= due.at(-1).due);
  st.cards.ghost = { ...newCard('ghost', 0), due: 0 };
  assert.ok(!dueCards(st, TODAY, 50).some((c) => c.id === 'ghost'), 'cards that no longer exist are skipped');
});

test('pressure tier: promotion needs 3 of 4 good reps over 2 days, then disconfirmations from P2', () => {
  const reps = [rep(0, 9, TODAY), rep(0, 9, TODAY), rep(0, 3, TODAY), rep(0, 10, TODAY)];
  assert.equal(computeTier(reps), 0, 'all on one day: no promotion');
  reps[3] = rep(0, 10, TODAY + 1);
  assert.equal(computeTier(reps), 1);
  const p1 = [...reps, rep(1, 9, TODAY + 2), rep(1, 9, TODAY + 2), rep(1, 9, TODAY + 3), rep(1, 9, TODAY + 3)];
  assert.equal(computeTier(p1), 2);
  const p2 = [...p1, rep(2, 9, TODAY + 4), rep(2, 9, TODAY + 4), rep(2, 9, TODAY + 5), rep(2, 9, TODAY + 5)];
  assert.equal(computeTier(p2), 2, 'no predictions checked yet');
  const fears = (d) => rep(2, 9, d, { expect: 70, happened: 'no' });
  assert.equal(computeTier([...p1, fears(TODAY + 4), fears(TODAY + 4), fears(TODAY + 5), fears(TODAY + 5)]), 3);
  assert.equal(computeTier(p1, 1), 1, 'cap is respected');
});

test('pressure tier: two poor reps in a row drop one tier', () => {
  const reps = [rep(0, 9, TODAY), rep(0, 9, TODAY), rep(0, 9, TODAY + 1), rep(0, 9, TODAY + 1), rep(1, 4, TODAY + 2), rep(1, 3, TODAY + 2)];
  assert.equal(computeTier(reps), 0);
  assert.equal(computeTier(reps.slice(0, 5)), 1, 'one poor rep is not enough');
});

test('a break of 4+ days starts one tier lower', () => {
  const st = withSessions(1, TODAY - 5);
  learnAll(st, LESSONS.length);
  st.reps = [rep(0, 9, TODAY - 9), rep(0, 9, TODAY - 9), rep(0, 9, TODAY - 8), rep(0, 9, TODAY - 8)];
  assert.equal(allowedTier(st), 1);
  assert.equal(allowedTier(st, TODAY), 0);
  assert.equal(allowedTier(st, TODAY - 4), 1);
});

test('tier variability: mostly the current tier, sometimes lower, rarely one higher', () => {
  const rand = rng(42);
  const counts = {};
  for (let i = 0; i < 4000; i++) { const t = varyTier(3, 5, rand); counts[t] = (counts[t] || 0) + 1; }
  assert.ok(counts[3] / 4000 > 0.5 && counts[3] / 4000 < 0.7, JSON.stringify(counts));
  assert.ok(counts[2] > counts[4]);
  assert.ok(counts[4] / 4000 < 0.1);
  assert.ok(!counts[5]);
  for (let i = 0; i < 200; i++) assert.ok(varyTier(3, 3, rand) <= 3, 'never above the max');
  assert.equal(ceilingTier(3, 8), 2);
  assert.equal(ceilingTier(3, 7), 3);
  assert.equal(ceilingTier(0, 9), 0);
});

test('every tier is defined in order', () => {
  assert.equal(TIERS.length, 6);
  TIERS.forEach((t, i) => { assert.equal(t.n, i); assert.ok(t.name && t.desc); });
  for (let i = 1; i < TIERS.length; i++) assert.ok((TIERS[i].think ?? 999) <= (TIERS[i - 1].think ?? 999), 'thinking time only shrinks');
});

test('full session: check-in, breathing, lesson, warm-up, reps, debrief; first one includes the benchmark', () => {
  const st = emptyState();
  const s = buildSession(st, { now: TODAY * 86400000 + 12 * 3600000 });
  const types = s.blocks.map((b) => b.type);
  assert.deepEqual(types, ['checkin', 'breathe', 'lesson', 'warmup', 'reps', 'debrief']);
  assert.equal(s.blocks[1].minutes, 5, 'phase 1 uses the full 5-minute breath set');
  const reps = s.blocks.find((b) => b.type === 'reps').reps;
  assert.ok(reps.length >= 2 && reps.length <= 6);
  assert.ok(reps[0].benchmark, 'first session records the baseline benchmark');
  assert.ok(reps.every((r) => r.tier <= 1), 'phase 1 stays at P0–P1');
  assert.ok(reps.every((r) => typeof r.prompt === 'string' && r.prompt.length > 5));
});

test('later full session: shorter breath, review cards, more pressure allowed', () => {
  const st = withSessions(40);
  learnAll(st, 16);
  for (const c of cardsForLesson('why', TODAY - 20)) st.cards[c.id] = { ...c, due: TODAY - 1 };
  st.reps.push(rep(1, 9, TODAY - 3, { benchmark: true }));
  const s = buildSession(st, { now: TODAY * 86400000 + 12 * 3600000 });
  const types = s.blocks.map((b) => b.type);
  assert.ok(types.includes('review'));
  assert.equal(s.blocks.find((b) => b.type === 'breathe').minutes, 2.5);
  assert.ok(!s.blocks.find((b) => b.type === 'reps').reps.some((r) => r.benchmark), 'benchmark not due again yet');
  assert.equal(s.minutes, 20);
});

test('short and quiet sessions are about 5 minutes and always count', () => {
  const st = withSessions(5);
  learnAll(st, 5);
  const short = buildSession(st, { kind: 'short' });
  assert.equal(short.kind, 'short');
  assert.deepEqual(short.blocks.map((b) => b.type).filter((t) => t !== 'review'), ['checkin', 'breathe', 'reps', 'debrief']);
  assert.equal(short.blocks.find((b) => b.type === 'reps').reps.length, 1);
  assert.ok(short.blocks.find((b) => b.type === 'reps').reps[0].predict, 'the short rep always predicts first');
  const quiet = buildSession(st, { kind: 'quiet' });
  assert.ok(!quiet.blocks.some((b) => b.type === 'reps'), 'nothing to say out loud');
  assert.ok(quiet.blocks.some((b) => b.type === 'imagery'));
});

test('session plans are stable for the same day and state', () => {
  const st = withSessions(12);
  learnAll(st, 10);
  const a = buildSession(st, { now: TODAY * 86400000 + 36000000 });
  const b = buildSession(st, { now: TODAY * 86400000 + 40000000 });
  assert.deepEqual(a, b);
});

test('benchmark every 28 days', () => {
  const st = emptyState();
  assert.equal(benchmarkDue(st, TODAY), true);
  st.reps.push(rep(1, 8, TODAY - 10, { benchmark: true }));
  assert.equal(benchmarkDue(st, TODAY), false);
  assert.equal(benchmarkDue(st, TODAY + 18), true);
});

test('weekly goal: distinct days this week, repairable week-streaks, days since last', () => {
  const monday = Math.floor((TODAY + 3) / 7) * 7 - 3;
  const st = emptyState();
  // last week: 5 days; this week: Mon, Mon again, Tue
  for (let i = 0; i < 5; i++) st.sessions.push(session(monday - 7 + i));
  st.sessions.push(session(monday), session(monday), session(monday + 1));
  assert.equal(weekDays(st, monday + 2), 2);
  assert.equal(goalWeeks(st, monday + 2, 5), 1, 'this week not met yet, last week counts');
  assert.equal(goalWeeks(st, monday + 2, 2), 2);
  assert.equal(daysSinceLast(st, monday + 5), 4);
  assert.equal(daysSinceLast(emptyState(), TODAY), null);
});

test('totals never reset and count disconfirmed fears', () => {
  const st = withSessions(3);
  st.reps = [rep(3, 8, TODAY, { totalMs: 60000, expect: 60, happened: 'no' }), rep(1, 8, TODAY, { totalMs: 30000 })];
  st.journal = [{ id: 'm', kind: 'mission', status: 'done', happened: 'partly' }, { id: 'j', kind: 'moment' }];
  const t = totals(st);
  assert.equal(t.sessions, 3);
  assert.equal(t.minutes, 60);
  assert.equal(t.reps, 2);
  assert.equal(t.pressureMinutes, 1);
  assert.equal(t.fearsDisconfirmed, 2);
  assert.equal(t.missions, 1);
  assert.equal(t.moments, 1);
});

test('prediction vs reality', () => {
  assert.equal(expectancySummary([]), null);
  const s = expectancySummary([{ expect: 80, happened: 'no' }, { expect: 60, happened: 'yes' }, { expect: 40, happened: 'partly' }]);
  assert.deepEqual(s, { n: 3, predicted: 60, happened: 50 });
});

test('pressure gap: hot minus calm, needs 3 of each', () => {
  const calm = [1, 2, 3].map((i) => rep(0, 8, TODAY, { latencyMs: 1000 + i * 100, blanks: 0, totalMs: 60000 }));
  const hot = [1, 2, 3].map((i) => rep(3, 8, TODAY, { latencyMs: 2000 + i * 100, blanks: 2, totalMs: 60000 }));
  assert.equal(pressureGap(calm), null);
  const g = pressureGap([...calm, ...hot]);
  assert.equal(g.latencyGap, 1000);
  assert.equal(g.blanksGap, 2);
});
