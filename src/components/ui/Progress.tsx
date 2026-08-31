import { cn } from './cn'

/**
 * Progress fills from its previous value rather than from zero, so the motion
 * encodes the delta the learner just earned (DESIGN.md §8).
 */
export function ProgressBar({
  value,
  max = 100,
  label,
  showValue,
  tone = 'primary',
  className,
  size = 'md',
}: {
  value: number
  max?: number
  label?: string
  showValue?: boolean
  tone?: 'primary' | 'good' | 'warn'
  className?: string
  size?: 'sm' | 'md'
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const color =
    tone === 'good' ? 'var(--good)' : tone === 'warn' ? 'var(--warn)' : 'var(--primary)'
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
          {label && <span className="text-label text-ink-2">{label}</span>}
          {showValue && (
            <span className="text-label text-ink tabular font-medium">
              {Math.round(value)}
              <span className="text-ink-3">/{max}</span>
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          'w-full rounded-full bg-[var(--surface-2)] overflow-hidden',
          size === 'sm' ? 'h-1.5' : 'h-2',
        )}
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-[width] duration-[var(--dur-5)] ease-[var(--ease-out-lucid)]"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  )
}

export function ProgressRing({
  value,
  size = 56,
  stroke = 5,
  children,
  label,
}: {
  value: number
  size?: number
  stroke?: number
  children?: React.ReactNode
  label?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      className="relative inline-grid place-items-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${Math.round(pct)}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          className="transition-[stroke-dashoffset] duration-[var(--dur-5)] ease-[var(--ease-out-lucid)]"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
