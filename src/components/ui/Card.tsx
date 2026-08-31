import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Elevated surfaces are for overlays only — see DESIGN.md §3. */
  tone?: 'default' | 'accent' | 'quiet'
  interactive?: boolean
  selected?: boolean
  as?: 'div' | 'article' | 'section' | 'li'
}

export function Card({
  tone = 'default',
  interactive,
  selected,
  as: Tag = 'div',
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-[var(--radius-md)] border',
        tone === 'default' && 'bg-[var(--surface)] border-[var(--border)]',
        tone === 'quiet' && 'bg-[var(--surface-2)] border-transparent',
        tone === 'accent' && 'bg-[var(--surface-accent)] border-[var(--border-accent)]',
        interactive &&
          'transition-colors duration-[var(--dur-2)] hover:bg-[var(--surface-2)] active:scale-[.995]',
        selected && 'ring-2 ring-[var(--border-accent)] bg-[var(--surface-accent)]',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function CardHeader({
  title,
  action,
  eyebrow,
  description,
  className,
}: {
  title: ReactNode
  action?: ReactNode
  eyebrow?: string
  description?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1">{eyebrow}</p>
        )}
        <h3 className="text-title-3 text-ink">{title}</h3>
        {description && <p className="text-body text-ink-2 mt-1">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
