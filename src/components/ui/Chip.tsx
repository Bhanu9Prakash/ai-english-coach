import type { ReactNode } from 'react'
import { cn } from './cn'

type Tone = 'neutral' | 'accent' | 'good' | 'warn' | 'serious' | 'critical'

const TONES: Record<Tone, string> = {
  neutral: 'bg-[var(--surface-2)] text-ink-2 border-transparent',
  accent: 'bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] border-transparent',
  good: 'bg-[var(--good-soft)] text-[var(--good)] border-[var(--good)]/25',
  warn: 'bg-[var(--warn-soft)] text-[var(--warn)] border-[var(--warn)]/25',
  serious: 'bg-[var(--serious-soft)] text-[var(--serious)] border-[var(--serious)]/25',
  critical: 'bg-[var(--critical-soft)] text-[var(--critical)] border-[var(--critical)]/25',
}

export function Chip({
  children,
  tone = 'neutral',
  icon,
  className,
  size = 'md',
}: {
  children: ReactNode
  tone?: Tone
  icon?: ReactNode
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] border font-medium whitespace-nowrap',
        size === 'sm' ? 'px-1.5 py-0.5 text-caption' : 'px-2 py-1 text-label',
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
