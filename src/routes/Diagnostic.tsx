import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { Card } from '@/components/ui/Card'
import { ThinkingState } from '@/components/ui/Skeleton'
import { LumiSays } from '@/components/domain/Lumi'
import { VoiceInput } from '@/components/domain/VoiceInput'
import { cn } from '@/components/ui/cn'
import { ASSESSMENT_PROMPTS, STAGE_META, STAGE_ORDER, type AssessmentPrompt } from '@/data/assessment'
import { useStore } from '@/store/useStore'
import { wordCount } from '@/lib/text'
import { clearDraft, loadDraft, saveDraft } from '@/store/persist'

export default function Diagnostic() {
  const navigate = useNavigate()
  const assessment = useStore((s) => s.data.assessment)
  const startAssessment = useStore((s) => s.startAssessment)
  const record = useStore((s) => s.recordAssessmentResponse)
  const complete = useStore((s) => s.completeAssessment)
  const addSample = useStore((s) => s.addSpeakingSample)
  const name = useStore((s) => s.data.user?.name ?? 'there')

  const [index, setIndex] = useState(0)
  const [intro, setIntro] = useState(true)
  const [scoring, setScoring] = useState(false)

  useEffect(() => {
    if (!assessment || assessment.completedAt) startAssessment()
    // Resume where the learner left off if they refreshed mid-diagnostic.
    if (assessment && !assessment.completedAt && assessment.responses.length) {
      setIndex(Math.min(assessment.responses.length, ASSESSMENT_PROMPTS.length - 1))
      setIntro(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const prompt = ASSESSMENT_PROMPTS[index]
  const stageIndex = STAGE_ORDER.indexOf(prompt.stage)
  const progress = (index / ASSESSMENT_PROMPTS.length) * 100

  const next = () => {
    if (index + 1 >= ASSESSMENT_PROMPTS.length) {
      setScoring(true)
      // The scoring pass is real work; the delay lets the learner read what is
      // happening rather than watching a result appear from nowhere.
      setTimeout(() => {
        complete()
        navigate('/diagnostic/results', { replace: true })
      }, 1500)
    } else {
      setIndex((i) => i + 1)
    }
  }

  const submit = async (payload: {
    text: string
    modality: 'speech' | 'text' | 'choice'
    choiceId?: string
    durationMs?: number
    audio?: Blob | null
  }) => {
    record({
      stage: prompt.stage,
      promptId: prompt.id,
      prompt: prompt.prompt,
      text: payload.text,
      modality: payload.modality,
      choiceId: payload.choiceId,
      durationMs: payload.durationMs,
    })
    // The first speaking sample is the baseline for every future comparison.
    if (prompt.stage === 'speaking' && payload.text) {
      await addSample({
        promptId: prompt.id,
        prompt: prompt.prompt,
        transcript: payload.text,
        durationMs: payload.durationMs ?? 60000,
        audioKey: null,
        at: new Date().toISOString(),
        isBaseline: true,
        audio: payload.audio ?? null,
      })
    }
    clearDraft(prompt.id)
    next()
  }

  if (scoring) {
    return (
      <main className="min-h-dvh grid place-items-center px-4">
        <div className="w-full max-w-[34rem] space-y-5">
          <LumiSays size={56} mood="thinking">
            <h1 className="text-title-3 text-ink">Reading everything you gave me.</h1>
          </LumiSays>
          <ThinkingState
            message="Building your communication profile"
            detail="Measuring vocabulary diversity, sentence complexity, error patterns and register across all five parts."
            lines={4}
          />
        </div>
      </main>
    )
  }

  if (intro) {
    return (
      <main className="min-h-dvh grid place-items-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-[38rem]"
        >
          <LumiSays size={64}>
            <h1 className="text-title-2 text-ink">Right, {name} — let me listen to you.</h1>
            <p className="mt-2">
              Five short parts, about fifteen minutes. It is not a test and there is no
              pass mark. Say things the way you normally would, including the messy bits —
              I learn more from those than from a careful answer.
            </p>
          </LumiSays>

          <ul className="mt-8 space-y-2 list-none p-0">
            {STAGE_ORDER.map((s, i) => (
              <li key={s}>
                <Card className="p-4 flex items-start gap-3.5">
                  <span className="grid place-items-center size-7 shrink-0 rounded-full bg-[var(--surface-2)] text-caption font-medium text-ink-2 tabular">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-label font-medium text-ink">{STAGE_META[s].title}</span>
                      <span className="text-caption text-ink-3">~{STAGE_META[s].minutes} min</span>
                    </span>
                    <span className="block text-caption text-ink-2 mt-0.5 text-pretty">{STAGE_META[s].blurb}</span>
                  </span>
                </Card>
              </li>
            ))}
          </ul>

          <Button
            size="lg"
            full
            className="mt-7"
            onClick={() => setIntro(false)}
            iconAfter={<ArrowRight size={16} strokeWidth={2} />}
          >
            Begin
          </Button>
          <p className="text-caption text-ink-3 mt-3 text-center">
            You can type every answer — a microphone is optional throughout.
          </p>
        </motion.div>
      </main>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <div className="h-1 bg-[var(--surface-2)] shrink-0">
        <motion.div
          className="h-full bg-[var(--primary)]"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <header className="mx-auto w-full max-w-[46rem] px-4 sm:px-6 pt-5 pb-2 safe-t">
        <div className="flex items-center gap-2 flex-wrap">
          {STAGE_ORDER.map((s, i) => (
            <span
              key={s}
              className={cn(
                'inline-flex items-center gap-1 text-caption rounded-full px-2 py-0.5',
                i < stageIndex && 'text-[var(--good)]',
                i === stageIndex && 'bg-[var(--surface-accent)] text-[var(--primary-soft-ink)] font-medium',
                i > stageIndex && 'text-ink-3',
              )}
            >
              {i < stageIndex && <Check size={12} strokeWidth={3} />}
              {STAGE_META[s].title}
            </span>
          ))}
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[46rem] px-4 sm:px-6 py-6">
        <h1 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3 font-medium">
          {STAGE_META[prompt.stage].title} · {index + 1} of {ASSESSMENT_PROMPTS.length}
        </h1>
        <StageBody key={prompt.id} prompt={prompt} onSubmit={submit} />
      </main>
    </div>
  )
}

function StageBody({
  prompt,
  onSubmit,
}: {
  prompt: AssessmentPrompt
  onSubmit: (p: { text: string; modality: 'speech' | 'text' | 'choice'; choiceId?: string; durationMs?: number; audio?: Blob | null }) => void
}) {
  // Speaking and situational are both spoken in real life, so both offer voice
  // with an equal-standing typed path.
  if (prompt.stage === 'speaking' || prompt.stage === 'situational') {
    return (
      <VoiceInput
        prompt={prompt.prompt}
        helper={prompt.helper}
        seconds={prompt.maxSeconds}
        minWords={prompt.stage === 'speaking' ? 25 : 8}
        submitLabel="That is my answer"
        onSubmit={(r) => onSubmit({ text: r.text, modality: r.modality, durationMs: r.durationMs, audio: r.audio })}
      />
    )
  }

  if (prompt.options) return <ChoiceStage prompt={prompt} onSubmit={onSubmit} />

  return <WrittenStage prompt={prompt} onSubmit={onSubmit} />
}

function WrittenStage({
  prompt,
  onSubmit,
}: {
  prompt: AssessmentPrompt
  onSubmit: (p: { text: string; modality: 'text' }) => void
}) {
  const [value, setValue] = useState(() => loadDraft(prompt.id))
  const label =
    prompt.stage === 'writing' ? 'Your reply'
    : prompt.stage === 'reconstruction' ? 'Your version'
    : 'Your sentence'
  const words = wordCount(value)
  const min = prompt.minWords ?? 6
  const ready = words >= min

  useEffect(() => { saveDraft(prompt.id, value) }, [value, prompt.id])

  return (
    <div className="space-y-5">
      <p className="text-body-lg text-ink text-pretty">{prompt.prompt}</p>
      {prompt.helper && <p className="text-body text-ink-2 text-pretty">{prompt.helper}</p>}

      {prompt.source && (
        <Card tone="quiet" className="p-4">
          <p className="text-caption text-ink-3 mb-1.5">The sentence</p>
          <p className="text-body-lg text-ink learner-text">{prompt.source}</p>
        </Card>
      )}

      <Textarea
        label={label}
        learner
        rows={prompt.stage === 'writing' ? 7 : 4}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        counter={{ words, target: prompt.minWords }}
        placeholder={prompt.stage === 'writing' ? 'Write it as you would actually send it.' : 'Rewrite it here.'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) onSubmit({ text: value.trim(), modality: 'text' })
        }}
      />

      <Button size="lg" disabled={!ready} onClick={() => onSubmit({ text: value.trim(), modality: 'text' })}>
        Continue
      </Button>
    </div>
  )
}

function ChoiceStage({
  prompt,
  onSubmit,
}: {
  prompt: AssessmentPrompt
  onSubmit: (p: { text: string; modality: 'choice'; choiceId: string }) => void
}) {
  const [chosen, setChosen] = useState<string | null>(null)
  const options = useMemo(() => prompt.options ?? [], [prompt])

  return (
    <div className="space-y-5">
      <p className="text-body-lg text-ink text-pretty">{prompt.prompt}</p>
      {prompt.source && (
        <Card tone="quiet" className="p-4">
          <p className="text-body-lg text-ink learner-text">{prompt.source}</p>
        </Card>
      )}
      <ul className="grid gap-2 list-none p-0" role="radiogroup" aria-label={prompt.prompt}>
        {options.map((o) => (
          <li key={o.id}>
            <button
              role="radio"
              aria-checked={chosen === o.id}
              onClick={() => setChosen(o.id)}
              className={cn(
                'w-full text-left rounded-[var(--radius-sm)] border px-4 py-3.5 min-h-12',
                'transition-colors duration-[var(--dur-2)] text-body-lg',
                chosen === o.id
                  ? 'bg-[var(--surface-accent)] border-[var(--border-accent)] ring-1 ring-[var(--border-accent)] text-ink'
                  : 'bg-[var(--surface)] border-[var(--border)] text-ink hover:bg-[var(--surface-2)]',
              )}
            >
              {o.text}
            </button>
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        disabled={!chosen}
        onClick={() => {
          const o = options.find((x) => x.id === chosen)!
          onSubmit({ text: o.text, modality: 'choice', choiceId: o.id })
        }}
      >
        Continue
      </Button>
      <p className="text-caption text-ink-3">
        No feedback yet — I want your instinct, not a corrected answer.
      </p>
    </div>
  )
}
