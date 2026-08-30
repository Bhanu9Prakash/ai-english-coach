/**
 * LocalProvider — the default.
 *
 * This is not a stub that returns canned text. It runs the real rule pack,
 * the real metrics, and the real scoring, which is why the whole product loop
 * is demonstrable with no network and no API key. Swapping in a hosted model
 * later adds nuance; it does not add capability the UI is currently faking.
 */
import { analyzeText } from '@/engines/analysis'
import { buildVariants } from '@/engines/tutor'
import { coachReply, trackTurn } from '@/engines/conversation'
import { GRAMMAR_RULES } from '@/data/grammarRules'
import type {
  AiProvider,
  AnalysisRequest,
  ConverseRequest,
  ConverseResult,
  ExplainRequest,
  ExplainResult,
  RewriteRequest,
} from './provider'

/** A small deliberate delay: instant "AI" results read as fake, and the loading
 *  states are part of the design. Kept short enough not to be an obstacle. */
const think = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const localProvider: AiProvider = {
  id: 'local',
  label: 'On-device analysis',

  async analyze(input: AnalysisRequest) {
    await think(320 + Math.min(input.text.length, 600))
    return analyzeText(input.text, {
      modality: input.modality,
      expectedRegister: input.expectedRegister,
      durationMs: input.durationMs,
    })
  },

  async rewrite(input: RewriteRequest) {
    await think(480)
    return buildVariants(input.text)
  },

  async converse(input: ConverseRequest): Promise<ConverseResult> {
    await think(420)
    const reply = coachReply(input.scenario, input.turns, input.learnerText)
    return { ...reply, silentFindings: trackTurn(input.learnerText, input.scenario) }
  },

  async explain(input: ExplainRequest): Promise<ExplainResult> {
    await think(260)
    const rule = GRAMMAR_RULES.find((r) => r.why === input.finding.why)
    return {
      explanation: input.finding.why,
      examples: rule ? exampleFor(rule.id) : [],
      isRule: input.finding.class === 'incorrect',
    }
  },
}

/** Worked examples for the rules a learner most often asks "why?" about. */
const EXAMPLES: Record<string, string[]> = {
  'aux-did-past': ['I didn\'t go. (not "didn\'t went")', 'Did you see it? (not "did you saw")'],
  'aux-did-irregular': ['She didn\'t take it.', 'We didn\'t know.'],
  'count-uncountable-plural': ['I have some work to do.', 'She gave me two pieces of advice.'],
  'art-missing-profession': ['I am a developer.', 'She became an architect.'],
  'prep-since-duration': ['I have worked here for three years.', 'I have worked here since 2021.'],
  'prep-discuss-about': ['We discussed the timeline.', 'Let us discuss it tomorrow.'],
  'verb-am-agree': ['I agree with you.', 'He agrees, but with reservations.'],
  'ing-enjoy-to': ['I enjoy working with them.', 'She suggested moving the meeting.'],
  'ing-looking-forward': ['I am looking forward to hearing from you.'],
  'agr-he-dont': ['He doesn\'t know yet.', 'It doesn\'t matter.'],
  'verb-say-me': ['She told me the news.', 'She said the news to me.'],
  'comp-double': ['This is better.', 'This is more effective.'],
}

function exampleFor(ruleId: string): string[] {
  return EXAMPLES[ruleId] ?? []
}
