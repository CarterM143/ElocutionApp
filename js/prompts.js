// Practice prompts by situation, with a difficulty level (1 = light/everyday, 2 = work/social, 3 = loaded or high-stakes).
// Light prompts come first so early reps feel safe; harder ones arrive as you progress.

const P = (level, text) => ({ level, text });

export const PROMPTS = {
  opinion: [
    P(1, 'Is breakfast the most important meal of the day?'), P(1, 'Cats or dogs?'), P(1, 'Is it worth learning to cook?'),
    P(1, 'Should everyone learn to swim?'), P(1, 'Are books better than their films?'), P(1, 'Is it better to live in a city or the countryside?'),
    P(1, 'Should you always tip in restaurants?'), P(1, 'Is it rude to be on your phone at dinner?'), P(1, 'Summer or winter holidays?'),
    P(1, 'Should children have homework?'), P(1, 'Is it worth paying more for good shoes?'), P(1, 'Is a long walk better than a gym session?'),
    P(2, 'Should meetings have a time limit?'), P(2, 'Is working from home better for productivity?'), P(2, 'Should salaries be public inside a company?'),
    P(2, 'Is it better to be liked or respected at work?'), P(2, 'Should you ever stay late to make a good impression?'), P(2, 'Are open-plan offices a good idea?'),
    P(2, 'Is a university degree still worth it?'), P(2, 'Should you tell a friend a hard truth?'), P(2, 'Is ambition a good thing?'),
    P(2, 'Should email be banned after 7pm?'), P(2, 'Is it better to specialise or be a generalist?'), P(2, 'Should you take a job you\'re not sure you can do?'),
    P(3, 'Should AI be allowed to make hiring decisions?'), P(3, 'Is it ever right to break a rule at work?'), P(3, 'Should voting be compulsory?'),
    P(3, 'Is social media doing more harm than good?'), P(3, 'Should the four-day week be standard?'), P(3, 'Is it fair to judge people by their past mistakes?'),
    P(3, 'Should companies take political positions?'), P(3, 'Is loyalty to an employer outdated?'),
  ],
  story: [
    P(1, 'Tell me about a great meal you\'ve had.'), P(1, 'Tell me about a place that surprised you.'), P(1, 'Tell me about something you learnt recently.'),
    P(1, 'Tell me about a time you helped someone.'), P(1, 'Tell me about a small win from this week.'), P(1, 'Tell me about a hobby you got into.'),
    P(2, 'Tell me about a time you solved a tricky problem.'), P(2, 'Tell me about a time you changed your mind.'), P(2, 'Tell me about a project you\'re proud of.'),
    P(2, 'Tell me about a time you had to learn something fast.'), P(2, 'Tell me about a time you worked with someone difficult.'), P(2, 'Tell me about a time you missed a deadline.'),
    P(3, 'Tell me about your biggest mistake.'), P(3, 'Tell me about a time you disagreed with your boss.'), P(3, 'Tell me about a time you failed.'),
    P(3, 'Tell me about a time you lost your temper. What happened?'), P(3, 'Tell me about a time you had to give bad news.'), P(3, 'Tell me about a time you were treated unfairly.'),
  ],
  explain: [
    P(1, 'Explain how a rainbow forms.'), P(1, 'Explain how to make a cup of tea, to someone who\'s never made one.'), P(1, 'Explain why we have seasons.'),
    P(1, 'Explain what a mortgage is.'), P(1, 'Explain how a bicycle stays upright.'), P(1, 'Explain the offside rule.'),
    P(2, 'Explain what you do for work, to a ten-year-old.'), P(2, 'Explain how interest rates affect house prices.'), P(2, 'Explain what a budget is for.'),
    P(2, 'Explain why sleep matters.'), P(2, 'Explain how vaccines work.'), P(2, 'Explain what inflation is.'),
    P(3, 'Explain a decision you made that others disagreed with.'), P(3, 'Explain why a project is behind schedule.'), P(3, 'Explain a complicated idea from your field in one minute.'),
    P(3, 'Explain why you deserve a pay rise.'),
  ],
  update: [
    P(1, 'How was your weekend?'), P(1, 'Tell me about yourself.'), P(1, 'What have you been reading or watching?'),
    P(1, 'How is your week going so far?'), P(1, 'Where did you grow up, and how did it shape you?'),
    P(2, 'Give me a quick update on what you\'re working on.'), P(2, 'How did your last big piece of work go?'), P(2, 'Where do you see yourself in three years?'),
    P(2, 'What\'s changed in your job over the past year?'), P(2, 'Summarise the last meeting you were in.'),
    P(3, 'The project is late. Give us an update.'), P(3, 'Walk me through your career so far, in one minute.'), P(3, 'Why are you leaving your current role?'),
    P(3, 'Something went wrong this week. Brief the team.'),
  ],
  recommend: [
    P(1, 'Recommend a film for tonight.'), P(1, 'Should I take the train or drive?'), P(1, 'Where should we go for dinner?'),
    P(1, 'Which is better for a beginner: running or cycling?'), P(1, 'Should I buy or rent a bike?'),
    P(2, 'Should we hire someone experienced or someone keen to learn?'), P(2, 'Should the team meet weekly or daily?'), P(2, 'Should we fix the old system or replace it?'),
    P(2, 'What one thing would you change about your workplace?'), P(2, 'Should I accept a counter-offer from my employer?'),
    P(3, 'We can cut costs or cut a product. Which one?'), P(3, 'Should we delay the launch to fix a bug that affects a few users?'), P(3, 'Two good candidates, one job. How do you decide?'),
    P(3, 'The budget\'s been halved. What do we drop?'),
  ],
  challenged: [
    P(1, 'Why would anyone want to do that?'), P(1, 'Isn\'t that a bit expensive?'), P(1, 'Are you sure about that?'),
    P(1, 'That doesn\'t sound right to me. Why do you think so?'),
    P(2, 'Why should we listen to you on this?'), P(2, 'Haven\'t we tried that before?'), P(2, 'What\'s your evidence?'),
    P(2, 'Isn\'t that just your opinion?'), P(2, 'What\'s your biggest weakness?'), P(2, 'Why did this take so long?'),
    P(3, 'Frankly, this looks like a waste of money. Justify it.'), P(3, 'You\'ve got this wrong, haven\'t you?'), P(3, 'Why should we hire you over someone with more experience?'),
    P(3, 'Whose fault is this?'), P(3, 'With respect, you don\'t seem to understand the problem.'), P(3, 'What exactly have you achieved this year?'),
    P(3, 'What was the exact figure? You must know.'),
  ],
  conflict: [
    P(1, 'A friend is always late and you\'ve been waiting 20 minutes. They arrive. What do you say?'),
    P(1, 'Your flatmate keeps leaving dishes in the sink. Raise it.'),
    P(1, 'A neighbour\'s music is loud late at night. You knock on their door.'),
    P(2, 'A colleague takes credit for your idea in a meeting. Respond.'),
    P(2, 'Your manager gives you feedback you think is unfair. Respond.'),
    P(2, 'Someone interrupts you for the third time in a meeting.'),
    P(2, 'A family member criticises a decision you\'ve made. Respond calmly.'),
    P(3, 'A colleague snaps: "You never pull your weight." Respond.'),
    P(3, 'A customer is shouting that it\'s your fault. Respond.'),
    P(3, 'Your partner says: "You always do this." Respond without escalating.'),
    P(3, 'Someone mocks your idea in front of everyone. Respond.'),
    P(3, 'You\'re told, in public, that your work isn\'t good enough. Respond.'),
  ],
};

/** Which situations each phase draws reps from. */
export const PHASE_SITUATIONS = {
  1: ['opinion'],
  2: ['opinion', 'story', 'update'],
  3: ['opinion', 'story', 'update', 'explain', 'recommend'],
  4: ['opinion', 'story', 'update', 'explain', 'recommend', 'challenged'],
  5: ['opinion', 'story', 'update', 'explain', 'recommend', 'challenged', 'conflict'],
};

/** Situations unlocked by each framework lesson (a situation appears once its lesson is learnt). */
export const SITUATION_LESSON = {
  opinion: 'prep', story: 'star', update: 'wsn', explain: 'explain', recommend: 'compare', challenged: 'challenged', conflict: 'loop',
};

/** Default framework for a situation (first in its list). */
export const SITUATION_FRAMEWORK = {
  opinion: 'prep', story: 'star', explain: 'explain', update: 'wsn', recommend: 'bluf', challenged: 'ppa', conflict: 'desc',
};

// ---------------- warm-up games ----------------

/** Rapid analogies: "X is like Y because…" in about 5 seconds each. */
export const ANALOGY_WORDS = [
  ['a meeting', 'a kettle'], ['friendship', 'a garden'], ['learning', 'a staircase'], ['a deadline', 'a train'], ['a good boss', 'a lighthouse'],
  ['confidence', 'a muscle'], ['a city', 'an ant hill'], ['email', 'a dishwasher'], ['an argument', 'a fire'], ['a team', 'an orchestra'],
  ['memory', 'a library'], ['stress', 'the weather'], ['a holiday', 'a battery'], ['a habit', 'a path in the grass'], ['money', 'water'],
  ['trust', 'a glass'], ['a presentation', 'a meal'], ['a mistake', 'a map'], ['time', 'a suitcase'], ['a question', 'a key'],
  ['a phone', 'a leash'], ['a project', 'a garden'], ['silence', 'a frame'], ['an idea', 'a seed'], ['feedback', 'a mirror'],
  ['a good story', 'a rollercoaster'], ['a rumour', 'a cold'], ['a plan', 'a recipe'], ['sleep', 'a reset button'], ['anger', 'a smoke alarm'],
];

/** Conviction openers: finish firmly in under 10 seconds, ending on a full stop, not a question. */
export const CONVICTION = [
  'The real issue here is…', 'What I\'d strongly recommend is…', 'The one thing that matters most is…', 'I disagree, because…',
  'Here\'s what I\'d do…', 'The simplest answer is…', 'What people get wrong about this is…', 'I\'m confident that…',
  'My bottom line is…', 'The mistake would be to…', 'If I could change one thing, it would be…', 'What I\'ve learnt is…',
  'The best decision I ever made was…', 'The question we should be asking is…', 'What I want you to remember is…',
];

/** Words injected mid-answer (weave them in and carry on). */
export const INJECT_WORDS = [
  'penguin', 'Tuesday', 'umbrella', 'volcano', 'coffee', 'bicycle', 'chess', 'helicopter', 'piano', 'banana', 'lighthouse', 'passport',
  'snow', 'football', 'library', 'rocket', 'garden', 'mirror', 'ladder', 'thunder', 'spreadsheet', 'sandwich', 'ocean', 'castle',
];

/** Mid-answer interruptions (pressure level 4 and up). */
export const INTERRUPTIONS = ['Be more specific.', 'Can you get to the point?', 'Now argue the opposite.', 'Give me an example.', 'Sorry, why does that matter?', 'Hang on, you’ve lost me.'];

/** Real-world missions (top of the pressure ladder). */
export const MISSIONS = [
  'Speak first in a meeting or group conversation, even just one sentence.',
  'Ask a question at a meeting, talk or class.',
  'Give your honest opinion where you’d normally stay quiet.',
  'Answer the next unexpected question with your point first, then stop.',
  'Disagree with someone, calmly, using Pause, Paraphrase, Answer.',
  'Tell one of your prepared stories in a real conversation.',
  'Raise a small issue you’ve been putting off, using Loop then DESC.',
  'When someone interrupts you, finish your sentence: "Let me finish the point, then I’m keen to hear yours."',
  'Give a quick update (What, So what, Now what) without being asked.',
  'Explain something from your work to someone outside it, in under a minute.',
];

/** Benchmark prompts: same kind of question each month, so first and latest recordings can be compared. */
export const BENCHMARKS = [
  'Tell me about yourself.', 'What is one thing you would change about your work, and why?',
  'Describe a problem you solved recently.', 'What makes a good team?',
];

/** Follow-up questions used offline (with an AI key, follow-ups are written for your actual answer). */
export const FOLLOW_UPS = {
  general: ['Why?', 'Can you give me an example?', 'What\'s the strongest argument against that?', 'What would change your mind?',
    'So what should we actually do?', 'Can you say that in one sentence?', 'Why does that matter?', 'Are you sure?'],
  story: ['What would you do differently?', 'What did you learn?', 'What was the hardest part?', 'How did the others react?'],
  challenged: ['That doesn\'t answer my question.', 'Come on, be honest.', 'Isn\'t that just an excuse?', 'Prove it.'],
  conflict: ['That\'s not what I meant at all.', 'You always say that.', 'So you\'re saying it\'s my fault?', 'Why should I believe you?'],
};

/** Short items for reminder notifications. */
export function pocketItems(rand = Math.random) {
  const pool = [...PROMPTS.opinion, ...PROMPTS.explain, ...PROMPTS.recommend].filter((p) => p.level <= 2);
  const items = [];
  for (let i = 0; i < 6; i++) items.push({ kind: 'rep', text: pool[Math.floor(rand() * pool.length)].text });
  items.splice(2, 0, { kind: 'breath', text: 'Two long out-breaths. Drop your shoulders. Unclench your jaw.' });
  items.splice(5, 0, { kind: 'breath', text: 'Quick check: how wound up are you, 0 to 10? Name the feeling. Then one slow sigh.' });
  return items;
}
