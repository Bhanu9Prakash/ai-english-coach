/**
 * Vocabulary Engine.
 *
 * Owns the passive→active state machine. The rule that makes this product
 * different from a flashcard app: recognition can carry a word to `understood`
 * and no further. Everything above that requires production, and the top state
 * requires the learner to use the word *without being asked to*.
 */
import { LEXICON, LEXICON_BY_ID, LEXICON_BY_WORD } from '@/data/lexicon'
import { uid } from '@/lib/id'
import { containsWord } from '@/lib/text'
import type {
  ISOTime,
  VocabularyItem,
  VocabularyMastery,
  VocabState,
} from '@/types/model'

export const STATE_ORDER: VocabState[] = [
  'encountered', 'recognized', 'understood', 'attempted', 'used_with_help',
  'used_unaided', 'used_across_contexts', 'spontaneous', 'mastered',
]

export const STATE_LABEL: Record<VocabState, string> = {
  encountered: 'Encountered',
  recognized: 'Recognised',
  understood: 'Understood',
  attempted: 'Attempted',
  used_with_help: 'Used with help',
  used_unaided: 'Used unaided',
  used_across_contexts: 'Used across contexts',
  spontaneous: 'Used spontaneously',
  mastered: 'Mastered',
}

export const STATE_BLURB: Record<VocabState, string> = {
  encountered: 'You have seen this word, nothing more.',
  recognized: 'You picked it out correctly when you saw it.',
  understood: 'You know what it means. This is as far as recognition can take you.',
  attempted: 'You tried to produce it. That is where activation starts.',
  used_with_help: 'You produced it correctly, with a prompt or a hint.',
  used_unaided: 'You produced it correctly with no help at all.',
  used_across_contexts: 'You have used it correctly in more than one kind of situation.',
  spontaneous: 'You used it without anyone asking you to. This is the real threshold.',
  mastered: 'Used spontaneously and retained across spaced reviews.',
}

/** Recognition cannot push a word past `understood`. */
const RECOGNITION_CEILING = STATE_ORDER.indexOf('understood')

export function stateIndex(s: VocabState): number {
  return STATE_ORDER.indexOf(s)
}

export function isActive(m: VocabularyMastery): boolean {
  return stateIndex(m.state) >= stateIndex('used_unaided')
}

export function isPassive(m: VocabularyMastery): boolean {
  const i = stateIndex(m.state)
  return i >= stateIndex('recognized') && i < stateIndex('used_unaided')
}

export function ensureMastery(
  map: Record<string, VocabularyMastery>,
  wordId: string,
  at: ISOTime,
  addedBy: VocabularyMastery['addedBy'] = 'curriculum',
): VocabularyMastery {
  const existing = map[wordId]
  if (existing) return existing
  return {
    wordId,
    state: 'encountered',
    contexts: [],
    exposures: [],
    attempts: [],
    firstSeen: at,
    lastPractised: at,
    spontaneousUses: 0,
    addedBy,
  }
}

export interface AttemptInput {
  wordId: string
  mode: 'recognition' | 'production'
  correct: boolean
  hinted: boolean
  response: string
  /** A named context — 'conversation:workplace', 'writing:email'. */
  context: string
  at: ISOTime
}

export interface AttemptOutcome {
  mastery: VocabularyMastery
  advanced: boolean
  regressed: boolean
  newState: VocabState
  /** Set when the word crossed into active use for the first time. */
  activated: boolean
}

export function recordAttempt(
  mastery: VocabularyMastery,
  input: AttemptInput,
): AttemptOutcome {
  const before = stateIndex(mastery.state)
  const wasActive = before >= stateIndex('used_unaided')
  const next: VocabularyMastery = {
    ...mastery,
    attempts: [
      ...mastery.attempts,
      {
        id: uid('va'),
        at: input.at,
        mode: input.mode,
        correct: input.correct,
        hinted: input.hinted,
        response: input.response.slice(0, 240),
        context: input.context,
      },
    ],
    lastPractised: input.at,
    contexts: mastery.contexts.includes(input.context)
      ? mastery.contexts
      : [...mastery.contexts, input.context],
  }

  let target = before

  if (!input.correct) {
    // Regression is real but gentle — one step, never below `recognized`.
    target = Math.max(stateIndex('recognized'), before - 1)
  } else if (input.mode === 'recognition') {
    target = Math.min(RECOGNITION_CEILING, Math.max(before, stateIndex('recognized') + 1))
  } else {
    // Production.
    if (input.hinted) {
      target = Math.max(before, stateIndex('used_with_help'))
    } else if (next.contexts.length >= 2) {
      target = Math.max(before, stateIndex('used_across_contexts'))
    } else {
      target = Math.max(before, stateIndex('used_unaided'))
    }
  }

  next.state = STATE_ORDER[Math.min(target, STATE_ORDER.length - 1)]
  const after = stateIndex(next.state)
  return {
    mastery: next,
    advanced: after > before,
    regressed: after < before,
    newState: next.state,
    activated: !wasActive && after >= stateIndex('used_unaided'),
  }
}

/**
 * Spontaneous use: the learner produced a word from their own queue without
 * being prompted for it. This is the strongest signal in the whole model, and
 * the thing worth celebrating.
 */
export function detectSpontaneousUse(
  text: string,
  map: Record<string, VocabularyMastery>,
  promptedWordIds: string[] = [],
): { wordId: string; word: string }[] {
  const prompted = new Set(promptedWordIds)
  const out: { wordId: string; word: string }[] = []
  for (const [wordId, m] of Object.entries(map)) {
    if (prompted.has(wordId)) continue
    if (stateIndex(m.state) < stateIndex('understood')) continue
    const item = LEXICON_BY_ID[wordId]
    if (!item) continue
    if (containsWord(text, item.word)) out.push({ wordId, word: item.word })
  }
  return out
}

export function applySpontaneousUse(
  mastery: VocabularyMastery,
  at: ISOTime,
  context: string,
): { mastery: VocabularyMastery; promoted: boolean } {
  const before = stateIndex(mastery.state)
  const target = Math.max(before, stateIndex('spontaneous'))
  return {
    mastery: {
      ...mastery,
      spontaneousUses: mastery.spontaneousUses + 1,
      state: STATE_ORDER[target],
      lastPractised: at,
      contexts: mastery.contexts.includes(context) ? mastery.contexts : [...mastery.contexts, context],
    },
    promoted: target > before,
  }
}

/** Mastery is spontaneous use *plus* retention across at least three reviews. */
export function checkMastery(mastery: VocabularyMastery, successfulReviews: number): VocabularyMastery {
  if (mastery.state === 'spontaneous' && successfulReviews >= 3) {
    return { ...mastery, state: 'mastered' }
  }
  return mastery
}

export interface VocabStats {
  total: number
  active: number
  passive: number
  mastered: number
  spontaneous: number
  byState: Record<VocabState, number>
}

export function vocabStats(map: Record<string, VocabularyMastery>): VocabStats {
  const byState = Object.fromEntries(STATE_ORDER.map((s) => [s, 0])) as Record<VocabState, number>
  let active = 0
  let passive = 0
  for (const m of Object.values(map)) {
    byState[m.state]++
    if (isActive(m)) active++
    else if (isPassive(m)) passive++
  }
  return {
    total: Object.keys(map).length,
    active,
    passive,
    mastered: byState.mastered,
    spontaneous: byState.spontaneous + byState.mastered,
    byState,
  }
}

/** Words to introduce next: matched to goals and to the weak words in use. */
export function suggestNewWords(
  known: Record<string, VocabularyMastery>,
  topics: string[],
  overused: string[],
  count = 3,
): VocabularyItem[] {
  const unknown = LEXICON.filter((v) => !known[v.id])
  const scored = unknown.map((v) => {
    let score = 0
    if (overused.some((w) => v.upgrades.some((u) => u.includes(w)))) score += 6
    if (topics.some((t) => v.topics.includes(t))) score += 3
    if (v.cefr === 'B2') score += 1.5
    if (v.cefr === 'C1') score += 1
    return { v, score }
  })
  return scored.sort((a, b) => b.score - a.score).slice(0, count).map((s) => s.v)
}

export function lookupWord(word: string): VocabularyItem | undefined {
  return LEXICON_BY_WORD[word.toLowerCase()]
}
