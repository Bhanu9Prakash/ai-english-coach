import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { CircleCheck, Layers, Lightbulb, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Textarea } from '@/components/ui/Field'
import { Page } from '@/components/domain/AppShell'
import { LumiSays } from '@/components/domain/Lumi'
import { dueItems, memoryStrength, overdueDays, type Grade } from '@/engines/review'
import { analyzeText } from '@/engines/analysis'
import { containsWord, wordCount } from '@/lib/text'
import { formatRelative } from '@/lib/date'
import { cn } from '@/components/ui/cn'
import { useStore } from '@/store/useStore'
import type { ReviewItem } from '@/types/model'

/**
 * The review queue asks for production, not recognition. "Use 'nevertheless'
 * naturally" beats "what does 'nevertheless' mean?" every time — one rehearses
 * retrieval into speech, the other rehearses a lookup.
 */
export default function Review() {
  const items = useStore((s) => s.data.reviewItems)
  const grade = useStore((s) => s.gradeReviewItem)
  const ingest = useStore((s) => s.ingestLanguage)

  const due = useMemo(() => dueItems(items), [items])
  const [index, setIndex] = useState(0)
  const [value, setValue] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [completed, setCompleted] = useState(0)
  const [hinted, setHinted] = useState(false)
  const [finished, setFinished] = useState(false)

  const item: ReviewItem | undefined = due[index]

  const check = () => {
    setRevealed(true)
    if (value.trim()) ingest(value.trim(), 'practice')
  }

  const answer = (g: Grade) => {
    if (!item) return
    grade(item.id, g, true)
    setCompleted((c) => c + 1)
    if (index + 1 >= due.length) {
      setFinished(true)
    } else {
      setIndex((i) => i + 1)
      setValue('')
      setRevealed(false)
      setHinted(false)
    }
  }

  // Grade the learner's own production before they self-assess, so the
  // self-rating is informed rather than a guess.
  const autoCheck = useMemo(() => {
    if (!revealed || !item || !value.trim()) return null
    const target = item.front.split(/\s+/)[0]
    const used = containsWord(value, target)
    const analysis = analyzeText(value, { modality: 'text' })
    const errors = analysis.findings.filter((f) => f.class === 'incorrect')
    return { used, errors, target }
  }, [revealed, item, value])

  if (finished || (!item && completed > 0)) {
    return (
      <Page>
        <div className="max-w-[34rem] mx-auto py-8">
          <LumiSays size={56} mood="pleased">
            <h1 className="text-title-2 text-ink">Queue clear.</h1>
            <p className="mt-1.5">
              You produced {completed} {completed === 1 ? 'item' : 'items'} from memory. Each one
              just moved further out — items you get right come back less often, and items you
              struggle with come back sooner.
            </p>
          </LumiSays>
          <div className="flex gap-2 mt-7">
            <Button asChildTo="/today" size="lg">Back to today</Button>
            <Button asChildTo="/vocabulary" size="lg" variant="secondary">See your vocabulary</Button>
          </div>
        </div>
      </Page>
    )
  }

  if (!item) {
    const next = [...items].sort((a, b) => a.schedule.dueAt.localeCompare(b.schedule.dueAt))[0]
    return (
      <Page title="Review" description="Spaced repetition, weighted toward production.">
        <EmptyState
          icon={<Layers size={18} strokeWidth={1.75} />}
          title="Nothing is due right now"
          body={
            next
              ? `Your queue holds ${items.length} ${items.length === 1 ? 'item' : 'items'}. The next one comes back ${formatRelative(next.schedule.dueAt).replace('ago', 'from now')} — coming back early would waste the spacing effect.`
              : 'Words you save and mistakes you repeat are added here automatically, then scheduled so they come back just before you would forget them.'
          }
          action={<Button asChildTo="/today">See today's practice</Button>}
        />
      </Page>
    )
  }

  const strength = memoryStrength(item)
  const overdue = overdueDays(item)

  return (
    <Page>
      <div className="max-w-[42rem] mx-auto">
        <header className="flex items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-title-1 text-ink">Review</h1>
            <p className="text-caption text-ink-3 tabular mt-1">
              {index + 1} of {due.length} due
              {overdue > 0 && ` · ${overdue} ${overdue === 1 ? 'day' : 'days'} overdue`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-caption text-ink-3">Memory strength</p>
            <p className="text-title-3 font-semibold text-ink tabular">{Math.round(strength * 100)}%</p>
          </div>
        </header>

        <div className="h-1 rounded-full bg-[var(--surface-2)] mb-6 overflow-hidden">
          <motion.div
            className="h-full bg-[var(--primary)]"
            animate={{ width: `${(index / due.length) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Chip size="sm" tone="accent">{item.type}</Chip>
            <span className="text-caption text-ink-3">Production, not recall</span>
          </div>

          <p className="text-body-lg text-ink text-pretty">{item.productionPrompt}</p>

          <Textarea
            className="mt-4"
            label="Your sentence"
            learner
            rows={3}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={revealed}
            placeholder="Write it about your own work or life — context is what makes it stick."
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && wordCount(value) >= 4) check()
            }}
          />

          {!revealed ? (
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <Button onClick={check} disabled={wordCount(value) < 4}>Check</Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Lightbulb size={15} strokeWidth={1.75} />}
                onClick={() => setHinted(true)}
              >
                Remind me
              </Button>
              {hinted && <p className="text-caption text-ink-2 basis-full">{item.back}</p>}
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-4">
              <div className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-4">
                <p className="text-caption text-ink-3 mb-1">The item</p>
                <p className="text-body-lg text-ink">{item.front}</p>
                <p className="text-body text-ink-2 mt-1.5">{item.back}</p>
              </div>

              {autoCheck && (
                <div
                  className={cn(
                    'flex items-start gap-2.5 rounded-[var(--radius-sm)] border px-4 py-3',
                    autoCheck.used && autoCheck.errors.length === 0
                      ? 'border-[var(--good)]/25 bg-[var(--good-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)]',
                  )}
                >
                  {autoCheck.used && autoCheck.errors.length === 0 ? (
                    <CircleCheck size={16} className="text-[var(--good)] mt-0.5 shrink-0" strokeWidth={2} />
                  ) : (
                    <Sparkles size={16} className="text-ink-3 mt-0.5 shrink-0" strokeWidth={2} />
                  )}
                  <p className="text-label text-ink">
                    {autoCheck.used && autoCheck.errors.length === 0
                      ? `You produced it, in your own sentence, with no grammar errors. That is the strongest kind of evidence there is.`
                      : autoCheck.used
                        ? `You produced it. One thing to tidy: ${autoCheck.errors[0].why}`
                        : `Your sentence does not contain “${autoCheck.target}” — that is worth a lower rating, so it comes back sooner.`}
                  </p>
                </div>
              )}

              <div>
                <p className="text-label font-medium text-ink mb-2">How did that feel?</p>
                <p className="text-caption text-ink-3 mb-3">
                  Be honest — this sets when it comes back, and guessing high just means forgetting it later.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { g: 1 as Grade, label: 'No idea', tone: 'critical' as const },
                    { g: 3 as Grade, label: 'Hard', tone: 'serious' as const },
                    { g: 4 as Grade, label: 'Good', tone: 'neutral' as const },
                    { g: 5 as Grade, label: 'Easy', tone: 'good' as const },
                  ].map((b) => (
                    <button
                      key={b.g}
                      onClick={() => answer(b.g)}
                      className={cn(
                        'rounded-[var(--radius-sm)] border px-3 py-2.5 min-h-11 text-label font-medium transition-colors',
                        'bg-[var(--surface)] border-[var(--border)] text-ink hover:bg-[var(--surface-2)]',
                        b.tone === 'good' && 'hover:border-[var(--good)]/40',
                        b.tone === 'critical' && 'hover:border-[var(--critical)]/40',
                      )}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </Card>

        <p className="text-caption text-ink-3 mt-4 text-pretty">
          Production items are kept longer than recognition items — they are harder to earn, so
          they stay in memory longer.
        </p>
      </div>
    </Page>
  )
}
