/**
 * Diagnostic Engine.
 *
 * Turns assessment responses into the 22-dimension learner model plus a written
 * interpretation. The interpretation matters as much as the numbers: the whole
 * point of the profile is that a learner reads it and thinks "yes, that is me".
 */
import { ASSESSMENT_PROMPTS } from '@/data/assessment'
import { SKILL_BY_ID, toCEFR } from '@/data/skills'
import { analyzeText, computeSpeechMetrics } from '@/engines/analysis'
import { containsWord, clamp, overlapRatio, round } from '@/lib/text'
import type {
  AssessmentResponse,
  SkillId,
  SkillScore,
} from '@/types/model'
import { SKILL_IDS } from '@/types/model'

export interface DiagnosticResult {
  scores: Record<SkillId, number>
  confidence: Record<SkillId, number>
  interpretation: string
  headlineInsight: string
  strengths: SkillId[]
  opportunities: SkillId[]
  /** The single gap with the most leverage, named in plain language. */
  primaryGap: { skillId: SkillId; detail: string }
  evidence: { label: string; value: string }[]
}

interface Accum {
  sum: number
  weight: number
}

function add(acc: Record<string, Accum>, skill: SkillId, value: number, weight: number) {
  const a = (acc[skill] ??= { sum: 0, weight: 0 })
  a.sum += value * weight
  a.weight += weight
}

export function scoreAssessment(responses: AssessmentResponse[]): DiagnosticResult {
  const acc: Record<string, Accum> = {}
  const evidence: { label: string; value: string }[] = []

  const byId = new Map(ASSESSMENT_PROMPTS.map((p) => [p.id, p]))

  /* ---------------------------------------------------------- speaking --- */
  const speech = responses.find((r) => r.stage === 'speaking')
  if (speech?.text) {
    const m = computeSpeechMetrics(speech.text, speech.durationMs ?? 60000)
    const a = analyzeText(speech.text, { modality: 'speech' })

    // Fluency is a blend of pace, disfluency and the ability to keep going.
    const paceFit = clamp(100 - Math.abs(m.wordsPerMinute - 135) * 0.75)
    const disfluency = clamp(100 - m.fillerRate * 900 - m.selfCorrections * 5 - m.repeatedPhrases * 4)
    const stamina = clamp((m.words / 150) * 100)
    add(acc, 'speakingFluency', round(paceFit * 0.35 + disfluency * 0.45 + stamina * 0.2), 3)

    // Confidence: hedging and restarting are the tells.
    add(acc, 'confidence', clamp(92 - m.hedgeCount * 6 - m.selfCorrections * 7 - m.fillerRate * 500), 2.5)

    // Pronunciation cannot be measured from a transcript. We seed it from
    // fluency and mark it low-confidence rather than inventing a number.
    add(acc, 'pronunciation', clamp(round(paceFit * 0.4 + 52)), 0.6)

    for (const [skill, value] of Object.entries(a.scores)) {
      add(acc, skill as SkillId, value!, 2)
    }
    add(acc, 'storytelling', clamp(round(m.coherenceScore * 0.6 + stamina * 0.4)), 1.5)
    add(acc, 'conversationalCommunication', clamp(round(a.scores.naturalness ?? 60)), 1)

    evidence.push(
      { label: 'Speaking pace', value: `${m.wordsPerMinute} words per minute` },
      { label: 'Filler words', value: `${m.fillerCount} in ${m.words} words` },
      { label: 'Vocabulary diversity', value: `MTLD ${m.vocabularyDiversity}` },
      { label: 'Average sentence', value: `${m.meanSentenceLength} words` },
    )
  }

  /* ----------------------------------------------------------- writing ---- */
  const writing = responses.find((r) => r.stage === 'writing')
  if (writing?.text) {
    const a = analyzeText(writing.text, { modality: 'text', expectedRegister: 'professional' })
    for (const [skill, value] of Object.entries(a.scores)) {
      add(acc, skill as SkillId, value!, 2.5)
    }
    // Declining gracefully is the specific competence this prompt tests.
    const diplomatic = ['appreciate', 'unfortunately', 'hesitant', 'capacity', 'happy to', 'instead', 'however', 'could', 'would']
      .filter((w) => containsWord(writing.text, w)).length
    add(acc, 'professionalCommunication', clamp(52 + diplomatic * 9), 2)
    add(acc, 'registerAndTone', clamp(50 + diplomatic * 10 - a.findings.filter((f) => f.category === 'register').length * 12), 2)
    evidence.push({ label: 'Written grammar', value: `${a.findings.filter((f) => f.class === 'incorrect').length} errors in ${a.metrics.words} words` })
  }

  /* ---------------------------------------------------- reconstruction ---- */
  const recons = responses.filter((r) => r.stage === 'reconstruction')
  if (recons.length) {
    let hits = 0
    let possible = 0
    let changed = 0
    for (const r of recons) {
      const p = byId.get(r.promptId)
      if (!p?.targets) continue
      possible += p.targets.length
      hits += p.targets.filter((t) => containsWord(r.text, t)).length
      // Did they actually rewrite it, or echo it back?
      if (p.source && overlapRatio(p.source, r.text) < 0.85) changed++
    }
    const recognition = possible ? (hits / possible) * 100 : 50
    add(acc, 'grammar', clamp(round(recognition * 0.8 + 20)), 2)
    add(acc, 'naturalness', clamp(round(recognition)), 2)
    add(acc, 'vocabularyRecognition', clamp(round(recognition * 0.7 + 30)), 1.5)
    add(acc, 'concision', clamp(round((changed / Math.max(recons.length, 1)) * 100)), 1)

    // Their rewrites are also fresh production — analyse them as such.
    for (const r of recons) {
      if (r.text.length < 12) continue
      const a = analyzeText(r.text, { modality: 'text' })
      add(acc, 'grammar', a.scores.grammar ?? 60, 1)
      add(acc, 'sentenceConstruction', a.scores.sentenceConstruction ?? 60, 1)
    }
    evidence.push({ label: 'Sentence repair', value: `${hits} of ${possible} key fixes found` })
  }

  /* ------------------------------------------------------- vocabulary ----- */
  const vocab = responses.filter((r) => r.stage === 'vocabulary')
  if (vocab.length) {
    let mcCorrect = 0
    let mcTotal = 0
    let prodHits = 0
    let prodTotal = 0
    for (const r of vocab) {
      const p = byId.get(r.promptId)
      if (!p) continue
      if (p.options) {
        mcTotal++
        if (p.options.find((o) => o.id === r.choiceId)?.correct) mcCorrect++
      } else if (p.targets) {
        prodTotal++
        if (p.targets.some((t) => containsWord(r.text, t))) prodHits++
      }
    }
    const recognition = mcTotal ? (mcCorrect / mcTotal) * 100 : 55
    const production = prodTotal ? (prodHits / prodTotal) * 100 : 45
    add(acc, 'vocabularyRecognition', clamp(round(recognition * 0.85 + 15)), 3)
    add(acc, 'activeVocabulary', clamp(round(production * 0.7 + 20)), 3)
    add(acc, 'verbalPrecision', clamp(round(production * 0.6 + recognition * 0.2 + 10)), 2)
    evidence.push({
      label: 'Vocabulary',
      value: `${mcCorrect}/${mcTotal} recognised · ${prodHits}/${prodTotal} produced`,
    })
  }

  /* ------------------------------------------------------- situational ---- */
  const sits = responses.filter((r) => r.stage === 'situational')
  if (sits.length) {
    let hits = 0
    let possible = 0
    for (const r of sits) {
      const p = byId.get(r.promptId)
      if (!p?.targets) continue
      possible += 1
      if (p.targets.some((t) => containsWord(r.text, t))) hits += 1
      if (r.text.length > 15) {
        const a = analyzeText(r.text, { modality: 'text', expectedRegister: 'professional' })
        for (const [skill, value] of Object.entries(a.scores)) add(acc, skill as SkillId, value!, 1.2)
      }
    }
    const appropriateness = possible ? (hits / possible) * 100 : 50
    add(acc, 'professionalCommunication', clamp(round(appropriateness * 0.65 + 30)), 2.5)
    add(acc, 'registerAndTone', clamp(round(appropriateness * 0.7 + 25)), 2.5)
    add(acc, 'argumentation', clamp(round(appropriateness * 0.6 + 30)), 2)
    evidence.push({ label: 'Situational register', value: `${hits} of ${possible} handled naturally` })
  }

  /* --------------------------------------------------------- resolution --- */
  const scores = {} as Record<SkillId, number>
  const confidence = {} as Record<SkillId, number>
  for (const id of SKILL_IDS) {
    const a = acc[id]
    if (a && a.weight > 0) {
      scores[id] = clamp(round(a.sum / a.weight))
      confidence[id] = clamp(a.weight / 6, 0, 1)
    } else {
      // No evidence: sit at the middle of the learner's other estimates rather
      // than inventing a number, and say so via confidence.
      scores[id] = 0
      confidence[id] = 0
    }
  }
  const measured = SKILL_IDS.filter((id) => confidence[id] > 0)
  const baseline = measured.length
    ? round(measured.reduce((n, id) => n + scores[id], 0) / measured.length)
    : 55
  for (const id of SKILL_IDS) {
    if (confidence[id] === 0) {
      scores[id] = baseline
      confidence[id] = 0.12
    }
  }
  // Listening is not directly assessed in the diagnostic; it tracks recognition.
  scores.listening = clamp(round(scores.vocabularyRecognition * 0.8 + 12))
  confidence.listening = 0.2

  const ranked = [...SKILL_IDS].sort((a, b) => scores[b] - scores[a])
  const strengths = ranked.filter((id) => confidence[id] > 0.25).slice(0, 3)
  const opportunities = ranked.filter((id) => confidence[id] > 0.25).slice(-3).reverse()

  const gap = scores.vocabularyRecognition - scores.activeVocabulary
  const primaryGap = pickPrimaryGap(scores, gap)

  return {
    scores,
    confidence,
    strengths,
    opportunities,
    primaryGap,
    interpretation: buildInterpretation(scores, gap, primaryGap),
    headlineInsight: buildHeadline(scores, gap),
    evidence,
  }
}

function pickPrimaryGap(
  scores: Record<SkillId, number>,
  passiveActiveGap: number,
): { skillId: SkillId; detail: string } {
  if (passiveActiveGap >= 18) {
    return {
      skillId: 'activeVocabulary',
      detail:
        'You recognise far more English than you produce. The words are already in your head — they are just not reaching your mouth yet. That gap closes faster than almost anything else, because you are not learning new words, you are activating ones you already own.',
    }
  }
  const candidates: SkillId[] = [
    'grammar', 'speakingFluency', 'sentenceVariety', 'clarity',
    'professionalCommunication', 'coherence', 'verbalPrecision',
  ]
  const weakest = candidates.reduce((a, b) => (scores[a] <= scores[b] ? a : b))
  const details: Partial<Record<SkillId, string>> = {
    grammar: 'A small number of grammar patterns are repeating across everything you produce. These are habits rather than knowledge gaps, and habits respond quickly to targeted correction plus a forced retry.',
    speakingFluency: 'You know what you want to say; the delay is in retrieval, not knowledge. Timed speaking under mild pressure is the fastest way to shorten that delay.',
    sentenceVariety: 'Your sentences follow one shape. Adding subordinate and relative clauses will let you carry more meaning per sentence without losing the listener.',
    clarity: 'The ideas are there but the listener has to work to assemble them. Structuring before speaking will do more for you than any vocabulary work.',
    professionalCommunication: 'Your everyday English is stronger than your professional English. The gap is register — the specific phrases that make disagreement, escalation and negotiation land well.',
    coherence: 'You can hold a short answer together, but longer explanations start to drift. Framework practice will fix this faster than grammar work.',
    verbalPrecision: 'You reach for a general word where a specific one exists. This is the difference between being understood and being persuasive.',
  }
  return { skillId: weakest, detail: details[weakest] ?? SKILL_BY_ID[weakest].blurb }
}

function buildHeadline(scores: Record<SkillId, number>, gap: number): string {
  if (gap >= 18) {
    return `You understand considerably more English than you actively use. Your recognition sits at ${toCEFR(scores.vocabularyRecognition)}, your production at ${toCEFR(scores.activeVocabulary)} — and closing that is the single highest-value thing you can do.`
  }
  if (scores.grammar < 55) {
    return `Your ideas come across, but a handful of grammar patterns keep repeating. Fixing those few habits will change how your English is heard more than anything else.`
  }
  if (scores.speakingFluency < scores.writing - 12) {
    return `You write noticeably better English than you speak. The knowledge is there — what you need is retrieval speed under real-time pressure.`
  }
  if (scores.professionalCommunication < scores.conversationalCommunication - 10) {
    return `You are comfortable in everyday English and less so in professional English. That is a register gap, not a language gap, and it is very learnable.`
  }
  return `Your English is solid across the board. The work now is precision — saying exactly what you mean rather than something close to it.`
}

function buildInterpretation(
  scores: Record<SkillId, number>,
  gap: number,
  primary: { skillId: SkillId; detail: string },
): string {
  const parts: string[] = []
  if (gap >= 12) {
    parts.push(
      `There is a ${Math.round(gap)}-point gap between the vocabulary you recognise and the vocabulary you produce. That is the shape of someone who reads and listens far more than they speak.`,
    )
  }
  parts.push(primary.detail)
  const best = ([...SKILL_IDS].sort((a, b) => scores[b] - scores[a]))[0]
  parts.push(
    `Your strongest dimension is ${SKILL_BY_ID[best].label.toLowerCase()} — we will lean on that rather than treating you as a beginner everywhere.`,
  )
  return parts.join(' ')
}

/** Build the initial SkillScore records from a diagnostic result. */
export function toSkillScores(result: DiagnosticResult, at: string): Record<SkillId, SkillScore> {
  const out = {} as Record<SkillId, SkillScore>
  for (const id of SKILL_IDS) {
    const value = result.scores[id]
    out[id] = {
      skillId: id,
      value,
      confidence: result.confidence[id],
      // Difficulty starts in the learner's band, not at 1. Nobody who already
      // works in English should be handed beginner material.
      difficulty: value >= 80 ? 5 : value >= 66 ? 4 : value >= 50 ? 3 : value >= 34 ? 2 : 1,
      updatedAt: at,
      recentOutcomes: [],
    }
  }
  return out
}
