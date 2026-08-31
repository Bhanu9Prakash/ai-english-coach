import { motion } from 'motion/react'
import { useId } from 'react'
import { cn } from './cn'

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
  size = 'md',
}: {
  tabs: { id: T; label: string; count?: number }[]
  value: T
  onChange: (id: T) => void
  className?: string
  size?: 'sm' | 'md'
}) {
  const layoutId = useId()
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-[var(--radius-sm)] bg-[var(--surface-2)]',
        'overflow-x-auto no-scrollbar max-w-full',
        className,
      )}
    >
      {tabs.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              'relative shrink-0 rounded-[var(--radius-xs)] font-medium whitespace-nowrap',
              'transition-colors duration-[var(--dur-2)]',
              size === 'sm' ? 'px-2.5 py-1.5 text-caption min-h-8' : 'px-3.5 py-2 text-label min-h-9',
              active ? 'text-ink' : 'text-ink-3 hover:text-ink-2',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-[var(--radius-xs)] bg-[var(--surface-3)] border border-[var(--border)] shadow-sm"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {t.label}
              {t.count != null && (
                <span className={cn('tabular text-caption', active ? 'text-ink-3' : 'text-ink-3')}>
                  {t.count}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
