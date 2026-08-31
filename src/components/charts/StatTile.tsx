import type { ReactNode } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import { Sparkline } from './Sparkline'

/**
 * Stat tile contract from the mark spec: label (sentence case) · value
 * (semibold, proportional figures) · optional signed delta vs a named period ·
 * optional sparkline.
 */
export function StatTile({
  label,
  value,
  unit,
  delta,
  deltaPeriod,
  higherIsBetter = true,
  trend,
  hint,
  icon,
  className,
}: {
  label: string
  value: string | number
  unit?: string
  delta?: number
  deltaPeriod?: string
  higherIsBetter?: boolean
  trend?: number[]
  hint?: string
  icon?: ReactNode
  className?: string
}) {
  const good = delta == null ? null : higherIsBetter ? delta > 0 : delta < 0
  return (
    <div
      className={cn(
        'rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-caption text-ink-2 flex items-center gap-1.5">
          {icon}
          {label}
        </p>
        {trend && trend.length > 1 && (
          <Sparkline values={trend} color={good === false ? 'var(--series-2)' : 'var(--series-1)'} />
        )}
      </div>
      <p className="mt-1.5 flex items-baseline gap-1">
        <span className="text-title-1 font-semibold text-ink">{value}</span>
        {unit && <span className="text-label text-ink-3">{unit}</span>}
      </p>
      {delta != null && Math.abs(delta) >= 0.05 && (
        <p
          className={cn(
            'mt-1 flex items-center gap-1 text-caption font-medium',
            good ? 'text-[var(--good)]' : 'text-[var(--serious)]',
          )}
        >
          {delta > 0 ? <TrendingUp size={13} strokeWidth={2} /> : <TrendingDown size={13} strokeWidth={2} />}
          {delta > 0 ? '+' : ''}
          {Math.abs(delta) < 10 ? delta.toFixed(1) : Math.round(delta)}
          {deltaPeriod && <span className="text-ink-3 font-normal">{deltaPeriod}</span>}
        </p>
      )}
      {hint && <p className="mt-1.5 text-caption text-ink-3 text-pretty">{hint}</p>}
    </div>
  )
}
