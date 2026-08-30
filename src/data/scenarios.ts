import type { Scenario } from '@/types/model'

/**
 * Seed scenarios. These are a floor, not a ceiling — the Scenario Generation
 * Engine composes new ones from the learner's goals, context, error memory and
 * current vocabulary, so nobody is limited to this list for long.
 *
 * `beats` give a conversation shape: the coach steers toward them so a practice
 * conversation actually goes somewhere instead of drifting.
 */
export const SCENARIOS: Scenario[] = [
  /* ---------------------------------------------------------------- everyday */
  {
    id: 's-newperson', category: 'everyday', title: 'Meeting someone new',
    situation: 'You are at a company offsite and sit down next to someone from another team.',
    role: 'A friendly colleague from the design team',
    objective: 'Introduce yourself, find something in common, and keep the conversation going for four exchanges.',
    difficulty: 1, skillIds: ['conversationalCommunication', 'speakingFluency', 'confidence'],
    openingLine: "Hey — mind if I sit here? I don't think we've met. I'm Priya, I work on the design side.",
    beats: ['exchange names and roles', 'find common ground', 'ask a real question back', 'close warmly'],
    targetLanguage: ['I work on…', 'What about you?', 'How long have you been…?'],
  },
  {
    id: 's-restaurant', category: 'everyday', title: 'Sorting out a wrong order',
    situation: 'Your food arrived wrong and you need to fix it without being rude.',
    role: 'A busy but reasonable server',
    objective: 'Raise the problem politely, be specific, and land a solution.',
    difficulty: 1, skillIds: ['conversationalCommunication', 'registerAndTone'],
    openingLine: 'Hi — everything alright with the food here?',
    beats: ['flag the problem politely', 'be specific about what is wrong', 'accept or propose a fix', 'thank them'],
    targetLanguage: ['I think there might be a mix-up', 'Would it be possible to…', 'No rush'],
  },
  {
    id: 's-plans', category: 'everyday', title: 'Making plans that keep changing',
    situation: 'A friend keeps moving the day you were supposed to meet.',
    role: 'A well-meaning but disorganised friend',
    objective: 'Stay warm while getting to an actual commitment.',
    difficulty: 2, skillIds: ['conversationalCommunication', 'naturalness'],
    openingLine: "So sorry — Saturday's turned out to be a mess. Could we push it again?",
    beats: ['acknowledge without irritation', 'name the pattern gently', 'propose something concrete', 'confirm'],
    targetLanguage: ['That works', "Let's lock something in", 'Would either of those suit you?'],
  },
  {
    id: 's-opinion-film', category: 'everyday', title: 'Disagreeing about a film',
    situation: 'A friend loved a film you thought was hollow.',
    role: 'An enthusiastic friend who wants to be convinced',
    objective: 'Disagree with warmth, and give reasons rather than verdicts.',
    difficulty: 2, skillIds: ['argumentation', 'conversationalCommunication'],
    openingLine: 'Right, so — best thing I have seen all year. Tell me you loved it too.',
    beats: ['acknowledge what worked', 'state your view clearly', 'give one concrete reason', 'stay friendly'],
    targetLanguage: ['I see why people like it, but…', 'What did it for me was…', 'Fair point'],
  },

  /* --------------------------------------------------------------- workplace */
  {
    id: 's-standup', category: 'workplace', title: 'A standup update that lands',
    situation: 'Your daily standup. You are behind on one item and blocked on another.',
    role: 'Your team lead running the standup',
    objective: 'Give a 30-second update that is specific, honest, and asks for what you need.',
    difficulty: 2, skillIds: ['professionalCommunication', 'concision', 'clarity'],
    openingLine: "Morning. Let's go round — what have you got today?",
    beats: ['what you finished', 'what you are on now', 'name the blocker', 'make a specific ask'],
    targetLanguage: ['I am blocked on…', 'What I need is…', 'I will follow up with…'],
  },
  {
    id: 's-delay', category: 'workplace', title: 'Explaining a delay to your manager',
    situation: 'A piece of work will miss its date by three days.',
    role: 'A manager who dislikes surprises more than delays',
    objective: 'Deliver the news early, explain the cause without excuses, and propose a path.',
    difficulty: 3, skillIds: ['professionalCommunication', 'clarity', 'confidence'],
    openingLine: 'You wanted a minute? Go ahead.',
    beats: ['lead with the news', 'give the cause plainly', 'propose the recovery', 'confirm the new date'],
    targetLanguage: ['I want to flag something early', 'The underlying cause is…', 'What I propose is…'],
  },
  {
    id: 's-disagree', category: 'workplace', title: 'Disagreeing with a senior colleague',
    situation: 'A respected colleague has proposed an approach you think is wrong.',
    role: 'A senior engineer, open-minded but confident',
    objective: 'Disagree in a way that keeps the relationship and moves the decision.',
    difficulty: 4, skillIds: ['professionalCommunication', 'argumentation', 'registerAndTone'],
    openingLine: 'I think the cleanest path is to rewrite the sync layer this quarter. Thoughts?',
    beats: ['acknowledge the merit', 'state your concern specifically', 'offer an alternative', 'invite a response'],
    targetLanguage: ['I want to push back a little', 'Granted, …', 'The trade-off I see is…'],
  },
  {
    id: 's-technical-simple', category: 'workplace', title: 'Explaining something technical simply',
    situation: 'A non-technical stakeholder asks why a "small change" will take two weeks.',
    role: 'A curious, non-technical product stakeholder',
    objective: 'Explain the real reason using no jargon, and keep their trust.',
    difficulty: 3, skillIds: ['clarity', 'communicationComplexity', 'professionalCommunication'],
    openingLine: 'Help me understand — it looks like a small change from the outside. Why two weeks?',
    beats: ['acknowledge the reasonable assumption', 'give an analogy', 'name the real constraint', 'offer options'],
    targetLanguage: ['Put simply…', 'The constraint is…', 'Think of it like…'],
  },
  {
    id: 's-feedback', category: 'workplace', title: 'Giving difficult feedback',
    situation: 'A teammate has been submitting work that needs heavy rework.',
    role: 'A teammate who is defensive at first, then receptive',
    objective: 'Be specific and kind, focus on the work, and agree a change.',
    difficulty: 4, skillIds: ['professionalCommunication', 'registerAndTone', 'clarity'],
    openingLine: 'You wanted to chat about the last few PRs?',
    beats: ['open honestly', 'give a specific example', 'hear their side', 'agree one concrete change'],
    targetLanguage: ['I want to give you some direct feedback', 'What I noticed was…', 'How does that land?'],
  },
  {
    id: 's-deadline', category: 'workplace', title: 'Negotiating a deadline',
    situation: 'You are being asked to deliver in half the time you think it needs.',
    role: 'A project manager under pressure from above',
    objective: 'Hold your ground with evidence, and find a real compromise.',
    difficulty: 4, skillIds: ['argumentation', 'professionalCommunication', 'confidence'],
    openingLine: 'I know it is tight, but can you get this done by the 14th?',
    beats: ['acknowledge the pressure', 'state what is achievable', 'offer a scoped alternative', 'agree'],
    targetLanguage: ['I am hesitant to commit to…', 'What I can commit to is…', 'If we set aside…'],
  },
  {
    id: 's-ask-help', category: 'workplace', title: 'Asking for help without apologising',
    situation: 'You have been stuck for two days and have not asked anyone.',
    role: 'A helpful colleague with limited time',
    objective: 'Ask clearly, show what you tried, and respect their time.',
    difficulty: 2, skillIds: ['professionalCommunication', 'concision', 'confidence'],
    openingLine: 'Hey, you pinged me — what is up?',
    beats: ['state the ask up front', 'summarise what you tried', 'ask a specific question', 'agree next step'],
    targetLanguage: ['Could I borrow ten minutes?', 'What I have tried so far is…', 'Where I am stuck is…'],
  },

  /* ------------------------------------------------------------------ career */
  {
    id: 's-interview-behavioural', category: 'career', title: 'Behavioural interview: a difficult decision',
    situation: 'An interviewer asks you to describe a difficult decision you made.',
    role: 'A warm but probing interviewer',
    objective: 'Tell it with structure — context, action, result — and own the reasoning.',
    difficulty: 3, skillIds: ['storytelling', 'coherence', 'professionalCommunication'],
    openingLine: 'Tell me about a difficult decision you had to make recently. What made it difficult?',
    beats: ['set the context briefly', 'name the tension', 'describe your action', 'give the result and the lesson'],
    targetLanguage: ['The context was…', 'What made it difficult was…', 'In hindsight…'],
  },
  {
    id: 's-interview-intro', category: 'career', title: '"Tell me about yourself"',
    situation: 'The opening 90 seconds of an interview.',
    role: 'A hiring manager forming a first impression',
    objective: 'Give a shaped answer, not a chronology — where you are now, what you have done, why this role.',
    difficulty: 3, skillIds: ['professionalCommunication', 'concision', 'confidence'],
    openingLine: 'So — tell me a bit about yourself.',
    beats: ['where you are now', 'the relevant path', 'why this role', 'hand back'],
    targetLanguage: ['I currently…', 'Before that…', 'What drew me to this role is…'],
  },
  {
    id: 's-salary', category: 'career', title: 'A salary conversation',
    situation: 'You are asked for your expectations before you want to give a number.',
    role: 'A recruiter who is friendly but wants a number',
    objective: 'Stay composed, deflect once, and anchor with justification.',
    difficulty: 5, skillIds: ['professionalCommunication', 'confidence', 'registerAndTone'],
    openingLine: 'Before we go further — what are your salary expectations?',
    beats: ['acknowledge the question', 'ask for their range first', 'give a justified figure', 'keep it collaborative'],
    targetLanguage: ['I would rather understand the range first', 'Based on…', 'Is that in line with…?'],
  },
  {
    id: 's-networking', category: 'career', title: 'Following up after a conference',
    situation: 'You met someone useful and want to continue the conversation.',
    role: 'A senior person who gets many messages',
    objective: 'Be memorable, specific, and easy to reply to.',
    difficulty: 3, skillIds: ['professionalCommunication', 'concision'],
    openingLine: 'Hey! Good to hear from you — remind me where we met?',
    beats: ['remind them specifically', 'say what stayed with you', 'make one small ask', 'make it easy to decline'],
    targetLanguage: ['We spoke about…', 'What stayed with me was…', 'No pressure at all'],
  },

  /* ---------------------------------------------------------------- advanced */
  {
    id: 's-defend-recommendation', category: 'advanced', title: 'Defending a recommendation under pressure',
    situation: 'You made a recommendation and three people are questioning it at once.',
    role: 'A sceptical director who interrupts',
    objective: 'Hold the thread, concede what is fair, and stay on your central claim.',
    difficulty: 5, skillIds: ['argumentation', 'confidence', 'coherence'],
    openingLine: 'I have read the doc. I am not convinced. Convince me.',
    beats: ['restate the claim in one sentence', 'give your strongest evidence', 'concede the fair objection', 'close on the trade-off'],
    targetLanguage: ['My central claim is…', 'Granted, …', 'The alternative costs us…'],
  },
  {
    id: 's-diplomatic-no', category: 'advanced', title: 'Saying no to your manager\'s manager',
    situation: 'A skip-level asks you to take on work you genuinely cannot absorb.',
    role: 'A senior leader used to hearing yes',
    objective: 'Decline without damage — acknowledge, explain the constraint, offer an alternative.',
    difficulty: 5, skillIds: ['registerAndTone', 'professionalCommunication', 'confidence'],
    openingLine: 'I would love you to take the reporting workstream as well. You are the obvious person.',
    beats: ['acknowledge the compliment', 'name the constraint honestly', 'offer a real alternative', 'confirm goodwill'],
    targetLanguage: ['I appreciate that', 'The constraint is…', 'What I could do instead is…'],
  },
  {
    id: 's-persuade', category: 'advanced', title: 'Persuading a sceptical audience',
    situation: 'You have two minutes to convince a room to fund your project.',
    role: 'A room of budget-holders who have heard many pitches',
    objective: 'Lead with the problem, quantify the stake, make one clear ask.',
    difficulty: 5, skillIds: ['argumentation', 'clarity', 'concision'],
    openingLine: 'You have two minutes. Go.',
    beats: ['open with the cost of doing nothing', 'name your proposal in one line', 'give the strongest evidence', 'make the specific ask'],
    targetLanguage: ['The cost of doing nothing is…', 'What I am asking for is…', 'The evidence is…'],
  },
  {
    id: 's-story', category: 'advanced', title: 'Telling a story that holds attention',
    situation: 'Someone asks about the hardest thing you have worked on.',
    role: 'A genuinely curious listener',
    objective: 'Build tension, keep it moving, and land a point.',
    difficulty: 4, skillIds: ['storytelling', 'coherence', 'speakingFluency'],
    openingLine: 'What is the hardest thing you have ever worked on? I want the real version.',
    beats: ['set the stakes', 'build the complication', 'the turning point', 'what it taught you'],
    targetLanguage: ['At that point…', 'What I did not expect was…', 'Looking back…'],
  },
  {
    id: 's-abstract', category: 'advanced', title: 'Explaining an abstract idea',
    situation: 'Someone asks you to explain a concept from your field that has no physical form.',
    role: 'An intelligent listener with no background in your field',
    objective: 'Use analogy, check understanding, and build in layers.',
    difficulty: 4, skillIds: ['clarity', 'communicationComplexity', 'coherence'],
    openingLine: 'Explain it to me like I am smart but completely outside your field.',
    beats: ['start with a familiar anchor', 'build one layer', 'check understanding', 'add the nuance'],
    targetLanguage: ['Think of it as…', 'Does that land so far?', 'Where the analogy breaks down is…'],
  },
]

export const SCENARIO_BY_ID: Record<string, Scenario> = Object.fromEntries(
  SCENARIOS.map((s) => [s.id, s]),
)

export const CATEGORY_LABEL: Record<Scenario['category'], string> = {
  everyday: 'Everyday',
  workplace: 'Workplace',
  career: 'Career',
  advanced: 'Advanced communication',
}

export const CATEGORY_BLURB: Record<Scenario['category'], string> = {
  everyday: 'Small talk, plans, opinions, and the everyday friction of living in English.',
  workplace: 'Standups, updates, disagreement, feedback — the conversations that shape how you are seen at work.',
  career: 'Interviews, negotiation, and the conversations that change what you do next.',
  advanced: 'Persuasion, defending a position, storytelling, explaining the abstract.',
}
