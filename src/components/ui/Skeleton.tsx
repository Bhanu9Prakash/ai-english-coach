import { cn } from './cn'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />
}

/**
 * AI states name what is happening. A generic spinner tells the learner nothing,
 * and pretending to have a result before one exists would be a lie (DESIGN §61).
 */
export function ThinkingState({
  message,
  detail,
  lines = 3,
}: {
  message: string
  detail?: string
  lines?: number
}) {
  return (
    <div
      className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 mb-4">
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full rounded-full bg-[var(--accent)] opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-[var(--accent)]" />
        </span>
        <p className="text-label font-medium text-ink">{message}</p>
      </div>
      {detail && <p className="text-caption text-ink-3 mb-4">{detail}</p>}
      <div className="space-y-2.5">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-1/2' : i % 2 ? 'w-5/6' : 'w-full')} />
        ))}
      </div>
    </div>
  )
}
