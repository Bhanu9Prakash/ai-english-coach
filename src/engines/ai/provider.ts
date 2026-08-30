/**
 * The AI provider boundary.
 *
 * Every engine calls this interface rather than an implementation, so replacing
 * the local analyzer with a hosted model is a one-line change in `index.ts` and
 * nothing else in the product moves.
 */
import type { AnalysisResult } from '@/engines/analysis'
import type { ConversationTurn, FeedbackItem, Scenario } from '@/types/model'
import type { Variants } from '@/engines/tutor'

export interface AnalysisRequest {
  text: string
  modality: 'speech' | 'text'
  expectedRegister?: 'casual' | 'neutral' | 'professional'
  durationMs?: number
}

export interface RewriteRequest {
  text: string
}

export interface ConverseRequest {
  scenario: Scenario
  turns: ConversationTurn[]
  learnerText: string
}

export interface ConverseResult {
  text: string
  beat: string
  clarificationNeeded: boolean
  shouldClose: boolean
  silentFindings: FeedbackItem[]
}

export interface ExplainRequest {
  finding: FeedbackItem
  sentence: string
}

export interface ExplainResult {
  explanation: string
  examples: string[]
  /** Distinguishing rule from preference is a hard requirement, not a nicety. */
  isRule: boolean
}

export interface AiProvider {
  readonly id: string
  readonly label: string
  analyze(input: AnalysisRequest): Promise<AnalysisResult>
  rewrite(input: RewriteRequest): Promise<Variants>
  converse(input: ConverseRequest): Promise<ConverseResult>
  explain(input: ExplainRequest): Promise<ExplainResult>
}

export class AiError extends Error {
  readonly kind: 'timeout' | 'network' | 'invalid' | 'unknown'
  readonly retryable: boolean

  constructor(
    message: string,
    kind: 'timeout' | 'network' | 'invalid' | 'unknown' = 'unknown',
    retryable = true,
  ) {
    super(message)
    this.name = 'AiError'
    this.kind = kind
    this.retryable = retryable
  }
}

/**
 * Timeout + one retry + a typed failure. Every AI call in the product goes
 * through this, so a failure is always something the UI can render as a retry
 * with the learner's input preserved — never a lost exercise.
 */
export async function withRecovery<T>(
  fn: () => Promise<T>,
  opts: { timeoutMs?: number; retries?: number } = {},
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 12000
  const retries = opts.retries ?? 1
  let lastError: unknown

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await Promise.race([
        fn(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new AiError('That took too long.', 'timeout')), timeoutMs),
        ),
      ])
    } catch (err) {
      lastError = err
      if (err instanceof AiError && !err.retryable) throw err
      if (attempt < retries) await new Promise((r) => setTimeout(r, 350 * (attempt + 1)))
    }
  }
  throw lastError instanceof AiError
    ? lastError
    : new AiError('We could not analyse that just now.', 'unknown')
}
