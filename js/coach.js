// Optional AI coach (needs your OpenRouter key). Shown only AFTER you've rated yourself, never judges your
// composure (that comes from you and the audio timing), and always quotes your words as evidence.

import { chat, parseJsonReply, transcribe } from './openrouter.js';
import { FRAMEWORK_BY_ID, situationName } from './content.js';

export { transcribe };

/** Rubric lines the AI may score (not composure). */
const AI_LINES = [
  ['point', 'Point first: the answer is stated in the first sentence.'],
  ['structure', 'Clear shape: a listener can follow the structure; signposts help.'],
  ['relevance', 'Answered it: responds to the question actually asked.'],
  ['example', 'Concrete: at least one real example, number or story.'],
  ['ending', 'Clean close: a clear final line, then stops (no trailing "so yeah").'],
];

export function feedbackPrompt({ prompt, framework, transcript, seconds, situation }) {
  const fw = FRAMEWORK_BY_ID.get(framework);
  return `You are a precise, kind speaking coach. Someone answered a question out loud, unprepared, as practice for speaking clearly under pressure.
Situation: ${situationName(situation)}. Suggested structure: ${fw ? `${fw.name} (${fw.steps.join('; ')})` : 'point first'}.
Question: "${prompt}"
Their answer (automatic transcript, ${Math.round(seconds || 0)} seconds; may contain recognition errors; ignore fillers and pauses):
"""${String(transcript).slice(0, 4000)}"""

Score each line 0 (not yet), 1 (partly) or 2 (yes), quoting their exact words as evidence:
${AI_LINES.map(([id, d]) => `- ${id}: ${d}`).join('\n')}
Do NOT judge nerves, composure, fluency or delivery. No praise of the person, no generic encouragement.
Then give ONE change that would help most, and rewrite their opening as one strong sentence in their own voice.
Reply with JSON only:
{"scores": {"point": {"score": 0, "quote": "..."}, "structure": {...}, "relevance": {...}, "example": {...}, "ending": {...}},
 "one_fix": "<one specific, actionable change, max 30 words>",
 "better_opening": "<one sentence>"}`;
}

/** Ask for notes. Returns {scores, one_fix, better_opening, model} or throws. */
export async function coachNotes(key, args, { model, fetchFn } = {}) {
  const reply = await chat(key, [{ role: 'user', content: feedbackPrompt(args) }], { model, temperature: 0, max_tokens: 700, json: true, fetchFn });
  const j = parseJsonReply(reply);
  if (!j?.scores) throw new Error('The coach reply could not be read. Try again.');
  const scores = {};
  for (const [id] of AI_LINES) {
    const s = j.scores[id];
    const n = Number(s?.score);
    if (n >= 0 && n <= 2) scores[id] = { score: Math.round(n), quote: String(s?.quote || '').slice(0, 200) };
  }
  return { scores, one_fix: String(j.one_fix || '').slice(0, 300), better_opening: String(j.better_opening || '').slice(0, 300), model };
}

/** A pointed follow-up question to what they actually said (falls back to a stock one if this fails). */
export async function followUpQuestion(key, { prompt, transcript, hostile = false }, { model, fetchFn } = {}) {
  const reply = await chat(key, [{
    role: 'user',
    content: `You are playing a ${hostile ? 'sceptical, slightly hostile' : 'curious but demanding'} questioner in a speaking drill.
They were asked: "${prompt}"
They said: """${String(transcript).slice(0, 2000)}"""
Ask ONE short follow-up (max 15 words) that presses on the weakest point of their answer${hostile ? ', in a challenging tone, without insults' : ''}.
Reply with JSON only: {"q": "..."}`,
  }], { model, temperature: 0.7, max_tokens: 80, json: true, fetchFn });
  const q = parseJsonReply(reply)?.q || reply.trim();
  if (!q || q.length > 160) throw new Error('No follow-up');
  return q.replace(/^"|"$/g, '');
}
