// Toolkit: rescue tools for the moment your head goes, the framework library, phrases, your stories and
// if-then plans, extra breathing, and a single practice rep on any situation.

import { RESCUES, FRAMEWORKS, FRAMEWORK_BY_ID, SITUATIONS, PHRASES, LESSONS, LESSON_BY_ID, EVIDENCE, PHASES } from './content.js';
import { PROMPTS, SITUATION_FRAMEWORK } from './prompts.js';
import { PATTERNS, renderBreathing, breathsPerMinute, chime } from './breathe.js';
import { runRep } from './drills.js';
import { allowedTier, newCard } from './plan.js';
import { personal, toast } from './ui.js';
import { esc, uid, dayNumber, pick } from './util.js';

export function renderToolkit(app, deps) {
  const { state: st } = deps;
  app.innerHTML = `
    <h1>Toolkit</h1>
    <h2>Right now</h2>
    <div class="tiles">${RESCUES.map((r) => `<a href="#/toolkit/rescue/${r.id}"><span class="ic">${r.icon}</span><b>${esc(r.title)}</b><small>${esc(r.when)}</small></a>`).join('')}
      <a href="#/toolkit/timeout"><span class="ic">⏲️</span><b>Time-out timer</b><small>20 minutes away, then come back to it.</small></a></div>
    <h2>Answer shapes</h2>
    <div class="tiles">${SITUATIONS.map((s) => `<a href="#/toolkit/situation/${s.id}"><span class="ic">${s.icon}</span><b>${esc(s.name)}</b><small>${esc(s.frameworks.map((f) => FRAMEWORK_BY_ID.get(f).name).join(' · '))}</small></a>`).join('')}</div>
    <h2>Yours</h2>
    <div class="tiles">
      <a href="#/toolkit/plans"><span class="ic">🔁</span><b>If-then plans</b><small>${st.plans.filter((p) => p.active !== false).length} active</small></a>
      <a href="#/toolkit/stories"><span class="ic">📚</span><b>My stories</b><small>${st.stories.length} ready for "tell me about a time…"</small></a>
      <a href="#/toolkit/phrases"><span class="ic">🗣️</span><b>Phrases</b><small>Buying time, linking, landing, recovering</small></a>
      <a href="#/toolkit/lessons"><span class="ic">📖</span><b>Lessons</b><small>${Object.keys(st.lessons).length} of ${LESSONS.length} learnt</small></a>
    </div>
    <h2>Extra practice</h2>
    <p class="muted small">Optional. Doesn't affect your weekly goal.</p>
    <div class="tiles">
      <a href="#/toolkit/breathe/sigh"><span class="ic">🌬️</span><b>5 min cyclic sighing</b><small>The daily set from the trial</small></a>
      <a href="#/toolkit/breathe/resonance"><span class="ic">〰️</span><b>Slow breathing</b><small>${breathsPerMinute(PATTERNS.resonance)} breaths a minute, 5 minutes</small></a>
      <a href="#/toolkit/practice"><span class="ic">🎤</span><b>One more rep</b><small>A single rep at your level</small></a>
    </div>`;
}

export function renderToolkitPage(app, sub, arg, deps) {
  switch (sub) {
    case 'rescue': return renderRescue(app, arg, deps);
    case 'timeout': return renderTimeout(app, deps);
    case 'situation': return renderSituation(app, arg, deps);
    case 'plans': return renderPlans(app, deps);
    case 'stories': return renderStories(app, arg, deps);
    case 'phrases': return renderPhrases(app);
    case 'lessons': return renderLessons(app, arg, deps);
    case 'breathe': return renderExtraBreath(app, arg, deps);
    case 'practice': return renderPractice(app, arg, deps);
    default: return renderToolkit(app, deps);
  }
}

const back = '<a class="back" href="#/toolkit">‹ Toolkit</a>';

/** Step-by-step rescue: big text, one step at a time, with a quick reset breath built in. */
function renderRescue(app, id, deps) {
  const r = RESCUES.find((x) => x.id === id);
  if (!r) return renderToolkit(app, deps);
  const name = deps.state.settings.name;
  let i = 0;
  let cleanup = null;
  const draw = () => {
    cleanup?.();
    cleanup = null;
    const step = r.steps[i];
    app.innerHTML = `${back}
      <h1>${r.icon} ${esc(r.title)}</h1>
      <div class="progress thin"><div style="width:${((i + 1) / r.steps.length) * 100}%"></div></div>
      <p class="muted small">Step ${i + 1} of ${r.steps.length}</p>
      <div class="card"><p class="rescue-step">${esc(personal(step.do, name))}</p><p class="rescue-why">${esc(personal(step.why, name))}</p></div>
      ${/breath|sigh/i.test(step.do) ? '<div data-br></div>' : ''}
      ${id === 'before' && i === 3 && deps.state.plans.length ? `<ul class="list">${deps.state.plans.filter((p) => p.active !== false).slice(-4).map((p) => `<li><b>If</b> ${esc(p.if)}, <b>then</b> ${esc(p.then)}</li>`).join('')}</ul>` : ''}
      ${id === 'before' && i === 2 ? '<input class="text" placeholder="My headline: the one sentence I want them to hear">' : ''}
      <div class="row" style="margin-top:12px">
        ${i > 0 ? '<button class="btn" data-prev>Back</button>' : ''}
        <button class="btn primary grow" data-next>${i < r.steps.length - 1 ? 'Next' : 'Done'}</button>
      </div>
      ${id === 'after' && i === r.steps.length - 1 ? '<a class="btn big" href="#/moments/new">Log it in Moments</a>' : ''}
      ${id === 'temper' && i === r.steps.length - 1 ? '<a class="btn big" href="#/toolkit/timeout">Start a 20-minute time-out</a>' : ''}`;
    const br = app.querySelector('[data-br]');
    if (br) {
      br.innerHTML = '<button class="btn calm big">Breathe with me (30 s)</button>';
      br.querySelector('button').onclick = () => {
        cleanup = renderBreathing(br, { pattern: { ...PATTERNS.reset, steps: PATTERNS.reset.steps.slice(0, 8) }, settings: deps.state.settings, intro: ' ', onDone: () => { chime(); } });
      };
    }
    app.querySelector('[data-prev]')?.addEventListener('click', () => { i--; draw(); });
    app.querySelector('[data-next]').onclick = () => { if (i < r.steps.length - 1) { i++; draw(); window.scrollTo(0, 0); } else deps.go('toolkit'); };
  };
  draw();
  return () => cleanup?.();
}

/** A real time-out: 20 minutes doing something absorbing, then a nudge to go back calmly. */
function renderTimeout(app, deps) {
  const KEY = 'composure-timeout-until';
  let until = Number(localStorage.getItem(KEY) || 0);
  let t = 0;
  const draw = () => {
    const left = Math.max(0, Math.round((until - Date.now()) / 1000));
    if (!until || left <= 0) {
      const finished = until && left <= 0;
      app.innerHTML = `${back}<h1>⏲️ Time-out</h1>
        ${finished ? '<div class="card calm"><p><b>Twenty minutes is up.</b></p><p>Check in: is your body settled? If yes, go back and open with a loop: "Let me check I understood you…". If not, take a bit longer. That\'s fine.</p></div>' : ''}
        <p>Say it calmly, with a time to come back: <b>"I want to sort this out properly. I need 20 minutes. Can we pick it up at ${new Date(Date.now() + 20 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}?"</b></p>
        <p class="muted">Then do something absorbing: walk, tidy, a task with your hands. Don't replay the argument, which keeps you wound up. Venting makes it worse, not better.</p>
        <button class="btn primary big" data-go>Start 20 minutes</button>`;
      app.querySelector('[data-go]').onclick = () => { until = Date.now() + 20 * 60000; localStorage.setItem(KEY, String(until)); draw(); };
      if (finished) localStorage.removeItem(KEY);
      return;
    }
    app.innerHTML = `${back}<h1>⏲️ Time-out</h1>
      <div class="timer-big">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</div>
      <p class="center muted">Do something absorbing. Not the argument.</p>
      <div data-br></div>
      <button class="btn ghost" data-stop style="width:100%">End early</button>`;
    app.querySelector('[data-stop]').onclick = () => { until = 0; localStorage.removeItem(KEY); draw(); };
    t = setTimeout(draw, 1000);
  };
  draw();
  return () => clearTimeout(t);
}

function renderSituation(app, id, deps) {
  const s = SITUATIONS.find((x) => x.id === id);
  if (!s) return renderToolkit(app, deps);
  const fws = s.frameworks.map((f) => FRAMEWORK_BY_ID.get(f));
  app.innerHTML = `${back}<h1>${s.icon} ${esc(s.name)}</h1>
    ${fws.map((f) => `<div class="card"><h2>${esc(f.name)}</h2><p class="muted">${esc(f.tagline)}</p>
      <ol class="steps">${f.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="model"><p class="q">“${esc(f.model.q)}”</p><p>${esc(f.model.a)}</p></div></div>`).join('')}
    <p class="muted small">These shapes are widely taught in speech coaching. They haven't been tested against each other; their value is giving a stressed mind a small, ready-made path.</p>
    <a class="btn primary big" href="#/toolkit/practice/${id}">Practise one now</a>`;
}

function renderPhrases(app) {
  app.innerHTML = `${back}<h1>🗣️ Phrases</h1>
    <p class="muted">Signposts, not scripts. They make starting, linking and finishing easier when your head is full. Read a group out loud now and then so they come easily.</p>
    ${PHRASES.map((g) => `<div class="card"><h3>${esc(g.group)}</h3><ul>${g.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}`;
}

function renderLessons(app, id, deps) {
  const st = deps.state;
  if (id && LESSON_BY_ID.has(id) && st.lessons[id]) {
    const l = LESSON_BY_ID.get(id);
    const fw = l.framework ? FRAMEWORK_BY_ID.get(l.framework) : null;
    const model = l.model || fw?.model;
    app.innerHTML = `<a class="back" href="#/toolkit/lessons">‹ Lessons</a><div class="lesson"><h1>${esc(l.title)}</h1>
      <span class="tag ${EVIDENCE[l.evidence].cls}">${esc(EVIDENCE[l.evidence].label)}</span>
      ${l.body.map((p) => `<p>${esc(personal(p, st.settings.name))}</p>`).join('')}
      ${fw ? `<ol class="steps">${fw.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${model ? `<div class="model"><p class="q">“${esc(model.q)}”</p><p>${esc(model.a)}</p></div>` : ''}</div>`;
    return;
  }
  app.innerHTML = `${back}<h1>📖 Lessons</h1>
    ${PHASES.map((p) => `<h3>Phase ${p.id}: ${esc(p.name)} <span class="muted small">weeks ${p.weeks}</span></h3><ul class="list">${LESSONS.filter((l) => l.phase === p.id).map((l) =>
      st.lessons[l.id] ? `<li><a class="item" href="#/toolkit/lessons/${l.id}"><span class="grow">${esc(l.title)}</span><span class="tag ${EVIDENCE[l.evidence].cls}">${esc(EVIDENCE[l.evidence].label)}</span></a></li>`
        : `<li class="muted">🔒 ${esc(l.title)}</li>`).join('')}</ul>`).join('')}
    <p class="muted small">Lessons unlock as you complete sessions, not by date, so a missed day never skips anything.</p>`;
}

function renderPlans(app, deps) {
  const { state: st, store } = deps;
  const draw = () => {
    const active = st.plans.filter((p) => p.active !== false);
    app.innerHTML = `${back}<h1>🔁 If-then plans</h1>
      <p class="muted">Deciding in advance what you'll do in a tricky moment is one of the best-supported ways to change behaviour. Make the "if" specific: when, where, what you'll notice.</p>
      <ul class="list">${active.map((p) => `<li><div class="spread"><span class="grow"><b>If</b> ${esc(p.if)}, <b>then</b> ${esc(p.then)}</span><button class="btn ghost small" data-del="${p.id}" aria-label="Retire plan">✕</button></div></li>`).join('') || '<li class="muted">No plans yet.</li>'}</ul>
      <div class="card form"><h3>New plan</h3>
        <label>If… <input type="text" data-if placeholder="e.g. I feel my face go hot when asked a question"></label>
        <label>then I will… <input type="text" data-then placeholder="e.g. breathe out once and say my point in one sentence"></label>
        <p class="help">Ideas: "…someone interrupts me → finish my sentence, then invite theirs." "…I lose my thread → pause and say 'So the key point is…'." "…I feel the heat rising in an argument → two long out-breaths and loop back what they said."</p>
        <button class="btn primary" data-add>Add plan</button></div>`;
    app.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = async () => {
        const p = st.plans.find((x) => x.id === b.dataset.del);
        p.active = false; p.updatedAt = Date.now();
        await store.save('plans'); draw();
      };
    });
    app.querySelector('[data-add]').onclick = async () => {
      const i = app.querySelector('[data-if]').value.trim(), t = app.querySelector('[data-then]').value.trim();
      if (!i || !t) return toast('Fill in both halves.');
      st.plans.push({ id: uid(), at: Date.now(), updatedAt: Date.now(), if: i.replace(/^if\s+/i, ''), then: t.replace(/^then\s+(i will\s+)?/i, ''), active: true });
      await store.save('plans'); draw();
    };
  };
  draw();
}

/** Your true stories as STAR notes; each becomes a spaced "tell it from memory" review item. */
function renderStories(app, id, deps) {
  const { state: st, store } = deps;
  if (id) {
    const story = id === 'new' ? { id: uid(), title: '', s: '', t: '', a: '', r: '' } : st.stories.find((x) => x.id === id);
    if (!story) return renderStories(app, null, deps);
    app.innerHTML = `<a class="back" href="#/toolkit/stories">‹ My stories</a><h1>${id === 'new' ? 'New story' : 'Edit story'}</h1>
      <div class="form">
        <label>Short title <input type="text" data-k="title" value="${esc(story.title)}" placeholder="e.g. The wrong price sheet"></label>
        <label>Situation <textarea data-k="s" placeholder="Where and when, in one line">${esc(story.s)}</textarea></label>
        <label>Task <textarea data-k="t" placeholder="What you had to do">${esc(story.t)}</textarea></label>
        <label>Action <textarea data-k="a" placeholder="What YOU did: the most detail goes here">${esc(story.a)}</textarea></label>
        <label>Result <textarea data-k="r" placeholder="What happened, and what you learned">${esc(story.r)}</textarea></label>
        <p class="help">Good for: a success, a mistake, a conflict, learning fast, leading, a hard decision.</p>
        <button class="btn primary big" data-save>Save</button>
        ${id !== 'new' ? '<button class="btn danger" data-del style="margin-top:12px">Delete story</button>' : ''}
      </div>`;
    app.querySelector('[data-save]').onclick = async () => {
      app.querySelectorAll('[data-k]').forEach((x) => { story[x.dataset.k] = x.value.trim(); });
      if (!story.title) return toast('Give it a short title.');
      story.updatedAt = Date.now();
      if (id === 'new') {
        story.at = Date.now();
        st.stories.push(story);
        st.cards[`story-${story.id}`] = newCard(`story-${story.id}`, dayNumber());
        await store.save('cards');
      }
      await store.save('stories');
      deps.go('toolkit/stories');
    };
    app.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (!confirm('Delete this story?')) return;
      st.stories = st.stories.filter((x) => x.id !== story.id);
      delete st.cards[`story-${story.id}`];
      st.deleted.push(story.id);
      await Promise.all([store.save('stories'), store.save('cards'), store.save('deleted')]);
      deps.go('toolkit/stories');
    });
    return;
  }
  app.innerHTML = `${back}<h1>📚 My stories</h1>
    <p class="muted">Stories are the hardest thing to recall under pressure, so prepare 5 to 8 true ones as STAR notes. Each one comes back now and then for you to tell from memory, which keeps it ready.</p>
    <ul class="list">${st.stories.map((x) => `<li><a class="item" href="#/toolkit/stories/${x.id}"><span class="grow"><b>${esc(x.title)}</b><br><span class="meta">${esc(x.r || x.s).slice(0, 90)}</span></span>›</a></li>`).join('') || '<li class="muted">None yet.</li>'}</ul>
    <a class="btn primary big" href="#/toolkit/stories/new">Add a story</a>`;
}

function renderExtraBreath(app, id, deps) {
  const p = PATTERNS[id] || PATTERNS.sigh;
  app.innerHTML = `${back}<div data-b></div>`;
  return renderBreathing(app.querySelector('[data-b]'), {
    pattern: p, seconds: 300, settings: deps.state.settings, title: p.name,
    onDone: () => { chime(); app.querySelector('[data-b]').innerHTML = '<p class="card calm center">Done. Nicely breathed.</p><a class="btn big" href="#/toolkit">Back to Toolkit</a>'; },
  });
}

/** One extra rep (not part of a session). Saved to your history like any other. */
function renderPractice(app, situation, deps) {
  const { state: st, store } = deps;
  const sits = SITUATIONS.map((s) => s.id);
  const sit = sits.includes(situation) ? situation : 'opinion';
  const cleanups = [];
  app.innerHTML = `${back}<div data-r></div>`;
  const tier = Math.min(allowedTier(st, dayNumber()), 3);
  const prompt = pick(PROMPTS[sit].filter((p) => p.level <= (tier <= 1 ? 1 : tier <= 2 ? 2 : 3))).text;
  const type = sit === 'challenged' ? 'challenge' : sit === 'conflict' ? 'conflict' : 'answer';
  runRep(app.querySelector('[data-r]'), { type, situation: sit, framework: SITUATION_FRAMEWORK[sit], prompt, tier }, { state: st, store, cleanups })
    .then(async (rec) => {
      if (!rec) return;
      rec.extra = true;
      st.reps.push(rec);
      await store.save('reps');
      app.querySelector('[data-r]').innerHTML = '<p class="card calm">Saved. Extra practice counts towards your totals.</p><a class="btn primary big" href="#/toolkit/practice/' + sit + '">Another</a><a class="btn big" href="#/toolkit">Back to Toolkit</a>';
    });
  return () => cleanups.forEach((f) => f());
}

export { FRAMEWORKS };
