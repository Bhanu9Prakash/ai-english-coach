/**
 * Error Memory.
 *
 * Grammar in this product is taught from the learner's own mistakes, so this is
 * where a mistake becomes a curriculum item. It tracks not just frequency but
 * *persistence*: an error made seven times over two weeks is a habit and needs
 * a targeted lesson; the same error made twice in one session is noise.
 */
import { GRAMMAR_RULES } from '@/data/grammarRules'
import { uid } from '@/lib/id'
import type { FeedbackItem, GrammarError, ISOTime } from '@/types/model'

const RULE_BY_CATEGORY = new Map(GRAMMAR_RULES.map((r) => [r.id, r]))

export interface ErrorSource {
  sentence: string
  source: GrammarError['occurrences'][number]['source']
  at: ISOTime
}

/** Fold new findings into the long-term error model. */
export function recordFindings(
  errors: GrammarError[],
  findings: FeedbackItem[],
  ctx: ErrorSource,
): { errors: GrammarError[]; eliminated: GrammarError[]; newlyPersistent: GrammarError[] } {
  const next = errors.map((e) => ({ ...e, occurrences: [...e.occurrences] }))
  const newlyPersistent: GrammarError[] = []

  const grammarFindings = findings.filter((f) => f.class === 'incorrect' || f.class === 'unnatural')

  for (const f of grammarFindings) {
    const key = `${f.category}:${patternKey(f)}`
    let entry = next.find((e) => e.id === key)
    if (!entry) {
      entry = {
        id: key,
        category: f.category,
        label: labelFor(f),
        pattern: patternKey(f),
        explanation: f.why,
        occurrences: [],
        firstSeen: ctx.at,
        lastSeen: ctx.at,
        cleanStreak: 0,
        status: 'active',
        eliminatedAt: null,
        targetedLessons: 0,
      }
      next.push(entry)
    }
    entry.occurrences.push({
      id: uid('occ'),
      sentence: ctx.sentence.slice(0, 240),
      span: f.span,
      correction: f.suggestion,
      at: ctx.at,
      source: ctx.source,
    })
    entry.lastSeen = ctx.at
    entry.cleanStreak = 0
    if (entry.status === 'eliminated') {
      entry.status = 'active'
      entry.eliminatedAt = null
    }
    if (entry.occurrences.length === 4) newlyPersistent.push(entry)
  }

  // Every sentence that did *not* contain a given error extends its clean streak.
  // This is what makes "you haven't made this mistake in 47 sentences" true.
  const touched = new Set(grammarFindings.map((f) => `${f.category}:${patternKey(f)}`))
  const eliminated: GrammarError[] = []
  const sentenceCount = Math.max(1, ctx.sentence.split(/[.!?]+/).filter((s) => s.trim().length > 4).length)
  for (const e of next) {
    if (touched.has(e.id)) continue
    e.cleanStreak += sentenceCount
    if (e.status === 'active' && e.cleanStreak >= 25 && e.occurrences.length >= 3) {
      e.status = 'improving'
    }
    if (e.status !== 'eliminated' && e.cleanStreak >= 45 && e.occurrences.length >= 3) {
      e.status = 'eliminated'
      e.eliminatedAt = ctx.at
      eliminated.push(e)
    }
  }

  return { errors: next, eliminated, newlyPersistent }
}

function patternKey(f: FeedbackItem): string {
  const rule = [...RULE_BY_CATEGORY.values()].find((r) => r.category === f.category && r.why === f.why)
  return rule?.pattern ?? f.category
}

function labelFor(f: FeedbackItem): string {
  const rule = [...RULE_BY_CATEGORY.values()].find((r) => r.why === f.why)
  return rule?.label ?? CATEGORY_LABEL[f.category] ?? 'Grammar pattern'
}

export const CATEGORY_LABEL: Record<string, string> = {
  articles: 'Articles', tense: 'Verb tense', prepositions: 'Prepositions',
  agreement: 'Subject–verb agreement', countability: 'Countable vs uncountable',
  'word-order': 'Word order', auxiliaries: 'Auxiliary verbs',
  conditionals: 'Conditionals', pronouns: 'Pronouns',
  'relative-clauses': 'Relative clauses', punctuation: 'Punctuation',
  determiners: 'Determiners', fragments: 'Sentence fragments',
  conjunctions: 'Conjunctions', plurals: 'Plurals', comparatives: 'Comparatives',
  'infinitive-gerund': 'Infinitive vs -ing', collocation: 'Collocation',
  'word-choice': 'Word choice', register: 'Register', redundancy: 'Redundancy',
  filler: 'Filler words', clarity: 'Clarity', coherence: 'Coherence',
  concision: 'Concision',
}

/** Errors worth a targeted lesson right now, most persistent first. */
export function prioritiseErrors(errors: GrammarError[]): GrammarError[] {
  return errors
    .filter((e) => e.status !== 'eliminated')
    .map((e) => ({ e, score: persistenceScore(e) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e)
}

export function persistenceScore(e: GrammarError): number {
  const n = e.occurrences.length
  const spanDays = Math.max(
    1,
    (new Date(e.lastSeen).getTime() - new Date(e.firstSeen).getTime()) / 86400000,
  )
  const recency = Math.max(
    0,
    1 - (Date.now() - new Date(e.lastSeen).getTime()) / (21 * 86400000),
  )
  // An error spread across many days is a habit; the same count in one day is not.
  const persistence = n * Math.log2(1 + spanDays)
  const lessonFatigue = 1 / (1 + e.targetedLessons * 0.4)
  return persistence * (0.4 + recency * 0.6) * lessonFatigue
}

export function errorSummary(e: GrammarError): string {
  const n = e.occurrences.length
  const days = Math.max(
    1,
    Math.round((Date.now() - new Date(e.firstSeen).getTime()) / 86400000),
  )
  if (e.status === 'eliminated') {
    return `Not seen in your last ${e.cleanStreak} sentences.`
  }
  if (days < 14) return `${n} ${n === 1 ? 'time' : 'times'} in the past ${days} days.`
  const weeks = Math.round(days / 7)
  return `${n} times over the past ${weeks} weeks.`
}
