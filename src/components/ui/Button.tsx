import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from './cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  /** Announced while loading — never a bare spinner. */
  loadingLabel?: string
  icon?: ReactNode
  iconAfter?: ReactNode
  full?: boolean
  /** Render as a router link while keeping button styling. */
  asChildTo?: string
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:hover:bg-[var(--primary)]',
  secondary:
    'bg-[var(--surface)] text-ink border border-[var(--border-strong)] hover:bg-[var(--surface-2)]',
  ghost: 'bg-transparent text-ink-2 hover:bg-[var(--surface-2)] hover:text-ink',
  quiet: 'bg-[var(--surface-2)] text-ink hover:bg-[var(--surface-accent)]',
  danger: 'bg-transparent text-[var(--critical)] border border-[var(--critical)]/40 hover:bg-[var(--critical-soft)]',
}

const SIZES: Record<Size, string> = {
  // min-h keeps every control at or above the 44px touch target.
  sm: 'min-h-9 px-3 text-label gap-1.5 rounded-[var(--radius-sm)]',
  md: 'min-h-11 px-4 text-label gap-2 rounded-[var(--radius-sm)]',
  lg: 'min-h-13 px-5 text-body gap-2 rounded-[var(--radius-sm)]',
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', size = 'md', loading, loadingLabel, icon, iconAfter, full, asChildTo, className, children, disabled, ...rest },
  ref,
) {
  const classes = cn(
    'inline-flex items-center justify-center font-medium select-none',
    'transition-[background-color,color,transform,opacity] duration-[var(--dur-1)]',
    'active:scale-[.985] disabled:opacity-55 disabled:active:scale-100 disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    full && 'w-full',
    className,
  )

  if (asChildTo) {
    return (
      <Link to={asChildTo} className={classes}>
        {icon}
        {children}
        {iconAfter}
      </Link>
    )
  }

  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...rest}
    >
      {loading ? (
        <>
          <Dots />
          <span>{loadingLabel ?? 'Working'}</span>
        </>
      ) : (
        <>
          {icon}
          {children}
          {iconAfter}
        </>
      )}
    </button>
  )
})

function Dots() {
  return (
    <span className="inline-flex gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 rounded-full bg-current opacity-70 motion-safe:animate-pulse"
          style={{ animationDelay: `${i * 140}ms`, animationDuration: '900ms' }}
        />
      ))}
    </span>
  )
}
