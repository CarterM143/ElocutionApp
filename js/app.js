// Entry point: loads your data, routes between screens, and keeps sync and reminders up to date.
// Routes: #/home  #/session[/short|/quiet]  #/toolkit[/…]  #/moments[/…]  #/progress[/check]  #/settings

import * as store from './store.js';
import { buildSession, weekDays, goalWeeks, daysSinceLast, currentPhase, allowedTier, TIERS, totals, nextLesson } from './plan.js';
import { PHASES, LESSON_BY_ID, RESCUES } from './content.js';
import { pocketItems } from './prompts.js';
import { syncPocket } from './notify.js';
import { runSync } from './sync.js';
import { runSession } from './session.js';
import { renderToolkit, renderToolkitPage } from './toolkit.js';
import { renderMoments } from './journal.js';
import { renderProgress, checkDue } from './progress.js';
import { renderSettings } from './settings.js';
import { toast } from './ui.js';
import { esc, dayNumber, todayKey, keyToDay, weekOf, plural } from './util.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const st = store.state;
let cleanup = null;

// ---------------- sync & reminders ----------------

let syncing = null;
let lastSyncTry = 0;

/** Sync with the gist if it's set up. Throttled to once a minute unless forced; errors are kept for Settings. */
async function doSync({ force = false } = {}) {
  if (!st.settings.syncToken) return null;
  if (syncing) return syncing;
  if (!force && Date.now() - lastSyncTry < 60000) return null;
  if (!force && !navigator.onLine) return null;
  lastSyncTry = Date.now();
  syncing = (async () => {
    try {
      const r = await runSync(st, store);
      st.syncError = '';
      return r;
    } catch (err) {
      st.syncError = err.message || String(err);
      if (force) throw err;
      return null;
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

const doneToday = () => st.sessions.some((s) => s.day === todayKey());

/** Leave fresh reminder items for the service worker, and whether today's session is done. */
async function updatePocket() {
  try { await syncPocket(pocketItems(), doneToday() ? todayKey() : ''); } catch { /* reminders are optional */ }
}

let syncTimer = null;
const deps = {
  state: st,
  store,
  go: (route) => { if (location.hash === `#/${route}`) render(); else location.hash = `#/${route}`; },
  doSync,
  syncPocket: updatePocket,
  onSaved: () => {
    updatePocket();
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => doSync(), 3000);
  },
  onFinish: () => { updatePocket(); doSync({ force: false }); },
};

// ---------------- routing ----------------

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || 'home', sub: parts[1] || '', arg: parts.slice(2).join('/') };
}

function render() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* ignore */ } }
  cleanup = null;
  const r = route();
  const inSession = r.name === 'session';
  nav.hidden = inSession;
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('active', a.getAttribute('href') === `#/${r.name}`);
  window.scrollTo(0, 0);

  if (!st.settings.onboarded && !st.sessions.length && r.name !== 'settings') { nav.hidden = true; renderWelcome(); return; }

  let out;
  switch (r.name) {
    case 'session': out = runSession(app, ['short', 'quiet'].includes(r.sub) ? r.sub : 'full', deps); break;
    case 'toolkit': out = r.sub ? renderToolkitPage(app, r.sub, r.arg, deps) : renderToolkit(app, deps); break;
    case 'moments': out = renderMoments(app, r.sub, deps); break;
    case 'progress': out = renderProgress(app, r.sub, deps); break;
    case 'settings': out = renderSettings(app, deps); break;
    default: out = renderHome();
  }
  if (typeof out === 'function') cleanup = out;
  const h = app.querySelector('h1');
  document.title = h && r.name !== 'home' ? `${h.textContent.replace(/^[^\p{L}\p{N}]+/u, '')} · Composure` : 'Composure';
}

// ---------------- Today ----------------

const GAME_NAMES = { analogies: 'Rapid analogies', conductor: 'The conductor', conviction: 'Conviction finishes' };

function blockLine(b) {
  switch (b.type) {
    case 'checkin': return ['Check in: how wound up are you?', 1];
    case 'breathe': return b.pattern === 'reset' ? ['Quick reset breath', 1] : [`Breathe: ${b.minutes} minutes, slow out-breaths`, b.minutes];
    case 'review': return [`Recall ${plural(b.cards.length, 'card')}`, Math.max(1, b.cards.length * 0.5)];
    case 'lesson': return [`New: ${LESSON_BY_ID.get(b.id)?.title || 'lesson'}`, 2.5];
    case 'warmup': return [`Warm-up: ${GAME_NAMES[b.game] || 'speaking game'}`, 1.5];
    case 'reps': {
      const bench = !b.reps.some((x) => x.benchmark) ? '' : st.reps.some((x) => x.benchmark) ? ', including your monthly benchmark' : ', including a baseline recording';
      return [`${plural(b.reps.length, 'speaking rep')}${bench}`, b.reps.length * 2.5];
    }
    case 'imagery': return ['Rehearse one answer in your head', 2];
    case 'debrief': return [b.short ? 'One-line plan for next time' : 'Wrap up: what worked, one plan', b.short ? 1 : 2];
    default: return [b.type, 1];
  }
}

function greeting() {
  const h = new Date().getHours();
  const part = h < 5 ? 'Evening' : h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening';
  return st.settings.name ? `${part}, ${esc(st.settings.name)}.` : `${part}.`;
}

function weekDots(today) {
  const first = weekOf(today) * 7 - 3; // Monday
  const days = new Set(st.sessions.map((s) => keyToDay(s.day)));
  return Array.from({ length: 7 }, (_, i) => {
    const d = first + i;
    return `<i class="${days.has(d) ? 'on' : ''}${d === today ? ' today' : ''}" title="${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}"></i>`;
  }).join('');
}

function renderHome() {
  const today = dayNumber();
  const goal = st.settings.weeklyGoal;
  const days = weekDays(st, today);
  const streak = goalWeeks(st, today, goal);
  const gap = daysSinceLast(st, today);
  const phase = currentPhase(st);
  const ph = PHASES[phase - 1];
  const tier = allowedTier(st);
  const done = doneToday();
  const plan = buildSession(st, { kind: 'full' });
  const lines = plan.blocks.map(blockLine);
  const mins = Math.round(lines.reduce((a, [, m]) => a + m, 0));
  const missions = st.journal.filter((j) => j.kind === 'mission' && j.status === 'planned');
  const t = totals(st);
  const week = st.startedAt ? Math.floor((today - dayNumber(new Date(st.startedAt))) / 7) + 1 : 1;
  const lesson = nextLesson(st);

  let top = '';
  if (gap != null && gap >= 4) {
    top = `<div class="card calm"><b>Welcome back.</b> Gaps are normal and don't undo what you've learnt. Today starts one step easier, and steps back up as it goes well.</div>`;
  } else if (!st.sessions.length) {
    top = `<div class="card calm"><b>Day one.</b> Today: why your head goes when you're put on the spot, a breathing set that settles it, and your first short answers out loud. You'll need somewhere you can talk.</div>`;
  }

  app.innerHTML = `
    <h1>${greeting()}</h1>
    ${top}
    <div class="card">
      <div class="row" style="justify-content:space-between"><b>This week</b><span class="muted small">${days}/${goal} days${streak > 1 ? ` · ${streak} weeks in a row` : ''}</span></div>
      <div class="week">${weekDots(today)}</div>
      <p class="muted small" style="margin:6px 0 0">${days >= goal ? 'Goal met. Anything more is a bonus.' : `${plural(goal - days, 'more day')} meets your goal. Rest days are part of the plan.`}</p>
    </div>

    <div class="card">
      <div class="row" style="justify-content:space-between"><b>${done ? 'Done today ✓' : 'Today'}</b><span class="muted small">about ${mins} min</span></div>
      <p class="muted small" style="margin:2px 0 6px">Week ${week} · Phase ${phase}: ${esc(ph.name)} · Pressure P${tier} ${esc(TIERS[tier].name)}</p>
      <ul class="plan-list">${lines.map(([text, m]) => `<li><span>${esc(text)}</span><span class="min">${m < 1 ? '<1' : Math.round(m)} min</span></li>`).join('')}</ul>
      <div class="btn-col">
        <a class="btn ${done ? '' : 'primary big'}" href="#/session">${done ? 'Go again' : 'Start'}</a>
        <div class="row" style="gap:8px">
          <a class="btn ghost small" style="flex:1" href="#/session/short">Only 5 minutes</a>
          <a class="btn ghost small" style="flex:1" href="#/session/quiet">Can't talk out loud</a>
        </div>
      </div>
      <p class="muted small" style="margin:8px 0 0">${done ? 'Today already counts.' : 'Short and quiet sessions count fully towards your week.'}${st.settings.anchor ? ` Your slot: ${esc(st.settings.anchor)}.` : ''}</p>
    </div>

    ${missions.length ? `<a class="card soft item-link" href="#/moments/${missions[0].id}" style="display:block;text-decoration:none;color:inherit"><b>Mission in progress:</b> ${esc(missions[0].text)}<br><span class="muted small">Done it? Tap to log how it went.</span></a>` : ''}
    ${st.sessions.length >= 3 && checkDue(st, today) ? `<a class="card soft" href="#/progress/check" style="display:block;text-decoration:none;color:inherit"><b>Monthly check-in</b> (2 minutes)<br><span class="muted small">Six questions on how pressure has felt lately, to set against your speaking numbers.</span></a>` : ''}

    <h2>When your head goes</h2>
    <div class="tiles">${RESCUES.slice(0, 3).map((x) => `<a href="#/toolkit/rescue/${x.id}"><span class="ic">${x.icon}</span><b>${esc(x.title)}</b></a>`).join('')}
      <a href="#/moments/new"><span class="ic">📝</span><b>Log a moment</b></a></div>

    ${t.sessions ? `<p class="muted small center" style="margin-top:18px">${plural(t.sessions, 'session')} · ${plural(t.reps, 'rep')} · ${plural(t.fearsDisconfirmed, 'fear')} that didn't come true${lesson ? '' : ' · every lesson learnt'}</p>` : ''}
    ${st.syncError ? `<p class="small center" style="color:var(--bad)">Sync didn't work last time. <a href="#/settings">Settings</a></p>` : ''}`;
}

// ---------------- first run ----------------

function renderWelcome() {
  const s = st.settings;
  app.innerHTML = `
    <h1>Composure</h1>
    <p>About 20 minutes a day of training to think clearly and say what you mean when you're under pressure, and to keep your cool.</p>
    <div class="card soft">
      <p style="margin-top:0"><b>How it works.</b> When you feel judged or out of control, stress chemistry takes the thinking part of your brain partly offline, and you fall back on habits. So you'll practise a few small, simple habits until they're automatic: a breath that settles you, and short answer shapes. Then the pressure goes up, step by step.</p>
      <p style="margin-bottom:0"><b>What to expect.</b> Most people notice calmer starts within a couple of weeks. Making it automatic takes around two months of regular practice. Missed days don't reset anything.</p>
    </div>
    <form class="form" data-f>
      <label>What should the app call you? <input type="text" name="name" value="${esc(s.name)}" autocomplete="given-name" placeholder="Your first name"></label>
      <p class="help">Used for talking to yourself by name ("Sam, you know this"), which calms people better than "I".</p>
      <label>When will you practise? <input type="text" name="anchor" value="${esc(s.anchor)}" placeholder="e.g. after I park at work"></label>
      <p class="help">Tie it to something you already do every day. That's how habits stick.</p>
      <label>Days a week <output data-o>${s.weeklyGoal}</output></label>
      <input type="range" name="weeklyGoal" min="3" max="7" value="${s.weeklyGoal}">
      <p class="help">Five is a good target. Rest days are built in, and a 5-minute session counts.</p>
      <p class="small muted" style="margin-top:16px">This is skills training, not therapy. If nerves or anger are badly affecting your life, a CBT-trained professional can help. Your data stays on this device unless you turn on sync.</p>
      <button class="btn primary big" type="submit">Begin</button>
    </form>`;
  const f = app.querySelector('[data-f]');
  f.weeklyGoal.oninput = () => { app.querySelector('[data-o]').textContent = f.weeklyGoal.value; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    s.name = f.name.value.trim().slice(0, 40);
    s.anchor = f.anchor.value.trim().slice(0, 80);
    s.weeklyGoal = Number(f.weeklyGoal.value);
    s.onboarded = true;
    await store.saveSettings();
    deps.go('home');
  };
}

// ---------------- boot ----------------

async function boot() {
  try {
    await store.load();
  } catch (err) {
    app.innerHTML = `<h1>Couldn't open your data</h1><p>${esc(err.message)}</p><p class="muted">Private browsing can block storage. Try opening the app normally.</p>`;
    return;
  }
  if (st.sessions.length && !st.settings.onboarded) { st.settings.onboarded = true; store.saveSettings(); }
  store.requestPersistence().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.addEventListener('hashchange', render);
  render();
  updatePocket();
  const r = await doSync();
  if (r?.changed && ['home', 'progress'].includes(route().name)) { render(); toast('Picked up changes from your other device'); }
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') { updatePocket(); doSync({ force: false }); return; }
    const x = await doSync();
    if (x?.changed && ['home', 'progress'].includes(route().name)) render();
  });
}

boot();
