import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from './cn'

/**
 * A bottom sheet on mobile, a centred dialog on desktop. Traps focus, restores
 * it on close, closes on Escape, and is draggable to dismiss on touch.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement as HTMLElement
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        )
        if (!focusables.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('button, a[href], input, textarea')?.focus()
    }, 60)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      clearTimeout(t)
      restoreRef.current?.focus?.()
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => { if (info.offset.y > 120) onClose() }}
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.4 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            className={cn(
              'relative w-full bg-[var(--surface-3)] border border-[var(--border)] shadow-2xl',
              'rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)]',
              'max-h-[88dvh] flex flex-col',
              size === 'sm' && 'sm:max-w-md',
              size === 'md' && 'sm:max-w-lg',
              size === 'lg' && 'sm:max-w-2xl',
            )}
          >
            <div className="sm:hidden pt-3 pb-1 grid place-items-center shrink-0">
              <div className="h-1 w-10 rounded-full bg-[var(--border-strong)]" aria-hidden="true" />
            </div>
            <div className="flex items-start justify-between gap-4 px-5 pt-4 sm:pt-5 pb-3 shrink-0">
              <div className="min-w-0">
                <h2 className="text-title-2 text-ink">{title}</h2>
                {description && <p className="text-body text-ink-2 mt-1">{description}</p>}
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="shrink-0 -mr-1 -mt-1 grid place-items-center size-11 rounded-[var(--radius-sm)] text-ink-3 hover:text-ink hover:bg-[var(--surface-2)]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <div className="px-5 pb-5 overflow-y-auto grow">{children}</div>
            {footer && (
              <div className="px-5 py-4 border-t border-[var(--border)] safe-b shrink-0">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
