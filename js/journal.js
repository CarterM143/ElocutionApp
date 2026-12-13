// Moments: short after-action reviews of real situations (structured debriefs improve performance by about
// two-thirds of a standard deviation), and missions: small real-world challenges at the top of the pressure ladder.

import { MISSIONS } from './prompts.js';
import { scale, percent, choice, toast } from './ui.js';
import { esc, uid } from './util.js';

const fmtDate = (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export function renderMoments(app, arg, deps) {
  if (arg === 'new') return renderNew(app, deps);
  if (arg === 'mission') return renderNewMission(app, deps);
  if (arg) return renderOne(app, arg, deps);
  const st = deps.state;
  const missions = st.journal.filter((j) => j.kind === 'mission');
  const planned = missions.filter((m) => m.status === 'planned');
  const moments = st.journal.filter((j) => j.kind !== 'mission').slice().reverse();
  const done = missions.filter((m) => m.status === 'done');
  const disc = done.filter((m) => m.happened !== 'yes').length;
  app.innerHTML = `<h1>Moments</h1>
    <p class="muted">Real life is where this counts. Log a moment when your head went, or when you kept it, in about two minutes. Missions are small real challenges you choose.</p>
    <div class="btn-col"><a class="btn primary" href="#/moments/new">Log a moment</a><a class="btn" href="#/moments/mission">Set a mission</a></div>
    ${planned.length ? `<h2 style="margin-top:20px">Missions in progress</h2><ul class="list">${planned.map((m) => `<li><a class="item" href="#/moments/${m.id}"><span class="grow"><b>${esc(m.text)}</b><br><span class="meta">Set ${fmtDate(m.at)}${m.likelihood != null ? ` · feared ${m.likelihood}%` : ''}</span></span>›</a></li>`).join('')}</ul>` : ''}
    ${done.length ? `<p class="card calm">${done.length} mission${done.length === 1 ? '' : 's'} done. The feared outcome didn't fully happen in ${disc}.</p>` : ''}
    <h2 style="margin-top:20px">Moments</h2>
    <ul class="list">${moments.map((m) => `<li><a class="item" href="#/moments/${m.id}"><span class="grow"><b>${esc(m.what || 'Moment')}</b><br><span class="meta">${fmtDate(m.at)}${m.peak != null ? ` · peak ${m.peak}/10` : ''}${m.head ? ` · head ${m.head === 'kept' ? 'kept' : m.head === 'partly' ? 'wobbled' : 'went'}` : ''}</span></span>›</a></li>`).join('') || '<li class="muted">Nothing logged yet.</li>'}</ul>`;
}

function renderNew(app, deps) {
  const { state: st, store } = deps;
  const v = { peak: null, head: null };
  app.innerHTML = `<a class="back" href="#/moments">‹ Moments</a><h1>Log a moment</h1>
    <div class="form">
      <label>What happened? <input type="text" data-k="what" placeholder="e.g. Asked for my view in the budget meeting"></label>
      <label>How wound up did you get, at the peak?</label><div data-x="peak"></div>
      <label>Did your head go?</label><div data-x="head"></div>
      <label>What did you notice first? <span class="help">Body signs: heat, jaw, heart, voice</span><input type="text" data-k="signs" placeholder="e.g. face went hot, started talking fast"></label>
      <label>What did you do or say? <textarea data-k="did"></textarea></label>
      <label>What worked, even a little? <textarea data-k="worked"></textarea></label>
      <label>Next time, I'll… <input type="text" data-k="next" placeholder="e.g. breathe out first and give my point in one sentence"></label>
      <label class="switch"><input type="checkbox" data-plan checked> Turn "next time" into an if-then plan</label>
      <button class="btn primary big" data-save>Save</button>
    </div>`;
  scale(app.querySelector('[data-x="peak"]'), { onPick: (n) => { v.peak = n; } });
  choice(app.querySelector('[data-x="head"]'), [['kept', 'Kept it'], ['partly', 'Wobbled'], ['went', 'It went']], { onPick: (x) => { v.head = x; } });
  app.querySelector('[data-save]').onclick = async () => {
    const m = { id: uid(), at: Date.now(), updatedAt: Date.now(), kind: 'moment', ...v };
    app.querySelectorAll('[data-k]').forEach((x) => { m[x.dataset.k] = x.value.trim(); });
    if (!m.what) return toast('Add a few words about what happened.');
    st.journal.push(m);
    await store.save('journal');
    if (m.next && app.querySelector('[data-plan]').checked) {
      st.plans.push({ id: uid(), at: Date.now(), updatedAt: Date.now(), if: m.what.toLowerCase().startsWith('when') ? m.what : `I'm in a moment like "${m.what}"`, then: m.next.replace(/^i'?ll\s+/i, ''), active: true });
      await store.save('plans');
    }
    toast('Saved. Reviewing it like this is what turns a bad moment into a better next time.');
    deps.go('moments');
  };
}

function renderNewMission(app, deps) {
  const { state: st, store } = deps;
  let text = MISSIONS[0];
  let lik = null;
  app.innerHTML = `<a class="back" href="#/moments">‹ Moments</a><h1>Set a mission</h1>
    <p class="muted">Small, real and a bit uncomfortable. Pick one or write your own.</p>
    <div class="chips" data-m>${MISSIONS.map((m, i) => `<button class="chip${i === 0 ? ' on' : ''}" data-i="${i}">${esc(m)}</button>`).join('')}</div>
    <div class="form">
      <label>Or your own <input type="text" data-own placeholder="e.g. Ask my question at Thursday's all-hands"></label>
      <label>What are you afraid will happen? <input type="text" data-fear placeholder="e.g. I'll freeze and everyone will notice"></label>
      <label>How likely is that?</label><div data-lik></div>
      <button class="btn primary big" data-save>Set mission</button>
    </div>`;
  app.querySelectorAll('[data-m] .chip').forEach((b) => {
    b.onclick = () => { app.querySelectorAll('[data-m] .chip').forEach((x) => x.classList.toggle('on', x === b)); text = MISSIONS[Number(b.dataset.i)]; };
  });
  percent(app.querySelector('[data-lik]'), { onPick: (n) => { lik = n; } });
  app.querySelector('[data-save]').onclick = async () => {
    const own = app.querySelector('[data-own]').value.trim();
    st.journal.push({ id: uid(), at: Date.now(), updatedAt: Date.now(), kind: 'mission', text: own || text, fear: app.querySelector('[data-fear]').value.trim(), likelihood: lik, status: 'planned' });
    await store.save('journal');
    toast('Mission set. Your next check-in will ask how it went.');
    deps.go('moments');
  };
}

function renderOne(app, id, deps) {
  const { state: st, store } = deps;
  const m = st.journal.find((x) => x.id === id);
  if (!m) return renderMoments(app, null, deps);
  if (m.kind === 'mission') {
    app.innerHTML = `<a class="back" href="#/moments">‹ Moments</a><h1>Mission</h1>
      <div class="card"><p class="lead"><b>${esc(m.text)}</b></p>
      ${m.fear ? `<p>Feared: "${esc(m.fear)}"${m.likelihood != null ? `, ${m.likelihood}% likely` : ''}</p>` : ''}
      <p class="muted small">Set ${fmtDate(m.at)} · ${m.status}${m.happened ? ` · feared outcome: ${m.happened === 'no' ? "didn't happen" : m.happened === 'partly' ? 'partly' : 'happened'}` : ''}</p></div>
      ${m.status === 'planned' ? `<h3>Done it?</h3><p>Did the feared outcome happen?</p><div data-h></div>
        <label class="form"><span class="small">What actually happened? (optional)</span><textarea class="text" data-note></textarea></label>
        <button class="btn primary big" data-done disabled>Mark done</button>` : ''}
      <button class="btn danger" data-del style="margin-top:16px">Delete</button>`;
    let h = null;
    const btn = app.querySelector('[data-done]');
    if (btn) {
      choice(app.querySelector('[data-h]'), [['no', 'No'], ['partly', 'A bit'], ['yes', 'Yes']], { onPick: (x) => { h = x; btn.disabled = false; } });
      btn.onclick = async () => {
        Object.assign(m, { status: 'done', happened: h, note: app.querySelector('[data-note]').value.trim(), doneAt: Date.now(), updatedAt: Date.now() });
        await store.save('journal');
        toast(h === 'yes' ? 'Logged. You did it anyway, and that\'s the training.' : 'Logged. The fear was bigger than the reality.');
        deps.go('moments');
      };
    }
  } else {
    app.innerHTML = `<a class="back" href="#/moments">‹ Moments</a><h1>${esc(m.what)}</h1>
      <p class="muted small">${fmtDate(m.at)}${m.peak != null ? ` · peak ${m.peak}/10` : ''}</p>
      ${[['signs', 'Noticed first'], ['did', 'What I did'], ['worked', 'What worked'], ['next', 'Next time']].filter(([k]) => m[k]).map(([k, l]) => `<h3>${l}</h3><p>${esc(m[k])}</p>`).join('')}
      <button class="btn danger" data-del style="margin-top:16px">Delete</button>`;
  }
  app.querySelector('[data-del]').onclick = async () => {
    if (!confirm('Delete this?')) return;
    st.journal = st.journal.filter((x) => x.id !== id);
    st.deleted.push(id);
    await Promise.all([store.save('journal'), store.save('deleted')]);
    deps.go('moments');
  };
}
