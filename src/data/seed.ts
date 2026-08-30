/**
 * A seeded learner with three months of history.
 *
 * This exists so the product can be evaluated as it actually feels once the AI
 * has learned someone — not as an empty shell. Every number here is internally
 * consistent: the snapshots, the error occurrences, the vocabulary states and
 * the speaking samples all tell the same story about the same person.
 *
 * Meet Arjun: a backend engineer, six years in, entirely functional in English
 * and quietly frustrated that he sounds less capable than he is.
 */
import { LEXICON } from '@/data/lexicon'
import { createReviewItem, schedule } from '@/engines/review'
import { computeSpeechMetrics } from '@/engines/analysis'
import { recomputeStreak } from '@/engines/progress'
import { addDays, toISODate } from '@/lib/date'
import { uid } from '@/lib/id'
import { SKILL_IDS, type GrammarError, type LucidState, type SkillId } from '@/types/model'
import { defaultAchievements, emptyState, levelFor } from '@/store/defaults'

const DAYS = 92

function iso(daysAgo: number, hour = 19): string {
  const d = addDays(new Date(), -daysAgo)
  d.setHours(hour, Math.floor(((daysAgo * 37) % 60)), 0, 0)
  return d.toISOString()
}

/** Deterministic pseudo-random so the demo learner is the same every time. */
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

const START: Record<SkillId, number> = {
  grammar: 48, activeVocabulary: 41, vocabularyRange: 46, vocabularyRecognition: 79,
  sentenceConstruction: 52, sentenceVariety: 38, speakingFluency: 44, pronunciation: 62,
  clarity: 55, concision: 49, coherence: 47, naturalness: 51, listening: 74, writing: 58,
  professionalCommunication: 53, conversationalCommunication: 60, confidence: 42,
  registerAndTone: 50, argumentation: 47, storytelling: 45, verbalPrecision: 40,
  communicationComplexity: 46,
}

const NOW: Record<SkillId, number> = {
  grammar: 71, activeVocabulary: 63, vocabularyRange: 66, vocabularyRecognition: 84,
  sentenceConstruction: 69, sentenceVariety: 58, speakingFluency: 66, pronunciation: 68,
  clarity: 73, concision: 64, coherence: 68, naturalness: 67, listening: 79, writing: 72,
  professionalCommunication: 70, conversationalCommunication: 71, confidence: 64,
  registerAndTone: 66, argumentation: 62, storytelling: 59, verbalPrecision: 57,
  communicationComplexity: 61,
}

const BASELINE_TRANSCRIPT =
  "So basically I am working as backend engineer since four years and my work is like mostly about the payment system. Recently we had one problem, the system was very slow and actually the customers they was complaining a lot. So I checked the logs and I found some queries taking very much time. Basically I did some optimization and I discussed about it with my manager and then we fixed it. It was very good result I think. Yeah, so that is basically my work."

const RECENT_TRANSCRIPT =
  "I lead the payments service, which handles most of our transaction volume. The problem we ran into last month was that checkout was timing out for roughly four percent of users during peak hours, and support tickets were climbing. I traced it to an unindexed query on the settlement table, although the underlying issue was that we had never load-tested that path. Adding the index brought timeouts down to under a fifth of a percent, and I moved the report generation into a background job so it stops competing for connections. In hindsight, I should have raised the load-testing gap earlier — that is the part I would do differently."

const SEED_ERRORS: {
  id: string; category: GrammarError['category']; label: string; pattern: string
  explanation: string; sentences: [string, string][]; days: number[]; status: GrammarError['status']
  cleanStreak: number
}[] = [
  {
    id: 'articles:missing article before a singular noun',
    category: 'articles',
    label: 'Missing article',
    pattern: 'missing article before a singular noun',
    explanation: 'A singular countable noun needs "a", "the", or a possessive in front of it.',
    sentences: [
      ['I am backend engineer working on payments.', 'I am a backend engineer working on payments.'],
      ['We had meeting about the rollout yesterday.', 'We had a meeting about the rollout yesterday.'],
      ['I found problem in the settlement query.', 'I found a problem in the settlement query.'],
      ['She is manager of the platform team.', 'She is the manager of the platform team.'],
      ['There was issue with the deployment.', 'There was an issue with the deployment.'],
      ['I sent report to the stakeholders.', 'I sent the report to the stakeholders.'],
      ['It is good solution for now.', 'It is a good solution for now.'],
    ],
    days: [88, 81, 74, 66, 55, 41, 23],
    status: 'active',
    cleanStreak: 18,
  },
  {
    id: 'countability:plural on an uncountable noun',
    category: 'countability',
    label: 'Uncountable noun made plural',
    pattern: 'plural on an uncountable noun',
    explanation: 'This noun is uncountable in English, so it has no plural form.',
    sentences: [
      ['I had some other works to finish.', 'I had some other work to finish.'],
      ['He gave me some good advices.', 'He gave me some good advice.'],
      ['We need more informations before deciding.', 'We need more information before deciding.'],
      ['The team shared their feedbacks.', 'The team shared their feedback.'],
    ],
    days: [90, 76, 58, 44],
    status: 'improving',
    cleanStreak: 38,
  },
  {
    id: 'prepositions:since + duration',
    category: 'prepositions',
    label: '"For" with a duration',
    pattern: 'since + duration',
    explanation: '"Since" marks a starting point; "for" marks a length of time.',
    sentences: [
      ['I am working here since four years.', 'I have worked here for four years.'],
      ['We have been on this since three months.', 'We have been on this for three months.'],
      ['He is on the team since two years.', 'He has been on the team for two years.'],
    ],
    days: [91, 70, 52],
    status: 'eliminated',
    cleanStreak: 61,
  },
  {
    id: 'prepositions:discuss about',
    category: 'prepositions',
    label: '"Discuss" takes no preposition',
    pattern: 'discuss about',
    explanation: '"Discuss" is already transitive — you discuss something, not about something.',
    sentences: [
      ['I discussed about it with my manager.', 'I discussed it with my manager.'],
      ['We will discuss about the timeline tomorrow.', 'We will discuss the timeline tomorrow.'],
      ['Can we discuss about the scope?', 'Can we discuss the scope?'],
      ['They discussed about the incident for an hour.', 'They discussed the incident for an hour.'],
      ['Let us discuss about it in standup.', 'Let us discuss it in standup.'],
    ],
    days: [86, 72, 60, 37, 12],
    status: 'active',
    cleanStreak: 9,
  },
  {
    id: 'word-choice:doubt meaning question',
    category: 'word-choice',
    label: '"Question" vs "doubt"',
    pattern: 'doubt meaning question',
    explanation: '"Doubt" means you do not believe something. For something you want explained, say "question".',
    sentences: [
      ['I have a doubt about the API contract.', 'I have a question about the API contract.'],
      ['One small doubt on the migration plan.', 'One quick question on the migration plan.'],
      ['I had a doubt regarding the deadline.', 'I had a question about the deadline.'],
    ],
    days: [79, 50, 27],
    status: 'active',
    cleanStreak: 22,
  },
  {
    id: 'agreement:he/she/it + don’t',
    category: 'agreement',
    label: 'Subject–verb agreement',
    pattern: 'he/she/it + don’t',
    explanation: 'Third-person singular takes "does" / "doesn\'t".',
    sentences: [
      ['The service don\'t handle retries well.', 'The service doesn\'t handle retries well.'],
      ['He don\'t know about the change yet.', 'He doesn\'t know about the change yet.'],
    ],
    days: [84, 63],
    status: 'eliminated',
    cleanStreak: 72,
  },
]

/** Vocabulary at every stage of the graph, so the state machine is visible. */
const VOCAB_PLAN: { id: string; state: LucidState['vocabulary'][string]['state']; contexts: string[]; spontaneous: number; day: number }[] = [
  { id: 'v-significant', state: 'mastered', contexts: ['writing:email', 'conversation:workplace', 'practice:speaking-challenge'], spontaneous: 4, day: 84 },
  { id: 'v-constraint', state: 'spontaneous', contexts: ['conversation:workplace', 'writing:email'], spontaneous: 2, day: 70 },
  { id: 'v-clarify', state: 'mastered', contexts: ['conversation:workplace', 'practice:scenario', 'writing:email'], spontaneous: 5, day: 88 },
  { id: 'v-trade-off', state: 'used_across_contexts', contexts: ['conversation:workplace', 'practice:thought-structure'], spontaneous: 1, day: 55 },
  { id: 'v-mitigate', state: 'used_unaided', contexts: ['practice:vocabulary-activation'], spontaneous: 0, day: 40 },
  { id: 'v-underlying', state: 'used_unaided', contexts: ['writing:email'], spontaneous: 0, day: 34 },
  { id: 'v-push-back', state: 'used_with_help', contexts: ['practice:scenario'], spontaneous: 0, day: 26 },
  { id: 'v-in-hindsight', state: 'spontaneous', contexts: ['conversation:career', 'practice:speaking-challenge'], spontaneous: 2, day: 30 },
  { id: 'v-nevertheless', state: 'attempted', contexts: ['practice:vocabulary-activation'], spontaneous: 0, day: 18 },
  { id: 'v-implication', state: 'understood', contexts: [], spontaneous: 0, day: 15 },
  { id: 'v-ambiguous', state: 'understood', contexts: [], spontaneous: 0, day: 14 },
  { id: 'v-albeit', state: 'recognized', contexts: [], spontaneous: 0, day: 9 },
  { id: 'v-marginal', state: 'recognized', contexts: [], spontaneous: 0, day: 7 },
  { id: 'v-rationale', state: 'used_with_help', contexts: ['writing:email'], spontaneous: 0, day: 21 },
  { id: 'v-concise', state: 'used_unaided', contexts: ['practice:writing'], spontaneous: 0, day: 45 },
  { id: 'v-robust', state: 'used_across_contexts', contexts: ['conversation:workplace', 'practice:writing'], spontaneous: 1, day: 60 },
  { id: 'v-viable', state: 'attempted', contexts: ['practice:collocation'], spontaneous: 0, day: 11 },
  { id: 'v-walk-through', state: 'spontaneous', contexts: ['conversation:workplace'], spontaneous: 3, day: 48 },
  { id: 'v-elaborate', state: 'understood', contexts: [], spontaneous: 0, day: 6 },
  { id: 'v-tangible', state: 'encountered', contexts: [], spontaneous: 0, day: 3 },
  { id: 'v-hesitant', state: 'recognized', contexts: [], spontaneous: 0, day: 4 },
  { id: 'v-substantial', state: 'used_unaided', contexts: ['writing:email'], spontaneous: 0, day: 38 },
  { id: 'v-in-practice', state: 'attempted', contexts: ['practice:speaking-challenge'], spontaneous: 0, day: 8 },
  { id: 'v-defer', state: 'encountered', contexts: [], spontaneous: 0, day: 2 },
]

const PRACTICE_GAPS = (() => {
  // A believable 92-day history: a 12-day current run, a 33-day run in the
  // middle that is the personal best, and real gaps — a missed Tuesday, a
  // weekend away. An unbroken 92-day streak would be a lie, and the streak
  // numbers elsewhere are derived from exactly this list.
  const runs: [number, number][] = [
    [0, 11],   // current streak: 12 days
    [13, 17],
    [20, 24],
    [26, 58],  // longest streak: 33 days
    [61, 66],
    [68, 74],
    [77, 82],
    [84, 91],
  ]
  return runs.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))
})()

export function buildDemoState(): LucidState {
  const base = emptyState()
  const rand = rng(20260830)
  const at = new Date().toISOString()

  /* ---------------------------------------------------------- profile ---- */
  const profile: LucidState['profile'] = {
    goals: ['professional', 'speak-confidently', 'vocabulary'],
    context: 'a backend engineer on a payments team',
    nativeLanguage: 'Telugu',
    interests: ['work', 'technical', 'analysis'],
    diagnosticCompletedAt: iso(DAYS, 10),
    interpretation:
      'There is a 38-point gap between the vocabulary you recognise and the vocabulary you produce. That is the shape of someone who reads and listens far more than they speak. You understand considerably more English than you actively use — the words are already in your head, they are just not reaching your mouth yet. That gap closes faster than almost anything else, because you are not learning new words, you are activating ones you already own. Your strongest dimension is vocabulary recognition — we will lean on that rather than treating you as a beginner everywhere.',
    headlineInsight:
      'You understand considerably more English than you actively use. Your recognition sits at C1, your production at B1 — and closing that is the single highest-value thing you can do.',
  }

  /* ----------------------------------------------------------- skills ---- */
  const skills = { ...base.skills }
  const skillHistory: LucidState['skillHistory'] = []
  for (const id of SKILL_IDS) {
    const from = START[id]
    const to = NOW[id]
    skills[id] = {
      skillId: id,
      value: to,
      confidence: 0.55 + rand() * 0.35,
      difficulty: to >= 80 ? 5 : to >= 66 ? 4 : to >= 50 ? 3 : 2,
      updatedAt: at,
      recentOutcomes: [1, 1, 0, 1, 1],
    }
    // A believable learning curve: fast early, then slower, with small dips.
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      const eased = 1 - Math.pow(1 - t, 1.7)
      const noise = (rand() - 0.5) * 2.4
      skillHistory.push({
        id: uid('snap'),
        skillId: id,
        value: Math.round(from + (to - from) * eased + (i > 0 && i < 12 ? noise : 0)),
        at: iso(DAYS - Math.round((DAYS / 12) * i), 20),
        source: i === 0 ? 'diagnostic' : i % 3 === 0 ? 'conversation' : 'practice',
      })
    }
  }

  /* ----------------------------------------------------------- errors ---- */
  const errors: GrammarError[] = SEED_ERRORS.map((e) => ({
    id: e.id,
    category: e.category,
    label: e.label,
    pattern: e.pattern,
    explanation: e.explanation,
    occurrences: e.sentences.map(([sentence, correction], i) => ({
      id: uid('occ'),
      sentence,
      span: sentence.split(/\s+/).slice(0, 4).join(' '),
      correction,
      at: iso(e.days[i] ?? 30),
      source: (['practice', 'conversation', 'writing', 'diagnostic'] as const)[i % 4],
    })),
    firstSeen: iso(e.days[0] ?? 90),
    lastSeen: iso(e.days[e.days.length - 1] ?? 20),
    cleanStreak: e.cleanStreak,
    status: e.status,
    eliminatedAt: e.status === 'eliminated' ? iso(14) : null,
    targetedLessons: e.status === 'eliminated' ? 3 : 1,
  })) as GrammarError[]

  /* ------------------------------------------------------- vocabulary ---- */
  const vocabulary: LucidState['vocabulary'] = {}
  for (const v of VOCAB_PLAN) {
    const item = LEXICON.find((l) => l.id === v.id)
    if (!item) continue
    vocabulary[v.id] = {
      wordId: v.id,
      state: v.state,
      contexts: v.contexts,
      exposures: [
        { id: uid('exp'), at: iso(v.day), source: 'coach', context: item.examples[0] ?? item.meaning },
      ],
      attempts: Array.from({ length: Math.min(4, Math.max(1, v.contexts.length + 1)) }, (_, i) => ({
        id: uid('va'),
        at: iso(Math.max(1, v.day - i * 6)),
        mode: i === 0 ? ('recognition' as const) : ('production' as const),
        correct: i < 3,
        hinted: i === 1,
        response: item.examples[0] ?? '',
        context: v.contexts[i] ?? 'review',
      })),
      firstSeen: iso(v.day),
      lastPractised: iso(Math.max(1, Math.floor(v.day / 3))),
      spontaneousUses: v.spontaneous,
      addedBy: v.spontaneous > 0 ? 'coach' : 'curriculum',
    }
  }

  /* ----------------------------------------------------- saved phrases --- */
  const savedPhrases: LucidState['savedPhrases'] = [
    { id: uid('phrase'), phrase: 'I want to push back a little on that', meaning: 'A soft, professional way to open a disagreement', register: 'professional', savedFrom: 'Say It Better', at: iso(26), timesReused: 3 },
    { id: uid('phrase'), phrase: 'the underlying cause', meaning: 'The real reason beneath the symptom', register: 'professional', savedFrom: 'Coach conversation', at: iso(34), timesReused: 5 },
    { id: uid('phrase'), phrase: 'Could you walk me through that?', meaning: 'Asking for a step-by-step explanation', register: 'professional', savedFrom: 'Coach conversation', at: iso(48), timesReused: 7 },
    { id: uid('phrase'), phrase: 'In hindsight, I would have', meaning: 'Owning a decision while showing you learned from it', register: 'neutral', savedFrom: 'Interview practice', at: iso(30), timesReused: 2 },
    { id: uid('phrase'), phrase: 'That is a fair point, but', meaning: 'Conceding before you argue — makes you more persuasive', register: 'neutral', savedFrom: 'Say It Better', at: iso(19), timesReused: 4 },
    { id: uid('phrase'), phrase: 'What I can commit to is', meaning: 'Holding a boundary without a flat refusal', register: 'professional', savedFrom: 'Deadline scenario', at: iso(12), timesReused: 1 },
  ]

  /* ---------------------------------------------------- pronunciation ---- */
  const pronunciation: LucidState['pronunciation'] = [
    { id: uid('pron'), sound: '/v/ vs /w/', label: 'v / w', examples: ['very', 'while', 'available', 'well'], occurrences: 14, lastSeen: iso(11), improvement: 42, status: 'improving' },
    { id: uid('pron'), sound: '/θ/', label: 'th', examples: ['through', 'three', 'thought'], occurrences: 8, lastSeen: iso(23), improvement: 30, status: 'improving' },
    { id: uid('pron'), sound: 'word stress', label: 'word stress in longer words', examples: ['SIGnificant', 'deVELopment', 'imPLEmentation'], occurrences: 6, lastSeen: iso(5), improvement: 12, status: 'active' },
  ]

  /* ---------------------------------------------------- review items ----- */
  const reviewItems: LucidState['reviewItems'] = []
  for (const v of VOCAB_PLAN.slice(0, 14)) {
    const item = LEXICON.find((l) => l.id === v.id)
    if (!item) continue
    let r = createReviewItem({
      type: 'vocabulary',
      refId: v.id,
      front: item.word,
      back: item.meaning,
      productionPrompt: `Use "${item.collocations[0] ?? item.word}" in a sentence about your own work.`,
      now: iso(v.day),
    })
    const reps = Math.min(5, Math.max(1, Math.round(v.day / 18)))
    for (let i = 0; i < reps; i++) {
      r = { ...r, schedule: schedule(r.schedule, i === 1 ? 3 : 4, { production: i > 1, now: addDays(new Date(), -(v.day - i * 5)) }) }
    }
    reviewItems.push(r)
  }
  for (const e of errors.filter((x) => x.status !== 'eliminated').slice(0, 3)) {
    let r = createReviewItem({
      type: 'grammar',
      refId: e.id,
      front: e.occurrences[0].sentence,
      back: e.occurrences[0].correction,
      productionPrompt: `Say a sentence about your own work that avoids this: ${e.label.toLowerCase()}.`,
      now: e.firstSeen,
    })
    r = { ...r, schedule: schedule(r.schedule, 3, { production: true, now: addDays(new Date(), -6) }) }
    reviewItems.push(r)
  }
  for (const p of savedPhrases.slice(0, 4)) {
    let r = createReviewItem({
      type: 'phrase',
      refId: p.id,
      front: p.phrase,
      back: p.meaning,
      productionPrompt: `Use "${p.phrase}" naturally in a sentence.`,
      now: p.at,
    })
    r = { ...r, schedule: schedule(r.schedule, 4, { production: true, now: addDays(new Date(), -9) }) }
    reviewItems.push(r)
  }

  /* --------------------------------------------------------- sessions ---- */
  const sessions: LucidState['sessions'] = []
  const xp: LucidState['xp'] = []
  const dailyGoals: LucidState['dailyGoals'] = []

  const TITLES: [string, LucidState['sessions'][number]['activities'][number]['kind']][] = [
    ['Fix a recurring mistake: missing article', 'grammar-fix'],
    ['Activate three vocabulary words', 'vocabulary-activation'],
    ['Speak for 90 seconds', 'speaking-challenge'],
    ['Communication scenario', 'scenario'],
    ['Bring back 5 items', 'review'],
    ['Structure an answer: Claim → Reason → Example', 'thought-structure'],
    ['Three precision upgrades', 'collocation'],
    ['Build one idea into a fuller sentence', 'sentence-expansion'],
    ['Rewrite a message so it lands better', 'writing'],
  ]

  for (const daysAgo of PRACTICE_GAPS) {
    const count = 2 + Math.floor(rand() * 3)
    const startedAt = iso(daysAgo, 19)
    const activities = Array.from({ length: count }, (_, i) => {
      const [title, kind] = TITLES[(daysAgo + i) % TITLES.length]
      return {
        id: uid('act'),
        kind,
        format: 'rewrite' as const,
        title,
        rationale: 'Selected from your recent language.',
        estimatedMinutes: 2 + (i % 3),
        skillIds: ['grammar', 'activeVocabulary'] as SkillId[],
        difficulty: 3,
        payload: { prompt: title },
        status: 'complete' as const,
      }
    })
    const minutes = activities.reduce((n, a) => n + a.estimatedMinutes, 0)
    const accuracy = Math.round(62 + (1 - daysAgo / DAYS) * 22 + rand() * 8)
    const retries = Math.floor(rand() * 3)
    const sessionXp = activities.length * 20 + retries * 15 + 10
    sessions.push({
      id: uid('sess'),
      startedAt,
      completedAt: iso(daysAgo, 19),
      plannedMinutes: 15,
      activities,
      attempts: [],
      xpEarned: sessionXp,
      summary: {
        activitiesCompleted: activities.length,
        minutes,
        skillIds: ['grammar', 'activeVocabulary'],
        wordsPractised: LEXICON.slice((daysAgo * 3) % 40, ((daysAgo * 3) % 40) + 3).map((l) => l.word),
        wordsActivated: daysAgo % 7 === 0 ? [LEXICON[(daysAgo * 2) % LEXICON.length].word] : [],
        mistakesImproved: retries,
        retries,
        accuracy,
        headline: `${activities.length} activities completed at ${accuracy}% accuracy.`,
      },
    })
    xp.push({ id: uid('xp'), amount: sessionXp, reason: 'Practice session', kind: 'objective-complete', at: startedAt })
    dailyGoals.push({ date: toISODate(addDays(new Date(), -daysAgo)), targetMinutes: 15, minutesDone: minutes, activitiesDone: activities.length, met: minutes >= 15 })
  }
  sessions.sort((a, b) => a.startedAt.localeCompare(b.startedAt))

  /* ---------------------------------------------------- conversations ---- */
  const CONVOS: [string, string, number, number][] = [
    ['s-standup', 'A standup update that lands', 78, 5],
    ['s-delay', 'Explaining a delay to your manager', 61, 7],
    ['s-technical-simple', 'Explaining something technical simply', 44, 9],
    ['s-disagree', 'Disagreeing with a senior colleague', 31, 8],
    ['s-interview-behavioural', 'Behavioural interview: a difficult decision', 19, 11],
    ['s-deadline', 'Negotiating a deadline', 9, 6],
    ['s-defend-recommendation', 'Defending a recommendation under pressure', 3, 8],
  ]
  const conversations: LucidState['conversations'] = CONVOS.map(([scenarioId, scenarioTitle, daysAgo, minutes]) => ({
    id: uid('conv'),
    scenarioId,
    scenarioTitle,
    startedAt: iso(daysAgo, 20),
    endedAt: iso(daysAgo, 20),
    turns: [],
    silentFindings: [],
    feedback: null,
    minutes,
    mode: daysAgo % 2 === 0 ? 'voice' : 'text',
  }))

  /* -------------------------------------------------- speaking samples --- */
  const speakingSamples: LucidState['speakingSamples'] = [
    {
      id: uid('sample'),
      promptId: 'a-speak-1',
      prompt: 'Tell me about something you worked on recently that did not go to plan.',
      transcript: BASELINE_TRANSCRIPT,
      durationMs: 74000,
      audioKey: null,
      at: iso(DAYS, 10),
      metrics: computeSpeechMetrics(BASELINE_TRANSCRIPT, 74000),
      isBaseline: true,
    },
    {
      id: uid('sample'),
      promptId: 'a-speak-1',
      prompt: 'Tell me about something you worked on recently that did not go to plan.',
      transcript: RECENT_TRANSCRIPT,
      durationMs: 78000,
      audioKey: null,
      at: iso(2, 19),
      metrics: computeSpeechMetrics(RECENT_TRANSCRIPT, 78000),
      isBaseline: false,
    },
  ]

  /* --------------------------------------------------------- snapshots --- */
  const snapshots: LucidState['snapshots'] = []
  const activeStart = 3
  const activeNow = Object.values(vocabulary).filter((v) =>
    ['used_unaided', 'used_across_contexts', 'spontaneous', 'mastered'].includes(v.state),
  ).length
  for (let d = DAYS; d >= 0; d -= 3) {
    const t = 1 - d / DAYS
    const eased = 1 - Math.pow(1 - t, 1.6)
    const jitter = (rand() - 0.5) * 1.6
    snapshots.push({
      id: uid('snap'),
      date: toISODate(addDays(new Date(), -d)),
      activeVocabulary: Math.round(activeStart + (activeNow - activeStart) * eased),
      passiveVocabulary: Math.round(4 + 6 * eased),
      vocabularyDiversity: Math.round((41 + 31 * eased + jitter) * 10) / 10,
      grammarAccuracy: Math.round(61 + 26 * eased + jitter),
      fillerRate: Math.round((0.081 - 0.049 * eased + jitter / 900) * 10000) / 10000,
      speakingMinutes: Math.round(8 + 22 * eased),
      practiceMinutes: Math.round(38 + 52 * eased),
      meanSentenceLength: Math.round((11.2 + 7.4 * eased + jitter / 4) * 10) / 10,
      clarityScore: Math.round(START.clarity + (NOW.clarity - START.clarity) * eased),
      recurringErrors: Math.max(2, Math.round(6 - 3.4 * eased)),
      xp: Math.round(xp.filter((x) => new Date(x.at) <= addDays(new Date(), -d)).reduce((n, x) => n + x.amount, 0)),
    })
  }

  /* -------------------------------------------------------- milestones --- */
  const milestones: LucidState['milestones'] = [
    { id: uid('ms'), title: 'A mistake you no longer make', detail: 'You used to write "since three years" regularly. You have not made it in your last 61 sentences.', at: iso(14), kind: 'grammar', seen: true },
    { id: uid('ms'), title: 'You used "clarify" naturally', detail: 'That is the first time "clarify" appeared in your English without anyone asking you to use it.', at: iso(41), kind: 'vocabulary', seen: true },
    { id: uid('ms'), title: 'Your vocabulary variety has widened', detail: 'You are now using 38% more vocabulary variety than in your initial assessment.', at: iso(21), kind: 'skill', seen: true },
    { id: uid('ms'), title: 'Filler words are falling away', detail: 'Your filler-word usage has fallen 42% since your assessment.', at: iso(8), kind: 'fluency', seen: true },
    { id: uid('ms'), title: '30 days in a row', detail: 'You have practised 30 days in a row. Consistency is what moves these numbers.', at: iso(29), kind: 'consistency', seen: true },
  ]

  /* ----------------------------------------------------- overused words -- */
  const overusedWords: LucidState['overusedWords'] = {
    very: { count: 41, examples: ['It was very good result I think.', 'The system was very slow.', 'That is very important for the team.'] },
    good: { count: 27, examples: ['It was a good solution.', 'The result was good.'] },
    thing: { count: 19, examples: ['There are some things we did not think about.', 'The main thing is the timeline.'] },
    important: { count: 16, examples: ['This is important for the release.', 'It was very important to fix it.'] },
    basically: { count: 23, examples: ['Basically I did some optimization.', 'So basically that is my work.'] },
    actually: { count: 14, examples: ['Actually the customers were complaining.'] },
    problem: { count: 12, examples: ['We had one problem with the queries.'] },
  }

  /* ------------------------------------------------------- achievements -- */
  const totalXp = xp.reduce((n, x) => n + x.amount, 0)
  const achievements = defaultAchievements().map((a) => {
    const progress: Record<string, number> = {
      'ach-first-session': sessions.length,
      'ach-retry-10': 34,
      'ach-activate-10': activeNow,
      'ach-spontaneous-5': Object.values(vocabulary).filter((v) => v.spontaneousUses > 0).length,
      'ach-error-eliminated': errors.filter((e) => e.status === 'eliminated').length,
      'ach-streak-7': 33,
      'ach-streak-30': 33,
      'ach-speaking-60': conversations.reduce((n, c) => n + c.minutes, 0),
      'ach-conversation-10': conversations.length,
      'ach-hard-speaking': 4,
    }
    const p = Math.min(progress[a.id] ?? 0, a.target)
    return { ...a, progress: p, unlockedAt: p >= a.target ? iso(Math.max(1, 40 - p)) : null }
  })

  const streakDates = dailyGoals.filter((g) => g.minutesDone > 0).map((g) => g.date)
  const { level } = levelFor(totalXp)

  return {
    ...base,
    profile,
    skills,
    skillHistory: skillHistory.sort((a, b) => a.at.localeCompare(b.at)),
    errors,
    vocabulary,
    savedPhrases,
    pronunciation,
    reviewItems,
    sessions,
    conversations,
    speakingSamples,
    snapshots,
    milestones,
    overusedWords,
    achievements,
    xp,
    dailyGoals: dailyGoals.sort((a, b) => a.date.localeCompare(b.date)),
    streak: computeStreakFromDates(streakDates),
    badges: [
      { id: uid('badge'), title: 'Consistency', tier: 'silver', earnedAt: iso(28) },
      { id: uid('badge'), title: 'Vocabulary activator', tier: 'bronze', earnedAt: iso(40) },
      { id: uid('badge'), title: `Level ${level}`, tier: 'gold', earnedAt: iso(6) },
    ],
  }
}

function computeStreakFromDates(dates: string[]): LucidState['streak'] {
  return recomputeStreak(dates)
}
