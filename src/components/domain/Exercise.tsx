import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Check, Lightbulb, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Textarea } from '@/components/ui/Field'
import { cn } from '@/components/ui/cn'
import { VoiceInput } from './VoiceInput'
import { FRAMEWORK_BY_ID } from '@/data/frameworks'
import { LEXICON_BY_ID } from '@/data/lexicon'
import { SCENARIO_BY_ID } from '@/data/scenarios'
import { buildExpansionLadder } from '@/engines/tutor'
import { speak, speechSupport } from '@/lib/speech'
import { containsWord, wordCount } from '@/lib/text'
import { clearDraft, loadDraft, saveDraft } from '@/store/persist'
import type { PracticeActivity, ReviewItem } from '@/types/model'

export interface ExerciseResult {
  response: string
  modality: 'speech' | 'text' | 'choice'
  correct?: boolean
  usedHint: boolean
  durationMs: number
  audio?: Blob | null
  /** Which of the required words the learner actually used. */
  usedWords?: string[]
}

/**
 * One exercise surface at a time. Every format shares the same contract:
 * produce something, then hand it back for analysis.
 */
export function Exercise({
  activity,
  reviewItems,
  onSubmit,
}: {
  activity: PracticeActivity
  reviewItems?: ReviewItem[]
  onSubmit: (r: ExerciseResult) => void
}) {
  switch (activity.format) {
    case 'speak':
      return <SpeakExercise activity={activity} onSubmit={onSubmit} />
    case 'contextual-choice':
      return <ContextualChoice activity={activity} onSubmit={onSubmit} />
    case 'expand':
      return <ExpandExercise activity={activity} onSubmit={onSubmit} />
    case 'structure':
      return <StructureExercise activity={activity} onSubmit={onSubmit} />
    case 'shadow':
      return <ShadowExercise activity={activity} onSubmit={onSubmit} />
    case 'recall':
      return <RecallExercise items={reviewItems ?? []} onSubmit={onSubmit} />
    case 'respond':
      return <RespondExercise activity={activity} onSubmit={onSubmit} />
    default:
      return <WriteExercise activity={activity} onSubmit={onSubmit} />
  }
}

/* ------------------------------------------------------------- shared UI -- */

function Prompt({ activity }: { activity: PracticeActivity }) {
  return (
    <div className="mb-5">
      <p className="text-body-lg text-ink text-pretty">{activity.payload.prompt}</p>
      {activity.payload.source && (
        <Card tone="quiet" className="p-4 mt-4">
          <p className="text-caption text-ink-3 mb-1.5">
            {activity.kind === 'grammar-fix' ? 'Something you wrote' : 'The sentence'}
          </p>
          <p className="text-body-lg text-ink learner-text">{activity.payload.source}</p>
        </Card>
      )}
    </div>
  )
}

function RequiredWords({
  words,
  value,
}: {
  words: string[]
  value: string
}) {
  if (!words.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2 mt-3">
      <span className="text-caption text-ink-3">Use:</span>
      {words.map((w) => {
        const used = containsWord(value, w)
        return (
          <Chip key={w} tone={used ? 'good' : 'accent'} size="sm" icon={used ? <Check size={11} strokeWidth={3} /> : undefined}>
            {w}
          </Chip>
        )
      })}
    </div>
  )
}

function HintButton({ hint, onUse }: { hint?: string; onUse: () => void }) {
  const [open, setOpen] = useState(false)
  if (!hint) return null
  return (
    <div className="mt-3">
      {open ? (
        <motion.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="text-body text-ink-2 border-l-2 border-[var(--border-accent)] pl-3 text-pretty"
        >
          {hint}
        </motion.p>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2"
          icon={<Lightbulb size={15} strokeWidth={1.75} />}
          onClick={() => { setOpen(true); onUse() }}
        >
          I need a hint
        </Button>
      )}
    </div>
  )
}

/* -------------------------------------------------------------- formats --- */

function WriteExercise({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const draftKey = `act.${activity.id}`
  const [value, setValue] = useState(() => loadDraft(draftKey))
  const [hinted, setHinted] = useState(false)
  const started = useMemo(() => Date.now(), [])
  const required = activity.payload.requiredWords ?? []

  useEffect(() => { saveDraft(draftKey, value) }, [value, draftKey])

  const words = wordCount(value)
  const ready = words >= 4 && (!required.length || required.every((w) => containsWord(value, w)))

  return (
    <div>
      <Prompt activity={activity} />
      <Textarea
        label="Your answer"
        learner
        rows={activity.kind === 'writing' ? 7 : 4}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        counter={{ words }}
        placeholder="Write it the way you would actually say it."
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) {
            clearDraft(draftKey)
            onSubmit({ response: value.trim(), modality: 'text', usedHint: hinted, durationMs: Date.now() - started, usedWords: required.filter((w) => containsWord(value, w)) })
          }
        }}
      />
      <RequiredWords words={required} value={value} />
      <HintButton hint={activity.payload.hint} onUse={() => setHinted(true)} />
      <Button
        size="lg"
        className="mt-5"
        disabled={!ready}
        onClick={() => {
          clearDraft(draftKey)
          onSubmit({ response: value.trim(), modality: 'text', usedHint: hinted, durationMs: Date.now() - started, usedWords: required.filter((w) => containsWord(value, w)) })
        }}
      >
        Check my answer
      </Button>
      {required.length > 0 && !ready && words >= 4 && (
        <p className="text-caption text-ink-3 mt-2">
          Use all {required.length} words — production is the whole point of this one.
        </p>
      )}
    </div>
  )
}

function SpeakExercise({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const seconds = activity.payload.seconds ?? 60
  const required = activity.payload.requiredWords ?? []
  return (
    <div>
      {required.length > 0 && (
        <Card tone="accent" className="p-3.5 mb-4">
          <p className="text-caption text-[var(--primary-soft-ink)]">
            Try to work {required.map((w) => `“${w}”`).join(' and ')} in naturally. Not forced — if it does not fit, leave it.
          </p>
        </Card>
      )}
      <VoiceInput
        prompt={activity.payload.prompt}
        helper={`Aim for about ${seconds} seconds. Do not script it — hesitation is data, not failure.`}
        seconds={seconds}
        minWords={20}
        submitLabel="That is my answer"
        onSubmit={(r) =>
          onSubmit({
            response: r.text,
            modality: r.modality,
            usedHint: false,
            durationMs: r.durationMs,
            audio: r.audio,
            usedWords: required.filter((w) => containsWord(r.text, w)),
          })
        }
      />
    </div>
  )
}

function RespondExercise({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const scenario = activity.payload.scenarioId ? SCENARIO_BY_ID[activity.payload.scenarioId] : null
  return (
    <div>
      {scenario && (
        <Card tone="quiet" className="p-4 mb-5">
          <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1.5">The situation</p>
          <p className="text-body text-ink text-pretty">{scenario.situation}</p>
          <p className="text-caption text-ink-2 mt-2">{scenario.objective}</p>
        </Card>
      )}
      {scenario && (
        <Card className="p-4 mb-5">
          <p className="text-caption text-ink-3 mb-1.5">{scenario.role} says</p>
          <p className="text-body-lg text-ink">“{scenario.openingLine}”</p>
        </Card>
      )}
      <VoiceInput
        prompt="How do you reply?"
        helper="Two or three sentences, the way you would actually say them."
        minWords={10}
        submitLabel="Send my reply"
        onSubmit={(r) =>
          onSubmit({ response: r.text, modality: r.modality, usedHint: false, durationMs: r.durationMs, audio: r.audio })
        }
      />
    </div>
  )
}

function ContextualChoice({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const words = (activity.payload.vocabularyIds ?? []).map((id) => LEXICON_BY_ID[id]).filter(Boolean)
  const [step, setStep] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [score, setScore] = useState(0)
  const started = useMemo(() => Date.now(), [])

  const word = words[step]
  const options = useMemo(() => {
    if (!word) return []
    const distractors = words
      .filter((w) => w.id !== word.id)
      .concat(Object.values(LEXICON_BY_ID).filter((w) => w.pos === word.pos && w.id !== word.id))
      .slice(0, 3)
    return [word, ...distractors].sort((a, b) => a.word.localeCompare(b.word))
  }, [word, words])

  if (!word) return null

  const sentence = word.examples[0]?.replace(new RegExp(`\\b${word.word}\\b`, 'i'), '___') ?? `The result was a ___ improvement.`

  const next = () => {
    if (step + 1 >= words.length) {
      onSubmit({
        response: words.map((w) => w.word).join(', '),
        modality: 'choice',
        correct: score >= Math.ceil(words.length * 0.6),
        usedHint: false,
        durationMs: Date.now() - started,
      })
    } else {
      setStep((s) => s + 1)
      setChosen(null)
      setRevealed(false)
    }
  }

  return (
    <div>
      <p className="text-caption text-ink-3 mb-3 tabular">Word {step + 1} of {words.length}</p>
      <p className="text-body-lg text-ink mb-4 learner-text">{sentence}</p>
      <ul className="grid gap-2 list-none p-0" role="radiogroup" aria-label="Choose the word that fits">
        {options.map((o) => {
          const isCorrect = o.id === word.id
          const isChosen = chosen === o.id
          return (
            <li key={o.id}>
              <button
                role="radio"
                aria-checked={isChosen}
                disabled={revealed}
                onClick={() => {
                  setChosen(o.id)
                  setRevealed(true)
                  if (isCorrect) setScore((s) => s + 1)
                }}
                className={cn(
                  'w-full text-left rounded-[var(--radius-sm)] border px-4 py-3 min-h-12 text-body-lg transition-colors duration-[var(--dur-2)]',
                  !revealed && 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-2)]',
                  revealed && isCorrect && 'bg-[var(--good-soft)] border-[var(--good)]/40 text-ink',
                  revealed && isChosen && !isCorrect && 'bg-[var(--critical-soft)] border-[var(--critical)]/40 text-ink',
                  revealed && !isChosen && !isCorrect && 'bg-[var(--surface)] border-[var(--border)] text-ink-3',
                )}
              >
                {o.word}
              </button>
            </li>
          )
        })}
      </ul>

      {revealed && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
          <Card tone="quiet" className="p-4">
            <p className="text-label font-medium text-ink">{word.word} — {word.meaning}</p>
            <p className="text-body text-ink-2 mt-1.5 text-pretty">{word.nuance}</p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {word.collocations.slice(0, 4).map((c) => (
                <Chip key={c} size="sm">{c}</Chip>
              ))}
            </div>
          </Card>
          <Button className="mt-4" onClick={next}>
            {step + 1 >= words.length ? 'Finish' : 'Next word'}
          </Button>
        </motion.div>
      )}
    </div>
  )
}

function ExpandExercise({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const seed = activity.payload.source ?? 'The meeting was bad.'
  const ladder = useMemo(() => buildExpansionLadder(seed), [seed])
  const [value, setValue] = useState('')
  const [shown, setShown] = useState(1)
  const started = useMemo(() => Date.now(), [])

  return (
    <div>
      <p className="text-body-lg text-ink mb-4 text-pretty">{activity.payload.prompt}</p>

      <ol className="list-none p-0 m-0 space-y-2.5 mb-5">
        {ladder.slice(0, shown).map((l) => (
          <motion.li
            key={l.level}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
          >
            <Card className="p-4">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center size-6 shrink-0 rounded-full bg-[var(--surface-2)] text-caption font-medium text-ink-2 tabular">
                  {l.level}
                </span>
                <div className="min-w-0">
                  <p className="text-caption text-ink-3">{l.label}</p>
                  <p className="text-body-lg text-ink mt-0.5 learner-text">{l.text}</p>
                  <p className="text-caption text-ink-2 mt-1.5 text-pretty">{l.teaches}</p>
                </div>
              </div>
            </Card>
          </motion.li>
        ))}
      </ol>

      {shown < ladder.length ? (
        <Button variant="secondary" onClick={() => setShown((s) => s + 1)}>
          Show the next level
        </Button>
      ) : (
        <>
          <Textarea
            label="Now build your own, about something from your week"
            learner
            rows={3}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            hint="Take a flat sentence of your own and add the reason, the comparison and the qualifier."
          />
          <Button
            size="lg"
            className="mt-4"
            disabled={wordCount(value) < 10}
            onClick={() =>
              onSubmit({ response: value.trim(), modality: 'text', usedHint: false, durationMs: Date.now() - started })
            }
          >
            Check my sentence
          </Button>
        </>
      )}
    </div>
  )
}

function StructureExercise({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const framework = FRAMEWORK_BY_ID[activity.payload.framework ?? 'cre'] ?? FRAMEWORK_BY_ID.cre
  const [parts, setParts] = useState<string[]>(() => framework.steps.map(() => ''))
  const [showExample, setShowExample] = useState(false)
  const started = useMemo(() => Date.now(), [])

  const ready = parts.every((p) => wordCount(p) >= 3)

  return (
    <div>
      <p className="text-body-lg text-ink text-pretty">{activity.payload.prompt}</p>
      <p className="text-body text-ink-2 mt-2 mb-5 text-pretty">
        Answer in {framework.steps.length} moves. Structure first — the words get easier once
        you know the shape.
      </p>

      <div className="space-y-4">
        {framework.steps.map((s, i) => (
          <div key={s.label}>
            <Textarea
              label={`${i + 1}. ${s.label}`}
              learner
              rows={2}
              value={parts[i]}
              onChange={(e) => setParts((p) => p.map((x, j) => (j === i ? e.target.value : x)))}
              hint={s.hint}
            />
          </div>
        ))}
      </div>

      <div className="mt-4">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setShowExample((v) => !v)}>
          {showExample ? 'Hide the worked example' : 'Show a worked example'}
        </Button>
        {showExample && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
            <Card tone="quiet" className="p-4 mt-2">
              <p className="text-caption text-ink-3 mb-2">{framework.example.prompt}</p>
              <ol className="list-none p-0 m-0 space-y-1.5">
                {framework.example.answer.map((a, i) => (
                  <li key={i} className="text-body text-ink">
                    <span className="text-ink-3 mr-2 text-caption">{framework.steps[i]?.label}</span>
                    {a}
                  </li>
                ))}
              </ol>
            </Card>
          </motion.div>
        )}
      </div>

      <Button
        size="lg"
        className="mt-5"
        disabled={!ready}
        onClick={() =>
          onSubmit({
            response: parts.join(' '),
            modality: 'text',
            usedHint: showExample,
            durationMs: Date.now() - started,
          })
        }
      >
        Check my answer
      </Button>
    </div>
  )
}

function ShadowExercise({
  activity,
  onSubmit,
}: {
  activity: PracticeActivity
  onSubmit: (r: ExerciseResult) => void
}) {
  const examples = activity.payload.requiredWords ?? ['available', 'very', 'while']
  const [index, setIndex] = useState(0)
  const target = examples[index]

  return (
    <div>
      <p className="text-body-lg text-ink text-pretty">{activity.payload.prompt}</p>
      <p className="text-body text-ink-2 mt-2 mb-5 text-pretty">
        The goal is being understood easily — not sounding like anyone else. Listen, then say it
        back at the same pace.
      </p>

      <Card className="p-5 mb-5">
        <div className="flex items-center justify-between gap-4">
          <p className="text-display font-semibold text-ink">{target}</p>
          <Button
            variant="secondary"
            onClick={() => speak(target, 0.85)}
            disabled={!speechSupport.synthesis}
            icon={<Volume2 size={16} strokeWidth={1.75} />}
          >
            Hear it
          </Button>
        </div>
        {!speechSupport.synthesis && (
          <p className="text-caption text-ink-3 mt-3">
            This browser has no speech playback. The written form and the transcript still work.
          </p>
        )}
        <div className="flex gap-1.5 mt-4">
          {examples.map((e, i) => (
            <button
              key={e}
              onClick={() => setIndex(i)}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                i === index ? 'bg-[var(--primary)]' : 'bg-[var(--surface-2)]',
              )}
              aria-label={`Word ${i + 1}: ${e}`}
            />
          ))}
        </div>
      </Card>

      <VoiceInput
        prompt="Say it back"
        minWords={1}
        submitLabel={index + 1 < examples.length ? 'Next word' : 'Finish'}
        onSubmit={(r) => {
          if (index + 1 < examples.length) setIndex((i) => i + 1)
          else onSubmit({ response: r.text, modality: r.modality, usedHint: false, durationMs: r.durationMs, correct: true })
        }}
      />
    </div>
  )
}

function RecallExercise({
  items,
  onSubmit,
}: {
  items: ReviewItem[]
  onSubmit: (r: ExerciseResult) => void
}) {
  const [index, setIndex] = useState(0)
  const [value, setValue] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [responses, setResponses] = useState<string[]>([])
  const started = useMemo(() => Date.now(), [])
  const item = items[index]

  if (!item) {
    return (
      <div>
        <p className="text-body text-ink-2">Nothing is due right now — your queue is clear.</p>
        <Button className="mt-4" onClick={() => onSubmit({ response: '', modality: 'text', usedHint: false, durationMs: 0, correct: true })}>
          Continue
        </Button>
      </div>
    )
  }

  const next = () => {
    const all = [...responses, value]
    if (index + 1 >= items.length) {
      onSubmit({
        response: all.join(' '),
        modality: 'text',
        usedHint: false,
        durationMs: Date.now() - started,
        correct: true,
      })
    } else {
      setResponses(all)
      setIndex((i) => i + 1)
      setValue('')
      setRevealed(false)
    }
  }

  return (
    <div>
      <p className="text-caption text-ink-3 mb-3 tabular">{index + 1} of {items.length}</p>
      <p className="text-body-lg text-ink mb-4 text-pretty">{item.productionPrompt}</p>
      <Textarea
        label="Your sentence"
        learner
        rows={3}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Produce it — do not just recall the meaning."
      />
      {!revealed ? (
        <Button className="mt-4" disabled={wordCount(value) < 4} onClick={() => setRevealed(true)}>
          Check
        </Button>
      ) : (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
          <Card tone="quiet" className="p-4">
            <p className="text-label font-medium text-ink">{item.front}</p>
            <p className="text-body text-ink-2 mt-1">{item.back}</p>
          </Card>
          <Button className="mt-4" onClick={next}>
            {index + 1 >= items.length ? 'Finish review' : 'Next'}
          </Button>
        </motion.div>
      )}
    </div>
  )
}
