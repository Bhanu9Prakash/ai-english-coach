import type { ReactNode } from 'react'
import { cn } from './cn'

/**
 * Every empty state teaches what happens next. "No data available" is banned
 * (DESIGN.md §15).
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  body: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)]',
        'bg-[var(--surface)] px-6 py-10 text-center',
        className,
      )}
    >
      {icon && (
        <div className="mx-auto mb-4 grid size-11 place-items-center rounded-full bg-[var(--surface-2)] text-ink-3">
          {icon}
        </div>
      )}
      <h3 className="text-title-3 text-ink">{title}</h3>
      <p className="text-body text-ink-2 mt-2 max-w-[46ch] mx-auto text-balance">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}
