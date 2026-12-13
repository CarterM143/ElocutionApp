// The training logic, all pure (tested with node --test):
//  - which lesson is next (by sessions done, so a missed day never skips content)
//  - spaced review of what you've learnt and your own stories (an expanding ladder of intervals)
//  - the pressure ladder P0–P5 (+ real-world missions as P6): moves up on performance, never on "feeling calm"
//  - building today's session to fit your time (full, short, or quiet)
//  - weekly goal with rest days built in (no daily streak to break) and totals that never reset
// The reasoning for every rule is in docs/RESEARCH.md ("The design blueprint").

import { LESSONS, LESSON_BY_ID, CARD_BY_ID, allCards, FRAMEWORK_BY_ID } from './content.js';
import { PROMPTS, PHASE_SITUATIONS, SITUATION_FRAMEWORK, SITUATION_LESSON, ANALOGY_WORDS, CONVICTION, BENCHMARKS } from './prompts.js';
import { SUCCESS, median } from './metrics.js';
import { dayNumber, keyToDay, weekOf, rng, hashString, shuffle } from './util.js';

// ---------------- lessons ----------------

/** Session number (1-based) at which each lesson unlocks: one a session for Phase 1, then every 3 sessions. */
export const UNLOCK_AT = [1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52];

export const sessionCount = (st) => (st.sessions || []).length;

/** The next lesson to learn in the coming session, or null. */
export function nextLesson(st) {
  const upcoming = sessionCount(st) + 1;
  for (let i = 0; i < LESSONS.length; i++) {
    const l = LESSONS[i];
    if (st.lessons?.[l.id]) continue;
    return upcoming >= (UNLOCK_AT[i] ?? Infinity) ? l : null;
  }
  return null;
}

/** Current phase: the highest phase among lessons learnt (1 if none). */
export function currentPhase(st) {
  let p = 1;
  for (const id of Object.keys(st.lessons || {})) p = Math.max(p, LESSON_BY_ID.get(id)?.phase || 1);
  return p;
}

export const allLessonsDone = (st) => LESSONS.every((l) => st.lessons?.[l.id]);

/** Situations you can be asked about: those of the phase whose framework lesson you've learnt. */
export function openSituations(st) {
  const phase = currentPhase(st);
  const open = PHASE_SITUATIONS[phase].filter((s) => st.lessons?.[SITUATION_LESSON[s]]);
  return open.length ? open : ['opinion'];
}

// ---------------- spaced review ----------------

/** Days until the next review at each rung. The first review is the next day, never the same session. */
export const RUNGS = [1, 2, 4, 7, 12, 21, 35];
/** The reset routine and core frameworks are never left longer than 21 days. */
const CAPPED = new Set(['reset', 'fw-prep', 'fw-star', 'fw-ppa', 'bl-1']);

const maxRung = (id) => (CAPPED.has(id) ? RUNGS.indexOf(21) : RUNGS.length - 1);

export function newCard(id, today) {
  return { id, rung: 0, due: today + 1, last: 0, reps: 0, lapses: 0 };
}

/** New cards for a lesson just learnt (including its framework's steps). */
export function cardsForLesson(lessonId, today) {
  return allCards().filter((c) => c.lesson === lessonId).map((c) => newCard(c.id, today));
}

/**
 * Grade a review: 'good' climbs a rung, 'easy' climbs two, 'partly' holds, 'missed' drops one rung
 * (never a full reset) and comes back tomorrow.
 */
export function gradeCard(card, grade, today) {
  const c = { ...card, last: today, reps: (card.reps || 0) + 1 };
  const top = maxRung(c.id);
  if (grade === 'good' || grade === 'easy') {
    const step = grade === 'easy' ? 2 : 1;
    c.due = today + RUNGS[Math.min(c.rung, top)];
    c.rung = Math.min(c.rung + step, top);
  } else if (grade === 'partly') {
    c.due = today + RUNGS[Math.max(0, c.rung - 1)];
  } else {
    c.rung = Math.max(0, c.rung - 1);
    c.lapses = (c.lapses || 0) + 1;
    c.due = today + 1;
  }
  return c;
}

const cardExists = (st, id) => CARD_BY_ID.has(id) || (id.startsWith('story-') && (st.stories || []).some((s) => `story-${s.id}` === id));

/** Cards due today, most overdue first. Missed days never pile up into a backlog: at most `max` a session. */
export function dueCards(st, today, max = 4) {
  return Object.values(st.cards || {})
    .filter((c) => cardExists(st, c.id) && c.due <= today)
    .sort((a, b) => a.due - b.due || a.rung - b.rung)
    .slice(0, max);
}

// ---------------- pressure ladder ----------------
// Built from the two strongest stress ingredients: being evaluated and lack of control.

export const TIERS = [
  { n: 0, name: 'Rehearse', think: null, scaffold: 'full', limit: 90, spoken: false, evaluator: false, interrupt: false, followUps: 0, predict: false,
    desc: 'Take as long as you like. Framework on screen.' },
  { n: 1, name: 'Timed', think: 30, scaffold: 'full', limit: 90, spoken: false, evaluator: false, interrupt: false, followUps: 0, predict: false,
    desc: '30 seconds to think, a visible countdown, framework on screen.' },
  { n: 2, name: 'Recorded', think: 15, scaffold: 'cue', limit: 75, spoken: false, evaluator: false, interrupt: false, followUps: 0, predict: true,
    desc: '15 seconds. Only the framework\'s initials. Predict, then check.' },
  { n: 3, name: 'Unpredictable', think: 5, scaffold: 'none', limit: 60, spoken: true, evaluator: false, interrupt: false, followUps: 0, predict: true,
    desc: '5 seconds. The question is read aloud. Pick your framework from memory.' },
  { n: 4, name: 'Evaluated', think: 3, scaffold: 'none', limit: 60, spoken: true, evaluator: true, interrupt: true, followUps: 0, predict: true,
    desc: '3 seconds, someone watching, and an interruption mid-answer.' },
  { n: 5, name: 'Hostile', think: 1, scaffold: 'none', limit: 45, spoken: true, evaluator: true, interrupt: true, followUps: 2, predict: true,
    desc: 'Almost no time, an interruption, then hostile follow-ups. No restarting.' },
];
export const MISSION_TIER = 6; // real world: logged in Moments

/** Highest in-app tier each phase allows (pressure arrives after the skills, as in stress-exposure training). */
export const PHASE_MAX_TIER = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 5 };

const PRESSURE_TYPES = new Set(['answer', 'challenge', 'conflict']);
const disconfirmed = (r) => typeof r.expect === 'number' && (r.happened === 'no' || r.happened === 'partly');

/**
 * Your earned tier, replayed from your rep history.
 * Up: 3 of the last 4 reps at this tier scored ≥ 8/12, on at least 2 different days, and (from P2) at least
 *     3 predictions checked at this tier where the feared outcome didn't fully happen.
 * Down: 2 reps in a row at this tier scored ≤ 4/12. One step at a time, never back to the start.
 */
export function computeTier(reps, cap = 5) {
  let tier = 0;
  let window = [];
  let disc = 0;
  for (const r of reps || []) {
    if (!PRESSURE_TYPES.has(r.type) || r.tier !== tier || r.score == null) continue;
    window.push(r);
    if (disconfirmed(r)) disc++;
    const last4 = window.slice(-4);
    const good = last4.filter((x) => x.score >= SUCCESS);
    const days = new Set(good.map((x) => x.day));
    const fearsOk = tier < 2 || disc >= 3;
    if (last4.length >= 4 && good.length >= 3 && days.size >= 2 && fearsOk && tier < cap) { tier++; window = []; disc = 0; continue; }
    const last2 = window.slice(-2);
    if (last2.length === 2 && last2.every((x) => x.score <= 4) && tier > 0) { tier--; window = []; disc = 0; }
  }
  return Math.min(tier, cap);
}

/** The tier to train at now: earned, limited by phase and your setting; one lower after a break of 4+ days. */
export function allowedTier(st, today = null) {
  const cap = Math.min(PHASE_MAX_TIER[currentPhase(st)] ?? 5, st.settings?.pressureCap ?? 5);
  let t = Math.min(computeTier(st.reps, cap), cap);
  const gap = today == null ? null : daysSinceLast(st, today);
  if (gap != null && gap >= 4 && t > 0) t--;
  return t;
}

/**
 * Variability (strengthens exposure learning): at tier k, use k 60% of the time, k−1 25%,
 * a random lower tier 10%, k+1 5% (if allowed).
 */
export function varyTier(base, max, rand) {
  const x = rand();
  if (x < 0.6 || base === 0 && x < 0.95) return base;
  if (x < 0.85) return Math.max(0, base - 1);
  if (x < 0.95) return base > 0 ? Math.floor(rand() * base) : base;
  return Math.min(base + 1, max);
}

/** Arousal ceiling: if you're already at 8+/10 before a rep, drop a tier (and the app runs a full reset). */
export const ceilingTier = (tier, suds) => (suds >= 8 && tier > 0 ? tier - 1 : tier);

// ---------------- session building ----------------

/**
 * Today's session as a list of blocks.
 *  kind 'full'  — the daily session, fitted to your minutes
 *  kind 'short' — ~3–5 minutes: reset, one rep with a prediction, one-line plan (counts fully)
 *  kind 'quiet' — when you can't speak aloud: reset, recall, imagery, plan (counts fully)
 * Blocks: checkin, breathe, review, lesson, warmup, reps, imagery, debrief.
 */
export function buildSession(st, { now = Date.now(), minutes, kind = 'full' } = {}) {
  const today = dayNumber(new Date(now));
  const rand = rng(hashString(`${today}:${sessionCount(st)}:${kind}`));
  const mins = kind === 'full' ? (minutes ?? st.settings?.sessionMinutes ?? 20) : 5;
  const phase = currentPhase(st);
  const blocks = [{ type: 'checkin' }];

  if (kind === 'quiet') {
    blocks.push({ type: 'breathe', pattern: 'reset' });
    const due = dueCards(st, today, 4);
    if (due.length) blocks.push({ type: 'review', cards: due.map((c) => c.id) });
    blocks.push({ type: 'imagery', prompt: planReps(st, { count: 1, rand, today, phase })[0] });
    blocks.push({ type: 'debrief', short: true });
    return { kind, minutes: 5, phase, blocks };
  }
  if (kind === 'short' || mins <= 7) {
    blocks.push({ type: 'breathe', pattern: 'reset' });
    const due = dueCards(st, today, 1);
    if (due.length) blocks.push({ type: 'review', cards: due.map((c) => c.id) });
    blocks.push({ type: 'reps', reps: planReps(st, { count: 1, rand, today, phase, forcePredict: true }) });
    blocks.push({ type: 'debrief', short: true });
    return { kind: 'short', minutes: 5, phase, blocks };
  }

  // Phase 1: the full 5-minute breathing set. Later: a shorter reset (2 sighs + slow breathing) before the reps.
  const breathMin = phase === 1 ? (st.settings?.breathMinutes ?? 5) : Math.min(2.5, st.settings?.breathMinutes ?? 5);
  blocks.push({ type: 'breathe', minutes: breathMin });
  const lesson = nextLesson(st);
  const due = dueCards(st, today, mins >= 15 ? 4 : 2);
  if (due.length) blocks.push({ type: 'review', cards: due.map((c) => c.id) });
  if (lesson) blocks.push({ type: 'lesson', id: lesson.id });
  const game = phase === 1 ? 'analogies' : ['analogies', 'conductor', 'conviction'][sessionCount(st) % 3];
  blocks.push({ type: 'warmup', game });
  const used = 1 + breathMin + due.length * 0.5 + (lesson ? 2.5 : 0) + 1.5 + 2;
  const count = Math.max(2, Math.min(6, Math.round((mins - used) / 2.5)));
  const bench = benchmarkDue(st, today);
  const reps = planReps(st, { count: bench ? Math.max(2, count - 1) : count, rand, today, phase, focusLesson: lesson });
  if (bench) reps.unshift(benchmarkRep(st, rand));
  blocks.push({ type: 'reps', reps });
  blocks.push({ type: 'debrief', mission: phase >= 5 || !!st.lessons?.missions });
  return { kind: 'full', minutes: mins, phase, blocks };
}

/** Situation to focus on: the newest lesson's, or (once everything's learnt) your weakest recent one. */
export function focusSituation(st, focusLesson) {
  const open = openSituations(st);
  if (!allLessonsDone(st)) {
    const fw = focusLesson?.framework || lastLearnedFramework(st);
    const s = fw && FRAMEWORK_BY_ID.get(fw)?.situation;
    if (s && open.includes(s)) return s;
    if (focusLesson?.framework) {
      const s2 = FRAMEWORK_BY_ID.get(focusLesson.framework)?.situation;
      if (s2) return s2;
    }
  }
  const recent = (st.reps || []).filter((r) => r.score != null).slice(-24);
  let worst = null, worstScore = Infinity;
  for (const s of open) {
    const xs = recent.filter((r) => r.situation === s).map((r) => r.score);
    const m = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 7;
    if (m < worstScore) { worstScore = m; worst = s; }
  }
  return worst || open[0];
}

function lastLearnedFramework(st) {
  const learnt = Object.entries(st.lessons || {}).sort((a, b) => a[1] - b[1]);
  for (let i = learnt.length - 1; i >= 0; i--) {
    const fw = LESSON_BY_ID.get(learnt[i][0])?.framework;
    if (fw) return fw;
  }
  return null;
}

/**
 * Plan the speaking reps: alternate the focus situation (deliberate practice) with others (interleaving).
 * Never a new framework and a new pressure tier in the same rep: reps on today's new lesson stay at P0–P1.
 */
export function planReps(st, { count, rand, today, phase, focusLesson = null, forcePredict = false }) {
  const open = new Set(openSituations(st));
  const newSit = focusLesson?.framework ? FRAMEWORK_BY_ID.get(focusLesson.framework)?.situation : null;
  if (newSit) open.add(newSit);
  const sits = [...open];
  const focus = newSit || focusSituation(st, focusLesson);
  const max = Math.min(PHASE_MAX_TIER[phase], st.settings?.pressureCap ?? 5);
  const base = allowedTier(st, today);
  const recentPrompts = new Set((st.reps || []).slice(-60).map((r) => r.prompt));
  const learnt = st.lessons || {};
  const reps = [];
  let blankPlaced = false;
  for (let i = 0; i < count; i++) {
    const situation = i % 2 === 0 || sits.length === 1 ? focus : pickOther(sits, focus, rand);
    let tier = varyTier(base, max, rand);
    if (situation === newSit) tier = Math.min(tier, 1);
    let type = situation === 'challenged' ? 'challenge' : situation === 'conflict' ? 'conflict' : 'answer';
    if (type === 'answer' && learnt.concise && i === count - 1 && count > 1 && rand() < 0.5) { type = 'accordion'; tier = Math.min(tier, 2); }
    const prompt = pickPrompt(situation, tier, recentPrompts, rand);
    recentPrompts.add(prompt);
    // before PREP is learnt, opinion reps use the simple "point first" starter shape
    const framework = learnt[SITUATION_LESSON[situation]] || situation === newSit ? SITUATION_FRAMEWORK[situation] : 'starter';
    const rep = { type, situation, framework, prompt, tier };
    // Blank-recovery practice: one rep a session gets a BLANK signal once the lesson is learnt
    if (learnt.blank && !blankPlaced && type === 'answer' && i >= 1 && !TIERS[tier].interrupt) { rep.blank = true; blankPlaced = true; }
    if (forcePredict) rep.predict = true;
    reps.push(rep);
  }
  return reps;
}

function pickOther(sits, focus, rand) {
  const others = sits.filter((s) => s !== focus);
  return others.length ? others[Math.floor(rand() * others.length)] : focus;
}

/** Prompt difficulty follows pressure: light prompts at low tiers, loaded ones at high tiers. */
export function pickPrompt(situation, tier, avoid, rand) {
  const all = PROMPTS[situation];
  const levelMax = tier <= 1 ? 1 : tier <= 2 ? 2 : 3;
  const levelMin = tier >= 4 ? 2 : 1;
  let pool = all.filter((p) => p.level <= levelMax && p.level >= levelMin && !avoid.has(p.text));
  if (!pool.length) pool = all.filter((p) => p.level <= levelMax);
  if (!pool.length) pool = all;
  return pool[Math.floor(rand() * pool.length)].text;
}

/** Items for a warm-up game. */
export function warmupItems(game, rand, n = 10) {
  if (game === 'conviction') return shuffle(CONVICTION, rand).slice(0, 8);
  if (game === 'conductor') return shuffle(PROMPTS.opinion.filter((p) => p.level === 1), rand).slice(0, 1).map((p) => p.text);
  return shuffle(ANALOGY_WORDS, rand).slice(0, n);
}

// ---------------- benchmark ----------------

/** A benchmark rep on your first session and every 28 days after: same kind of prompt, same settings. */
export function benchmarkDue(st, today) {
  const marks = (st.reps || []).filter((r) => r.benchmark);
  if (!marks.length) return true;
  return today - marks.at(-1).dayNum >= 28;
}

export function benchmarkRep(st, rand) {
  const n = (st.reps || []).filter((r) => r.benchmark).length;
  const prompt = n === 0 ? BENCHMARKS[0] : BENCHMARKS[Math.floor(rand() * BENCHMARKS.length)];
  return { type: 'answer', situation: 'update', framework: 'ppf', prompt, tier: 1, benchmark: true };
}

// ---------------- weekly goal & totals ----------------

/** Distinct days with a session in the week containing `today` (weeks start Monday). */
export function weekDays(st, today) {
  const wk = weekOf(today);
  return new Set((st.sessions || []).filter((s) => weekOf(keyToDay(s.day)) === wk).map((s) => s.day)).size;
}

/** Weeks in a row that met the goal (this week counts once it's met; last week's miss can be repaired this week). */
export function goalWeeks(st, today, goal) {
  const days = new Map();
  for (const s of st.sessions || []) {
    const w = weekOf(keyToDay(s.day));
    if (!days.has(w)) days.set(w, new Set());
    days.get(w).add(s.day);
  }
  const met = (w) => (days.get(w)?.size || 0) >= goal;
  let w = weekOf(today);
  let n = met(w) ? 1 : 0;
  w--;
  while (met(w)) { n++; w--; }
  return n;
}

/** Days since the last session (for a "welcome back", never a guilt message). */
export function daysSinceLast(st, today) {
  const last = (st.sessions || []).at(-1);
  return last ? today - keyToDay(last.day) : null;
}

/** Totals that never reset. */
export function totals(st) {
  const reps = st.reps || [];
  return {
    sessions: (st.sessions || []).length,
    minutes: Math.round((st.sessions || []).reduce((a, s) => a + (s.seconds || 0), 0) / 60),
    reps: reps.length,
    pressureMinutes: Math.round(reps.filter((r) => r.tier >= 3).reduce((a, r) => a + (r.totalMs || 0), 0) / 60000),
    fearsDisconfirmed: reps.filter(disconfirmed).length + (st.journal || []).filter((j) => j.kind === 'mission' && j.status === 'done' && (j.happened === 'no' || j.happened === 'partly')).length,
    missions: (st.journal || []).filter((j) => j.kind === 'mission' && j.status === 'done').length,
    moments: (st.journal || []).filter((j) => j.kind !== 'mission').length,
  };
}

/** Prediction vs reality across reps where you predicted (expectancy violation made visible). */
export function expectancySummary(reps) {
  const xs = (reps || []).filter((r) => typeof r.expect === 'number' && r.happened);
  if (!xs.length) return null;
  const predicted = Math.round(xs.reduce((a, r) => a + r.expect, 0) / xs.length);
  const happened = Math.round((xs.reduce((a, r) => a + (r.happened === 'yes' ? 1 : r.happened === 'partly' ? 0.5 : 0), 0) / xs.length) * 100);
  return { n: xs.length, predicted, happened };
}

/**
 * The pressure gap: the main outcome. Your median under pressure (P3+) minus your median in calm practice (P0–P1),
 * for time to first word and blanks per minute. A shrinking gap means your head is going less.
 */
export function pressureGap(reps, recent = 12) {
  const rate = (r) => (r.totalMs > 5000 ? (r.blanks || 0) / (r.totalMs / 60000) : null);
  const calm = (reps || []).filter((r) => r.tier <= 1 && r.latencyMs != null).slice(-recent);
  const hot = (reps || []).filter((r) => r.tier >= 3 && r.latencyMs != null).slice(-recent);
  if (calm.length < 3 || hot.length < 3) return null;
  const lat = (xs) => median(xs.map((r) => r.latencyMs));
  const bl = (xs) => median(xs.map(rate));
  return {
    latencyCalm: lat(calm), latencyHot: lat(hot), latencyGap: lat(hot) - lat(calm),
    blanksCalm: bl(calm), blanksHot: bl(hot), blanksGap: bl(hot) - bl(calm),
    n: { calm: calm.length, hot: hot.length },
  };
}

export const cardInfo = (id) => CARD_BY_ID.get(id);
