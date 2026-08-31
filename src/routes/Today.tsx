import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  BookOpen,
  Flame,
  Layers,
  MessagesSquare,
  Mic,
  Play,
  RotateCcw,
  Target,
  Wand2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { ProgressRing } from '@/components/ui/Progress'
import { Page } from '@/components/domain/AppShell'
import { buildDailyPlan, planMinutes } from '@/engines/curriculum'
import { dueItems } from '@/engines/review'
import { greeting, today as todayISO } from '@/lib/date'
import { cn } from '@/components/ui/cn'
import { useStore } from '@/store/useStore'
import type { ActivityKind, SessionLength } from '@/types/model'

const KIND_ICON: Record<ActivityKind, typeof Target> = {
  'grammar-fix': RotateCcw,
  'vocabulary-activation': BookOpen,
  'speaking-challenge': Mic,
  scenario: MessagesSquare,
  'say-it-better': Wand2,
  'sentence-expansion': Target,
  'thought-structure': Target,
  review: Layers,
  writing: Target,
  pronunciation: Mic,
  collocation: BookOpen,
  listening: Mic,
}

const LENGTHS: SessionLength[] = [5, 15, 30, 60]

export default function Today() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const startSession = useStore((s) => s.startSession)
  const activeSession = useStore((s) => s.activeSession)

  const preferred = data.preferences.dailyGoalMinutes
  const [minutes, setMinutes] = useState<SessionLength>(preferred)

  const plan = useMemo(() => buildDailyPlan(data, minutes), [data, minutes])
  const totalMinutes = planMinutes(plan)
  const due = dueItems(data.reviewItems).length
  const goal = data.dailyGoals.find((g) => g.date === todayISO())
  const doneToday = goal?.minutesDone ?? 0
  const resumable = activeSession()

  const start = () => {
    if (resumable) return navigate(`/session/${resumable.id}`)
    const session = startSession(minutes)
    navigate(`/session/${session.id}`)
  }

  const name = data.user?.name ?? ''
  const isFirst = data.sessions.filter((s) => s.completedAt).length === 0

  return (
    <Page>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_18rem] gap-6 lg:gap-10">
        <div className="min-w-0">
          <header className="mb-6">
            <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1.5">
              {greeting()}
              {name ? `, ${name}` : ''}
            </p>
            <h1 className="text-title-1 text-ink text-balance">
              {isFirst
                ? 'Your first session, built from your diagnostic'
                : `${totalMinutes} minutes to improve your English today`}
            </h1>
            <p className="text-body text-ink-2 mt-2 max-w-[62ch] text-pretty">
              {isFirst
                ? 'Everything below comes from what you produced fifteen minutes ago — your sentences, your words, your patterns.'
                : whyToday(data.errors.length, due, data.streak.current)}
            </p>
          </header>

          <div className="flex items-center gap-2 mb-5 flex-wrap">
            <span className="text-caption text-ink-3">Session length</span>
            <div
              role="radiogroup"
              aria-label="Session length"
              className="inline-flex gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)]"
            >
              {LENGTHS.map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={minutes === m}
                  onClick={() => setMinutes(m)}
                  className={cn(
                    'min-h-9 px-3 rounded-[var(--radius-xs)] text-label font-medium tabular transition-colors duration-[var(--dur-2)]',
                    minutes === m ? 'bg-[var(--surface-3)] text-ink border border-[var(--border)] shadow-sm' : 'text-ink-3 hover:text-ink-2',
                  )}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <ol className="list-none p-0 m-0 space-y-2.5">
            {plan.map((a, i) => {
              const Icon = KIND_ICON[a.kind] ?? Target
              return (
                <motion.li
                  key={a.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(i * 0.05, 0.3) }}
                >
                  <Card className="p-4 sm:p-5">
                    <div className="flex items-start gap-3.5">
                      <span className="grid place-items-center size-9 shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-2)] text-ink-2">
                        <Icon size={17} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-title-3 text-ink">{a.title}</h2>
                          <span className="text-caption text-ink-3 tabular shrink-0 mt-1">{a.estimatedMinutes} min</span>
                        </div>
                        <p className="text-body text-ink-2 mt-1 text-pretty">{a.rationale}</p>
                      </div>
                    </div>
                  </Card>
                </motion.li>
              )
            })}
          </ol>

          <div className="sticky bottom-[calc(var(--nav-h)+0.5rem)] lg:bottom-4 mt-6 z-30">
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm p-3 shadow-lg flex items-center gap-3">
              <Button size="lg" full onClick={start} icon={<Play size={17} strokeWidth={2} fill="currentColor" />}>
                {resumable ? 'Resume your session' : `Start · ${totalMinutes} min`}
              </Button>
            </div>
          </div>

          <section className="mt-8">
            <h2 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">Or jump straight in</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <QuickLink
                to="/say-it-better"
                icon={<Wand2 size={17} strokeWidth={1.75} />}
                title="Say It Better"
                body="Paste or speak anything. Get it back four ways, with the differences explained."
              />
              <QuickLink
                to="/coach"
                icon={<MessagesSquare size={17} strokeWidth={1.75} />}
                title="Talk to your coach"
                body="A scenario picked for where you are now, with feedback only at the end."
              />
              {due > 0 && (
                <QuickLink
                  to="/review"
                  icon={<Layers size={17} strokeWidth={1.75} />}
                  title={`${due} ${due === 1 ? 'item' : 'items'} due for review`}
                  body="Words and patterns closest to being forgotten."
                />
              )}
              <QuickLink
                to="/practice"
                icon={<Target size={17} strokeWidth={1.75} />}
                title="Choose your own exercise"
                body="The full library, if you would rather pick than be guided."
              />
            </div>
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <ProgressRing
                value={(doneToday / data.preferences.dailyGoalMinutes) * 100}
                size={56}
                label={`${doneToday} of ${data.preferences.dailyGoalMinutes} minutes today`}
              >
                <span className="text-caption font-semibold text-ink tabular">{doneToday}</span>
              </ProgressRing>
              <div className="min-w-0">
                <p className="text-label font-medium text-ink">Today's goal</p>
                <p className="text-caption text-ink-2 mt-0.5">
                  {doneToday >= data.preferences.dailyGoalMinutes
                    ? 'Met. Anything more is a bonus.'
                    : `${data.preferences.dailyGoalMinutes - doneToday} minutes to go`}
                </p>
              </div>
            </div>
            <hr className="my-4 border-[var(--border)]" />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-label text-ink-2">
                <Flame size={15} strokeWidth={2} className="text-[var(--serious)]" />
                Current streak
              </span>
              <span className="text-label font-semibold text-ink tabular">
                {data.streak.current} {data.streak.current === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-label text-ink-2">Longest</span>
              <span className="text-label text-ink tabular">{data.streak.longest} days</span>
            </div>
          </Card>

          {data.overusedWords && Object.keys(data.overusedWords).length > 0 && (
            <Card className="p-5">
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">
                A word you lean on
              </p>
              {(() => {
                const [word, info] = Object.entries(data.overusedWords).sort((a, b) => b[1].count - a[1].count)[0]
                return (
                  <>
                    <p className="text-body text-ink">
                      You have reached for <strong className="font-semibold">“{word}”</strong>{' '}
                      <span className="tabular">{info.count}</span> times recently.
                    </p>
                    {info.examples[0] && (
                      <p className="text-caption text-ink-3 mt-2 italic learner-text">“{info.examples[0]}”</p>
                    )}
                    <Button variant="ghost" size="sm" className="mt-2 -ml-2" asChildTo="/vocabulary">
                      See sharper options
                    </Button>
                  </>
                )
              })()}
            </Card>
          )}

          {data.errors.filter((e) => e.status === 'eliminated').length > 0 && (
            <Card className="p-5">
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-2.5">Behind you now</p>
              <ul className="space-y-2 list-none p-0">
                {data.errors
                  .filter((e) => e.status === 'eliminated')
                  .slice(0, 2)
                  .map((e) => (
                    <li key={e.id} className="flex items-start justify-between gap-2">
                      <span className="text-label text-ink">{e.label}</span>
                      <Chip tone="good" size="sm">{e.cleanStreak} clean</Chip>
                    </li>
                  ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </Page>
  )
}

function whyToday(errorCount: number, due: number, streak: number): string {
  const bits: string[] = []
  if (due) bits.push(`${due} ${due === 1 ? 'item is' : 'items are'} due for review`)
  if (errorCount) bits.push('a pattern from your own writing is coming back')
  if (streak >= 3) bits.push(`you are ${streak} days in`)
  if (!bits.length) return 'Chosen from your skill profile and what you have practised recently.'
  return `Chosen because ${bits.join(', ')}.`
}

function QuickLink({
  to,
  icon,
  title,
  body,
}: {
  to: string
  icon: React.ReactNode
  title: string
  body: string
}) {
  const navigate = useNavigate()
  return (
    <button
      onClick={() => navigate(to)}
      className="text-left rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors duration-[var(--dur-2)] hover:bg-[var(--surface-2)] group"
    >
      <div className="flex items-start gap-3">
        <span className="grid place-items-center size-9 shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-accent)] text-[var(--primary)]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-label font-medium text-ink flex items-center gap-1.5">
            {title}
            <ArrowRight
              size={14}
              strokeWidth={2}
              className="opacity-0 -translate-x-1 transition-all duration-[var(--dur-2)] group-hover:opacity-100 group-hover:translate-x-0"
            />
          </p>
          <p className="text-caption text-ink-2 mt-1 text-pretty">{body}</p>
        </div>
      </div>
    </button>
  )
}
