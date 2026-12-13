// One speaking rep, start to finish:
//   predict (from P2) → think → speak (timed, with the mic measuring pauses) → BLANK / interruption →
//   follow-ups → rate yourself (rubric) → metrics and transcript → optional AI notes.
// The pressure level (tier) decides thinking time, scaffolding and stressors; see plan.js TIERS.

import { TIERS, ceilingTier } from './plan.js';
import { FRAMEWORK_BY_ID, FRAMEWORKS, LESSONS, situationName } from './content.js';
import { FOLLOW_UPS, INTERRUPTIONS, INJECT_WORDS } from './prompts.js';
import { timing, analyseTranscript, rates, RUBRIC, RUBRIC_LEVELS, RUBRIC_MAX, rubricScore, SUCCESS } from './metrics.js';
import { Capture, micAvailable, micError, blobToWavB64 } from './audio.js';
import { PATTERNS, renderBreathing, chime } from './breathe.js';
import { coachNotes, followUpQuestion, transcribe } from './coach.js';
import { scale, percent, choice, say, stopSpeaking, canSpeak, personal } from './ui.js';
import { esc, fmtSec, uid, todayKey, dayNumber, buzz, pick } from './util.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EVALUATOR_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="17" cy="20" r="2.2" fill="currentColor"/><circle cx="31" cy="20" r="2.2" fill="currentColor"/>
  <line x1="16" y1="32" x2="32" y2="32" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <line x1="13" y1="14" x2="20" y2="15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="35" y1="14" x2="28" y2="15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

/** Frameworks you've learnt (for "pick your framework" at P3+). */
function learntFrameworks(st) {
  const ids = new Set(LESSONS.filter((l) => st.lessons?.[l.id] && l.framework).map((l) => l.framework));
  if (st.lessons?.wsn) { ids.add('wsn'); ids.add('ppf'); }
  if (st.lessons?.compare) { ids.add('bluf'); ids.add('compare'); }
  if (st.lessons?.challenged) { ids.add('ppa'); ids.add('dontknow'); }
  return FRAMEWORKS.filter((f) => ids.has(f.id));
}

const initials = (fw) => fw.steps.map((s) => s.split(/[:\s(]/)[0].replace(/[^A-Za-z]/g, '')[0]?.toUpperCase() || '·').join(' · ');

/**
 * Run a rep inside `el`. Resolves with the rep record (already scored), or null if abandoned.
 * ctx: {state, aar (full after-action review), onAbort registration via ctx.cleanups}
 */
export async function runRep(el, repSpec, ctx) {
  const st = ctx.state;
  const s = st.settings;
  let tier = repSpec.tier ?? 0;
  let T = TIERS[tier];
  const fw = FRAMEWORK_BY_ID.get(repSpec.framework) || FRAMEWORK_BY_ID.get('starter');
  const rec = {
    id: uid(), at: Date.now(), day: todayKey(), dayNum: dayNumber(), type: repSpec.type, situation: repSpec.situation,
    framework: fw.id, prompt: repSpec.prompt, tier, benchmark: !!repSpec.benchmark, blankCue: false,
  };
  let alive = true;
  let capture = null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); return t; };
  ctx.cleanups?.push(() => { alive = false; timers.forEach(clearTimeout); capture?.cancel(); stopSpeaking(); document.querySelector('.flash-blank')?.remove(); });
  const header = () => `<p class="block-label">${esc(situationName(repSpec.situation))} · ${repSpec.benchmark ? 'Benchmark' : `P${tier} ${esc(T.name)}`}</p>`;

  // ---------- 1. predict ----------
  const wantPredict = T.predict || repSpec.predict;
  if (wantPredict) {
    const r = await new Promise((resolve) => {
      el.innerHTML = `${header()}
        <h2>Before you start</h2>
        ${st.reps.filter((x) => typeof x.expect === 'number').length < 2 ? '<p class="muted small">Guess first, check afterwards. Seeing the gap between the fear and what actually happens is what shrinks the fear.</p>' : ''}
        <p><b>How likely is it you\'ll go blank or ramble?</b></p><div data-x="expect"></div>
        <p><b>How wound up are you right now?</b></p><div data-x="suds"></div>
        <button class="btn primary big" data-go disabled>Ready</button>`;
      const v = { expect: null, suds: null };
      const go = el.querySelector('[data-go]');
      const upd = () => { go.disabled = v.expect == null || v.suds == null; };
      percent(el.querySelector('[data-x="expect"]'), { onPick: (n) => { v.expect = n; upd(); } });
      scale(el.querySelector('[data-x="suds"]'), { onPick: (n) => { v.suds = n; upd(); } });
      go.onclick = () => resolve(v);
    });
    if (!alive) return null;
    rec.expect = r.expect;
    rec.sudsBefore = r.suds;
    // arousal ceiling: very wound up → one tier down and a full reset first
    const lowered = ceilingTier(tier, r.suds);
    if (r.suds >= 8) {
      tier = lowered; T = TIERS[tier]; rec.tier = tier;
      await new Promise((resolve) => {
        const cleanup = renderBreathing(el, {
          pattern: PATTERNS.reset, settings: s, title: 'Reset first',
          intro: 'You\'re running hot, so this one is a notch easier. Two sighs, then slow breaths. Training works best at mild-to-moderate nerves.',
          onDone: () => resolve(),
        });
        ctx.cleanups?.push(cleanup);
      });
      if (!alive) return null;
    }
  }

  // ---------- 2. think ----------
  let chosen = null;
  const scaffoldHtml = () => {
    if (repSpec.type === 'conflict' || T.scaffold === 'full') {
      return `<div class="scaffold"><span class="name">${esc(fw.name)}</span> <span class="muted small">${esc(fw.tagline)}</span><ol>${fw.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
    }
    if (T.scaffold === 'cue') return `<div class="scaffold cue" title="${esc(fw.name)}">${esc(initials(fw))}</div>`;
    const options = learntFrameworks(st);
    if (options.length < 2) return '';
    return `<p class="small muted">Which shape will you use?</p><div class="fw-pick">${options.map((f) =>
      `<button type="button" data-fw="${f.id}"><b>${esc(f.name)}</b><small>${esc(f.tagline)}</small></button>`).join('')}</div>`;
  };
  const accordion = repSpec.type === 'accordion';
  el.innerHTML = `${header()}
    ${T.evaluator ? `<div class="evaluator">${EVALUATOR_SVG}<span>Someone is listening, and this rep is scored.</span></div>` : ''}
    <p class="prompt">${esc(repSpec.prompt)}</p>
    ${accordion ? '<p class="muted">Accordion: say it in 60 seconds, then 30, then 15, then one sentence.</p>' : ''}
    ${repSpec.type === 'challenge' ? '<p class="muted small">Pause. Paraphrase. Answer first.</p>' : ''}
    ${repSpec.type === 'conflict' ? '<p class="muted small">Say it out loud as if they\'re in front of you. Loop first.</p>' : ''}
    ${scaffoldHtml()}
    <div class="timer-big" data-t>${T.think == null ? '' : T.think}</div>
    <p class="cue-line">${T.think == null ? 'Think as long as you like.' : T.think <= 1 ? 'Go.' : 'Thinking time'}</p>
    <button class="btn primary big" data-start>${T.think == null ? 'Start speaking' : 'Start now'}</button>`;
  el.querySelectorAll('[data-fw]').forEach((b) => {
    b.onclick = () => { chosen = b.dataset.fw; el.querySelectorAll('[data-fw]').forEach((x) => x.classList.toggle('on', x === b)); };
  });
  if (T.spoken && canSpeak()) say(repSpec.prompt);
  await new Promise((resolve) => {
    el.querySelector('[data-start]').onclick = resolve;
    if (T.think != null) {
      const tEl = el.querySelector('[data-t]');
      let left = T.think;
      const tick = () => {
        if (left <= 0) return resolve();
        tEl.textContent = left;
        left--;
        later(tick, 1000);
      };
      // spoken prompts: the clock starts once the question has been read
      later(tick, T.spoken && canSpeak() ? Math.min(4000, 800 + repSpec.prompt.length * 45) : 0);
    }
  });
  if (!alive) return null;
  stopSpeaking();
  rec.chosenFramework = chosen;

  // ---------- 3. speak ----------
  const limits = accordion ? [60, 30, 15, 10] : [T.limit];
  const useMic = s.record !== false && micAvailable();
  let micProblem = '';
  let first = null;
  const all = { speakingMs: 0, totalMs: 0, phoneText: [], blobs: [] };
  for (let round = 0; round < limits.length; round++) {
    if (round > 0) {
      el.innerHTML = `${header()}<p class="prompt">${esc(repSpec.prompt)}</p><div class="timer-big">${limits[round] === 10 ? 'One sentence' : `${limits[round]} s`}</div><p class="cue-line">Now shorter. Same point.</p>`;
      chime(523);
      await sleep(2500);
      if (!alive) return null;
    }
    const res = await speakRound(el, { limit: limits[round], header: header(), prompt: repSpec.prompt, T, rep: repSpec, rec, useMic, s, later, alive: () => alive, setCapture: (c) => { capture = c; }, round });
    if (!alive) return null;
    if (res.micError) micProblem = res.micError;
    if (round === 0) first = res;
    all.speakingMs += res.timing?.speakingMs || 0;
    all.totalMs += res.seconds * 1000;
    if (res.phoneText) all.phoneText.push(res.phoneText);
    if (res.blob) all.blobs.push(res.blob);
  }
  capture = null;
  const t0 = first?.timing;
  if (t0) Object.assign(rec, {
    latencyMs: t0.latencyMs, speakingMs: all.speakingMs, pauses: t0.pauses, longPauses: t0.longPauses,
    blanks: t0.blanks, unrecovered: t0.unrecovered, longestPauseMs: t0.longestPauseMs,
  });
  rec.totalMs = Math.round(all.totalMs);
  rec.pipeline = useMic && !micProblem ? 'vad1' : 'none';

  // ---------- 4. follow-ups ----------
  const nFollow = T.followUps || (repSpec.type === 'challenge' && tier >= 4 ? 1 : 0);
  if (nFollow) {
    rec.followUps = [];
    for (let k = 0; k < nFollow; k++) {
      let q = null;
      if (s.apiKey && s.aiFeedback && all.phoneText.length) {
        el.innerHTML = `${header()}<p class="muted center">…</p>`;
        q = await Promise.race([
          followUpQuestion(s.apiKey, { prompt: repSpec.prompt, transcript: all.phoneText.join(' '), hostile: tier >= 5 }, { model: s.coachModel }).catch(() => null),
          sleep(6000).then(() => null),
        ]);
        if (!alive) return null;
      }
      const pool = tier >= 5 ? [...FOLLOW_UPS.challenged, ...FOLLOW_UPS.general] : repSpec.situation === 'story' ? FOLLOW_UPS.story
        : repSpec.situation === 'conflict' ? FOLLOW_UPS.conflict : FOLLOW_UPS.general;
      q ||= pick(pool);
      el.innerHTML = `${header()}<p class="block-label">Follow-up</p><p class="prompt">${esc(q)}</p>`;
      if (canSpeak()) await say(q, { rate: tier >= 5 ? 1.08 : 1 });
      if (!alive) return null;
      const fr = await speakRound(el, { limit: 30, header: header(), prompt: q, T: { ...T, interrupt: false }, rep: repSpec, rec, useMic, s, later, alive: () => alive, setCapture: (c) => { capture = c; }, round: 0, follow: true });
      if (!alive) return null;
      rec.followUps.push({ q, latencyMs: fr.timing?.latencyMs ?? null });
      if (fr.blob) all.blobs.push(fr.blob);
      if (fr.phoneText) all.phoneText.push(fr.phoneText);
      rec.totalMs += Math.round(fr.seconds * 1000);
    }
  }

  // ---------- 5. rate ----------
  const audioUrl = all.blobs.length ? URL.createObjectURL(new Blob(all.blobs, { type: all.blobs[0].type })) : null;
  ctx.cleanups?.push(() => audioUrl && URL.revokeObjectURL(audioUrl));
  const rated = await rateRep(el, { header: header(), rec, wantPredict, aar: ctx.aar, audioUrl, micProblem, tier });
  if (!alive) return null;
  Object.assign(rec, rated);
  rec.score = rubricScore(rec.rubric);

  // keep the recording if asked (benchmarks are always kept, to compare first and latest)
  if (audioUrl && (s.keepAudio || rec.benchmark)) {
    try {
      await ctx.store.saveAudio(rec.id, new Blob(all.blobs, { type: all.blobs[0].type }));
      if (!rec.benchmark) await ctx.store.pruneAudio(12, st.reps.filter((r) => r.benchmark).map((r) => r.id));
      rec.audio = true;
    } catch { /* storage full: skip */ }
  }

  // ---------- 6. results (+ transcript, AI) ----------
  await showResults(el, { header: header(), rec, st, all, first, audioUrl, alive: () => alive });
  return alive ? rec : null;
}

/** One timed speaking turn. Returns {timing, seconds, phoneText, blob, micError}. */
async function speakRound(el, { limit, header, prompt, T, rep, rec, useMic, s, later, alive, setCapture, round, follow = false }) {
  el.innerHTML = `${header}
    ${T.evaluator ? `<div class="evaluator">${EVALUATOR_SVG}</div>` : ''}
    <p class="prompt">${esc(prompt)}</p>
    <div class="timer-big" data-t>0s</div>
    <div class="level" aria-hidden="true"><div></div></div>
    <p class="cue-line" data-cue>${T.n >= 2 && !follow ? 'What does the listener need next?' : useMic ? 'Speak now.' : 'Speak now (the microphone is off).'}</p>
    <div data-extra></div>
    <button class="btn primary big" data-stop>Done</button>`;
  const tEl = el.querySelector('[data-t]');
  const lvl = el.querySelector('.level > div');
  const extra = el.querySelector('[data-extra]');
  let micErr = '';
  let cap = null;
  if (useMic) {
    cap = new Capture();
    setCapture(cap);
    try {
      await cap.start({ recognise: s.phoneTranscript !== false && !s.aiTranscribe, onLevel: (r) => { lvl.style.width = `${Math.min(100, r * 900)}%`; } });
    } catch (err) {
      micErr = micError(err);
      cap = null;
      el.querySelector('[data-cue]').textContent = micErr;
    }
  }
  buzz(40);
  const start = performance.now();
  let done;
  const finished = new Promise((r) => { done = r; });
  const tick = () => {
    const sec = (performance.now() - start) / 1000;
    tEl.textContent = fmtSec(sec);
    tEl.classList.toggle('amber', sec >= limit - 10 && sec < limit);
    tEl.classList.toggle('red', sec >= limit);
    if (sec >= limit + 15) return done();
    later(tick, 250);
  };
  tick();
  el.querySelector('[data-stop]').onclick = () => done();

  // stressors (main answer only, first round)
  if (!follow && round === 0) {
    const at = (min, max) => Math.round((min + Math.random() * (max - min)) * 1000);
    if (rep.blank || (T.interrupt && Math.random() < 0.5)) {
      rec.blankCue = true;
      later(() => {
        const f = document.createElement('div');
        f.className = 'flash-blank';
        f.innerHTML = 'BLANK<small>Pause. Breathe out. "So, the key point is…"</small>';
        document.body.appendChild(f);
        buzz([80, 60, 80]);
        setTimeout(() => f.remove(), 1600);
      }, at(Math.min(15, limit * 0.25), Math.min(30, limit * 0.5)));
    } else if (T.interrupt) {
      const inj = Math.random() < 0.35;
      const text = inj ? `Work in the word: "${pick(INJECT_WORDS)}"` : pick(INTERRUPTIONS);
      rec.interruption = text;
      later(() => {
        extra.innerHTML = `<div class="interrupt">${esc(text)}</div>`;
        buzz(60);
        if (!inj && canSpeak()) say(text, { rate: 1.05 });
        later(() => { extra.innerHTML = ''; }, 6000);
      }, at(12, Math.min(28, limit * 0.55)));
    }
  }

  await finished;
  if (!alive()) return {};
  const seconds = (performance.now() - start) / 1000;
  el.querySelector('[data-stop]').disabled = true;
  if (!cap) return { seconds, micError: micErr };
  const out = await cap.stop();
  setCapture(null);
  return { seconds, timing: timing(out.frames), phoneText: out.phoneText, blob: out.blob.size ? out.blob : null };
}

/** Rubric (always), peak tension and "did it happen" (when predicted), predict-then-review (AAR rep). */
function rateRep(el, { header, rec, wantPredict, aar, audioUrl, micProblem, tier }) {
  return new Promise((resolve) => {
    const v = { rubric: {}, sudsPeak: null, happened: null, impressionBefore: null, impressionAfter: null };
    el.innerHTML = `${header}
      <h2>How did that go?</h2>
      ${micProblem ? `<p class="small warn card">${esc(micProblem)}</p>` : ''}
      ${wantPredict || tier >= 2 ? '<p><b>How wound up did you get, at the peak?</b></p><div data-x="peak"></div>' : ''}
      ${wantPredict ? `<p><b>You gave it ${rec.expect}% that you\'d blank or ramble. Did you?</b></p><div data-x="happened"></div>` : ''}
      <p><b>Rate your answer</b> <span class="muted small">(before you listen back)</span></p>
      <div class="rubric">${RUBRIC.map((r) => `<div class="item"><div><b>${esc(r.label)}</b> <span class="hint">${esc(r.hint)}</span></div><div data-r="${r.id}"></div></div>`).join('')}</div>
      ${aar && audioUrl ? `<h3>Listen back as a stranger would</h3>
        <p><b>First, how do you think it came across?</b></p><div data-x="imp1"></div>
        <div data-play hidden><audio controls src="${audioUrl}" style="width:100%;margin:8px 0"></audio>
        <p><b>Having heard it, how did it come across?</b></p><div data-x="imp2"></div></div>` : ''}
      ${!aar && audioUrl ? `<details><summary>Listen back</summary><audio controls src="${audioUrl}" style="width:100%;margin:8px 0"></audio></details>` : ''}
      <button class="btn primary big" data-go disabled>See results</button>`;
    const go = el.querySelector('[data-go]');
    const upd = () => {
      const allRated = RUBRIC.every((r) => v.rubric[r.id] != null);
      const peakOk = !el.querySelector('[data-x="peak"]') || v.sudsPeak != null;
      const hapOk = !wantPredict || v.happened != null;
      go.disabled = !(allRated && peakOk && hapOk);
    };
    const peak = el.querySelector('[data-x="peak"]');
    if (peak) scale(peak, { onPick: (n) => { v.sudsPeak = n; upd(); } });
    const hap = el.querySelector('[data-x="happened"]');
    if (hap) choice(hap, [['no', 'No'], ['partly', 'A bit'], ['yes', 'Yes']], { onPick: (x) => { v.happened = x; upd(); } });
    for (const r of RUBRIC) {
      choice(el.querySelector(`[data-r="${r.id}"]`), RUBRIC_LEVELS.map((l, i) => [String(i), l]), { onPick: (x) => { v.rubric[r.id] = Number(x); upd(); } });
    }
    const imp1 = el.querySelector('[data-x="imp1"]');
    if (imp1) {
      scale(imp1, { low: 'Badly', high: 'Very well', onPick: (n) => { v.impressionBefore = n; el.querySelector('[data-play]').hidden = false; } });
      scale(el.querySelector('[data-x="imp2"]'), { low: 'Badly', high: 'Very well', onPick: (n) => { v.impressionAfter = n; } });
    }
    go.onclick = () => resolve(v);
  });
}

function fillerMarkup(text) {
  return esc(text).replace(/\b(u+m+|u+h+m*|e+r+m*|you know|i mean|basically|literally|kind of|sort of)\b/gi, '<mark>$1</mark>');
}

/** Results: score, expectancy feedback, timing metrics, transcript (if any), AI notes (optional). */
async function showResults(el, { header, rec, st, all, first, audioUrl, alive }) {
  const s = st.settings;
  const sc = rec.score;
  const exp = typeof rec.expect === 'number' && rec.happened
    ? rec.happened === 'no' ? `You gave it ${rec.expect}%, and it didn't happen.` : rec.happened === 'partly' ? `You gave it ${rec.expect}%. It partly happened, and you got through it.` : `You gave it ${rec.expect}%, and it happened. That's useful: the next rep is the recovery.`
    : '';
  const m = (val, label) => `<div><b>${val}</b><span>${label}</span></div>`;
  const lat = rec.latencyMs != null ? `${(rec.latencyMs / 1000).toFixed(1)}s` : '–';
  const min = rec.totalMs > 0 ? rec.totalMs / 60000 : 0;
  el.innerHTML = `${header}
    <h2>${sc >= SUCCESS ? 'Solid rep.' : sc >= 5 ? 'Good practice.' : 'Done. That counts.'} <span class="muted">${sc}/${RUBRIC_MAX}</span></h2>
    ${exp ? `<p class="card calm">${esc(exp)}</p>` : ''}
    ${rec.pipeline === 'vad1' ? `<div class="metrics">
      ${m(lat, 'to first word')}
      ${m(rec.longPauses ?? '–', 'pauses ≥1s')}
      ${m(rec.blanks ?? '–', `blanks ≥2s${rec.unrecovered ? ` (${rec.unrecovered} long)` : ''}`)}
    </div>` : `<p class="muted small">${s.record ? 'The microphone wasn’t available this time, so there are no timing numbers for this rep.' : 'Turn on the microphone in Settings to measure time to first word, pauses and blanks.'}</p>`}
    <div data-tx></div>
    <div data-ai></div>
    <p class="muted small">${tipFor(rec)}</p>
    <button class="btn primary big" data-next>Next</button>`;
  const next = new Promise((r) => { el.querySelector('[data-next]').onclick = r; });

  // transcript: Whisper (if on) or the phone's recogniser
  const txEl = el.querySelector('[data-tx]');
  let transcript = '';
  if (s.apiKey && s.aiTranscribe && all.blobs.length) {
    txEl.innerHTML = '<p class="muted small">Transcribing…</p>';
    try {
      const b64 = await blobToWavB64(all.blobs[0]);
      transcript = await transcribe(s.apiKey, b64, { model: s.sttModel });
      rec.transcriptSource = `whisper:${s.sttModel}`;
    } catch (err) {
      txEl.innerHTML = `<p class="muted small">${esc(err.message)}</p>`;
    }
  } else if (first?.phoneText) {
    transcript = all.phoneText[0] || '';
    rec.transcriptSource = 'phone';
  }
  if (!alive()) return;
  if (transcript) {
    const a = analyseTranscript(transcript);
    const r = rates(a.words, { speakingMs: first?.timing?.speakingMs || 0, totalMs: (first?.seconds || 0) * 1000 });
    Object.assign(rec, { words: a.words, wpm: r.wpmOverall, fillersPer100: rec.transcriptSource === 'phone' ? null : a.fillersPer100, hedgesPer100: a.hedgesPer100, transcript: transcript.slice(0, 2000) });
    txEl.innerHTML = `<details class="card"><summary>Transcript · ${a.words} words${r.wpmOverall ? ` · ${r.wpmOverall} wpm` : ''}${rec.transcriptSource !== 'phone' ? ` · ${a.fillersPer100} fillers/100 words (at least)` : ''}</summary>
      <p class="transcript">${fillerMarkup(transcript)}</p>
      ${rec.transcriptSource === 'phone' ? '<p class="muted small">The phone\'s recogniser drops most "um"s, so fillers aren\'t counted from it.</p>' : '<p class="muted small">Speech recognition tidies away some fillers, so treat the count as a minimum. Around 3 per 100 words or fewer is normal.</p>'}
      ${a.hedgesPer100 >= 4 ? `<p class="small">Lots of hedges ("I think", "maybe", "just"): ${a.hedges}. Try saying the point plainly.</p>` : ''}
    </details>`;
  }

  // AI notes, after self-rating (optional; sometimes skipped on purpose so your own judgement stays sharp)
  const aiEl = el.querySelector('[data-ai]');
  if (s.apiKey && s.aiFeedback && transcript && transcript.split(/\s+/).length >= 8) {
    const skip = (st.reps.length + 1) % 5 === 0;
    if (skip) {
      aiEl.innerHTML = '<p class="muted small">No coach notes on this one, on purpose: every fifth rep is yours alone, to keep your own judgement sharp.</p>';
    } else {
      aiEl.innerHTML = '<p class="muted small">Getting coach notes…</p>';
      try {
        const notes = await coachNotes(s.apiKey, { prompt: rec.prompt, framework: rec.framework, transcript, seconds: (first?.seconds || 0), situation: rec.situation }, { model: s.coachModel });
        if (!alive()) return;
        rec.ai = { model: notes.model || s.coachModel, scores: Object.fromEntries(Object.entries(notes.scores).map(([k, x]) => [k, x.score])) };
        const gap = Object.entries(notes.scores).filter(([k, x]) => rec.rubric[k] != null && Math.abs(rec.rubric[k] - x.score) >= 2).map(([k]) => RUBRIC.find((r) => r.id === k)?.label);
        aiEl.innerHTML = `<div class="card ai-out">
          <p><b>One change:</b> ${esc(notes.one_fix)}</p>
          ${notes.better_opening ? `<p><b>A stronger opening:</b> “${esc(notes.better_opening)}”</p>` : ''}
          <details><summary>Line by line</summary><ul>${RUBRIC.filter((r) => notes.scores[r.id]).map((r) =>
            `<li><b>${esc(r.label)}</b>: ${notes.scores[r.id].score}/2 (you said ${rec.rubric[r.id]}/2)${notes.scores[r.id].quote ? ` <span class="quote">“${esc(notes.scores[r.id].quote)}”</span>` : ''}</li>`).join('')}</ul>
          <p class="muted small">Composure is yours to judge, not the AI's. ${gap.length ? `Big gaps on: ${esc(gap.join(', '))}. Worth a second listen.` : ''}</p></details>
        </div>`;
      } catch (err) {
        if (alive()) aiEl.innerHTML = `<p class="muted small">${esc(err.message)}</p>`;
      }
    }
  }
  await next;
}

function tipFor(rec) {
  if (rec.latencyMs != null && rec.latencyMs > 6000) return 'Slow start? Next time, open with one of your buying-time lines, then your point.';
  if (rec.rubric?.point === 0) return 'Next time: make your very first sentence the answer.';
  if (rec.rubric?.ending === 0) return 'Next time: decide your last line early, say it, and stop.';
  if (rec.blanks >= 2) return 'Blanks happen. The fix is the routine: breathe out, then "So the key point is…".';
  if (rec.rubric?.example === 0) return 'Next time: add one concrete example or number.';
  return 'Keep that up next time.';
}
