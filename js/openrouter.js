// OpenRouter client (your own API key, stored only on this device and never put in backups or sync).
// Docs: https://openrouter.ai/docs

const BASE = 'https://openrouter.ai/api/v1';

export const DEFAULT_MODELS = {
  stt: 'openai/whisper-large-v3',            // speech → text
  coach: 'mistralai/voxtral-small-24b-2507', // reads transcripts (and can hear audio) for feedback
};

export const COACH_SUGGESTIONS = [
  ['mistralai/voxtral-small-24b-2507', 'Voxtral Small 24B (open weights, cheap)'],
  ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5 (stronger feedback, costs more)'],
  ['google/gemini-3.5-flash', 'Gemini 3.5 Flash (fast)'],
];

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function request(key, path, { method = 'POST', body, fetchFn = fetch } = {}) {
  if (!key) throw new ApiError('No OpenRouter key set (Settings → AI feedback).', 401);
  let res;
  try {
    res = await fetchFn(`${BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach OpenRouter. Are you online?', 0);
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  if (!res.ok) {
    const msg = json?.error?.message || text.slice(0, 200) || res.statusText;
    const hint = res.status === 401 ? ' (check your key)' : res.status === 402 ? ' (out of credits)' : '';
    throw new ApiError(`OpenRouter: ${msg}${hint}`, res.status);
  }
  return json;
}

/**
 * Speech → text. `b64` is base64 WAV.
 * The prompt nudges Whisper to keep fillers (it tends to tidy "um" and "uh" away), so filler counts stay honest.
 */
export async function transcribe(key, b64, { model = DEFAULT_MODELS.stt, fetchFn } = {}) {
  const j = await request(key, '/audio/transcriptions', {
    fetchFn,
    body: {
      model, language: 'en',
      prompt: 'Umm, so, uh, I mean, like, you know, I think, er, hmm, let me think.',
      input_audio: { data: b64, format: 'wav' },
    },
  });
  return (j?.text || '').trim();
}

/** Chat completion; returns the assistant text. json: ask for a JSON object (falls back if unsupported). */
export async function chat(key, messages, { model = DEFAULT_MODELS.coach, temperature = 0.3, max_tokens = 700, json = false, fetchFn } = {}) {
  const body = { model, messages, temperature, max_tokens };
  let j;
  if (json) {
    try {
      j = await request(key, '/chat/completions', { fetchFn, body: { ...body, response_format: { type: 'json_object' } } });
    } catch (err) {
      if (err.status !== 400 && err.status !== 404) throw err;
    }
  }
  if (!j) j = await request(key, '/chat/completions', { fetchFn, body });
  const c = j?.choices?.[0]?.message?.content;
  return Array.isArray(c) ? c.map((p) => p.text || '').join('') : (c || '');
}

/** Pull the first JSON object out of a model reply. */
export function parseJsonReply(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

/** Key status: usage and limit. */
export async function keyInfo(key) {
  const j = await request(key, '/key', { method: 'GET' });
  return j?.data || j;
}
