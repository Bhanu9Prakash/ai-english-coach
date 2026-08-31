import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Bookmark, ChevronLeft, CircleCheck, RotateCcw, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { useToast } from '@/components/ui/Toast'
import { RetryStep } from '@/components/domain/RetryStep'
import { LumiSays } from '@/components/domain/Lumi'
import { buildConversationFeedback } from '@/engines/conversation'
import { buildRetryTarget } from '@/engines/tutor'
import { SCENARIO_BY_ID } from '@/data/scenarios'
import { useStore } from '@/store/useStore'

export default function ConversationFeedback() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const convo = useStore((s) => s.data.conversations.find((c) => c.id === id))
  const customScenarios = useStore((s) => s.data.customScenarios)
  const vocabulary = useStore((s) => s.data.vocabulary)
  const savePhrase = useStore((s) => s.savePhrase)
  const [retrying, setRetrying] = useState(false)

  const scenario = convo
    ? SCENARIO_BY_ID[convo.scenarioId] ?? customScenarios.find((s) => s.id === convo.scenarioId)
    : undefined

  const feedback = useMemo(() => {
    if (!convo || !scenario) return null
    return convo.feedback ?? buildConversationFeedback(convo, scenario, vocabulary)
  }, [convo, scenario, vocabulary])

  if (!convo || !scenario || !feedback) {
    return (
      <div className="mx-auto max-w-[46rem] px-4 py-10">
        <EmptyState
          title="That conversation is not here"
          body="It may have been from a different account in this browser. Start a new one from Coach."
          action={<Button asChildTo="/coach">Back to Coach</Button>}
        />
      </div>
    )
  }

  const learnerTurns = convo.turns.filter((t) => t.role === 'learner')
  const retryTurn = feedback.retrySegment
    ? convo.turns.find((t) => t.id === feedback.retrySegment!.turnId)
    : null

  return (
    <div className="min-h-dvh">
      <header className="safe-t border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-[46rem] px-4 sm:px-6 py-2.5 flex items-center gap-3">
          <button
            onClick={() => navigate('/coach')}
            aria-label="Back to Coach"
            className="grid place-items-center size-11 -ml-2 rounded-[var(--radius-sm)] text-ink-3 hover:text-ink hover:bg-[var(--surface-2)]"
          >
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <div className="min-w-0">
            <h1 className="text-label font-medium text-ink truncate min-w-0">{convo.scenarioTitle}</h1>
            <p className="text-caption text-ink-3 tabular">
              {convo.minutes} min · {feedback.metrics.turns} turns · {feedback.metrics.wordsPerTurn} words per turn
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[46rem] px-4 sm:px-6 py-7 space-y-8">
        <LumiSays size={52}>
          <p className="text-title-2 text-ink">Here is what I noticed.</p>
          <p className="mt-1.5 text-pretty">
            I tracked everything quietly while we talked. Three things worth changing, and one
            moment worth doing again — not a list of every small slip.
          </p>
        </LumiSays>

        <section>
          <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">What you did well</h2>
          <ul className="space-y-2 list-none p-0 m-0">
            {feedback.didWell.map((d, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.28, delay: i * 0.06 }}
                className="flex items-start gap-2.5"
              >
                <CircleCheck size={16} className="text-[var(--good)] mt-0.5 shrink-0" strokeWidth={2} />
                <p className="text-body text-ink text-pretty">{d}</p>
              </motion.li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">
            {feedback.improvements.length === 1
              ? 'The one thing worth changing'
              : `${feedback.improvements.length === 2 ? 'Two' : 'Three'} high-impact improvements`}
          </h2>
          <ol className="space-y-2.5 list-none p-0 m-0">
            {feedback.improvements.map((imp, i) => (
              <li key={i}>
                <Card className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid place-items-center size-6 shrink-0 rounded-full bg-[var(--surface-2)] text-caption font-medium text-ink-2 tabular">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-label font-medium text-ink">{imp.title}</p>
                      <p className="text-body text-ink-2 mt-1 text-pretty">{imp.detail}</p>
                      {imp.example && (
                        <p className="text-caption text-ink-3 mt-2 learner-text">{imp.example}</p>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        {feedback.upgrades.length > 0 && (
          <section>
            <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">
              Sentences worth upgrading
            </h2>
            <ul className="space-y-3 list-none p-0 m-0">
              {feedback.upgrades.map((u, i) => (
                <li key={i}>
                  <Card className="p-4">
                    <p className="text-body text-ink-3 learner-text line-through decoration-1">{u.original}</p>
                    <p className="text-body-lg text-ink learner-text font-medium mt-2">{u.better}</p>
                    <p className="text-caption text-ink-2 mt-2 text-pretty">{u.why}</p>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        )}

        {feedback.vocabularySuggestions.length > 0 && (
          <section>
            <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">
              Vocabulary you could have used
            </h2>
            <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
              {feedback.vocabularySuggestions.map((v) => (
                <li key={v}>
                  <button
                    onClick={() => {
                      savePhrase(v, `Suggested after "${convo.scenarioTitle}"`, 'Coach conversation')
                      toast(`“${v}” saved — it will come back in review.`, 'success')
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 min-h-10 text-label text-ink hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <Bookmark size={13} strokeWidth={2} />
                    {v}
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-caption text-ink-3 mt-2.5">
              Saving one puts it in your spaced-repetition queue, and it will show up in a future
              conversation prompt.
            </p>
          </section>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          {feedback.grammarPattern && (
            <Card className="p-4">
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2">Pattern to practise</p>
              <p className="text-label font-medium text-ink">{feedback.grammarPattern.label}</p>
              <p className="text-body text-ink-2 mt-1 text-pretty">{feedback.grammarPattern.detail}</p>
            </Card>
          )}
          {feedback.pronunciationNote && (
            <Card className="p-4">
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2 flex items-center gap-1.5">
                <Volume2 size={12} strokeWidth={2} />
                Delivery
              </p>
              <p className="text-body text-ink-2 text-pretty">{feedback.pronunciationNote}</p>
            </Card>
          )}
        </div>

        {retryTurn && feedback.retrySegment && (
          <section>
            <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">Try that part again</h2>
            {!retrying ? (
              <Card tone="accent" className="p-5">
                <p className="text-body text-ink-2 text-pretty">{feedback.retrySegment.prompt}</p>
                <p className="text-body-lg text-ink learner-text mt-3">“{feedback.retrySegment.original}”</p>
                <Button
                  className="mt-4"
                  onClick={() => setRetrying(true)}
                  icon={<RotateCcw size={15} strokeWidth={1.75} />}
                >
                  Redo this moment
                </Button>
              </Card>
            ) : (
              <RetryStep
                target={buildRetryTarget(
                  feedback.retrySegment.original,
                  convo.silentFindings.filter((f) => feedback.retrySegment!.original.includes(f.span)),
                )}
                corrected={feedback.upgrades[0]?.better ?? feedback.retrySegment.original}
                modality={convo.mode === 'voice' ? 'speech' : 'text'}
                onComplete={() => {
                  toast('Logged — that is the version I will look for next time.', 'success')
                  setRetrying(false)
                }}
              />
            )}
          </section>
        )}

        <section>
          <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">By the numbers</h2>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 m-0">
            <Metric label="Your turns" value={feedback.metrics.turns} />
            <Metric label="Words per turn" value={feedback.metrics.wordsPerTurn} />
            <Metric label="Vocabulary diversity" value={feedback.metrics.vocabularyDiversity} />
            <Metric
              label="Filler rate"
              value={`${(feedback.metrics.fillerRate * 100).toFixed(1)}%`}
            />
          </dl>
        </section>

        <details className="group">
          <summary className="cursor-pointer text-label text-ink-2 hover:text-ink min-h-11 flex items-center">
            Read the full transcript ({learnerTurns.length} of your turns)
          </summary>
          <ul className="mt-3 space-y-2 list-none p-0 m-0">
            {convo.turns.map((t) => (
              <li key={t.id} className="flex gap-3">
                <Chip size="sm" tone={t.role === 'learner' ? 'accent' : 'neutral'}>
                  {t.role === 'learner' ? 'You' : 'Coach'}
                </Chip>
                <p className="text-body text-ink-2 flex-1 learner-text">{t.text}</p>
              </li>
            ))}
          </ul>
        </details>

        <div className="flex flex-wrap gap-2 pb-8">
          <Button size="lg" onClick={() => navigate('/coach')}>Another conversation</Button>
          <Button size="lg" variant="secondary" onClick={() => navigate('/today')}>Back to today</Button>
        </div>
      </main>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3.5 py-3">
      <dt className="text-caption text-ink-3">{label}</dt>
      <dd className="text-title-3 font-semibold text-ink m-0 mt-0.5 tabular">{value}</dd>
    </div>
  )
}
