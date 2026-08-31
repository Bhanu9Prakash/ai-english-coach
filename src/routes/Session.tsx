import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { ThinkingState } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { Exercise, type ExerciseResult } from '@/components/domain/Exercise'
import { AnnotatedText, FeedbackList, VersionCompare } from '@/components/domain/FeedbackPanel'
import { RetryStep } from '@/components/domain/RetryStep'
import { LumiSays } from '@/components/domain/Lumi'
import { cn } from '@/components/ui/cn'
import { ai, AiError } from '@/engines/ai'
import { applyFindings } from '@/engines/analysis'
import { buildRetryTarget, type RetryTarget } from '@/engines/tutor'
import { SKILL_BY_ID } from '@/data/skills'
import { formatMinutes } from '@/lib/date'
import { useStore } from '@/store/useStore'
import type { AnalysisResult } from '@/engines/analysis'
import type { ExerciseAttempt, PracticeActivity } from '@/types/model'

type Phase = 'exercise' | 'analysing' | 'feedback' | 'retry' | 'done'

export default function Session() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()

  const session = useStore((s) => s.data.sessions.find((x) => x.id === id))
  const reviewItems = useStore((s) => s.data.reviewItems)
  const submitAttempt = useStore((s) => s.submitAttempt)
  const submitRetry = useStore((s) => s.submitRetry)
  const completeSession = useStore((s) => s.completeSession)
  const abandonSession = useStore((s) => s.abandonSession)
  const addSpeakingSample = useStore((s) => s.addSpeakingSample)

  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('exercise')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [attempt, setAttempt] = useState<ExerciseAttempt | null>(null)
  const [retryTarget, setRetryTarget] = useState<RetryTarget | null>(null)
  const [lastResponse, setLastResponse] = useState('')
  const [activeFinding, setActiveFinding] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const [pendingResult, setPendingResult] = useState<ExerciseResult | null>(null)

  const activities = session?.activities ?? []
  const activity: PracticeActivity | undefined = activities[index]

  useEffect(() => {
    if (!session) navigate('/today', { replace: true })
  }, [session, navigate])

  const dueForActivity = useMemo(() => {
    if (!activity?.payload.reviewItemIds) return []
    return reviewItems.filter((r) => activity.payload.reviewItemIds!.includes(r.id))
  }, [activity, reviewItems])

  if (!session || !activity) return null

  const runAnalysis = async (result: ExerciseResult) => {
    setPendingResult(result)
    setLastResponse(result.response)
    setFailure(null)
    setPhase('analysing')
    try {
      const a = await ai.analyze({
        text: result.response,
        modality: result.modality === 'speech' ? 'speech' : 'text',
        expectedRegister: activity.skillIds.includes('professionalCommunication') ? 'professional' : undefined,
        durationMs: result.durationMs,
      })
      setAnalysis(a)

      const saved = submitAttempt(session.id, activity, {
        response: result.response,
        modality: result.modality === 'choice' ? 'choice' : result.modality,
        correct: result.correct ?? a.findings.filter((f) => f.class === 'incorrect').length === 0,
        usedHint: result.usedHint,
        durationMs: result.durationMs,
        findings: a.findings,
        score: Math.round(((a.scores.grammar ?? 60) + (a.scores.clarity ?? 60)) / 2),
      })
      setAttempt(saved)

      if (activity.kind === 'speaking-challenge' && result.modality === 'speech' && result.response) {
        await addSpeakingSample({
          promptId: activity.id,
          prompt: activity.payload.prompt,
          transcript: result.response,
          durationMs: result.durationMs,
          audioKey: null,
          at: new Date().toISOString(),
          isBaseline: false,
          audio: result.audio ?? null,
        })
      }

      // Vocabulary the exercise asked for counts as production evidence.
      for (const wordId of activity.payload.vocabularyIds ?? []) {
        useStore.getState().recordVocabAttempt(wordId, {
          mode: result.modality === 'choice' ? 'recognition' : 'production',
          correct: result.correct ?? true,
          hinted: result.usedHint,
          response: result.response,
          context: `practice:${activity.kind}`,
        })
      }

      const corrected = applyFindings(result.response, a.findings)
      const needsRetry = a.findings.some((f) => f.class === 'incorrect' || f.class === 'unnatural')
      setRetryTarget(needsRetry ? buildRetryTarget(corrected, a.findings) : null)
      setPhase('feedback')
    } catch (err) {
      setFailure(
        err instanceof AiError
          ? `${err.message} Your answer is safe — try again.`
          : 'We could not analyse that. Your answer is safe — try again.',
      )
      setPhase('exercise')
    }
  }

  const advance = () => {
    setAnalysis(null)
    setAttempt(null)
    setRetryTarget(null)
    setActiveFinding(null)
    setPendingResult(null)
    if (index + 1 >= activities.length) {
      completeSession(session.id)
      setPhase('done')
    } else {
      setIndex((i) => i + 1)
      setPhase('exercise')
    }
  }

  const corrected = analysis ? applyFindings(lastResponse, analysis.findings) : ''

  if (phase === 'done') {
    return <SessionComplete sessionId={session.id} />
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <div className="h-1 bg-[var(--surface-2)] shrink-0">
        <motion.div
          className="h-full bg-[var(--primary)]"
          animate={{ width: `${(index / activities.length) * 100}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <header className="safe-t border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-[46rem] px-4 sm:px-6 py-2.5 flex items-center gap-3">
          <button
            onClick={() => setConfirmExit(true)}
            aria-label="Leave session"
            className="grid place-items-center size-11 -ml-2 rounded-[var(--radius-sm)] text-ink-3 hover:text-ink hover:bg-[var(--surface-2)]"
          >
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-caption text-ink-3 tabular">
              {index + 1} of {activities.length} · {activity.estimatedMinutes} min
            </p>
            <h1 className="text-label font-medium text-ink truncate min-w-0">{activity.title}</h1>
          </div>
          <div className="hidden sm:flex gap-1" aria-hidden="true">
            {activities.map((a, i) => (
              <span
                key={a.id}
                className={cn(
                  'size-1.5 rounded-full',
                  i < index ? 'bg-[var(--good)]' : i === index ? 'bg-[var(--primary)]' : 'bg-[var(--surface-2)]',
                )}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[46rem] px-4 sm:px-6 py-6 pb-24">
        <p className="text-caption text-ink-3 mb-6 text-pretty">{activity.rationale}</p>

        {failure && (
          <div role="alert" className="mb-5 rounded-[var(--radius-sm)] border border-[var(--critical)]/30 bg-[var(--critical-soft)] px-4 py-3">
            <p className="text-label text-ink">{failure}</p>
            {pendingResult && (
              <Button size="sm" className="mt-2" onClick={() => runAnalysis(pendingResult)}>
                Try again
              </Button>
            )}
          </div>
        )}

        <AnimatePresence mode="wait">
          {phase === 'exercise' && (
            <motion.div
              key={`ex-${activity.id}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24 }}
            >
              <Exercise activity={activity} reviewItems={dueForActivity} onSubmit={runAnalysis} />
            </motion.div>
          )}

          {phase === 'analysing' && (
            <motion.div key="analysing" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <ThinkingState
                message="Analysing your answer"
                detail="Checking grammar, vocabulary reach, sentence shape and how naturally it reads."
              />
            </motion.div>
          )}

          {(phase === 'feedback' || phase === 'retry') && analysis && (
            <motion.div
              key="feedback"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              <section>
                <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">What you said</p>
                <AnnotatedText
                  text={lastResponse}
                  findings={analysis.findings}
                  activeId={activeFinding}
                  onSelect={setActiveFinding}
                />
                <p className="text-caption text-ink-2 mt-2.5">{analysis.summary}</p>
              </section>

              {corrected !== lastResponse && (
                <section>
                  {/* The learner's sentence is already above, annotated — no need
                      to repeat it struck through. */}
                  <VersionCompare original={lastResponse} corrected={corrected} showOriginal={false} />
                </section>
              )}

              <section>
                <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">
                  {analysis.findings.length ? 'What to change' : 'How it reads'}
                </p>
                <FeedbackList
                  findings={analysis.findings}
                  activeId={activeFinding}
                  onSelect={setActiveFinding}
                />
              </section>

              {analysis.weakWords.length > 0 && (
                <section>
                  <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Sharper options</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.weakWords.slice(0, 2).map((w) => (
                      <Card key={w.word} tone="quiet" className="p-3.5 flex-1 min-w-[16rem]">
                        <p className="text-label text-ink">
                          “{w.word}” <span className="text-ink-3 tabular">×{w.count}</span>
                        </p>
                        <p className="text-caption text-ink-2 mt-1 text-pretty">{w.note}</p>
                        {w.alternatives.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {w.alternatives.slice(0, 4).map((a) => (
                              <Chip key={a} size="sm" tone="accent">{a}</Chip>
                            ))}
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                </section>
              )}

              {retryTarget && attempt ? (
                <RetryStep
                  target={retryTarget}
                  corrected={corrected}
                  modality={attempt.modality === 'speech' ? 'speech' : 'text'}
                  onComplete={(r) => {
                    submitRetry(session.id, attempt.id, r.response, r.passed, r.matchedTargets, r.missedTargets)
                    if (r.passed) toast('Retry logged — that is the version that sticks.', 'success')
                    advance()
                  }}
                />
              ) : (
                <Button size="lg" onClick={advance} iconAfter={<ArrowRight size={16} strokeWidth={2} />}>
                  {index + 1 >= activities.length ? 'Finish session' : 'Next activity'}
                </Button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Sheet
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        title="Leave this session?"
        description="Everything you have already completed is saved to your history."
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" full onClick={() => setConfirmExit(false)}>
              Keep practising
            </Button>
            <Button
              variant="secondary"
              full
              onClick={() => {
                abandonSession(session.id)
                navigate('/today')
              }}
            >
              Leave
            </Button>
          </div>
        }
      >
        <p className="text-body text-ink-2">
          You have finished {index} of {activities.length} activities. Leaving now keeps those and
          drops the rest — no streak penalty, no lost progress.
        </p>
      </Sheet>
    </div>
  )
}

function SessionComplete({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate()
  const session = useStore((s) => s.data.sessions.find((x) => x.id === sessionId))
  const summary = session?.summary
  if (!summary) return null

  const stats = [
    { label: 'Activities', value: summary.activitiesCompleted },
    { label: 'Accuracy', value: `${summary.accuracy}%` },
    { label: 'Retries', value: summary.retries },
    { label: 'Time', value: formatMinutes(summary.minutes) },
  ]

  return (
    <main className="min-h-dvh grid place-items-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-[34rem]"
      >
        <LumiSays size={60} mood="pleased">
          <h1 className="text-title-2 text-ink">Session done.</h1>
          <p className="mt-1.5">{summary.headline}</p>
        </LumiSays>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-7 m-0">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.15 + i * 0.06 }}
              className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3.5 py-3"
            >
              <dt className="text-caption text-ink-3">{s.label}</dt>
              <dd className="text-title-3 font-semibold text-ink m-0 mt-0.5 tabular">{s.value}</dd>
            </motion.div>
          ))}
        </dl>

        {summary.retries > 0 && (
          <Card tone="accent" className="p-4 mt-4">
            <p className="text-body text-ink text-pretty">
              You redid {summary.retries} {summary.retries === 1 ? 'correction' : 'corrections'} from
              memory. That is the part that actually changes how you speak — most people skip it.
            </p>
          </Card>
        )}

        {summary.skillIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {summary.skillIds.slice(0, 6).map((s) => (
              <Chip key={s} size="sm" icon={<Check size={11} strokeWidth={3} />}>
                {SKILL_BY_ID[s]?.label ?? s}
              </Chip>
            ))}
          </div>
        )}

        <div className="flex gap-2 mt-7">
          <Button size="lg" full onClick={() => navigate('/today')}>
            Back to today
          </Button>
          <Button size="lg" variant="secondary" onClick={() => navigate('/progress')}>
            See progress
          </Button>
        </div>
      </motion.div>
    </main>
  )
}
