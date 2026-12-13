// The daily session: runs the blocks that plan.buildSession() lays out, saving as it goes,
// so leaving halfway keeps everything done so far.

import { buildSession, cardsForLesson, gradeCard, newCard, warmupItems, weekDays, expectancySummary, sessionCount, currentPhase } from './plan.js';
import { LESSON_BY_ID, CARD_BY_ID, FRAMEWORK_BY_ID, EVIDENCE, FEELINGS, PHASES } from './content.js';
import { MISSIONS } from './prompts.js';
import { PATTERNS, patternForDay, renderBreathing, chime } from './breathe.js';
import { runRep } from './drills.js';
import { SUCCESS, RUBRIC_MAX } from './metrics.js';
import { scale, percent, choice, toast, personal, stopSpeaking } from './ui.js';
import { esc, uid, todayKey, dayNumber, rng, hashString, plural } from './util.js';

const BLOCK_NAMES = { checkin: 'Check-in', breathe: 'Breathe', review: 'Recall', lesson: 'Learn', warmup: 'Warm-up', reps: 'Speaking reps', imagery: 'Rehearse in your head', debrief: 'Wrap up' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Start a session. deps: {state, store, go, onFinish}. kind: 'full' | 'short' | 'quiet'.
 * Returns a cleanup function (called when navigating away).
 */
export function runSession(app, kind, deps) {
  const { state: st, store } = deps;
  const plan = buildSession(st, { kind });
  const cleanups = [];
  let alive = true;
  const started = Date.now();
  const session = {
    id: uid(), at: started, day: todayKey(), kind: plan.kind, phase: plan.phase, seconds: 0, reps: 0, lesson: null,
  };
  let saved = false;
  const reps = [];

  app.innerHTML = `<div class="session">
    <div class="session-top"><button class="close" aria-label="Leave session" data-close>✕</button><div class="progress"><div style="width:0%"></div></div></div>
    <p class="block-label" data-bl></p>
    <div class="stage" data-stage></div></div>`;
  const stage = app.querySelector('[data-stage]');
  const bar = app.querySelector('.progress > div');
  const bl = app.querySelector('[data-bl]');
  app.querySelector('[data-close]').onclick = () => {
    if (reps.length || session.lesson) { saveSession(); toast('Saved what you did. It counts.'); }
    deps.go('home');
  };

  const total = plan.blocks.reduce((n, b) => n + (b.type === 'reps' ? b.reps.length : b.type === 'review' ? b.cards.length : 1), 0);
  let doneUnits = 0;
  const advance = (n = 1) => { doneUnits += n; bar.style.width = `${Math.min(100, (doneUnits / total) * 100)}%`; };

  async function saveSession() {
    session.seconds = Math.round((Date.now() - started) / 1000);
    session.reps = reps.length;
    session.updatedAt = Date.now();
    if (!st.startedAt) { st.startedAt = started; await store.save('startedAt'); }
    const i = st.sessions.findIndex((x) => x.id === session.id);
    if (i >= 0) st.sessions[i] = { ...session }; else st.sessions.push({ ...session });
    await store.save('sessions');
    saved = true;
    deps.onSaved?.();
  }

  (async () => {
    for (const block of plan.blocks) {
      if (!alive) return;
      bl.textContent = BLOCK_NAMES[block.type] || '';
      window.scrollTo(0, 0);
      if (block.type === 'checkin') await checkin(stage, session, st, store);
      else if (block.type === 'breathe') await breathe(stage, block, st, cleanups);
      else if (block.type === 'review') await review(stage, block, st, store, advance);
      else if (block.type === 'lesson') { await lesson(stage, block, st, store); session.lesson = block.id; await saveSession(); }
      else if (block.type === 'warmup') await warmup(stage, block, st, cleanups);
      else if (block.type === 'imagery') await imagery(stage, block, st, cleanups);
      else if (block.type === 'reps') {
        for (let i = 0; i < block.reps.length; i++) {
          if (!alive) return;
          bl.textContent = `${BLOCK_NAMES.reps} · ${i + 1} of ${block.reps.length}`;
          window.scrollTo(0, 0);
          const aar = i === block.reps.length - 1 && plan.kind === 'full';
          const rec = await runRep(stage, block.reps[i], { state: st, store, aar, cleanups });
          if (!rec || !alive) return;
          rec.sessionId = session.id;
          st.reps.push(rec);
          reps.push(rec);
          await store.save('reps');
          await saveSession();
          advance();
        }
        continue;
      } else if (block.type === 'debrief') await debrief(stage, block, session, st, store, reps);
      if (block.type !== 'review') advance();
    }
    if (!alive) return;
    await saveSession();
    bar.style.width = '100%';
    bl.textContent = 'Done';
    finish(stage, session, st, reps, deps);
  })().catch((err) => {
    console.error(err);
    if (alive) stage.innerHTML = `<p class="card warn">Something went wrong: ${esc(err.message)}</p><button class="btn" onclick="location.hash='#/home'">Back</button>`;
  });

  return () => {
    alive = false;
    cleanups.forEach((f) => { try { f(); } catch { /* ignore */ } });
    stopSpeaking();
    if (!saved && (reps.length || session.lesson)) saveSession();
  };
}

// ---------------- blocks ----------------

function checkin(el, session, st, store) {
  return new Promise((resolve) => {
    const pending = st.journal.filter((j) => j.kind === 'mission' && j.status === 'planned');
    const mission = pending.at(-1);
    el.innerHTML = `
      <h2>How are you, right now?</h2>
      <p><b>How wound up are you?</b></p><div data-x="t"></div>
      <p><b>Which word fits best?</b> <span class="muted small">Precise words help more than "fine" or "bad".</span></p>
      <div class="chips" data-x="f">${FEELINGS.map((f) => `<button type="button" class="chip" data-v="${f}">${f}</button>`).join('')}</div>
      <label class="row" style="margin-top:12px"><input type="checkbox" data-x="sleep" style="width:20px;height:20px"> <span>Under 6 hours' sleep last night</span></label>
      ${mission ? `<div class="card soft"><p><b>Your mission:</b> ${esc(mission.text)}</p><p class="small">Did you do it?</p><div data-x="m"></div><div data-x="m2" hidden><p class="small">You feared "${esc(mission.fear || 'it going badly')}" at ${mission.likelihood ?? '?'}%. Did it happen?</p><div data-x="mh"></div></div></div>` : ''}
      <button class="btn primary big" data-go disabled>Continue</button>`;
    const v = { t: null, f: null };
    const go = el.querySelector('[data-go]');
    scale(el.querySelector('[data-x="t"]'), { onPick: (n) => { v.t = n; go.disabled = false; } });
    el.querySelectorAll('[data-x="f"] .chip').forEach((b) => {
      b.onclick = () => { el.querySelectorAll('[data-x="f"] .chip').forEach((x) => x.classList.toggle('on', x === b)); v.f = b.dataset.v; };
    });
    if (mission) {
      choice(el.querySelector('[data-x="m"]'), [['done', 'Yes'], ['later', 'Not yet'], ['drop', 'Drop it']], {
        onPick: async (x) => {
          el.querySelector('[data-x="m2"]').hidden = x !== 'done';
          if (x === 'drop') { mission.status = 'dropped'; mission.updatedAt = Date.now(); await store.save('journal'); }
          if (x === 'done') {
            choice(el.querySelector('[data-x="mh"]'), [['no', 'No'], ['partly', 'A bit'], ['yes', 'Yes']], {
              onPick: async (h) => { Object.assign(mission, { status: 'done', happened: h, doneAt: Date.now(), updatedAt: Date.now() }); await store.save('journal'); },
            });
          }
        },
      });
    }
    go.onclick = () => {
      session.tensionBefore = v.t;
      session.feeling = v.f;
      session.sleepShort = el.querySelector('[data-x="sleep"]').checked;
      resolve();
    };
  });
}

function breathe(el, block, st, cleanups) {
  return new Promise((resolve) => {
    const pattern = block.pattern ? PATTERNS[block.pattern] : patternForDay(st.settings.breathPattern, sessionCount(st));
    const seconds = Math.round((block.minutes || 2) * 60);
    const intro = block.pattern === 'reset' ? PATTERNS.reset.how
      : `${pattern.how} ${currentPhase(st) >= 2 ? 'Then, silently: name what you feel, and "this is energy for this".' : ''}`;
    el.innerHTML = `<div data-b></div>`;
    const cleanup = renderBreathing(el.querySelector('[data-b]'), {
      pattern: block.pattern === 'reset' ? PATTERNS.reset : pattern, seconds, settings: st.settings,
      title: block.pattern === 'reset' ? 'Reset' : pattern.name, intro,
      onDone: () => { chime(); resolve(); },
    });
    cleanups.push(cleanup);
  });
}

async function review(el, block, st, store, advance) {
  const today = dayNumber();
  el.innerHTML = '';
  for (const id of block.cards) {
    const card = CARD_BY_ID.get(id);
    const story = id.startsWith('story-') ? st.stories.find((s) => `story-${s.id}` === id) : null;
    if (!card && !story) continue;
    // eslint-disable-next-line no-await-in-loop
    const grade = await new Promise((resolve) => {
      el.innerHTML = story ? `
        <div class="flash"><p class="muted small">Your story, from memory</p>
        <p class="q">Tell "${esc(story.title)}" out loud, in STAR, in about a minute.</p>
        <button class="btn big" data-show>I've told it. Show my notes</button>
        <div class="a" data-a hidden><p><b>S</b> ${esc(story.s)}</p><p><b>T</b> ${esc(story.t)}</p><p><b>A</b> ${esc(story.a)}</p><p><b>R</b> ${esc(story.r)}</p></div>
        <div data-g hidden></div></div>` : `
        <div class="flash"><p class="muted small">Say the answer out loud, then check</p>
        <p class="q">${esc(personal(card.q, st.settings.name))}</p>
        <button class="btn big" data-show>Show answer</button>
        <div class="a" data-a hidden>${esc(personal(card.a, st.settings.name))}</div>
        <div data-g hidden></div></div>`;
      el.querySelector('[data-show]').onclick = (e) => {
        e.target.hidden = true;
        el.querySelector('[data-a]').hidden = false;
        const g = el.querySelector('[data-g]');
        g.hidden = false;
        g.innerHTML = '<p class="small muted" style="margin-top:12px">How well did you remember it?</p><div></div>';
        choice(g.querySelector('div'), [['missed', 'Missed it'], ['partly', 'Partly'], ['good', 'Got it']], { onPick: resolve });
      };
    });
    const prev = st.cards[id] || newCard(id, today);
    st.cards[id] = gradeCard(prev, grade, today);
    await store.save('cards');
    advance();
  }
}

function lesson(el, block, st, store) {
  const l = LESSON_BY_ID.get(block.id);
  const fw = l.framework ? FRAMEWORK_BY_ID.get(l.framework) : null;
  const model = l.model || fw?.model;
  const ev = EVIDENCE[l.evidence];
  return new Promise((resolve) => {
    const phase = PHASES.find((p) => p.id === l.phase);
    const firstOfPhase = !Object.keys(st.lessons).some((id) => LESSON_BY_ID.get(id)?.phase === l.phase);
    el.innerHTML = `<div class="lesson">
      ${firstOfPhase ? `<div class="card soft"><p class="block-label" style="margin:0">Phase ${phase.id}: ${esc(phase.name)}</p><p>${esc(phase.blurb)}</p></div>` : ''}
      <h1>${esc(l.title)}</h1>
      <span class="tag ${ev.cls}">${esc(ev.label)}</span>
      ${l.body.map((p) => `<p>${esc(personal(p, st.settings.name))}</p>`).join('')}
      ${fw ? `<h3>${esc(fw.name)}: ${esc(fw.tagline)}</h3><ol class="steps">${fw.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${model ? `<div class="model"><p class="q">“${esc(model.q)}”</p><p>${esc(model.a)}</p></div>` : ''}
      <div class="card calm"><b>Try it:</b> ${esc(l.try)}</div>
      <button class="btn primary big" data-go>Got it</button></div>`;
    el.querySelector('[data-go]').onclick = async () => {
      st.lessons[l.id] = Date.now();
      for (const c of cardsForLesson(l.id, dayNumber())) if (!st.cards[c.id]) st.cards[c.id] = c;
      await store.save('lessons');
      await store.save('cards');
      resolve();
    };
  });
}

/** Warm-up games: rapid analogies, the conductor, conviction finishes. No scoring: the point is to speak before you're ready. */
function warmup(el, block, st, cleanups) {
  const rand = rng(hashString(`${todayKey()}:${st.sessions.length}:w`));
  const items = warmupItems(block.game, rand);
  let stopped = false;
  cleanups.push(() => { stopped = true; });
  return new Promise((resolve) => {
    const intro = {
      analogies: ['Rapid analogies', 'Two words appear. Out loud, within 5 seconds: "A is like B because…". Say the first thing that comes. Silly is fine. No retries.'],
      conviction: ['Conviction finishes', 'Finish each opener out loud in under 10 seconds. End firmly, on a full stop, not "so yeah…".'],
      conductor: ['The conductor', 'Talk about the topic for 70 seconds. A number from 1 to 10 sets your energy: 1 is barely awake, 10 is a rally. On "Breathe", stop and breathe out.'],
    }[block.game];
    el.innerHTML = `<h2>${intro[0]}</h2><p>${intro[1]}</p><p class="muted small">Warm-ups switch off the inner critic. Nobody is scoring this.</p>
      <button class="btn primary big" data-go>Start</button> <button class="btn ghost" data-skip>Skip warm-up</button>`;
    el.querySelector('[data-skip]').onclick = resolve;
    el.querySelector('[data-go]').onclick = async () => {
      if (block.game === 'conductor') {
        el.innerHTML = `<p class="prompt">${esc(items[0])}</p><div class="energy" data-e>5</div><p class="cue-line" data-c>Energy</p><div class="progress thin"><div style="width:0%"></div></div>`;
        const e = el.querySelector('[data-e]'), c = el.querySelector('[data-c]'), b = el.querySelector('.progress > div');
        for (let t = 0; t < 70 && !stopped; t += 7) {
          const breath = t > 0 && rand() < 0.2;
          e.textContent = breath ? '…' : String(1 + Math.floor(rand() * 10));
          c.textContent = breath ? 'Breathe' : 'Energy';
          b.style.width = `${(t / 70) * 100}%`;
          await sleep(7000);
        }
      } else {
        const per = block.game === 'conviction' ? 10 : 5;
        for (let i = 0; i < items.length && !stopped; i++) {
          const it = items[i];
          el.innerHTML = `<p class="muted center">${i + 1} of ${items.length}</p>
            <p class="game-word">${block.game === 'conviction' ? esc(it) : `${esc(it[0])}<br><span class="muted">is like</span><br>${esc(it[1])}`}</p>
            <div class="progress thin"><div style="width:100%;transition:width ${per}s linear"></div></div>
            <button class="btn ghost" data-next style="width:100%">Next</button>`;
          const bar = el.querySelector('.progress > div');
          requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '0%'; }));
          await new Promise((r) => { const t = setTimeout(r, per * 1000); el.querySelector('[data-next]').onclick = () => { clearTimeout(t); r(); }; });
        }
      }
      if (!stopped) chime();
      resolve();
    };
  });
}

/** Mental rehearsal (quiet sessions): a guided first-person run-through, including a wobble you recover from. */
function imagery(el, block, st, cleanups) {
  const p = block.prompt;
  const fw = FRAMEWORK_BY_ID.get(p.framework);
  const lines = [
    'Close your eyes if you can. Picture a real place where you might be asked this: the room, the people, the light.',
    `Someone asks you: "${p.prompt}"`,
    'Feel your heart speed up. That\'s energy. One long, slow breath out.',
    `Hear yourself give your point first, in one plain sentence.${fw ? ` Then follow ${fw.name}: ${fw.steps.map((x) => x.split(':')[0]).join(', ')}.` : ''}`,
    'Halfway through, a word won\'t come. Picture yourself pausing, breathing out, and saying "So, the key point is…". You carry on.',
    'Land your last line. Stop. Notice the silence is fine, and someone nods.',
  ];
  let stopped = false;
  cleanups.push(() => { stopped = true; });
  return new Promise((resolve) => {
    el.innerHTML = '<h2>Rehearse it in your head</h2><p class="muted">Mental rehearsal improves real performance, less than practising aloud but more than nothing. About 90 seconds.</p><button class="btn primary big" data-go>Start</button>';
    el.querySelector('[data-go]').onclick = async () => {
      for (let i = 0; i < lines.length && !stopped; i++) {
        el.innerHTML = `<p class="muted center">${i + 1} of ${lines.length}</p><p class="lead center" style="margin-top:24px">${esc(lines[i])}</p>
          <div class="progress thin"><div style="width:100%;transition:width 14s linear"></div></div>`;
        const bar = el.querySelector('.progress > div');
        requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '0%'; }));
        await sleep(14000);
      }
      if (!stopped) chime();
      resolve();
    };
  });
}

/** Wrap up: tension now, one focus for next time, an if-then plan, and (later) a real-world mission. */
function debrief(el, block, session, st, store, reps) {
  return new Promise((resolve) => {
    const active = st.plans.filter((p) => p.active !== false);
    const rand = rng(hashString(`${todayKey()}:m`));
    const missionText = MISSIONS[Math.floor(rand() * MISSIONS.length)];
    const hasPlanned = st.journal.some((j) => j.kind === 'mission' && j.status === 'planned');
    el.innerHTML = `
      <h2>Wrap up</h2>
      <p class="muted">Three slow breaths out before you go.</p>
      <p><b>How wound up are you now?</b></p><div data-x="t"></div>
      ${block.short ? '' : `<p><b>One thing to do next time</b></p>
        <input class="text" data-x="focus" placeholder="e.g. say my point in the first sentence" value="${esc(suggestFocus(reps))}">`}
      <h3>If-then plan</h3>
      ${active.length ? `<p class="small muted">Read one of your plans out loud, or write a new one for the next 24 hours.</p>
        <ul class="list">${active.slice(-3).map((p) => `<li><b>If</b> ${esc(p.if)}, <b>then</b> ${esc(p.then)}</li>`).join('')}</ul>` : '<p class="small muted">Decide now what you\'ll do in a tricky moment, so you don\'t have to think of it then.</p>'}
      <details ${active.length ? '' : 'open'}><summary>Write a new plan</summary>
        <label class="small">If… <input class="text" data-x="if" placeholder="e.g. my manager asks for an update at stand-up"></label>
        <label class="small">then I will… <input class="text" data-x="then" placeholder="e.g. breathe out once and use What, So what, Now what"></label>
      </details>
      ${block.mission && !hasPlanned ? `<h3>Mission</h3>
        <div class="card soft"><p><b>${esc(missionText)}</b></p>
        <p class="small">What are you afraid will happen?</p><input class="text" data-x="fear" placeholder="e.g. I'll go blank and look stupid">
        <p class="small">How likely?</p><div data-x="lik"></div>
        <label class="row small" style="margin-top:8px"><input type="checkbox" data-x="take" style="width:20px;height:20px"> I'll do this in the next day or two</label></div>` : ''}
      <button class="btn primary big" data-go disabled>Finish</button>`;
    const go = el.querySelector('[data-go]');
    let lik = null;
    scale(el.querySelector('[data-x="t"]'), { onPick: (n) => { session.tensionAfter = n; go.disabled = false; } });
    const likEl = el.querySelector('[data-x="lik"]');
    if (likEl) percent(likEl, { onPick: (n) => { lik = n; } });
    go.onclick = async () => {
      session.focus = el.querySelector('[data-x="focus"]')?.value.trim() || '';
      const pIf = el.querySelector('[data-x="if"]').value.trim();
      const pThen = el.querySelector('[data-x="then"]').value.trim();
      if (pIf && pThen) {
        st.plans.push({ id: uid(), at: Date.now(), updatedAt: Date.now(), if: pIf.replace(/^if\s+/i, ''), then: pThen.replace(/^then\s+(i will\s+)?/i, ''), active: true });
        await store.save('plans');
      }
      if (el.querySelector('[data-x="take"]')?.checked) {
        st.journal.push({ id: uid(), at: Date.now(), updatedAt: Date.now(), kind: 'mission', text: missionText, fear: el.querySelector('[data-x="fear"]').value.trim(), likelihood: lik, status: 'planned' });
        await store.save('journal');
      }
      resolve();
    };
  });
}

function suggestFocus(reps) {
  const r = reps.filter((x) => x.rubric);
  if (!r.length) return '';
  const lines = ['point', 'ending', 'example', 'structure', 'relevance', 'composure'];
  const labels = { point: 'say my point in the first sentence', ending: 'land a clear last line and stop', example: 'add one concrete example',
    structure: 'number my points as I go ("First…")', relevance: 'answer the actual question first', composure: 'breathe out before I start' };
  let worst = lines[0], low = Infinity;
  for (const k of lines) {
    const m = r.reduce((a, x) => a + (x.rubric[k] ?? 2), 0) / r.length;
    if (m < low) { low = m; worst = k; }
  }
  return low < 2 ? labels[worst] : '';
}

function finish(el, session, st, reps, deps) {
  const today = dayNumber();
  const goal = st.settings.weeklyGoal;
  const days = weekDays(st, today);
  const scored = reps.filter((r) => r.score != null);
  const solid = scored.filter((r) => r.score >= SUCCESS).length;
  const exp = expectancySummary(reps);
  const drop = session.tensionBefore != null && session.tensionAfter != null ? session.tensionBefore - session.tensionAfter : null;
  el.innerHTML = `
    <h1>Done for today.</h1>
    <div class="stat-row">
      <div><span class="num">${days}/${goal}</span><span class="lbl">days this week</span></div>
      <div><span class="num">${scored.length}</span><span class="lbl">${scored.length === 1 ? 'rep' : 'reps'}</span></div>
      <div><span class="num">${scored.length ? `${solid}` : '–'}</span><span class="lbl">solid (${SUCCESS}+/${RUBRIC_MAX})</span></div>
    </div>
    ${exp && exp.n ? `<p class="card calm">Today you predicted a ${exp.predicted}% chance of blanking or rambling, on average. It actually happened ${exp.happened}% of the time.</p>` : ''}
    ${drop != null && drop > 0 ? `<p class="muted">Tension: ${session.tensionBefore} → ${session.tensionAfter}.</p>` : ''}
    ${days >= goal ? '<p><b>Weekly goal met.</b> Any more this week is a bonus.</p>' : `<p class="muted">${plural(goal - days, 'more day')} this week meets your goal. Rest days are built in.</p>`}
    ${session.focus ? `<p>Next time: <b>${esc(session.focus)}</b></p>` : ''}
    <a class="btn primary big" href="#/home">Back to Today</a>`;
  deps.onFinish?.(session);
}
