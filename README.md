# Composure

Twenty minutes a day to think clearly and say what you mean under pressure, and to keep your cool.

When you feel judged or out of control, stress chemistry takes the thinking part of the brain partly offline and you fall back on habits ("my head goes"). So Composure overlearns a few small habits until they're automatic: a breath that settles you, and short answer shapes (point first, PREP, STAR and others). Then it raises the pressure step by step: less thinking time, questions read aloud, interruptions, hostile follow-ups and, last, small real-world missions. All of this is built from the research in [docs/RESEARCH.md](docs/RESEARCH.md).

It's skills training, not therapy.

## What's in it

- **Today**: a daily session fitted to your time: check-in, breathing (cyclic sighing or slow breathing), spaced recall cards, a short lesson, a warm-up game, speaking reps on a pressure ladder (P0–P5), and a short debrief with an if-then plan. "Only 5 minutes" and "Can't talk out loud" sessions count fully.
- **Toolkit**: step-by-step rescues for the moment your head goes (put on the spot, gone blank, losing your temper, before and after), a time-out timer, answer shapes by situation, phrases, your story bank and if-then plans.
- **Moments**: two-minute after-action reviews of real situations, and missions (real challenges with a prediction to check).
- **Progress**: the pressure gap (how much slower and blanker you are under pressure than in calm practice, the main outcome), fear vs reality, scores, time to first word, blanks, tension, monthly check-ins and a monthly benchmark recording.
- **Settings**: session length, weekly goal, breathing, recording, optional AI transcription and feedback, sync, reminders, backup.

Everything is stored on the device (IndexedDB). Nothing leaves it unless you turn on sync or AI feedback.

## Run it locally

```
python -m http.server 8080
```

Then open http://localhost:8080. The microphone needs `localhost` or HTTPS.

Tests (pure logic, no browser):

```
npm test
```

## Deploy (GitHub Pages)

1. Push to `main` on GitHub.
2. Repository **Settings → Pages**: deploy from the `main` branch, folder `/ (root)`.
3. Open `https://<user>.github.io/ElocutionApp/` on your phone, then **Add to home screen** / **Install app**.

Every push to `main` goes live. When you add or rename files, add them to the `SHELL` list in `sw.js` and bump `CACHE` (and `APP_VERSION` in `index.html`).

## Optional extras

### AI transcription and feedback (OpenRouter)

Settings → AI. Paste your own OpenRouter key. It stays on the device, and it's never put in backups or sync. Transcription (Whisper) gives exact filler counts; feedback reads the transcript after you've rated yourself, quotes what you said, and never grades composure.

### Sync between phone and tablet

Settings → Sync. Make a fine-grained GitHub token with only the **Gists: read and write** permission and paste it on each device. Progress is merged through one secret gist. Secret gists are unlisted, not encrypted.

### Reminders (Web Push from GitHub Actions)

`.github/workflows/reminder.yml` sends an empty push twice a day at slightly random times. The phone picks what to show (a one-sentence question to answer out loud, or a breathing nudge).

1. Add a repository secret `VAPID_PRIVATE_KEY`. Its value is in `.secrets/VAPID_PRIVATE_KEY.txt` (on the machine where the app was built; this folder is never committed). The matching public key is in `js/notify.js` and `scripts/push.mjs`. If you make a new key pair, change both.
2. In the app, Settings → Reminders → **Turn on for this device**, then copy the setup code.
3. Add a repository secret `PUSH_SUBSCRIPTIONS` with the code (one per line for several devices).
4. Actions → Reminder → **Run workflow** to test.

## Security

The repo is public. Never commit API keys, tokens, `.secrets/`, `.env` files or backups (`*-backup-*.json`). `.gitignore` covers these.

## Layout

```
index.html, sw.js, manifest.webmanifest   app shell, offline cache, reminders
css/style.css                              light and dark theme
js/app.js                                  routing, Today, first run, sync and reminders upkeep
js/plan.js        (pure)                   curriculum, sessions, pressure ladder, review cards, goals
js/metrics.js     (pure)                   pauses, blanks, time to first word, fillers, rubric
js/content.js, js/prompts.js               lessons, frameworks, rescues, prompts
js/session.js, js/drills.js                the daily session and the speaking rep
js/breathe.js, js/audio.js                 breathing guide, microphone capture
js/toolkit.js, js/journal.js, js/progress.js, js/settings.js
js/store.js, js/sync.js, js/notify.js, js/openrouter.js, js/coach.js
scripts/push.mjs, scripts/make-icons.mjs
test/                                      node --test
docs/RESEARCH.md                           the research behind the design
```
