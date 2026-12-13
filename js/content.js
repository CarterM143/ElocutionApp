// Curriculum content: lessons, answer frameworks, rescue tools and phrases.
// The reasoning and sources behind every item are in docs/RESEARCH.md.
// Evidence labels: 'strong' (meta-analyses / replicated RCTs), 'moderate' (some RCTs or mixed),
// 'practice' (expert practice: widely taught, not tested head-to-head).

export const EVIDENCE = {
  strong: { label: 'Strong evidence', cls: 'good' },
  moderate: { label: 'Some evidence', cls: 'close' },
  practice: { label: 'Expert practice', cls: 'muted' },
};

// ---------------- answer frameworks ----------------
// Grouped by situation. Each has steps to recall (spaced review) and a short model answer.

export const FRAMEWORKS = [
  {
    id: 'starter', situation: 'opinion', name: 'Point first', tagline: 'Your answer, one reason, stop', hidden: true,
    steps: ['Your answer in one sentence', 'One reason why', 'Stop (silence is fine)'],
    model: { q: 'What did you think of the film?', a: 'I liked it, mainly for the acting. The lead made a thin story believable. So: worth seeing, but not twice.' },
  },
  {
    id: 'prep', situation: 'opinion', name: 'PREP', tagline: 'Point, Reason, Example, Point',
    steps: ['Point: your answer in one sentence', 'Reason: the main why', 'Example: one concrete case', 'Point: say the answer again, then stop'],
    model: { q: 'Should people work from home?', a: 'Mostly yes, for focused work. The main reason is fewer interruptions: deep work needs long, quiet blocks. For example, I get more writing done on a home day than in two office days. So, home for focused work, office for collaboration.' },
  },
  {
    id: 'star', situation: 'story', name: 'STAR', tagline: 'Situation, Task, Action, Result',
    steps: ['Situation: where and when, in one line', 'Task: what you had to do', 'Action: what you did (most of the time here, say "I")', 'Result: what happened, and what you learned'],
    model: { q: 'Tell me about a mistake you made.', a: 'In my first month I sent a client the wrong price sheet. I had to fix it before they signed. I called them within the hour, owned it, and sent the right sheet with a summary of the differences. They signed anyway and said the quick call built trust. Now I check attachments against a checklist.' },
  },
  {
    id: 'explain', situation: 'explain', name: 'Explain it simply', tagline: 'One-line definition, analogy, example, check',
    steps: ['Define it in one plain sentence', 'Give an analogy ("it\'s like…")', 'Give one concrete example', 'Check: "Does that make sense?"'],
    model: { q: 'What is inflation?', a: 'It\'s prices rising across the board, so each pound buys a bit less. Think of a chocolate bar that keeps shrinking at the same price. If inflation is 5%, something that cost £100 last year costs about £105 now. Does that make sense?' },
  },
  {
    id: 'ppf', situation: 'update', name: 'Past, Present, Future', tagline: 'Where it was, where it is, where it\'s going',
    steps: ['Past: where it started', 'Present: where things are now', 'Future: what happens next'],
    model: { q: 'Tell me about yourself.', a: 'I started in customer support, which taught me what users struggle with. Now I\'m a product designer focused on onboarding. Next, I want to lead research into how new users learn our tools.' },
  },
  {
    id: 'wsn', situation: 'update', name: 'What, So what, Now what', tagline: 'Fact, why it matters, what to do',
    steps: ['What: the fact or event', 'So what: why it matters', 'Now what: the next step or ask'],
    model: { q: 'How did the meeting go?', a: 'We agreed the budget but not the timeline. That matters because hiring can\'t start until the timeline is fixed. So I\'ll send two options by Friday and ask for a decision on Monday.' },
  },
  {
    id: 'bluf', situation: 'recommend', name: 'Recommend: bottom line first', tagline: 'Recommendation, situation, problem, why this option',
    steps: ['Bottom line: what you recommend', 'Situation: the short background', 'Complication: the problem or choice', 'Why: the reason this option wins (name the trade-off)'],
    model: { q: 'Should we launch on the 1st?', a: 'My recommendation: delay two weeks. We\'re on track for the 1st, but testing found a payment bug that hits 3% of users. Shipping risks refunds and bad reviews; fixing costs two weeks. I\'d fix it, because trust is harder to win back than time.' },
  },
  {
    id: 'compare', situation: 'recommend', name: 'Compare and choose', tagline: 'Option A, option B, my pick and why',
    steps: ['Name the options (two, maybe three)', 'The key upside and downside of each', 'Your pick, and the deciding reason'],
    model: { q: 'Train or drive to the conference?', a: 'Train or car. The train is slower door to door but I can work on the way. The car is faster but I lose three hours to driving. I\'d take the train: the working time matters more than the hour saved.' },
  },
  {
    id: 'ppa', situation: 'challenged', name: 'Pause, Paraphrase, Answer', tagline: 'Breathe, check the question, answer first',
    steps: ['Pause: one slow breath out (silence is fine)', 'Paraphrase: "So you\'re asking whether…"', 'Answer first, in one sentence', 'One reason or example, then stop (or bridge to your key point)'],
    model: { q: 'Isn\'t this project a waste of money?', a: '(pause) So you\'re asking whether the cost is justified. Fair question. My answer is no: last year\'s pilot cost £20k and saved £60k in overtime. And the bigger point is that this takes the same savings to three more sites.' },
  },
  {
    id: 'dontknow', situation: 'challenged', name: 'I don\'t know (credibly)', tagline: 'Admit it, give what you do know, promise a follow-up',
    steps: ['Say it plainly: "I don\'t have that figure."', 'Give what you do know', 'Say when you\'ll find out'],
    model: { q: 'What was the exact churn rate last month?', a: 'I don\'t have that figure to hand. What I do know is that churn fell over the quarter. I\'ll confirm the exact number by the end of today.' },
  },
  {
    id: 'desc', situation: 'conflict', name: 'Loop, then DESC', tagline: 'Show you heard them, then Describe, Express, Specify, Consequence',
    steps: ['Loop: say back what you heard and check it ("Is that right?")', 'Describe the behaviour, not the person', 'Express how it affects you (an "I" statement)', 'Specify what you\'d like instead', 'Consequence: how that helps both of you'],
    model: { q: 'A colleague snaps that you\'re always changing the rota without asking.', a: 'Let me check I\'ve got it: you feel the rota gets changed without the people working it being asked. Is that right? (yes) That\'s fair to raise. From my side, when shifts are swapped at the last minute, I end up short-staffed. Could we agree swaps go through the shared sheet 48 hours ahead? Then nobody gets caught out, you included.' },
  },
];

export const FRAMEWORK_BY_ID = new Map(FRAMEWORKS.map((f) => [f.id, f]));

export const SITUATIONS = [
  { id: 'opinion', name: 'Giving an opinion', icon: '💬', frameworks: ['prep'] },
  { id: 'story', name: 'Telling a story or example', icon: '📖', frameworks: ['star'] },
  { id: 'explain', name: 'Explaining something', icon: '💡', frameworks: ['explain'] },
  { id: 'update', name: 'Updates and "tell me about…"', icon: '🧭', frameworks: ['ppf', 'wsn'] },
  { id: 'recommend', name: 'Recommending or deciding', icon: '✅', frameworks: ['bluf', 'compare'] },
  { id: 'challenged', name: 'Being challenged', icon: '🛡️', frameworks: ['ppa', 'dontknow'] },
  { id: 'conflict', name: 'Conflict and heat', icon: '🔥', frameworks: ['desc'] },
];

// ---------------- phrases (signposts, not scripts: they lower the load of starting and linking) ----------------

export const PHRASES = [
  { group: 'Buying a moment', items: ['Good question. Let me think about that for a second.', 'Let me make sure I understand: are you asking…?', 'There are two parts to that.', 'Let me give you the short answer first.'] },
  { group: 'Starting with the point', items: ['In short, …', 'My answer is…', 'The main thing is…', 'I\'d recommend…'] },
  { group: 'Linking', items: ['The main reason is…', 'For example, …', 'Here\'s why that matters: …', 'So what this means is…', 'On the other hand, …'] },
  { group: 'Landing it', items: ['So, in short: …', 'That\'s why I think…', 'So my recommendation is…', '…and that\'s the key point.'] },
  { group: 'Getting back on track', items: ['Where was I? The key point is…', 'Let me come back to your question: …', 'Let me put that more simply.', 'To sum up so far: …'] },
  { group: 'Not knowing', items: ['I don\'t know, but I\'ll find out by…', 'I don\'t have that figure. What I do know is…', 'I\'m not sure yet. My best guess is…, and I\'ll confirm.'] },
  { group: 'Taking the heat out', items: ['Let me check I\'ve understood you: …', 'I can see this matters to you.', 'I want to get this right, so give me a moment.', 'I need a break to think about this properly. Can we pick it up at…?'] },
];

// ---------------- rescue tools (in-the-moment) ----------------

export const RESCUES = [
  {
    id: 'onthespot', icon: '🎯', title: 'Put on the spot', when: 'Someone asks you something and your head starts to go.',
    steps: [
      { do: 'Breathe out, long and slow.', why: 'A long out-breath is the fastest brake you have, and nobody notices it.' },
      { do: 'Name it silently: "This is adrenaline. It\'s energy."', why: 'Labelling the feeling and calling it energy (not danger) lowers the alarm and helps performance.' },
      { do: 'Buy a moment out loud: "Good question. Let me think for a second."', why: 'A planned pause looks thoughtful. A frozen one doesn\'t.' },
      { do: 'Answer first, in one sentence. Then one reason.', why: 'A tiny, well-practised structure still works when your working memory is squeezed.' },
      { do: 'Stop. Silence after an answer is fine.', why: 'Rambling comes from not knowing how to finish. Land it and stop.' },
    ],
  },
  {
    id: 'blank', icon: '🌫️', title: 'Gone blank mid-sentence', when: 'You lose your thread or the word won\'t come.',
    steps: [
      { do: 'Pause and breathe out. Don\'t apologise.', why: 'Two seconds of silence feels long to you, but it\'s barely noticed by others.' },
      { do: 'Go back to your headline: "So, the key point is…"', why: 'Your one-sentence point is your home base. You can always return to it.' },
      { do: 'Or restate the question: "Coming back to your question…"', why: 'Re-reading the question cues the memory you were reaching for.' },
      { do: 'Or summarise: "So far I\'ve said X. The other thing is…"', why: 'Summarising buys time and often brings the next point back.' },
      { do: 'If it\'s still gone: "It\'ll come back to me. The main thing is…"', why: 'Naming it calmly shows composure. It\'s a "missed take", not a disaster.' },
    ],
  },
  {
    id: 'temper', icon: '🌡️', title: 'Losing my cool', when: 'Heart racing, jaw tight, the urge to snap.',
    steps: [
      { do: 'Notice the signs: heat, tight jaw, fast heart, louder voice.', why: 'Spotting it early is the skill. The earlier you catch it, the easier it is to stop.' },
      { do: 'Breathe out slowly, twice. Drop your shoulders.', why: 'Slows the body down before you say something you can\'t take back.' },
      { do: 'Name it to yourself, by name: "{name}, you’re getting angry. What do you actually want here?"', why: 'Talking to yourself by name, or as "you", gives distance and calms you within seconds.' },
      { do: 'Say: "Let me check I\'ve understood you…" and say back what they said.', why: 'Looping buys time, lowers their heat too, and often fixes the misunderstanding.' },
      { do: 'Still too hot? Call a break: "I need 20 minutes to think. Can we pick this up at 3?"', why: 'When flooded, nobody reasons well. A real break (20+ minutes, doing something absorbing, not replaying it) works. Venting makes anger worse.' },
    ],
  },
  {
    id: 'before', icon: '⏱️', title: 'Before a big moment', when: 'Five minutes before a meeting, interview or hard conversation.',
    steps: [
      { do: 'Breathe: two sighs, then a minute of slow breathing (in 4, out 6).', why: 'Settles your body so your thinking has room.' },
      { do: 'Reframe: "I\'m excited. This energy will help me focus."', why: 'Telling yourself the arousal is useful works better than trying to calm down.' },
      { do: 'Write your headline: the one sentence you most want them to hear.', why: 'If everything else goes, you still have the one thing that matters.' },
      { do: 'Run your if-then plans: "If I blank, I\'ll go back to my headline."', why: 'If-then plans make the response automatic, so you don\'t have to think of it under stress.' },
      { do: 'Picture it going well, including one wobble you handle calmly.', why: 'Rehearsing a recovery makes it available when you need it.' },
    ],
  },
  {
    id: 'after', icon: '🧹', title: 'After it went badly', when: 'You keep replaying what you said.',
    steps: [
      { do: 'Breathe out slowly a few times.', why: 'Replaying keeps your body in alarm mode. Start by turning that down.' },
      { do: 'Step back: "What would I say to a friend who had this happen?"', why: 'Seeing it from the outside cuts rumination and self-criticism.' },
      { do: 'Do a 2-minute review: what happened, what worked, one thing to change.', why: 'A short, structured review turns a bad moment into a better next time.' },
      { do: 'Turn the change into an if-then plan and save it.', why: 'Now the lesson is ready for next time. You can let the replay go.' },
    ],
  },
];

// ---------------- lessons ----------------
// Unlocked in order by sessions completed (not calendar days, so missing a day never skips content).
// `cards` become spaced-review questions (retrieval practice).

export const PHASES = [
  { id: 1, name: 'Steady', weeks: '1–2', blurb: 'Why your head goes, how to settle it, and answering with your point first.' },
  { id: 2, name: 'Shape', weeks: '3–5', blurb: 'A small set of answer shapes, practised until they’re automatic, plus what to do when you blank.' },
  { id: 3, name: 'Tighten', weeks: '6–7', blurb: 'Shorter, cleaner answers. A pause instead of a filler.' },
  { id: 4, name: 'Pressure', weeks: '8–10', blurb: 'Less thinking time, hard questions and interruptions, while you keep your structure.' },
  { id: 5, name: 'Heat', weeks: '11–12', blurb: 'Keeping your cool when someone pushes, and taking it into real life.' },
];

const LESSON_LIST = [
  {
    id: 'why', phase: 1, title: 'Why your head goes', evidence: 'strong',
    body: [
      'When you feel judged and not in control, your body releases stress chemicals (noradrenaline and dopamine). In larger amounts these take the front of your brain, the part that holds ideas in mind and puts sentences together, partly offline. That\'s the "can\'t think, can\'t remember" feeling. It\'s chemistry, not a flaw in you.',
      'Two things make it worse: being evaluated, and feeling you have no control. Two things help: under stress the brain falls back on well-practised habits, and arousal you read as "energy" helps more than arousal you read as "danger".',
      'So this app trains three things: settling your body, a few small answer shapes practised until they\'re automatic, and practice under gradually more pressure so the real thing feels familiar.',
    ],
    try: 'Each session starts with a few minutes of breathing, then short speaking reps. You\'ll go slowly at first.',
    cards: [
      { id: 'why-1', q: 'Which two things make stress hit hardest?', a: 'Being evaluated, and feeling you have no control.' },
      { id: 'why-2', q: 'Why practise answer shapes until they\'re automatic?', a: 'Under stress the brain falls back on well-practised habits, so a small, practised structure still works when thinking gets squeezed.' },
    ],
  },
  {
    id: 'breath', phase: 1, title: 'The long out-breath', evidence: 'moderate',
    body: [
      'Breathing out slowly is the fastest brake you can use. It slows your heart and settles your body, and nobody can see you doing it.',
      'Cyclic sighing: breathe in through your nose, sip in a little more to fill right up, then let it all out slowly through your mouth. In a month-long trial, five minutes a day of this lifted mood more than mindfulness meditation did and slowed resting breathing.',
      'Slow breathing, about 6 breaths a minute (in 4, out 6), is the other daily practice. Training like this improves stress and anxiety in studies, and doing it daily makes the out-breath automatic when you need it.',
      'In the moment you only need one or two long out-breaths.',
    ],
    try: 'Today\'s breathing block is the practice. Later you\'ll use a 20-second version before speaking reps.',
    cards: [
      { id: 'breath-1', q: 'How do you do a cyclic sigh?', a: 'In through the nose, a second sip in to fill right up, then a long, slow breath out through the mouth.' },
      { id: 'breath-2', q: 'What is the in-the-moment version?', a: 'One or two long, slow out-breaths. Invisible, and it works in seconds.' },
    ],
  },
  {
    id: 'reframe', phase: 1, title: 'Name it, then call it energy', evidence: 'moderate',
    body: [
      'Trying to "calm down" when your heart is racing rarely works. Two things work better.',
      'Name it. Putting a feeling into words ("this is nerves", "I\'m annoyed") lowers the brain\'s alarm response. Be precise: "on edge" or "embarrassed" is better than "bad".',
      'Call it energy. A racing heart is your body getting ready to perform. In studies, people told that arousal helps them performed better in maths tests and had healthier stress responses before speaking. Saying "I\'m excited" beat "I\'m calm" for singing, speaking and maths. Expect it to change how you feel more than how you perform.',
    ],
    try: 'Before each speaking rep today, say silently: "This is energy. It helps me focus."',
    cards: [
      { id: 'reframe-1', q: 'Heart racing before you speak. What two things do you tell yourself?', a: 'Name it ("this is nerves"), then call it energy ("my body is getting ready; this helps me focus").' },
      { id: 'reframe-2', q: 'Why not just tell yourself to calm down?', a: 'It rarely works at high arousal. Re-reading the arousal as useful energy works better.' },
      { id: 'reset', q: 'Your 10-second reset, from memory: what are the steps?', a: 'One long out-breath → name it silently ("this is nerves") → "This is energy for this" → point first.' },
    ],
  },
  {
    id: 'pointfirst', phase: 1, title: 'Say your point first', evidence: 'practice',
    body: [
      'The most useful habit for being clear under pressure is to start with your answer. Your headline comes first and the detail after it.',
      'This protects you. Once the point is out, a blank or a ramble can\'t sink you, because the listener already has what matters. And you always have somewhere to come back to ("So the key point is…").',
      'Dare to be dull. A plain, obvious answer said clearly beats a clever one you\'re still working out. Aim for "good enough, said well".',
    ],
    model: { q: 'What did you think of the film?', a: 'I liked it, mainly for the acting. The lead made a thin story believable. So: worth seeing, but not twice.' },
    try: 'In today\'s reps, make your first sentence your answer. That\'s all.',
    cards: [
      { id: 'pf-1', q: 'Why put your point first?', a: 'The listener gets what matters straight away, and you have a home base to come back to if you blank or ramble.' },
      { id: 'pf-2', q: 'What does "dare to be dull" mean?', a: 'A plain answer said clearly beats a clever one you\'re still figuring out. Good enough, said well.' },
    ],
  },
  {
    id: 'pause', phase: 1, title: 'The pause before you answer', evidence: 'practice',
    body: [
      'Rushing to fill silence is what makes your mind blank. A planned pause gives your thinking a moment, and it reads as thoughtful.',
      'Use one slow out-breath as your pause. If you need longer, say it: "Good question. Let me think for a second." Saying you\'re thinking turns a freeze into a choice.',
      'There\'s a difference between a pause before you answer (good) and hesitating halfway through a sentence (less good). Pause at the start and between points, not mid-sentence.',
    ],
    try: 'Before every answer today, take one slow breath out before your first word.',
    cards: [
      { id: 'pause-1', q: 'Give a phrase that buys you thinking time.', a: '"Good question. Let me think for a second." (or "There are two parts to that.")' },
      { id: 'pause-2', q: 'Where should you pause, and where not?', a: 'Pause before answering and between points, not halfway through a sentence.' },
    ],
  },
  {
    id: 'prep', phase: 1, title: 'PREP: your all-purpose answer', evidence: 'practice', framework: 'prep',
    body: [
      'PREP is Point, Reason, Example, Point. It fits most "what do you think?" questions, and it\'s small enough to hold under pressure.',
      'Point: your answer in one sentence. Reason: the main why (one is enough). Example: one concrete case, number or story. Point: say the answer again in a few words, then stop.',
      'The last Point is how you end cleanly. Knowing how you\'ll finish stops you rambling.',
    ],
    try: 'Today\'s reps use PREP. Keep each answer under a minute.',
    cards: [
      { id: 'prep-1', q: 'What are the four steps of PREP?', a: 'Point, Reason, Example, Point.' },
      { id: 'prep-2', q: 'Why repeat the point at the end?', a: 'It gives you a clean way to finish, so you don\'t ramble.' },
    ],
  },
  {
    id: 'selftalk', phase: 1, title: 'Talk to yourself by name', evidence: 'moderate',
    body: [
      'When you\'re rattled, coach yourself as if you were someone else: use your name, not "I". For example: "{name}, you know this. Point first."',
      'In studies, people who used their own name before a stressful speech felt less threatened, worried less afterwards and were rated as better speakers. It works within about a second and takes no extra effort.',
      'It\'s also useful after a bad moment: "What would I tell a friend this happened to?"',
    ],
    try: 'Before each rep today, give yourself one line of advice using your name.',
    cards: [
      { id: 'st-1', q: 'How does distanced self-talk work?', a: 'Coach yourself by name ("{name}, you know this"), as if advising someone else. It cuts threat and rumination.' },
    ],
  },
  {
    id: 'ifthen', phase: 1, title: 'If-then plans', evidence: 'strong',
    body: [
      'Deciding in advance exactly what you\'ll do in a tricky moment is one of the best-supported ways to change behaviour. "If X happens, then I will Y." Across nearly a hundred studies it roughly doubles follow-through, and it works for managing emotions too.',
      'It works because the plan fires on its own when the situation comes up, so you don\'t have to think of a response when your thinking is at its worst.',
      'Make them specific. Not "stay calm", but: "If I feel my face go hot in the Monday meeting, then I\'ll breathe out slowly and say my point in one sentence."',
    ],
    try: 'At the end of each session you\'ll write or rehearse one if-then plan. Start with your most common trigger.',
    cards: [
      { id: 'it-1', q: 'What makes a good if-then plan?', a: 'A specific cue (when, where, what you\'ll notice) linked to one concrete action you\'ll take.' },
      { id: 'it-2', q: 'Why do if-then plans work under stress?', a: 'The response is decided in advance and fires automatically, so you don\'t have to think it up when thinking is hardest.' },
    ],
  },

  {
    id: 'star', phase: 2, title: 'STAR: telling a story clearly', evidence: 'practice', framework: 'star',
    body: [
      'When someone asks for an example ("tell me about a time…"), the danger is a long, wandering setup. STAR keeps it tight: Situation, Task, Action, Result.',
      'Keep the Situation and Task to a sentence each. Spend most of your time on the Action, saying what you did with "I", not "we". Finish with the Result and what you learned.',
      'Stories are the hardest thing to recall under pressure, so prepare them. Write 5 to 8 true stories (a success, a mistake, a conflict, a time you learnt fast, a time you led) as STAR notes in Toolkit → My stories. The app will ask you to tell them from memory now and then, which keeps them available when stress hits.',
    ],
    try: 'Today\'s reps ask for stories. Aim for about a minute each. Then add your first story to My stories.',
    cards: [
      { id: 'star-1', q: 'What does STAR stand for?', a: 'Situation, Task, Action, Result.' },
      { id: 'star-2', q: 'Which part of STAR gets the most time?', a: 'The Action: what you did, with "I".' },
    ],
  },
  {
    id: 'explain', phase: 3, title: 'Explaining something simply', evidence: 'practice', framework: 'explain',
    body: [
      'To explain anything: give a one-line definition in plain words, an analogy ("it\'s like…"), one concrete example, then check ("Does that make sense?").',
      'Under pressure we often reach for jargon, which makes us longer and less clear. Plain words are easier to get out when you\'re stressed, and easier to follow.',
    ],
    try: 'Today, explain everyday things as if to a curious twelve-year-old.',
    cards: [
      { id: 'ex-1', q: 'Four steps to explain something simply?', a: 'One-line definition, an analogy, a concrete example, then check they\'ve understood.' },
    ],
  },
  {
    id: 'wsn', phase: 2, title: 'What, So what, Now what', evidence: 'practice', framework: 'wsn',
    body: [
      'For updates, reactions and "how did it go?": What happened, So what (why it matters), Now what (the next step).',
      'It\'s the quickest structure there is, which makes it ideal when you have seconds to think. It also ends with an action, so it lands cleanly.',
      'Past, Present, Future does the same job for "tell me about yourself" or a project\'s history.',
    ],
    try: 'Today\'s reps are updates and reactions.',
    cards: [
      { id: 'wsn-1', q: 'Three steps for an update?', a: 'What (the fact), So what (why it matters), Now what (the next step).' },
      { id: 'wsn-2', q: 'Which structure fits "tell me about yourself"?', a: 'Past, Present, Future.' },
    ],
  },
  {
    id: 'concise', phase: 3, title: 'Shorter is clearer', evidence: 'practice',
    body: [
      'Long answers are usually unclear answers: the point gets buried, and the longer you go the more likely you are to lose the thread.',
      'The accordion drill: say the same thing in 60 seconds, then 30, then 15, then one sentence. Each squeeze forces you to find what actually matters.',
      'Your one-sentence version is your headline, and the thing to come back to if you blank.',
    ],
    try: 'Today includes an accordion rep: the same topic at four lengths.',
    cards: [
      { id: 'con-1', q: 'What is the accordion drill?', a: 'Say the same thing in 60 s, 30 s, 15 s, then one sentence, to find the core of it.' },
    ],
  },
  {
    id: 'fillers', phase: 3, title: 'Swap "um" for a pause', evidence: 'moderate',
    body: [
      'Some "um"s are normal and even help listeners. Lots of them, or "like" and "you know" in every sentence, make you sound unsure.',
      'What works (habit reversal): first notice them (listen back and count), then swap in a competing response. When you feel an "um" coming, close your lips and pause briefly instead. Small studies cut filler rates sharply this way, and recording yourself helped.',
      'Don\'t try to be perfect while speaking. That sort of self-monitoring is exactly what makes people choke. Notice afterwards, and practise the pause.',
    ],
    try: 'Listen back to one rep today and count your fillers. Then do another rep, closing your lips and pausing instead.',
    cards: [
      { id: 'fil-1', q: 'What do you do instead of "um"?', a: 'Close your lips and pause briefly. Silence instead of a sound.' },
      { id: 'fil-2', q: 'Why not monitor every word while speaking?', a: 'Watching yourself too closely during a skill makes you choke. Review afterwards instead.' },
    ],
  },
  {
    id: 'compare', phase: 3, title: 'Recommending: bottom line first', evidence: 'practice', framework: 'bluf',
    body: [
      'When you\'re asked "what should we do?", start with the recommendation. Then give the short background, the problem or choice, and why your option wins, naming the trade-off honestly.',
      'Choosing between options: name them, give the key upside and downside of each, then your pick and the deciding reason.',
      'Naming the downside of your own choice makes you more credible, not less.',
    ],
    try: 'Today\'s reps are decisions and recommendations.',
    cards: [
      { id: 'cmp-1', q: 'How do you open a recommendation?', a: 'With the recommendation itself: "My recommendation is…", then background, problem, and why.' },
      { id: 'cmp-2', q: 'How do you choose between options out loud?', a: 'Name the options, the key upside and downside of each, then your pick and the deciding reason.' },
    ],
  },

  {
    id: 'pressure', phase: 4, title: 'Practising under pressure', evidence: 'strong',
    body: [
      'Skills that are only practised calmly tend to fall apart under stress. Training under gradually more pressure, the way police, pilots and athletes do, protects performance when it counts. In sport and policing studies the effect is large.',
      'From now on, reps get harder bit by bit: less thinking time, the question read out loud, follow-up questions, interruptions. The app moves you up when you do well, not when you stop feeling nervous. Feeling nervous and doing well can happen together.',
      'Before harder reps you\'ll guess how likely it is you\'ll blank or ramble. Afterwards, check what actually happened. Usually the feared outcome happens far less than predicted, and seeing that again and again is what weakens the fear.',
    ],
    try: 'Notice the gap between what you predict and what happens.',
    cards: [
      { id: 'pr-1', q: 'Why practise under gradually more pressure?', a: 'Skills learnt only in calm fall apart under stress. Training under mild, growing pressure protects them.' },
      { id: 'pr-2', q: 'Why predict before a rep and check afterwards?', a: 'Seeing the feared outcome happen far less than expected, again and again, is what weakens the fear.' },
    ],
  },
  {
    id: 'blank', phase: 2, title: 'Recovering from a blank', evidence: 'practice',
    body: [
      'Everyone blanks sometimes. What matters is having a rehearsed way back, so a blank becomes a two-second pause and not a spiral.',
      'The routine: pause and breathe out (no apology). Then take one route back: your headline ("So the key point is…"), the question ("Coming back to your question…"), or a summary ("So far I\'ve said…").',
      'From now on, one rep a session will flash BLANK partway through. When it does, stop and use the routine, even if you hadn\'t lost your thread. Practising the recovery when you don\'t need it makes it automatic for when you do.',
      'Blanks also come from trying to hold three points in your head at once. Don\'t promise "three reasons". Say "First…" and number your points as you go.',
    ],
    try: 'Watch for the BLANK signal in today\'s reps.',
    cards: [
      { id: 'bl-1', q: 'Your mind goes blank mid-answer. What\'s the routine?', a: 'Pause and breathe out (no apology), then go back to your headline, the question, or a summary of what you\'ve said.' },
    ],
  },
  {
    id: 'challenged', phase: 4, title: 'Hard and hostile questions', evidence: 'practice', framework: 'ppa',
    body: [
      'A hostile question triggers the threat response fast. Pause, Paraphrase, Answer gives you a routine to run instead.',
      'Pause: one slow out-breath. Paraphrase: "So you\'re asking whether…", which buys time, checks you\'ve understood, and lets you take the heat out of loaded words. Answer: your point first, one reason, then stop, or bridge to your key message.',
      'If you don\'t know, say so plainly, give what you do know, and say when you\'ll find out. That sounds far more confident than bluffing.',
    ],
    try: 'Today\'s reps include challenging questions.',
    cards: [
      { id: 'ch-1', q: 'What are the steps for a hostile question?', a: 'Pause (breathe out), Paraphrase ("So you\'re asking…"), Answer first with one reason, then stop or bridge.' },
      { id: 'ch-2', q: 'How do you say "I don\'t know" credibly?', a: 'Say it plainly, give what you do know, and say when you\'ll find out.' },
    ],
  },
  {
    id: 'followups', phase: 4, title: 'Follow-ups and curveballs', evidence: 'practice',
    body: [
      'The first answer is often fine. It\'s the follow-up ("Why?", "What\'s the evidence?", "What about…?") that makes people unravel.',
      'Treat each follow-up as a new small question: pause, point first, one reason. Don\'t re-explain everything you\'ve said.',
      'If a question has two parts, say so: "There are two parts to that. First…" It buys time and gives you a structure.',
    ],
    try: 'Some reps now include a follow-up question after you answer.',
    cards: [
      { id: 'fu-1', q: 'How do you handle a follow-up question?', a: 'As a new small question: pause, point first, one reason. Don\'t restart your whole answer.' },
    ],
  },

  {
    id: 'early', phase: 5, title: 'Catch it early', evidence: 'moderate',
    body: [
      'Anger is much easier to steer at 4 out of 10 than at 8. The skill is noticing your early signs: jaw, shoulders, heat in the face, a louder or faster voice, the urge to interrupt.',
      'Treatments for anger that combine noticing, calming the body and rethinking the situation have large effects in studies. Venting ("getting it out") does the opposite: it makes anger and aggression worse.',
      'When you notice the signs: two long out-breaths, drop your shoulders, and name it to yourself by name.',
    ],
    try: 'In your next real disagreement, notice which sign comes first for you. Log it in Moments.',
    cards: [
      { id: 'ea-1', q: 'What are your early warning signs of anger?', a: 'For example: tight jaw, hot face, raised voice, the urge to interrupt. Catch them at 4 out of 10, not 8.' },
      { id: 'ea-2', q: 'Does venting help?', a: 'No. Venting makes anger and aggression worse. Calm the body and rethink the situation instead.' },
    ],
  },
  {
    id: 'loop', phase: 5, title: 'Loop before you reply', evidence: 'practice', framework: 'desc',
    body: [
      'In an argument, the fastest way to lower the heat on both sides is to show you\'ve heard the other person before you reply. Say back what they said in your own words, then check: "Is that right?"',
      'It also buys you thinking time, and it often reveals the real problem is different from the one you were about to argue about.',
      'Then say your side with DESC: Describe the behaviour (not the person), Express how it affects you ("I…"), Specify what you\'d like, and the Consequence for both of you.',
    ],
    try: 'Today\'s reps are conflict scenarios: loop first, then DESC.',
    cards: [
      { id: 'lo-1', q: 'What is looping?', a: 'Saying back what the other person said, in your words, and checking "Is that right?" before you reply.' },
      { id: 'lo-2', q: 'What does DESC stand for?', a: 'Describe the behaviour, Express how it affects you, Specify what you\'d like, Consequence for both of you.' },
    ],
  },
  {
    id: 'timeout', phase: 5, title: 'The real time-out', evidence: 'practice',
    body: [
      'Sometimes you\'re too hot to think clearly, and that\'s the moment to stop, not push on.',
      'Say it calmly and give a time to come back: "I want to sort this out properly. I need 20 minutes. Can we pick it up at 3?" Then do something absorbing (a walk, a task). Don\'t rehearse the argument, which keeps you wound up.',
      'Twenty minutes is a rule of thumb from couples research, not a precise figure. The point is to wait until your body has actually settled.',
    ],
    try: 'Write an if-then plan for calling a time-out with the person you\'re most likely to clash with.',
    cards: [
      { id: 'to-1', q: 'How do you call a good time-out?', a: 'Calmly, with a time to return ("I need 20 minutes; can we pick this up at 3?"). Then do something absorbing, without replaying the argument.' },
    ],
  },
  {
    id: 'routine', phase: 5, title: 'Your pre-event routine', evidence: 'moderate',
    body: [
      'Before a big moment you now have a toolkit: breathing, reframing, your headline, if-then plans, and mental rehearsal. Put them in a fixed order so you don\'t have to think about it.',
      'The app\'s "Before a big moment" tool takes five minutes: two sighs and a minute of slow breathing, the energy reframe, writing your one-sentence headline, running your if-then plans, and picturing it going well, including one wobble you recover from.',
      'Rehearsing it in your head works: mental practice has a real (if smaller) effect on performance, especially for thinking skills.',
    ],
    try: 'Use "Before a big moment" in the Toolkit before your next real meeting or call.',
    cards: [
      { id: 'ro-1', q: 'What are the five steps of your pre-event routine?', a: 'Breathe (two sighs, slow breathing), reframe as energy, write your headline, run your if-then plans, rehearse it going well, wobble included.' },
    ],
  },
  {
    id: 'missions', phase: 5, title: 'Missions: the real thing', evidence: 'strong',
    body: [
      'Practice only counts if it carries over to real life, and the surest way to make it carry over is to practise in real life. The top level of the pressure ladder is out in the world.',
      'A mission is a small, real, slightly uncomfortable speaking moment: speak first in a meeting, ask a question at a talk, give an opinion when you\'d normally stay quiet, raise a small disagreement calmly.',
      'Before it: predict what you fear will happen and how likely it is. After it: log what actually happened in Moments. As with your reps, the gap between the fear and the reality is what shrinks the fear.',
    ],
    try: 'At the end of today\'s session, choose a mission for the next day or two.',
    cards: [
      { id: 'mi-1', q: 'What makes a good mission?', a: 'Small, real and slightly uncomfortable, e.g. speak first in a meeting. Predict the feared outcome first, then log what actually happened.' },
    ],
  },
];

/** Lessons in the order they unlock. */
const ORDER = ['why', 'breath', 'reframe', 'pointfirst', 'pause', 'prep', 'selftalk', 'ifthen',
  'star', 'wsn', 'blank',
  'concise', 'fillers', 'explain', 'compare',
  'pressure', 'challenged', 'followups',
  'early', 'loop', 'timeout', 'routine', 'missions'];
export const LESSONS = ORDER.map((id) => LESSON_LIST.find((l) => l.id === id));

export const LESSON_BY_ID = new Map(LESSONS.map((l) => [l.id, l]));

/** All review cards: lesson cards plus one "recall the steps" card per framework. */
export function allCards() {
  const out = [];
  for (const l of LESSONS) for (const c of l.cards || []) out.push({ ...c, lesson: l.id });
  for (const f of FRAMEWORKS) {
    if (f.hidden) continue;
    const lesson = LESSONS.find((l) => l.framework === f.id || (f.id === 'ppf' && l.id === 'wsn') || (f.id === 'compare' && l.id === 'compare') || (f.id === 'dontknow' && l.id === 'challenged'));
    out.push({ id: `fw-${f.id}`, q: `Steps of "${f.name}" (${situationName(f.situation)})?`, a: f.steps.join(' → '), lesson: lesson?.id || null, framework: f.id });
  }
  return out;
}

export const situationName = (id) => SITUATIONS.find((s) => s.id === id)?.name || id;

export const CARD_BY_ID = new Map(allCards().map((c) => [c.id, c]));

/** Feeling words for the check-in (precise labels help more than "bad"). */
export const FEELINGS = [
  'calm', 'focused', 'tired', 'flat', 'restless', 'on edge', 'anxious', 'overwhelmed',
  'irritated', 'frustrated', 'angry', 'embarrassed', 'low', 'hopeful', 'energised', 'content',
];
