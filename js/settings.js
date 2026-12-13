// Settings: session, breathing, speaking, AI (optional key), sync, reminders, backup.

import { DEFAULT_MODELS, COACH_SUGGESTIONS, keyInfo } from './openrouter.js';
import { runSync, checkToken } from './sync.js';
import { pushSupported, currentSubscription, subscribe, unsubscribe, testReminder } from './notify.js';
import { TIERS } from './plan.js';
import { micAvailable, phoneRecognitionAvailable } from './audio.js';
import { toast } from './ui.js';
import { esc } from './util.js';

export function renderSettings(app, deps) {
  const { state: st, store } = deps;
  const s = st.settings;
  app.innerHTML = `<h1>Settings</h1>
  <form class="form" onsubmit="return false">
    <div class="card">
      <h2>Sessions</h2>
      <label>Session length <output data-o="sessionMinutes">${s.sessionMinutes} min</output></label>
      <input type="range" name="sessionMinutes" min="10" max="30" step="5" value="${s.sessionMinutes}">
      <label>Weekly goal <output data-o="weeklyGoal">${s.weeklyGoal} days</output></label>
      <input type="range" name="weeklyGoal" min="3" max="7" step="1" value="${s.weeklyGoal}">
      <p class="help">Days a week that count as on track. Rest days are built in, and there's no daily streak to break.</p>
      <label>Your first name <input type="text" name="name" value="${esc(s.name)}" placeholder="for talking to yourself by name" autocomplete="given-name"></label>
      <label>When will you practise? <input type="text" name="anchor" value="${esc(s.anchor || '')}" placeholder="e.g. after I park at work"></label>
      <p class="help">Tying practice to something you already do every day makes it a habit faster.</p>
    </div>

    <div class="card">
      <h2>Breathing</h2>
      <label>Pattern
        <select name="breathPattern">
          ${[['auto', 'Mix of sighing and slow breathing (recommended)'], ['sigh', 'Cyclic sighing'], ['resonance', 'Slow breathing, 6 a minute'], ['box', 'Box breathing']]
            .map(([v, l]) => `<option value="${v}" ${s.breathPattern === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select></label>
      <label>Breathing at the start of a Phase 1 session <output data-o="breathMinutes">${s.breathMinutes} min</output></label>
      <input type="range" name="breathMinutes" min="2" max="8" step="1" value="${s.breathMinutes}">
      <p class="help">Later phases use a 2½-minute reset; the full 5 minutes is in Toolkit any time.</p>
      <label class="switch"><input type="checkbox" name="vibrate" ${s.vibrate ? 'checked' : ''}> Buzz on each breath (eyes-closed breathing)</label>
      <label class="switch"><input type="checkbox" name="sound" ${s.sound ? 'checked' : ''}> Soft tones</label>
    </div>

    <div class="card">
      <h2>Speaking</h2>
      <label class="switch"><input type="checkbox" name="record" ${s.record ? 'checked' : ''}> Use the microphone in reps</label>
      <p class="help">Measures time to first word, pauses and blanks, on this device. ${micAvailable() ? '' : '<b>No microphone available in this browser.</b>'}</p>
      <label class="switch"><input type="checkbox" name="phoneTranscript" ${s.phoneTranscript ? 'checked' : ''}> Free transcript from the phone's recogniser</label>
      <p class="help">Gives words per minute. It drops most "um"s, so fillers aren't counted from it. ${phoneRecognitionAvailable() ? '' : '<b>Not available in this browser.</b>'}</p>
      <label class="switch"><input type="checkbox" name="keepAudio" ${s.keepAudio ? 'checked' : ''}> Keep my last 12 recordings on this device</label>
      <p class="help">Benchmark recordings (every 4 weeks) are always kept so you can hear the difference. Recordings never go into backups or sync.</p>
      <label>Highest pressure level <output data-o="pressureCap">P${s.pressureCap} ${esc(TIERS[s.pressureCap]?.name || '')}</output></label>
      <input type="range" name="pressureCap" min="1" max="5" step="1" value="${s.pressureCap}">
      <p class="help">The app climbs only as you succeed. Lower this if pressure reps feel overwhelming for now.</p>
    </div>

    <div class="card">
      <h2>AI feedback (optional)</h2>
      <p class="help">With your own OpenRouter key: verbatim transcripts (fillers, pace) and coach notes after you've rated yourself. The key stays on this device, never in backups or sync. Set a credit limit at openrouter.ai → Settings → Keys.</p>
      <label>OpenRouter key <input type="password" name="apiKey" value="${esc(s.apiKey)}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-or-…"></label>
      <div class="row"><button class="btn small" type="button" data-act="key">Check key</button><span class="small" data-out="key"></span></div>
      <label class="switch"><input type="checkbox" name="aiTranscribe" ${s.aiTranscribe ? 'checked' : ''}> Transcribe with Whisper (sends the recording)</label>
      <label class="switch"><input type="checkbox" name="aiFeedback" ${s.aiFeedback ? 'checked' : ''}> Coach notes and follow-up questions (sends the transcript)</label>
      <details><summary>Models</summary>
        <label>Speech to text <input type="text" name="sttModel" value="${esc(s.sttModel)}" placeholder="${DEFAULT_MODELS.stt}"></label>
        <label>Coach <input type="text" name="coachModel" value="${esc(s.coachModel)}" list="coach-models"></label>
        <datalist id="coach-models">${COACH_SUGGESTIONS.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</datalist>
      </details>
    </div>

    <div class="card">
      <h2>Sync between devices</h2>
      <div data-out="sync"></div>
    </div>

    <div class="card">
      <h2>Reminders</h2>
      <p class="help">Twice a day, a short nudge: a question to answer out loud in one sentence, or a breathing cue. Sent by a scheduled GitHub Action; the push itself carries nothing about you.</p>
      <div data-out="push"></div>
    </div>

    <div class="card">
      <h2>Backup</h2>
      <p class="help">A file with all your progress. Your key, token and recordings are never included.</p>
      <div class="row"><button class="btn" type="button" data-act="export">Export backup</button>
        <label class="btn" style="margin:0">Import backup<input type="file" accept="application/json,.json" data-act="import" hidden></label></div>
    </div>

    <div class="card">
      <h2>About</h2>
      <p>Composure <b>v${esc(window.APP_VERSION || '')}</b></p>
      <p class="help">Skills training for thinking and speaking clearly under pressure, built from the research in <a href="https://github.com/CarterM143/ElocutionApp/blob/main/docs/RESEARCH.md" target="_blank" rel="noopener">the research report</a>. It isn't therapy. If nerves or anger are seriously affecting your work or relationships, a CBT-trained professional can help, and that's a sign of strength, not failure.</p>
      <button class="btn danger" type="button" data-act="reset">Erase everything on this device</button>
    </div>
  </form>`;

  const form = app.querySelector('form');
  form.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.name) return;
    const out = form.querySelector(`[data-o="${el.name}"]`);
    if (out) {
      out.textContent = el.name === 'sessionMinutes' || el.name === 'breathMinutes' ? `${el.value} min`
        : el.name === 'weeklyGoal' ? `${el.value} days` : el.name === 'pressureCap' ? `P${el.value} ${TIERS[el.value]?.name || ''}` : el.value;
    }
  });
  form.addEventListener('change', async (e) => {
    const el = e.target;
    if (!el.name) return;
    s[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value.trim();
    if ((el.name === 'aiTranscribe' || el.name === 'aiFeedback') && el.checked && !s.apiKey) toast('Add your OpenRouter key first.');
    await store.saveSettings();
  });

  app.querySelector('[data-act="key"]').onclick = async () => {
    const out = app.querySelector('[data-out="key"]');
    out.textContent = 'Checking…';
    try {
      const k = await keyInfo(s.apiKey);
      out.textContent = `✓ Works. Used $${Number(k.usage || 0).toFixed(2)}${k.limit != null ? ` of $${k.limit}` : ''}.`;
    } catch (err) { out.textContent = `❌ ${err.message}`; }
  };

  app.querySelector('[data-act="export"]').onclick = () => {
    const blob = new Blob([store.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `composure-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  app.querySelector('[data-act="import"]').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!confirm('Replace everything on this device with the backup?')) return;
    try {
      await store.importData(await f.text());
      toast('Backup restored.');
      deps.go('home');
    } catch (err) { toast(err.message, 4000); }
  };
  app.querySelector('[data-act="reset"]').onclick = async () => {
    if (!confirm('Erase all progress on this device? Export a backup first if you might want it.')) return;
    if (!confirm('Really erase everything?')) return;
    await store.resetAll();
    toast('Erased.');
    deps.go('home');
  };

  renderSync(app, deps);
  renderPush(app, deps);
}

// ---------------- sync ----------------

function agoText(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
}

function renderSync(app, deps) {
  const { state: st, store } = deps;
  const s = st.settings;
  const box = app.querySelector('[data-out="sync"]');
  if (!s.syncToken) {
    box.innerHTML = `
      <p class="help">Keep your phone and tablet in step through a secret GitHub Gist. Each device works offline and merges when it syncs.</p>
      <details><summary>Get a GitHub token (2 minutes)</summary>
        <ol class="small">
          <li>On github.com: profile picture → <b>Settings</b> → <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b>.</li>
          <li>Name it <i>Composure sync</i> and pick an expiry.</li>
          <li>Permissions → Account → <b>Gists: Read and write</b>. Nothing else.</li>
          <li>Generate, copy, paste below. Use the same token on both devices.</li>
        </ol></details>
      <label>GitHub token <input type="password" data-tok autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></label>
      <button class="btn primary" type="button" data-act="sync-on">Connect and sync</button>
      <p class="small" data-msg></p>
      <p class="help">The token stays on this device and is never in backups. Secret gists aren't listed or searchable, but aren't encrypted: anyone with the exact link could read it.</p>`;
    box.querySelector('[data-act="sync-on"]').onclick = async (ev) => {
      const msg = box.querySelector('[data-msg]');
      const token = box.querySelector('[data-tok]').value.trim();
      if (!token) { msg.textContent = 'Paste a token first.'; return; }
      ev.currentTarget.disabled = true;
      msg.textContent = 'Checking the token…';
      try {
        s.syncLogin = await checkToken(token);
        s.syncToken = token;
        await store.saveSettings();
        msg.textContent = 'Syncing…';
        const r = await deps.doSync({ force: true });
        toast(r?.created ? 'Sync set up. Now connect your other device.' : 'Synced with your other device ✓');
        renderSettings(app, deps);
      } catch (err) {
        s.syncToken = '';
        await store.saveSettings();
        msg.textContent = `❌ ${err.message}`;
        ev.currentTarget.disabled = false;
      }
    };
    return;
  }
  box.innerHTML = `
    <p>✅ On${s.syncLogin ? ` (GitHub: ${esc(s.syncLogin)})` : ''}. ${s.syncAt ? `Last synced ${agoText(s.syncAt)}.` : 'Not synced yet.'}</p>
    ${st.syncError ? `<p class="small" style="color:var(--bad)">Last try failed: ${esc(st.syncError)}</p>` : ''}
    <p class="help">Syncs when you open the app, after each session, and when you leave it.</p>
    <div class="row"><button class="btn small" type="button" data-act="now">Sync now</button>
      <button class="btn ghost small" type="button" data-act="off">Turn off</button></div>
    <p class="small" data-msg></p>`;
  box.querySelector('[data-act="now"]').onclick = async (ev) => {
    const msg = box.querySelector('[data-msg]');
    ev.currentTarget.disabled = true;
    msg.textContent = 'Syncing…';
    try {
      const r = await deps.doSync({ force: true });
      toast(r?.changed ? 'Synced: picked up changes from your other device ✓' : 'Synced ✓');
      renderSettings(app, deps);
    } catch (err) { msg.textContent = `❌ ${err.message}`; ev.currentTarget.disabled = false; }
  };
  box.querySelector('[data-act="off"]').onclick = async () => {
    if (!confirm('Stop syncing this device? Your progress stays here, and the gist stays on GitHub.')) return;
    Object.assign(s, { syncToken: '', syncGistId: '', syncAt: 0, syncLogin: '' });
    await store.saveSettings();
    renderSettings(app, deps);
  };
}

export { runSync };

// ---------------- reminders ----------------

async function renderPush(app, deps) {
  const { state: st, store } = deps;
  const box = app.querySelector('[data-out="push"]');
  if (!pushSupported() || location.protocol === 'file:') {
    box.innerHTML = '<p class="help">Not available here. Open the installed app in Chrome on Android.</p>';
    return;
  }
  let sub = null;
  try { sub = await currentSubscription(); } catch { /* not ready */ }
  if (!sub) {
    box.innerHTML = '<button class="btn primary" type="button" data-act="on">Turn on for this device</button><p class="small" data-err></p>';
    box.querySelector('[data-act="on"]').onclick = async () => {
      try { await subscribe(); await deps.syncPocket(); renderPush(app, deps); } catch (err) { box.querySelector('[data-err]').textContent = err.message; }
    };
    return;
  }
  const code = JSON.stringify(sub);
  box.innerHTML = `<p>✅ On for this device.</p>
    <div class="row"><button class="btn small" type="button" data-act="test">Show one now</button>
      <button class="btn ghost small" type="button" data-act="off">Turn off</button></div>
    <details ${st.settings.pushSetupDone ? '' : 'open'}><summary>One-time setup on GitHub</summary>
      <ol class="small">
        <li>Copy this device's setup code.</li>
        <li>On GitHub, open the app's repository → <b>Settings</b> → <b>Secrets and variables</b> → <b>Actions</b>.</li>
        <li><b>New repository secret</b>. Name: <code>PUSH_SUBSCRIPTIONS</code>. Value: the code. (Phone and tablet? Put both codes in, one per line.)</li>
        <li>Also add the <code>VAPID_PRIVATE_KEY</code> secret, if it isn't there yet.</li>
      </ol>
      <textarea readonly rows="3" class="code">${esc(code)}</textarea>
      <div class="row"><button class="btn small" type="button" data-act="copy">Copy code</button>
        <button class="btn ghost small" type="button" data-act="done">Done</button></div>
    </details>`;
  box.querySelector('[data-act="test"]').onclick = async () => { await deps.syncPocket(); await testReminder(); toast('Sent. Check your notifications.'); };
  box.querySelector('[data-act="off"]').onclick = async () => { await unsubscribe(); renderPush(app, deps); };
  box.querySelector('[data-act="copy"]').onclick = async () => {
    try { await navigator.clipboard.writeText(code); toast('Copied'); } catch { box.querySelector('textarea').select(); toast('Select the code and copy it'); }
  };
  box.querySelector('[data-act="done"]').onclick = async () => {
    st.settings.pushSetupDone = true;
    await store.saveSettings();
    box.querySelector('details').open = false;
  };
}
