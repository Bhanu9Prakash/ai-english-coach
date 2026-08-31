/**
 * Conversation Engine.
 *
 * Runs a scenario as turn-taking dialogue and — critically — does *not*
 * interrupt. Errors are tracked silently and surfaced only at the end, because
 * correcting mid-conversation destroys the fluency the conversation exists to
 * build. The one exception is a genuine breakdown in meaning.
 */
import { analyzeText, rankFindings } from '@/engines/analysis'
import { LEXICON_BY_ID, LEXICON } from '@/data/lexicon'
import { detectSpontaneousUse } from '@/engines/vocabulary'
import { uid } from '@/lib/id'
import { containsWord, round, wordCount } from '@/lib/text'
import { computeTextMetrics } from '@/engines/analysis'
import type {
  ConversationFeedback,
  ConversationSession,
  ConversationTurn,
  FeedbackItem,
  Scenario,
  VocabularyMastery,
} from '@/types/model'

export interface CoachReply {
  text: string
  beat: string
  /** Set only when meaning genuinely broke down — the sole mid-conversation interrupt. */
  clarificationNeeded: boolean
  /** Conversation has reached its natural end. */
  shouldClose: boolean
}

const ACKS = [
  'Right.', 'Mm.', 'Got it.', 'OK.', 'That makes sense.', 'Fair enough.', 'I see.',
]

const PROBES: Record<string, string[]> = {
  workplace: [
    'What is driving that, specifically?',
    'And how does that land with the rest of the team?',
    'What would you need from me to make that work?',
    'Give me a number — how much time are we talking about?',
    'What happens if we do nothing?',
  ],
  career: [
    'Can you give me a concrete example of that?',
    'What was your specific contribution there?',
    'And what did you learn from it?',
    'What would you do differently now?',
  ],
  everyday: [
    'Oh really? How come?',
    'What is that like?',
    'Tell me more about that.',
    'And how did that go?',
  ],
  advanced: [
    'I am not sure I follow — say that again more directly.',
    'That is one reading. What about the opposite case?',
    'You are assuming something there. What is it?',
    'Convince me in one sentence.',
  ],
}

/**
 * Produce the coach's next turn. Deterministic and scenario-driven: it steers
 * toward the scenario's beats so the conversation has shape, then closes.
 */
export function coachReply(
  scenario: Scenario,
  turns: ConversationTurn[],
  learnerText: string,
): CoachReply {
  const learnerTurns = turns.filter((t) => t.role === 'learner').length
  const beatIndex = Math.min(learnerTurns, scenario.beats.length - 1)
  const beat = scenario.beats[beatIndex]

  // The only legitimate mid-conversation interrupt: we genuinely did not follow.
  const words = wordCount(learnerText)
  const metrics = computeTextMetrics(learnerText)
  const brokeDown =
    words >= 5 && (metrics.incompleteSentences >= 2 || (metrics.fillerRate > 0.16 && words > 20))

  if (brokeDown) {
    return {
      text: 'Sorry — I lost the thread there. Can you give me that again, a bit more directly?',
      beat,
      clarificationNeeded: true,
      shouldClose: false,
    }
  }

  const shouldClose = learnerTurns >= scenario.beats.length + 1

  if (shouldClose) {
    return {
      text: closingLine(scenario),
      beat: 'close',
      clarificationNeeded: false,
      shouldClose: true,
    }
  }

  const probes = PROBES[scenario.category] ?? PROBES.workplace
  const ack = words > 25 ? ACKS[learnerTurns % ACKS.length] + ' ' : ''
  const probe = probes[learnerTurns % probes.length]
  const nextBeat = scenario.beats[Math.min(learnerTurns + 1, scenario.beats.length - 1)]

  // Steer explicitly toward the next beat once the learner has warmed up.
  const steer = learnerTurns >= 1 && nextBeat !== beat ? ` ${beatPrompt(nextBeat)}` : ''

  return {
    text: `${ack}${probe}${steer}`.trim(),
    beat,
    clarificationNeeded: false,
    shouldClose: false,
  }
}

function beatPrompt(beat: string): string {
  const map: Record<string, string> = {
    'propose a recovery': 'And what do you propose we do about it?',
    'confirm the new commitment': 'So what date am I telling people?',
    'make a specific ask': 'What do you need from me?',
    'concede the fair objection': 'What is the strongest argument against you here?',
    'close on the trade-off': 'So what are we giving up if we do it your way?',
    'give a measurable result': 'What actually changed as a result?',
    'ask them something back': 'Anyway — what about you?',
  }
  return map[beat] ?? ''
}

function closingLine(scenario: Scenario): string {
  return {
    workplace: 'Alright — that works for me. Thanks for getting ahead of it.',
    career: 'That is useful, thank you. That gives me a good sense of how you work.',
    everyday: 'Ha, good talking to you. I should get another drink — catch you later.',
    advanced: 'Alright. I am not fully convinced, but you have made me think. Let us take it to the group.',
  }[scenario.category]
}

/* -------------------------------------------------------- silent tracking - */

export function trackTurn(text: string, scenario: Scenario): FeedbackItem[] {
  const a = analyzeText(text, {
    modality: 'speech',
    expectedRegister: scenario.category === 'everyday' ? 'casual' : 'professional',
  })
  return a.findings
}

/* --------------------------------------------------------- end feedback --- */

export function buildConversationFeedback(
  session: ConversationSession,
  scenario: Scenario,
  vocabulary: Record<string, VocabularyMastery>,
): ConversationFeedback {
  const learnerTurns = session.turns.filter((t) => t.role === 'learner')
  const allText = learnerTurns.map((t) => t.text).join(' ')
  const metrics = computeTextMetrics(allText)
  const findings = rankFindings(session.silentFindings)

  /* --- what they did well: specific, drawn from what actually happened --- */
  const didWell: string[] = []
  if (metrics.connectives.length >= 2) {
    didWell.push(`You linked your ideas with ${metrics.connectives.slice(0, 3).map((c) => `"${c}"`).join(', ')} instead of stacking short sentences.`)
  }
  if (metrics.meanSentenceLength >= 14 && metrics.incompleteSentences === 0) {
    didWell.push(`You held sentences of ${Math.round(metrics.meanSentenceLength)} words together without losing the thread once.`)
  }
  const spontaneous = detectSpontaneousUse(allText, vocabulary, scenario.targetLanguage)
  if (spontaneous.length) {
    didWell.push(`You used ${spontaneous.map((s) => `"${s.word}"`).join(' and ')} without being prompted.`)
  }
  const hit = scenario.beats.filter((b) => learnerTurns.some((t) => t.beat === b))
  if (hit.length >= 2) {
    didWell.push(`You covered ${hit.length} of the ${scenario.beats.length} things this conversation needed — including "${hit[hit.length - 1]}".`)
  }
  if (metrics.fillerRate < 0.03 && metrics.words > 40) {
    didWell.push(
      metrics.fillerCount === 0
        ? `Not one filler word across ${metrics.words} words. That reads as composed.`
        : `Only ${metrics.fillerCount} filler ${metrics.fillerCount === 1 ? 'word' : 'words'} across ${metrics.words} words. That reads as composed.`,
    )
  }
  if (!didWell.length) {
    didWell.push('You stayed in English for the whole conversation and finished every turn. That is the foundation everything else sits on.')
  }

  /* --- three high-impact improvements, not ten small ones --- */
  const improvements: ConversationFeedback['improvements'] = []
  const grouped = new Map<string, FeedbackItem[]>()
  for (const f of findings) {
    const k = f.category
    grouped.set(k, [...(grouped.get(k) ?? []), f])
  }
  for (const [category, items] of [...grouped.entries()].sort((a, b) => b[1].length - a[1].length)) {
    if (improvements.length >= 3) break
    const first = items[0]
    improvements.push({
      title: items.length > 1 ? `${labelFor(category)} — ${items.length} times` : labelFor(category),
      detail: first.why,
      example: first.span ? `You said "${first.span}" → "${first.suggestion || 'try a pause instead'}"` : undefined,
    })
  }
  if (metrics.meanSentenceLength < 10 && metrics.sentences > 3 && improvements.length < 3) {
    improvements.push({
      title: 'Your sentences stayed short',
      detail: `They averaged ${Math.round(metrics.meanSentenceLength)} words. Joining two of them with "because" or "which" would carry more of your reasoning.`,
    })
  }
  if (!improvements.length) {
    improvements.push({
      title: 'Push for more range',
      detail: 'Nothing went wrong here. The next step is not accuracy but reach — longer turns, more precise words, more argument.',
    })
  }

  /* --- sentences worth upgrading --- */
  const upgrades = learnerTurns
    .map((t) => {
      const f = session.silentFindings.find((x) => t.text.includes(x.span) && x.suggestion)
      if (!f) return null
      return {
        original: t.text.length > 130 ? t.text.slice(0, 127) + '…' : t.text,
        better: t.text.replace(f.span, f.suggestion),
        why: f.why,
      }
    })
    .filter(Boolean)
    .slice(0, 3) as ConversationFeedback['upgrades']

  /* --- vocabulary they could have reached for --- */
  const missed = scenario.targetLanguage.filter((p) => !p.startsWith('avoid:') && !containsWord(allText, p.split(/\s+/)[0]))
  const suggestions = missed.length
    ? missed.slice(0, 3)
    : LEXICON.filter((v) => v.topics.some((t) => scenario.category.includes(t) || t === 'work'))
        .filter((v) => !containsWord(allText, v.word))
        .slice(0, 3)
        .map((v) => v.collocations[0] ?? v.word)

  /* --- one grammar pattern, one pronunciation note --- */
  const topCategory = [...grouped.entries()].sort((a, b) => b[1].length - a[1].length)[0]
  const grammarPattern = topCategory
    ? { label: labelFor(topCategory[0]), detail: topCategory[1][0].why }
    : null

  const pronunciationNote: string | null =
    metrics.fillerRate > 0.05
      ? 'You paused mid-word rather than between sentences. Landing your pauses at full stops makes the same speed sound more deliberate.'
      : metrics.repetitions >= 3
        ? `You restarted ${metrics.repetitions} phrases. Finishing the sentence you started, even imperfectly, reads as more assured than correcting yourself mid-flow.`
        : session.mode === 'voice'
          ? 'Nothing stood out as hard to follow. Intelligibility is the bar here, not accent.'
          : null

  /* --- the retry segment: the single turn most worth doing again --- */
  const worstTurn = learnerTurns
    .map((t) => ({
      t,
      n: session.silentFindings.filter((f) => t.text.includes(f.span) && f.class === 'incorrect').length,
    }))
    .sort((a, b) => b.n - a.n)[0]

  const retrySegment =
    worstTurn && worstTurn.n > 0
      ? {
          turnId: worstTurn.t.id,
          prompt: `Earlier you were asked: "${previousCoachTurn(session, worstTurn.t.id)}" — try that answer again, now that you have seen the feedback.`,
          original: worstTurn.t.text,
        }
      : null

  return {
    didWell: didWell.slice(0, 3),
    improvements: improvements.slice(0, 3),
    upgrades,
    vocabularySuggestions: suggestions,
    grammarPattern,
    pronunciationNote,
    retrySegment,
    metrics: {
      turns: learnerTurns.length,
      wordsPerTurn: learnerTurns.length ? round(metrics.words / learnerTurns.length) : 0,
      vocabularyDiversity: metrics.mtld,
      fillerRate: metrics.fillerRate,
      accuracy: round(
        100 - (session.silentFindings.filter((f) => f.class === 'incorrect').length / Math.max(metrics.words, 1)) * 100 * 6,
      ),
    },
  }
}

function previousCoachTurn(session: ConversationSession, turnId: string): string {
  const i = session.turns.findIndex((t) => t.id === turnId)
  for (let j = i - 1; j >= 0; j--) {
    if (session.turns[j].role === 'coach') return session.turns[j].text
  }
  return session.turns[0]?.text ?? ''
}

function labelFor(category: string): string {
  const map: Record<string, string> = {
    articles: 'Articles', tense: 'Verb tense', prepositions: 'Prepositions',
    agreement: 'Subject–verb agreement', countability: 'Countable vs uncountable',
    'word-order': 'Word order', auxiliaries: 'Auxiliary verbs', pronouns: 'Pronouns',
    'infinitive-gerund': 'Infinitive vs -ing', collocation: 'Word pairings',
    'word-choice': 'Word choice', register: 'Tone and register',
    redundancy: 'Redundant wording', filler: 'Filler words',
    comparatives: 'Comparatives', punctuation: 'Punctuation',
    fragments: 'Incomplete sentences', concision: 'Concision',
  }
  return map[category] ?? 'Language pattern'
}

export function newConversation(scenario: Scenario, mode: 'voice' | 'text'): ConversationSession {
  const now = new Date().toISOString()
  return {
    id: uid('conv'),
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    startedAt: now,
    endedAt: null,
    turns: [
      { id: uid('turn'), role: 'coach', text: scenario.openingLine, at: now, beat: scenario.beats[0] },
    ],
    silentFindings: [],
    feedback: null,
    minutes: 0,
    mode,
  }
}

export function wordFor(id: string): string {
  return LEXICON_BY_ID[id]?.word ?? id
}
