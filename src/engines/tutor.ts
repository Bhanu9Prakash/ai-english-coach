/**
 * Tutor Engine.
 *
 * Produces the teaching artefacts around a piece of learner language: the
 * natural version, the stronger version, the explanation, the retry target, and
 * the sentence-expansion ladder.
 *
 * The retry target is the important part. After any correction the learner must
 * re-produce the idea themselves, from memory, and we check whether the specific
 * features the correction was about actually appear. Without that check, "retry"
 * is just a second text box.
 */
import { INTENSIFIER_UPGRADES } from '@/data/grammarRules'
import { LEXICON } from '@/data/lexicon'
import { analyzeText, applyFindings } from '@/engines/analysis'
import { containsWord, normalize, overlapRatio, splitSentences } from '@/lib/text'
import type { FeedbackItem, RetryAttempt } from '@/types/model'
import { uid } from '@/lib/id'

export interface Variants {
  original: string
  natural: string
  professional: string
  precise: string
  /** Word-level differences worth pointing at, in priority order. */
  changes: VariantChange[]
  findings: FeedbackItem[]
  /** Phrases from the improved versions worth saving. */
  savable: { phrase: string; meaning: string }[]
}

export interface VariantChange {
  kind: 'grammar' | 'vocabulary' | 'structure' | 'tone' | 'concision' | 'collocation'
  from: string
  to: string
  why: string
}

const HEDGE_TRIM: [RegExp, string][] = [
  [/\bi think that\b/gi, 'I think'],
  [/\bin my opinion,?\s*/gi, ''],
  [/\bjust\s+/gi, ''],
  [/\bkind of\s+/gi, ''],
  [/\bsort of\s+/gi, ''],
  [/\bactually\s+/gi, ''],
  [/\bbasically\s+/gi, ''],
]

const PROFESSIONAL_SWAPS: [RegExp, string][] = [
  [/\bthing\b/gi, 'aspect'],
  [/\bthings\b/gi, 'factors'],
  [/\bstuff\b/gi, 'work'],
  [/\bgood\b/gi, 'promising'],
  [/\bbad\b/gi, 'problematic'],
  [/\bbut\b/gi, 'although'],
  [/\bso\b/gi, 'therefore'],
  [/\bget\b/gi, 'obtain'],
  [/\bfix\b/gi, 'address'],
  [/\bhuge\b/gi, 'considerable'],
  [/\bok\b/gi, 'acceptable'],
]

const PRECISE_SWAPS: [RegExp, string][] = [
  [/\bproblems?\b/gi, 'limitations'],
  [/\bgood approach\b/gi, 'sound approach'],
  [/\bcan be\b/gi, 'may be'],
  [/\bsome\b/gi, 'several'],
  [/\bmaybe\b/gi, 'possibly'],
  [/\bmake better\b/gi, 'improve'],
  [/\ba lot of\b/gi, 'considerable'],
]

/**
 * The flagship transformation. One input, four readings: what you wrote, what a
 * native speaker would say, what you would send at work, and the sharpest
 * version of the same idea.
 */
export function buildVariants(input: string): Variants {
  const original = input.trim()
  const analysis = analyzeText(original, { modality: 'text' })
  const changes: VariantChange[] = []

  // 1. Natural — fix what is wrong or unidiomatic, change nothing else.
  const corrected = applyFindings(original, analysis.findings)
  let natural = corrected
  for (const [phrase, better] of Object.entries(INTENSIFIER_UPGRADES)) {
    const re = new RegExp(`\\b${phrase.replace(/ /g, '\\s+')}\\b`, 'gi')
    if (re.test(natural)) {
      natural = natural.replace(re, better)
      changes.push({ kind: 'vocabulary', from: phrase, to: better, why: 'One precise word carries more weight than an intensifier plus a vague adjective.' })
    }
  }
  natural = tidy(natural)

  for (const f of analysis.findings.filter((f) => f.suggestion && f.class !== 'optional').slice(0, 4)) {
    changes.push({
      kind: f.class === 'incorrect' ? 'grammar' : f.category === 'collocation' ? 'collocation' : 'vocabulary',
      from: f.span,
      to: f.suggestion,
      why: f.why,
    })
  }

  // 2. Professional — register lifted, hedges trimmed.
  let professional = natural
  for (const [re, to] of HEDGE_TRIM) {
    if (typeof to === 'string') professional = professional.replace(re, to)
  }
  for (const [re, to] of PROFESSIONAL_SWAPS) {
    if (re.test(professional)) {
      const before = professional.match(re)?.[0] ?? ''
      professional = professional.replace(re, to)
      if (before && normalize(before) !== normalize(to)) {
        changes.push({ kind: 'tone', from: before, to, why: `"${to}" sits better in a written professional register.` })
      }
    }
  }
  professional = tidy(capitalise(professional))

  // 3. Precise — the sharpest version, hedges removed, claims committed to.
  let precise = professional
  for (const [re, to] of PRECISE_SWAPS) precise = precise.replace(re, to)
  precise = precise
    .replace(/\bI think (the|this|that|it)\b/gi, '$1')
    .replace(/\bthere (could|can) be\b/gi, 'there are')
  precise = tidy(capitalise(precise))
  if (normalize(precise) !== normalize(professional)) {
    changes.push({
      kind: 'concision',
      from: 'I think… there could be…',
      to: 'a committed claim',
      why: 'Removing the hedge makes the same point land as a judgement rather than a guess. Use this version when you are confident.',
    })
  }

  const savable = collectSavable([natural, professional, precise])

  return { original, natural, professional, precise, changes: dedupe(changes), findings: analysis.findings, savable }
}

function tidy(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim()
}

function capitalise(s: string): string {
  return s.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, (m) => m.toUpperCase())
}

function dedupe(changes: VariantChange[]): VariantChange[] {
  const seen = new Set<string>()
  return changes.filter((c) => {
    const k = `${normalize(c.from)}→${normalize(c.to)}`
    if (seen.has(k) || normalize(c.from) === normalize(c.to)) return false
    seen.add(k)
    return true
  }).slice(0, 6)
}

function collectSavable(texts: string[]): { phrase: string; meaning: string }[] {
  const out: { phrase: string; meaning: string }[] = []
  const joined = texts.join(' ')
  for (const item of LEXICON) {
    if (out.length >= 4) break
    for (const c of item.collocations) {
      if (new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(joined)) {
        out.push({ phrase: c, meaning: item.meaning })
        break
      }
    }
    if (!out.some((o) => o.phrase.includes(item.word)) && containsWord(joined, item.word)) {
      out.push({ phrase: item.word, meaning: item.meaning })
    }
  }
  return out.slice(0, 4)
}

/* ---------------------------------------------------------------- retry ---- */

export interface RetryTarget {
  /** The idea to re-express, stripped of the correction. */
  prompt: string
  /** Features the retry must contain for it to count. */
  targets: string[]
  /** Things the retry must NOT contain — the original mistake. */
  avoid: string[]
}

export function buildRetryTarget(corrected: string, findings: FeedbackItem[]): RetryTarget {
  const targets: string[] = []
  const avoid: string[] = []
  for (const f of findings.filter((f) => f.class !== 'optional' && f.suggestion)) {
    const key = f.suggestion.trim().split(/\s+/).slice(0, 3).join(' ')
    if (key) targets.push(key)
    if (f.span) avoid.push(f.span.trim())
  }
  if (!targets.length) {
    const words = corrected.split(/\s+/).filter((w) => w.length > 5).slice(0, 2)
    targets.push(...words)
  }
  return {
    prompt: 'Say the same idea again, in your own words, without looking at the correction.',
    targets: [...new Set(targets)],
    avoid: [...new Set(avoid)],
  }
}

export function gradeRetry(response: string, target: RetryTarget, original: string): RetryAttempt {
  const matched: string[] = []
  const missed: string[] = []
  for (const t of target.targets) {
    if (containsWord(response, t.split(/\s+/)[0]) || new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(response)) {
      matched.push(t)
    } else missed.push(t)
  }
  const repeatedMistake = target.avoid.some((a) =>
    new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(response),
  )
  // Copying the correction back verbatim is not a retry.
  const copied = overlapRatio(response, original) > 0.94
  const passed = !repeatedMistake && !copied && matched.length >= Math.max(1, Math.ceil(target.targets.length * 0.5))

  return {
    id: uid('retry'),
    response: response.trim(),
    passed,
    matchedTargets: matched,
    missedTargets: missed,
    at: new Date().toISOString(),
  }
}

export function retryFeedback(attempt: RetryAttempt, target: RetryTarget): string {
  if (attempt.passed) {
    return attempt.matchedTargets.length === target.targets.length
      ? 'That is it — you produced the whole correction from memory.'
      : `Good — you got "${attempt.matchedTargets[0]}" without the prompt in front of you.`
  }
  if (attempt.missedTargets.length) {
    return `Close. The part that has not stuck yet is "${attempt.missedTargets[0]}". Try once more.`
  }
  return 'That is very close to the version you just read. Try saying it in your own words instead.'
}

/* ------------------------------------------------------------ expansion ---- */

/**
 * The sentence-expansion ladder: same idea, four levels of richness. The goal is
 * never complexity for its own sake — level 4 has to still be clear.
 */
export function buildExpansionLadder(seed: string): { level: number; label: string; text: string; teaches: string }[] {
  const base = seed.trim().replace(/\.$/, '')
  const subject = splitSentences(base)[0]?.text ?? base
  return [
    { level: 1, label: 'What you said', text: `${base}.`, teaches: 'A complete thought — but the listener has to guess why.' },
    { level: 2, label: 'Soften and qualify', text: `${softenify(base)}.`, teaches: 'A qualifier turns a verdict into an observation, which is easier to respond to.' },
    { level: 3, label: 'Add a comparison', text: `${softenify(base)} than I expected.`, teaches: 'Comparison gives the listener a reference point instead of an absolute.' },
    { level: 4, label: 'Add the reason', text: `${softenify(base)} than I expected, because ${reasonHint(subject)}.`, teaches: 'A subordinate clause carries the cause. This is the sentence that actually explains something.' },
  ]
}

function softenify(s: string): string {
  return s
    .replace(/\bwas bad\b/i, "wasn't very productive")
    .replace(/\bis bad\b/i, "isn't working well")
    .replace(/\bwas good\b/i, 'went better')
    .replace(/\bis good\b/i, 'is working well')
    .replace(/\bwas hard\b/i, 'was more demanding')
}

function reasonHint(_s: string): string {
  return 'we never clearly defined the decision we needed to make'
}
