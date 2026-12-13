// Progress: compared with your own baseline only, smoothed (7-rep rolling median), and split by pressure level
// so a harder week never looks like going backwards. The headline is the "pressure gap".

import { currentPhase, allowedTier, TIERS, PHASE_MAX_TIER, weekDays, goalWeeks, totals, expectancySummary, pressureGap, computeTier } from './plan.js';
import { PHASES, LESSONS } from './content.js';
import { rollingMedian, median, RUBRIC_MAX, SUCCESS } from './metrics.js';
import { lineChart, barChart, scale, toast } from './ui.js';
import { esc, dayNumber, keyToDay, weekOf, uid, todayKey } from './util.js';

/** Monthly self-check (the app's own items; validated scales have unclear licences for a public app). */
export const CHECK_ITEMS = [
  { id: 'think', text: 'When put on the spot, I could think clearly.' },
  { id: 'point', text: 'I got my point across when it mattered.' },
  { id: 'recover', text: 'When I lost my thread, I recovered quickly.' },
  { id: 'cool', text: 'I kept my cool when someone pushed me.' },
  { id: 'avoid', text: 'I avoided speaking up because of nerves.', reverse: true },
  { id: 'replay', text: 'I replayed things I\'d said, over and over.', reverse: true },
];

export const checkScore = (answers) => {
  const vals = CHECK_ITEMS.map((it) => (answers[it.id] == null ? null : it.reverse ? 4 - answers[it.id] : answers[it.id]));
  if (vals.some((v) => v == null)) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / (CHECK_ITEMS.length * 4)) * 100);
};

export const checkDue = (st, today = dayNumber()) => {
  const last = st.checkins.at(-1);
  return !last || today - keyToDay(last.day) >= 28;
};

export function renderProgress(app, arg, deps) {
  if (arg === 'check') return renderCheck(app, deps);
  const st = deps.state;
  const today = dayNumber();
  const goal = st.settings.weeklyGoal;
  const t = totals(st);
  const phase = currentPhase(st);
  const earned = computeTier(st.reps, PHASE_MAX_TIER[phase]);
  const tier = allowedTier(st);
  const reps = st.reps.filter((r) => r.score != null);
  const scores = reps.map((r) => r.score);
  const gap = pressureGap(st.reps);
  const exp = expectancySummary(st.reps);
  const learnt = Object.keys(st.lessons).length;

  // weekly bars: last 8 weeks
  const wk = weekOf(today);
  const weeks = [];
  for (let w = wk - 7; w <= wk; w++) {
    const n = new Set(st.sessions.filter((s) => weekOf(keyToDay(s.day)) === w).map((s) => s.day)).size;
    weeks.push({ label: w === wk ? 'now' : `${w - wk}`, value: n, alt: n >= goal });
  }

  const lat = st.reps.filter((r) => r.latencyMs != null);
  const latLow = lat.filter((r) => r.tier <= 2).map((r) => r.latencyMs / 1000);
  const latHigh = lat.filter((r) => r.tier >= 3).map((r) => r.latencyMs / 1000);
  const blanksPerMin = st.reps.filter((r) => r.totalMs > 5000 && r.blanks != null).map((r) => (r.blanks / (r.totalMs / 60000)));
  const tension = st.sessions.filter((s) => s.tensionBefore != null && s.tensionAfter != null);
  const fill = st.reps.filter((r) => r.fillersPer100 != null && r.transcriptSource?.startsWith('whisper'));
  const benches = st.reps.filter((r) => r.benchmark);

  const smooth = (xs) => rollingMedian(xs, 7);
  const base5 = (xs) => (xs.length >= 8 ? median(xs.slice(0, 5)) : null);

  app.innerHTML = `<h1>Progress</h1>
    ${checkDue(st, today) && st.sessions.length >= 1 ? '<a class="card soft sos" href="#/progress/check" style="text-decoration:none"><span class="ic">🗓️</span><span class="grow"><b>Monthly check-in</b><br><span class="small muted">Six quick questions about real life. About a minute.</span></span>›</a>' : ''}
    <div class="card">
      <div class="stat-row">
        <div><span class="num">${weekDays(st, today)}/${goal}</span><span class="lbl">this week</span></div>
        <div><span class="num">${goalWeeks(st, today, goal)}</span><span class="lbl">goal weeks in a row</span></div>
        <div><span class="num">${t.sessions}</span><span class="lbl">sessions ever</span></div>
      </div>
      ${barChart(weeks, { max: 7 })}
      <p class="muted small">Days practised per week (last 8 weeks). Darker bars met your goal of ${goal}.</p>
    </div>

    <div class="card">
      <h2>Where you are</h2>
      <p>Phase ${phase}: <b>${esc(PHASES[phase - 1].name)}</b> · ${learnt} of ${LESSONS.length} lessons</p>
      <p>Pressure level: <b>P${tier} ${esc(TIERS[tier].name)}</b>${earned > tier ? ` <span class="muted small">(earned P${earned}; one lower after a break)</span>` : ''}</p>
      <p class="muted small">${esc(TIERS[tier].desc)} You move up when 3 of your last 4 reps at a level score ${SUCCESS}+/${RUBRIC_MAX} on at least 2 different days${tier >= 2 ? ', and you\'ve checked at least 3 predictions there' : ''}. Not when you stop feeling nervous: feeling nervous and doing well can go together.</p>
    </div>

    <div class="card">
      <h2>The pressure gap</h2>
      ${gap ? `<p class="muted small">Your recent median under pressure (P3+) compared with calm practice (P0–1). A shrinking gap means your head is going less.</p>
        <div class="gap-row"><span class="h"></span><span class="h">Calm</span><span class="h">Pressure</span>
          <span>Time to first word</span><span>${gap.latencyCalm != null ? (gap.latencyCalm / 1000).toFixed(1) : '–'}s</span><span>${gap.latencyHot != null ? (gap.latencyHot / 1000).toFixed(1) : '–'}s</span>
          <span>Blanks per minute</span><span>${gap.blanksCalm != null ? gap.blanksCalm.toFixed(1) : '–'}</span><span>${gap.blanksHot != null ? gap.blanksHot.toFixed(1) : '–'}</span></div>`
        : '<p class="muted small">This appears once you have at least 3 recorded reps in calm practice and 3 under pressure (from Phase 3). It is the main measure of whether your head still goes under pressure.</p>'}
    </div>

    ${exp ? `<div class="card calm"><h2>Fear vs reality</h2><p>Across ${exp.n} predictions you gave blanking or rambling a <b>${exp.predicted}%</b> chance on average. It happened <b>${exp.happened}%</b> of the time.</p></div>` : ''}

    <div class="card">
      <h2>Rep scores</h2>
      ${lineChart(scores, smooth(scores), { base: base5(scores), fmt: (v) => `${Math.round(v)}` })}
      <p class="muted small">Your self-rated score out of ${RUBRIC_MAX}. Faint dots are single reps; the line is the 7-rep median; the dashed line is your first five.</p>
    </div>

    <div class="card">
      <h2>Time to first word</h2>
      ${latLow.length >= 2 ? `<h3 class="small">Calm practice (P0–2)</h3>${lineChart(latLow, smooth(latLow), { base: base5(latLow), fmt: (v) => `${v.toFixed(1)}s` })}` : ''}
      ${latHigh.length >= 2 ? `<h3 class="small">Under pressure (P3+)</h3>${lineChart(latHigh, smooth(latHigh), { base: base5(latHigh), fmt: (v) => `${v.toFixed(1)}s` })}` : ''}
      ${latLow.length < 2 && latHigh.length < 2 ? '<p class="muted small">Measured from the microphone once you\'ve done a few reps.</p>' : '<p class="muted small">Lower is quicker. Split by pressure so harder reps don\'t look like going backwards.</p>'}
    </div>

    ${blanksPerMin.length >= 2 ? `<div class="card"><h2>Blanks per minute</h2>${lineChart(blanksPerMin, smooth(blanksPerMin), { fmt: (v) => v.toFixed(1) })}<p class="muted small">Silences of 2 seconds or more. Some are fine (a deliberate pause). Watch the trend, not single reps.</p></div>` : ''}

    ${tension.length >= 2 ? `<div class="card"><h2>Tension before and after sessions</h2>
      ${barChart(tension.slice(-10).flatMap((s, i) => [{ label: `${i + 1}`, value: s.tensionBefore }, { label: '', value: s.tensionAfter, alt: true }]), { max: 10 })}
      <div class="legend"><span><i style="background:var(--calm)"></i>before</span><span><i style="background:var(--accent)"></i>after</span></div></div>` : ''}

    ${fill.length >= 2 ? `<div class="card"><h2>Fillers per 100 words</h2>${lineChart(fill.map((r) => r.fillersPer100), smooth(fill.map((r) => r.fillersPer100)), { fmt: (v) => v.toFixed(1) })}
      <p class="muted small">From Whisper transcripts only (a minimum count). Around 2–3 is normal conversation; zero isn't the goal.</p></div>` : ''}

    ${benches.length ? `<div class="card"><h2>Benchmark recordings</h2><p class="muted small">Every 4 weeks, the same kind of question. Listen to your first and your latest.</p>
      <ul class="list">${benches.map((b) => `<li><div class="spread"><span class="grow"><b>${esc(b.prompt)}</b><br><span class="meta">${new Date(b.at).toLocaleDateString()} · ${b.score}/${RUBRIC_MAX}${b.latencyMs != null ? ` · ${(b.latencyMs / 1000).toFixed(1)}s to first word` : ''}</span></span>${b.audio ? `<button class="btn small" data-play="${b.id}">Play</button>` : ''}</div></li>`).join('')}</ul><div data-audio></div></div>` : ''}

    ${st.checkins.length ? `<div class="card"><h2>Monthly check-ins</h2>${barChart(st.checkins.map((c, i) => ({ label: `${i + 1}`, value: c.score })), { max: 100 })}<p class="muted small">Higher is better (0–100), from your own answers about real life.</p></div>` : ''}

    <div class="card">
      <h2>Totals</h2>
      <p class="muted small">These never reset.</p>
      <div class="stat-row">
        <div><span class="num">${t.reps}</span><span class="lbl">reps</span></div>
        <div><span class="num">${t.minutes}</span><span class="lbl">minutes</span></div>
        <div><span class="num">${t.pressureMinutes}</span><span class="lbl">min under pressure</span></div>
      </div>
      <div class="stat-row">
        <div><span class="num">${t.fearsDisconfirmed}</span><span class="lbl">fears that didn't come true</span></div>
        <div><span class="num">${t.missions}</span><span class="lbl">missions done</span></div>
        <div><span class="num">${t.moments}</span><span class="lbl">moments logged</span></div>
      </div>
    </div>`;

  app.querySelectorAll('[data-play]').forEach((b) => {
    b.onclick = async () => {
      const blob = await deps.store.getAudio(b.dataset.play);
      const box = app.querySelector('[data-audio]');
      if (!blob) { box.innerHTML = '<p class="muted small">Recording not on this device.</p>'; return; }
      const url = URL.createObjectURL(blob);
      box.innerHTML = `<audio controls autoplay src="${url}" style="width:100%;margin-top:8px"></audio>`;
    };
  });
}

function renderCheck(app, deps) {
  const { state: st, store } = deps;
  const answers = {};
  app.innerHTML = `<a class="back" href="#/progress">‹ Progress</a><h1>Monthly check-in</h1>
    <p class="muted">Thinking about real life over the past few weeks. How true is each one?</p>
    ${CHECK_ITEMS.map((it) => `<div class="card"><p><b>${esc(it.text)}</b></p><div data-i="${it.id}"></div></div>`).join('')}
    <button class="btn primary big" data-save disabled>Save</button>`;
  const btn = app.querySelector('[data-save]');
  for (const it of CHECK_ITEMS) {
    const el = app.querySelector(`[data-i="${it.id}"]`);
    el.innerHTML = `<div class="seg3" style="grid-template-columns:repeat(5,1fr)">${['Never', 'Rarely', 'Sometimes', 'Often', 'Always'].map((l, i) => `<button type="button" data-v="${i}">${l}</button>`).join('')}</div>`;
    el.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        answers[it.id] = Number(b.dataset.v);
        btn.disabled = checkScore(answers) == null;
      };
    });
  }
  btn.onclick = async () => {
    st.checkins.push({ id: uid(), at: Date.now(), day: todayKey(), answers, score: checkScore(answers) });
    await store.save('checkins');
    toast('Saved. Next one in four weeks.');
    deps.go('progress');
  };
}
