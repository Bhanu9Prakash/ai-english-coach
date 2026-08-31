import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { LumiSays } from '@/components/domain/Lumi'
import { cn } from '@/components/ui/cn'
import { useStore } from '@/store/useStore'
import type { GoalId } from '@/types/model'

/**
 * Deliberately short. We never ask "what is your English level?" — people
 * cannot self-assess, and the question sets an anchor we then have to fight.
 */
const GOALS: { id: GoalId; label: string; blurb: string }[] = [
  { id: 'speak-confidently', label: 'Speak confidently', blurb: 'Stop rehearsing sentences in your head first' },
  { id: 'professional', label: 'Communicate better at work', blurb: 'Updates, disagreement, feedback, negotiation' },
  { id: 'vocabulary', label: 'Use a wider vocabulary', blurb: 'Move words from "I understand it" to "I say it"' },
  { id: 'grammar', label: 'Fix recurring mistakes', blurb: 'The same few errors, finally gone' },
  { id: 'natural', label: 'Sound more natural', blurb: 'Less translated, more like a speaker' },
  { id: 'explain-ideas', label: 'Explain ideas clearly', blurb: 'Hold a long explanation without losing people' },
  { id: 'interviews', label: 'Prepare for interviews', blurb: 'Structured answers under real pressure' },
  { id: 'writing', label: 'Write better', blurb: 'Emails, docs, messages that land' },
  { id: 'pronunciation', label: 'Be easier to understand', blurb: 'Intelligibility, not accent removal' },
  { id: 'presentations', label: 'Present better', blurb: 'Structure, pacing, holding a room' },
  { id: 'everyday', label: 'Everyday conversation', blurb: 'Small talk, plans, opinions' },
  { id: 'everything', label: 'All of it', blurb: 'Let the diagnostic decide where to start' },
]

export default function Onboarding() {
  const navigate = useNavigate()
  const setGoals = useStore((s) => s.setGoals)
  const setContext = useStore((s) => s.setContext)
  const name = useStore((s) => s.data.user?.name ?? 'there')

  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState<GoalId[]>([])
  const [context, setContextValue] = useState('')
  const [native, setNative] = useState('')

  const toggle = (id: GoalId) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const finish = () => {
    setGoals(selected.length ? selected : ['everything'])
    setContext(context.trim(), native.trim())
    navigate('/diagnostic')
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <div className="h-1 bg-[var(--surface-2)] shrink-0">
        <motion.div
          className="h-full bg-[var(--primary)]"
          animate={{ width: step === 0 ? '50%' : '100%' }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <main className="flex-1 mx-auto w-full max-w-[46rem] px-4 sm:px-6 py-8 sm:py-14">
        {step === 0 ? (
          <>
            <LumiSays size={52}>
              <h1 className="text-title-2 text-ink">Hello, {name}.</h1>
              <p className="mt-1.5">
                Before anything else — what would better English actually change for you?
                Pick as many as are true.
              </p>
            </LumiSays>

            <ul className="mt-8 grid gap-2.5 sm:grid-cols-2 list-none p-0">
              {GOALS.map((g, i) => {
                const on = selected.includes(g.id)
                return (
                  <motion.li
                    key={g.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(i * 0.025, 0.3) }}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(g.id)}
                      className={cn(
                        'w-full text-left rounded-[var(--radius-md)] border p-4 min-h-[4.5rem]',
                        'transition-colors duration-[var(--dur-2)]',
                        on
                          ? 'bg-[var(--surface-accent)] border-[var(--border-accent)] ring-1 ring-[var(--border-accent)]'
                          : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-2)]',
                      )}
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block text-label font-medium text-ink">{g.label}</span>
                          <span className="block text-caption text-ink-2 mt-0.5">{g.blurb}</span>
                        </span>
                        <span
                          className={cn(
                            'shrink-0 grid place-items-center size-5 rounded-full border transition-colors',
                            on
                              ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                              : 'border-[var(--border-strong)] text-transparent',
                          )}
                          aria-hidden="true"
                        >
                          <Check size={13} strokeWidth={3} />
                        </span>
                      </span>
                    </button>
                  </motion.li>
                )
              })}
            </ul>
          </>
        ) : (
          <>
            <LumiSays size={52}>
              <h1 className="text-title-2 text-ink">Two optional questions.</h1>
              <p className="mt-1.5">
                These let me build scenarios out of your actual life rather than generic ones.
                Skip them if you would rather not say.
              </p>
            </LumiSays>

            <div className="mt-8 space-y-5">
              <Input
                label="What do you do?"
                placeholder="a backend engineer on a payments team"
                value={context}
                onChange={(e) => setContextValue(e.target.value)}
                hint="Used to generate conversation scenarios that sound like your week."
              />
              <Input
                label="What is your first language?"
                placeholder="Telugu, Spanish, Mandarin…"
                value={native}
                onChange={(e) => setNative(e.target.value)}
                hint="Helps me recognise which mistakes are transfer patterns rather than gaps."
              />
            </div>
          </>
        )}
      </main>

      <div className="sticky bottom-0 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm safe-b">
        <div className="mx-auto max-w-[46rem] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <p className="text-caption text-ink-3">
            {step === 0
              ? selected.length
                ? `${selected.length} selected`
                : 'Pick at least one to continue'
              : 'Next: a 15-minute diagnostic'}
          </p>
          <div className="flex items-center gap-2">
            {step === 1 && (
              <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
            )}
            <Button
              disabled={step === 0 && selected.length === 0}
              onClick={() => (step === 0 ? setStep(1) : finish())}
              iconAfter={<ArrowRight size={16} strokeWidth={2} />}
            >
              {step === 0 ? 'Continue' : 'Start the diagnostic'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
