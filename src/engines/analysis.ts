/**
 * Language Analysis Engine.
 *
 * Takes raw learner language — typed or transcribed — and returns findings and
 * per-skill evidence. This is the single source of truth for "what is going on
 * in this person's English", and every other engine consumes its output.
 *
 * It is deterministic and runs locally, which is deliberate: the product's core
 * loop has to work with no network, and a rule pass gives us spans we can point
 * at precisely, which a generative model does not reliably do.
 */
import { GRAMMAR_RULES, INTENSIFIER_UPGRADES, WEAK_WORDS } from '@/data/grammarRules'
import type { FeedbackItem, SkillId, SpeechMetrics } from '@/types/model'
import {
  clamp,
  clauseDensity,
  connectiveList,
  countHedges,
  countIncompleteSentences,
  countRepetitions,
  countSelfCorrections,
  findFillers,
  mtld,
  rareWordShare,
  relativeClauseCount,
  round,
  sentenceLengthStats,
  splitSentences,
  subordinationCount,
  tokenize,
  typeTokenRatio,
} from '@/lib/text'

let idCounter = 0
const uid = (p: string) => `${p}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`

export interface TextMetrics {
  words: number
  sentences: number
  meanSentenceLength: number
  sentenceLengthVariance: number
  typeTokenRatio: number
  mtld: number
  rareWordShare: number
  clauseDensity: number
  subordination: number
  relativeClauses: number
  connectives: string[]
  fillerCount: number
  fillerRate: number
  hedgeCount: number
  repetitions: number
  selfCorrections: number
  incompleteSentences: number
}

export interface WeakWordHit {
  word: string
  count: number
  alternatives: string[]
  note: string
  examples: string[]
}

export interface AnalysisResult {
  text: string
  findings: FeedbackItem[]
  metrics: TextMetrics
  weakWords: WeakWordHit[]
  /** Per-skill 0–100 estimates with a confidence weight for the evidence. */
  scores: Partial<Record<SkillId, number>>
  confidence: number
  register: 'casual' | 'neutral' | 'professional'
  /** One-sentence read of the whole sample, used above detailed feedback. */
  summary: string
}

export interface AnalyzeOptions {
  /** Speech transcripts get judged more leniently on punctuation. */
  modality?: 'speech' | 'text'
  /** Professional context raises the register bar. */
  expectedRegister?: 'casual' | 'neutral' | 'professional'
  durationMs?: number
}

/* ------------------------------------------------------------------ rules -- */

function runRules(text: string, modality: 'speech' | 'text'): FeedbackItem[] {
  const findings: FeedbackItem[] = []
  const taken: [number, number][] = []

  // Sort by priority so the most important rule claims a span first. Without
  // this, declaration order decides, and a minor redundancy fix can pre-empt the
  // register fix that the learner actually needed.
  const ordered = [...GRAMMAR_RULES].sort((a, b) => b.priority - a.priority)

  for (const rule of ordered) {
    // Punctuation rules are meaningless on a speech transcript.
    if (modality === 'speech' && (rule.category === 'punctuation' || rule.category === 'fragments')) continue

    const re = new RegExp(rule.test.source, rule.test.flags)
    let m: RegExpExecArray | null
    let guardCount = 0
    while ((m = re.exec(text)) && guardCount++ < 40) {
      const start = m.index
      const end = start + m[0].length
      if (m[0].length === 0) { re.lastIndex++; continue }
      if (rule.guard && !rule.guard(m, text)) continue
      // One finding per span — the highest-priority rule wins.
      if (taken.some(([s, e]) => start < e && end > s)) continue
      taken.push([start, end])

      const replacement =
        typeof rule.fix === 'function' ? rule.fix(m) : m[0].replace(new RegExp(rule.test.source, rule.test.flags.replace('g', '')), rule.fix)

      findings.push({
        id: uid('f'),
        class: rule.class,
        category: rule.category,
        span: m[0].trim(),
        start,
        end,
        suggestion: matchCase(m[0].trim(), replacement.trim()),
        why: rule.why,
        skillIds: rule.skills,
        priority: rule.priority,
      })
    }
  }
  return findings
}

/** Keep the learner's capitalisation so a correction never looks like a new sentence. */
function matchCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement
  if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1)
  }
  return replacement
}

/* ------------------------------------------------------------ weak words --- */

export function findWeakWords(text: string): WeakWordHit[] {
  const hits: WeakWordHit[] = []
  const sentences = splitSentences(text)
  for (const entry of WEAK_WORDS) {
    const re = new RegExp(`\\b${entry.word.replace(/ /g, '\\s+')}\\b`, 'gi')
    const matches = text.match(re)
    if (!matches?.length) continue
    const examples = sentences.filter((s) => re.test(s.text)).slice(0, 3).map((s) => s.text)
    hits.push({
      word: entry.word,
      count: matches.length,
      alternatives: entry.alternatives,
      note: entry.note,
      examples,
    })
  }
  return hits.sort((a, b) => b.count - a.count)
}

/** "very important" → "critical". A single-move precision upgrade. */
function intensifierFindings(text: string): FeedbackItem[] {
  const out: FeedbackItem[] = []
  for (const [phrase, better] of Object.entries(INTENSIFIER_UPGRADES)) {
    const re = new RegExp(`\\b${phrase.replace(/ /g, '\\s+')}\\b`, 'gi')
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      out.push({
        id: uid('f'),
        class: 'imprecise',
        category: 'word-choice',
        span: m[0],
        start: m.index,
        end: m.index + m[0].length,
        suggestion: matchCase(m[0], better),
        why: `"${better}" carries the same meaning in one word, and sounds more assured.`,
        skillIds: ['verbalPrecision', 'activeVocabulary'],
        priority: 2,
      })
      if (out.length > 6) return out
    }
  }
  return out
}

/* -------------------------------------------------------------- metrics ---- */

export function computeTextMetrics(text: string): TextMetrics {
  const tokens = tokenize(text)
  const sentences = splitSentences(text)
  const { mean, variance } = sentenceLengthStats(sentences)
  const fillers = findFillers(text)
  return {
    words: tokens.length,
    sentences: sentences.length,
    meanSentenceLength: round(mean, 1),
    sentenceLengthVariance: round(variance, 1),
    typeTokenRatio: round(typeTokenRatio(tokens), 3),
    mtld: round(mtld(tokens), 1),
    rareWordShare: round(rareWordShare(tokens), 3),
    clauseDensity: round(clauseDensity(sentences, text), 2),
    subordination: subordinationCount(text),
    relativeClauses: relativeClauseCount(text),
    connectives: connectiveList(text),
    fillerCount: fillers.length,
    fillerRate: tokens.length ? round(fillers.length / tokens.length, 4) : 0,
    hedgeCount: countHedges(text),
    repetitions: countRepetitions(tokens),
    selfCorrections: countSelfCorrections(text),
    incompleteSentences: countIncompleteSentences(sentences),
  }
}

export function computeSpeechMetrics(transcript: string, durationMs: number): SpeechMetrics {
  const m = computeTextMetrics(transcript)
  const minutes = Math.max(durationMs / 60000, 1 / 60)
  const wpm = m.words / minutes
  // Transcripts don't carry silence, so pauses are estimated from disfluency
  // markers and from speaking well below a natural rate.
  const paceGap = wpm > 0 && wpm < 110 ? Math.round((110 - wpm) / 12) : 0
  return {
    words: m.words,
    wordsPerMinute: round(wpm),
    fillerCount: m.fillerCount,
    fillerRate: m.fillerRate,
    hedgeCount: m.hedgeCount,
    pauses: m.selfCorrections + m.repetitions + paceGap,
    selfCorrections: m.selfCorrections,
    repeatedPhrases: m.repetitions,
    incompleteSentences: m.incompleteSentences,
    vocabularyDiversity: m.mtld,
    rareWordShare: m.rareWordShare,
    meanSentenceLength: m.meanSentenceLength,
    sentenceLengthVariance: m.sentenceLengthVariance,
    clauseDensity: m.clauseDensity,
    coherenceScore: coherenceScore(m),
    clarityScore: clarityScore(m, []),
    }
}

/* --------------------------------------------------------------- scoring --- */

function coherenceScore(m: TextMetrics): number {
  if (m.words < 15) return 50
  const connectiveDensity = m.connectives.length / Math.max(m.sentences, 1)
  let s = 56
  s += Math.min(connectiveDensity * 42, 24)
  s += Math.min(m.subordination * 2.4, 14)
  s -= m.incompleteSentences * 6
  s -= Math.max(0, m.repetitions - 1) * 2.5
  // Long undifferentiated sentences read as rambling, not as sophistication.
  if (m.meanSentenceLength > 32) s -= 8
  if (m.sentenceLengthVariance > 20) s += 6
  // Coherence is a between-sentence property; on one or two sentences there is
  // barely anything to measure, so pull the estimate back toward neutral.
  return clamp(round(blendToNeutral(s, m.sentences, 3)))
}

/**
 * Some measures need several sentences before they mean anything. Rather than
 * report a confident number from one sentence, we pull it toward neutral in
 * proportion to how little evidence there is.
 */
function blendToNeutral(value: number, observed: number, needed: number, neutral = 58): number {
  if (observed >= needed) return value
  const w = Math.max(observed, 0) / needed
  return value * w + neutral * (1 - w)
}

function clarityScore(m: TextMetrics, findings: FeedbackItem[]): number {
  if (m.words < 8) return 50
  let s = 74
  s -= findings.filter((f) => f.class === 'incorrect').length * 3.5
  s -= findings.filter((f) => f.category === 'clarity' || f.category === 'redundancy').length * 2
  s -= m.incompleteSentences * 5
  s -= Math.max(0, m.fillerRate * 100 - 2) * 2.2
  s -= Math.max(0, m.meanSentenceLength - 28) * 1.1
  if (m.meanSentenceLength < 8 && m.sentences > 2) s -= 6
  s += Math.min(m.connectives.length * 1.6, 8)
  return clamp(round(s))
}

function grammarScore(m: TextMetrics, findings: FeedbackItem[]): number {
  if (m.words < 6) return 50
  const errors = findings.filter((f) => f.class === 'incorrect').length
  const errorsPerHundred = (errors / m.words) * 100
  // Saturating rather than linear: 0 errors ~96, 1/100w ~84, 3/100w ~67,
  // 6/100w ~52, 12/100w ~35. A linear penalty sends short samples to zero,
  // which is a measurement artefact, not a fact about the learner.
  return clamp(round(96 / (1 + errorsPerHundred / 7)), 10, 100)
}

function vocabularyScores(
  m: TextMetrics,
  weakHits: number,
): { active: number; range: number; precision: number } {
  // MTLD in the 40s is typical of restricted production; 80+ is genuinely varied.
  const diversity = clamp(round(((m.mtld - 28) / 62) * 100))
  const reach = clamp(round((m.rareWordShare / 0.42) * 100))
  const weakDensity = m.words ? (weakHits / m.words) * 100 : 0
  const precision = clamp(round(reach * 0.72 + diversity * 0.28 - weakDensity * 4))
  return {
    active: clamp(round(blendToNeutral(diversity * 0.62 + reach * 0.38, m.words, 45, 52))),
    range: clamp(round(blendToNeutral(reach * 0.7 + diversity * 0.3, m.words, 45, 55))),
    precision: clamp(round(blendToNeutral(precision, m.words, 45, 58))),
  }
}

function sentenceScores(m: TextMetrics): { construction: number; variety: number; complexity: number } {
  const lenTarget = 17
  const lenFit = clamp(round(100 - Math.abs(m.meanSentenceLength - lenTarget) * 4.5))
  const variety = clamp(round((Math.min(m.sentenceLengthVariance, 42) / 42) * 100))
  const complexity = clamp(round(((m.clauseDensity - 1) / 1.5) * 100))
  return {
    construction: clamp(round(lenFit * 0.5 + complexity * 0.5)),
    variety: clamp(round(blendToNeutral(variety * 0.65 + complexity * 0.35, m.sentences, 4, 52))),
    complexity: clamp(round(blendToNeutral(complexity, m.words, 30, 55))),
  }
}

function naturalnessScore(m: TextMetrics, findings: FeedbackItem[]): number {
  let s = 82
  s -= findings.filter((f) => f.class === 'unnatural').length * 6
  s -= findings.filter((f) => f.category === 'collocation').length * 4
  s -= Math.max(0, m.fillerRate * 100 - 3) * 1.6
  return clamp(round(s))
}

function concisionScore(m: TextMetrics, findings: FeedbackItem[]): number {
  let s = 80
  s -= findings.filter((f) => f.category === 'redundancy' || f.category === 'concision').length * 6
  s -= m.hedgeCount * 2.2
  s -= Math.max(0, m.meanSentenceLength - 26) * 1.6
  return clamp(round(s))
}

export function detectRegister(text: string): 'casual' | 'neutral' | 'professional' {
  const lower = text.toLowerCase()
  let score = 0
  if (/\b(gonna|wanna|yeah|kinda|stuff|guys|cool|awesome|super)\b/.test(lower)) score -= 2
  if (/'(ll|re|ve|s|t)\b/.test(lower)) score -= 1
  if (/\b(however|therefore|regarding|accordingly|furthermore|consequently|i would|we should consider|with respect to)\b/.test(lower)) score += 2
  if (/\b(please|could you|would it be possible|i'd appreciate|kindly)\b/.test(lower)) score += 1
  return score >= 2 ? 'professional' : score <= -2 ? 'casual' : 'neutral'
}

/* ------------------------------------------------------------ orchestrator - */

/**
 * Priority order from the feedback philosophy:
 * meaning > clarity > naturalness > grammar > vocabulary > style > polish.
 */
const CLASS_WEIGHT: Record<FeedbackItem['class'], number> = {
  incorrect: 4,
  unnatural: 3,
  imprecise: 2,
  optional: 1,
}

export function rankFindings(findings: FeedbackItem[]): FeedbackItem[] {
  return [...findings].sort(
    (a, b) => CLASS_WEIGHT[b.class] * 10 + b.priority - (CLASS_WEIGHT[a.class] * 10 + a.priority),
  )
}

export function analyzeText(text: string, opts: AnalyzeOptions = {}): AnalysisResult {
  const modality = opts.modality ?? 'text'
  const trimmed = text.trim()
  const metrics = computeTextMetrics(trimmed)

  const findings = rankFindings([
    ...runRules(trimmed, modality),
    ...intensifierFindings(trimmed),
    ...fillerFindings(trimmed, metrics, modality),
  ])

  const weakHits = findWeakWords(trimmed).reduce((n, w) => n + w.count, 0)
  const vocab = vocabularyScores(metrics, weakHits)
  const sent = sentenceScores(metrics)
  const clarity = clarityScore(metrics, findings)
  const coherence = coherenceScore(metrics)
  const register = detectRegister(trimmed)

  const scores: Partial<Record<SkillId, number>> = {
    grammar: grammarScore(metrics, findings),
    activeVocabulary: vocab.active,
    vocabularyRange: vocab.range,
    verbalPrecision: vocab.precision,
    sentenceConstruction: sent.construction,
    sentenceVariety: sent.variety,
    communicationComplexity: sent.complexity,
    clarity,
    coherence,
    concision: concisionScore(metrics, findings),
    naturalness: naturalnessScore(metrics, findings),
  }

  if (modality === 'text') {
    scores.writing = clamp(round(clarity * 0.4 + (scores.grammar ?? 60) * 0.35 + coherence * 0.25))
  }
  if (opts.expectedRegister === 'professional') {
    const penalties = findings.filter((f) => f.category === 'register').length
    scores.professionalCommunication = clamp(round((scores.naturalness ?? 60) * 0.5 + clarity * 0.5 - penalties * 7))
    scores.registerAndTone = clamp(round(88 - penalties * 12 + (register === 'professional' ? 6 : 0)))
  }

  // Confidence scales with sample size — one sentence is weak evidence.
  const confidence = clamp(round((Math.min(metrics.words, 160) / 160) * 100), 8, 100) / 100

  return {
    text: trimmed,
    findings,
    metrics,
    weakWords: findWeakWords(trimmed),
    scores,
    confidence,
    register,
    summary: buildSummary(metrics, findings, scores),
  }
}

function fillerFindings(text: string, m: TextMetrics, modality: 'speech' | 'text'): FeedbackItem[] {
  // A couple of fillers in speech is human. We flag a habit, not an instance.
  const threshold = modality === 'speech' ? 0.035 : 0.02
  if (m.fillerRate <= threshold || m.words < 40) return []
  const hits = findFillers(text)
  const counts = new Map<string, number>()
  for (const h of hits) counts.set(h.word, (counts.get(h.word) ?? 0) + 1)
  const [word, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? []
  if (!word || (count ?? 0) < 3) return []
  const first = hits.find((h) => h.word === word)!
  return [{
    id: uid('f'),
    class: 'optional',
    category: 'filler',
    span: word,
    start: first.start,
    end: first.end,
    suggestion: '',
    why: `You used "${word}" ${count} times here. A short silence does the same job and sounds more considered.`,
    skillIds: ['speakingFluency', 'confidence'],
    priority: 2,
  }]
}

function buildSummary(
  m: TextMetrics,
  findings: FeedbackItem[],
  scores: Partial<Record<SkillId, number>>,
): string {
  if (m.words < 6) return 'Too short to analyse — try a full sentence or two.'
  const errors = findings.filter((f) => f.class === 'incorrect').length
  const parts: string[] = []

  if (errors === 0) parts.push('No grammar errors here')
  else parts.push(`${errors} grammar ${errors === 1 ? 'point' : 'points'} to fix`)

  if (m.meanSentenceLength < 11 && m.sentences > 2) parts.push('your sentences are staying short')
  else if (m.clauseDensity > 1.9) parts.push('you are building genuinely complex sentences')

  const diversity = scores.activeVocabulary ?? 50
  if (diversity < 40) parts.push('the vocabulary is repeating')
  else if (diversity > 70) parts.push('the vocabulary range is strong')

  return parts.join(', ') + '.'
}

/** Apply a finding to text — used for the "natural version" and for retry targets. */
export function applyFindings(text: string, findings: FeedbackItem[]): string {
  const applicable = findings
    .filter((f) => f.suggestion && f.class !== 'optional')
    .sort((a, b) => b.start - a.start)
  let out = text
  for (const f of applicable) {
    out = out.slice(0, f.start) + f.suggestion + out.slice(f.end)
  }
  return out
}
