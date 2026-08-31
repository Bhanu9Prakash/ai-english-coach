import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleCheck, Info, Sparkles, TriangleAlert } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import type { FeedbackClass, FeedbackItem } from '@/types/model'

/**
 * Four classes, four treatments. A style preference must never wear the same
 * weight as a grammar error — this is the single most important rule in the
 * feedback system (DESIGN.md §4, PRODUCT.md §11).
 */
export const CLASS_META: Record<
  FeedbackClass,
  { label: string; verb: string; tone: 'critical' | 'warn' | 'serious' | 'neutral'; icon: typeof Info }
> = {
  incorrect: { label: 'Incorrect', verb: 'This is a grammar error', tone: 'critical', icon: TriangleAlert },
  unnatural: { label: 'Unnatural', verb: 'A speaker would more likely say', tone: 'warn', icon: Info },
  imprecise: { label: 'Less precise', verb: 'There is a sharper word here', tone: 'serious', icon: Sparkles },
  optional: { label: 'Optional', verb: 'Purely a preference', tone: 'neutral', icon: Info },
}

/**
 * Highlights the learner's own sentence with per-class underlines. The sentence
 * stays the largest thing on screen — it is the content, not the chrome.
 */
export function AnnotatedText({
  text,
  findings,
  activeId,
  onSelect,
}: {
  text: string
  findings: FeedbackItem[]
  activeId?: string | null
  onSelect?: (id: string | null) => void
}) {
  const marks = [...findings]
    .filter((f) => f.end > f.start && f.end <= text.length)
    .sort((a, b) => a.start - b.start)

  const parts: React.ReactNode[] = []
  let cursor = 0
  for (const f of marks) {
    if (f.start < cursor) continue
    if (f.start > cursor) parts.push(<span key={`t${cursor}`}>{text.slice(cursor, f.start)}</span>)
    const meta = CLASS_META[f.class]
    const active = activeId === f.id
    parts.push(
      <button
        key={f.id}
        type="button"
        onClick={() => onSelect?.(active ? null : f.id)}
        aria-label={`${meta.label}: ${f.span}`}
        className={cn(
          'rounded-[3px] px-0.5 -mx-0.5 transition-colors duration-[var(--dur-2)]',
          f.class === 'incorrect' && 'decoration-[var(--critical)] underline decoration-solid decoration-2 underline-offset-4',
          f.class === 'unnatural' && 'decoration-[var(--warn)] underline decoration-wavy decoration-2 underline-offset-4',
          f.class === 'imprecise' && 'decoration-[var(--serious)] underline decoration-dotted decoration-2 underline-offset-4',
          f.class === 'optional' && 'decoration-[var(--ink-3)]/50 underline decoration-dotted underline-offset-4',
          active && 'bg-[var(--surface-accent)]',
        )}
      >
        {text.slice(f.start, f.end)}
      </button>,
    )
    cursor = f.end
  }
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>)

  return <p className="text-body-lg text-ink learner-text">{parts}</p>
}

export function FeedbackList({
  findings,
  limit = 3,
  onSelect,
  activeId,
}: {
  findings: FeedbackItem[]
  limit?: number
  onSelect?: (id: string | null) => void
  activeId?: string | null
}) {
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? findings : findings.slice(0, limit)
  const hidden = findings.length - shown.length

  if (!findings.length) {
    return (
      <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--good)]/25 bg-[var(--good-soft)] px-4 py-3.5">
        <CircleCheck size={17} className="text-[var(--good)] mt-0.5 shrink-0" strokeWidth={2} />
        <div>
          <p className="text-label font-medium text-ink">Nothing to correct here.</p>
          <p className="text-caption text-ink-2 mt-0.5">
            That is accurate and natural English. The next task will push harder.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div>
      <ul className="space-y-2.5 list-none p-0 m-0">
        <AnimatePresence initial={false}>
          {shown.map((f, i) => {
            const meta = CLASS_META[f.class]
            const Icon = meta.icon
            return (
              <motion.li
                key={f.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(i * 0.05, 0.2) }}
              >
                <button
                  type="button"
                  onClick={() => onSelect?.(activeId === f.id ? null : f.id)}
                  className={cn(
                    'w-full text-left rounded-[var(--radius-sm)] border p-3.5 transition-colors duration-[var(--dur-2)]',
                    activeId === f.id
                      ? 'bg-[var(--surface-accent)] border-[var(--border-accent)]'
                      : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-2)]',
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon
                      size={16}
                      strokeWidth={2}
                      className={cn(
                        'mt-0.5 shrink-0',
                        meta.tone === 'critical' && 'text-[var(--critical)]',
                        meta.tone === 'warn' && 'text-[var(--warn)]',
                        meta.tone === 'serious' && 'text-[var(--serious)]',
                        meta.tone === 'neutral' && 'text-ink-3',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Chip tone={meta.tone} size="sm">{meta.label}</Chip>
                        {f.suggestion && (
                          <span className="text-label text-ink">
                            <span className="line-through text-ink-3 decoration-[var(--ink-3)]">{f.span}</span>
                            <span className="mx-1.5 text-ink-3" aria-label="becomes">→</span>
                            <strong className="font-semibold">{f.suggestion}</strong>
                          </span>
                        )}
                        {!f.suggestion && <span className="text-label text-ink">“{f.span}”</span>}
                      </div>
                      <p className="text-body text-ink-2 mt-1.5 text-pretty">{f.why}</p>
                    </div>
                  </div>
                </button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>

      {hidden > 0 && (
        <button
          onClick={() => setShowAll(true)}
          className="mt-3 text-caption text-ink-3 hover:text-ink-2 min-h-9 -ml-1 px-1 rounded-[var(--radius-xs)]"
        >
          {hidden} smaller {hidden === 1 ? 'note' : 'notes'} — I have logged {hidden === 1 ? 'it' : 'them'} rather than pile on. Show anyway
        </button>
      )}
      {showAll && findings.length > limit && (
        <button
          onClick={() => setShowAll(false)}
          className="mt-3 text-caption text-ink-3 hover:text-ink-2 min-h-9 -ml-1 px-1 rounded-[var(--radius-xs)]"
        >
          Show fewer
        </button>
      )}
    </div>
  )
}

/**
 * The correction, shown as a transformation of what the learner said rather than
 * as a replacement beside it — the motion carries "this became that".
 */
export function VersionCompare({
  original,
  corrected,
  label = 'Natural version',
  stronger,
  strongerLabel = 'Stronger version',
  /** Omit when the learner's sentence is already shown annotated above. */
  showOriginal = true,
}: {
  original: string
  corrected: string
  label?: string
  stronger?: string
  strongerLabel?: string
  showOriginal?: boolean
}) {
  return (
    <div className="space-y-3">
      {showOriginal && (
        <div>
          <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1.5">What you said</p>
          <p className="text-body-lg text-ink-3 learner-text line-through decoration-1 decoration-[var(--ink-3)]/40">
            {original}
          </p>
        </div>
      )}
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="text-overline uppercase tracking-[0.08em] text-[var(--primary)] mb-1.5">{label}</p>
        <p className="text-body-lg text-ink learner-text font-medium">{corrected}</p>
      </motion.div>
      {stronger && stronger !== corrected && (
        <motion.div
          layout
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1.5">{strongerLabel}</p>
          <p className="text-body-lg text-ink learner-text">{stronger}</p>
        </motion.div>
      )}
    </div>
  )
}
