import { useState } from 'react'
import { cn } from '@/components/ui/cn'

export interface Bar {
  label: string
  value: number
  /** Short label under the bar; falls back to `label`. */
  short?: string
  highlight?: boolean
}

/**
 * Columns capped at 24px with a 4px rounded cap, square at the baseline, and a
 * 2px surface gap between neighbours. Value labels only on the highlighted bar.
 */
export function BarChart({
  bars,
  height = 160,
  formatValue = (n) => String(Math.round(n)),
  goal,
  goalLabel,
  className,
}: {
  bars: Bar[]
  height?: number
  formatValue?: (n: number) => string
  goal?: number
  goalLabel?: string
  className?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...bars.map((b) => b.value), goal ?? 0, 1)

  return (
    <div className={cn('w-full', className)}>
      <div className="relative flex items-end gap-[2px] w-full" style={{ height }}>
        {goal != null && goal > 0 && (
          <div
            className="absolute left-0 right-0 border-t border-dashed border-[var(--axis)] pointer-events-none"
            style={{ bottom: `${(goal / max) * 100}%` }}
          >
            <span className="absolute right-0 -top-4 text-caption text-ink-3">{goalLabel ?? `Goal ${goal}`}</span>
          </div>
        )}
        {bars.map((b, i) => {
          const pct = (b.value / max) * 100
          const active = hover === i
          return (
            <button
              key={b.label + i}
              type="button"
              className="relative flex-1 h-full flex items-end justify-center min-w-0 group"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setHover((h) => (h === i ? null : i))}
              aria-label={`${b.label}: ${formatValue(b.value)}`}
            >
              <span
                className="w-full max-w-6 rounded-t-[4px] transition-[height,background-color] duration-[var(--dur-4)] ease-[var(--ease-out-lucid)]"
                style={{
                  height: `${Math.max(pct, b.value > 0 ? 3 : 0)}%`,
                  background: b.highlight || active ? 'var(--series-1)' : 'var(--ramp-1)',
                }}
              />
              {active && (
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full z-10 whitespace-nowrap rounded-[var(--radius-xs)] border border-[var(--border)] bg-[var(--surface-3)] px-2 py-1 text-caption text-ink shadow-lg">
                  <span className="text-ink-3">{b.label}</span>{' '}
                  <span className="tabular font-medium">{formatValue(b.value)}</span>
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex gap-[2px] mt-2">
        {bars.map((b, i) => (
          <span
            key={b.label + i}
            className={cn(
              'flex-1 text-center text-caption truncate',
              b.highlight ? 'text-ink font-medium' : 'text-ink-3',
            )}
          >
            {b.short ?? b.label}
          </span>
        ))}
      </div>
    </div>
  )
}
