import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { Lumi } from './Lumi'
import { Button } from '@/components/ui/Button'

/**
 * Celebrations are evidence-based: every one quotes a real number from the
 * learner's own history. Brief, one at a time, never looping.
 */
export function MilestoneToast() {
  const pending = useStore((s) => s.pendingMilestones)
  const dismiss = useStore((s) => s.dismissMilestone)
  const celebrate = useStore((s) => s.data.preferences.celebrateMilestones)
  const reduce = useReducedMotion()
  const milestone = pending[0]

  if (!celebrate) return null

  return (
    <AnimatePresence>
      {milestone && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          role="status"
          className="fixed z-[70] left-1/2 -translate-x-1/2 bottom-[calc(var(--nav-h)+1rem)] lg:bottom-6 w-[min(28rem,calc(100vw-2rem))]"
        >
          <div className="relative rounded-[var(--radius-md)] border border-[var(--border-accent)] bg-[var(--surface-3)] p-4 pr-10 shadow-xl">
            <button
              onClick={() => dismiss(milestone.id)}
              aria-label="Dismiss"
              className="absolute top-2 right-2 grid place-items-center size-9 rounded-[var(--radius-xs)] text-ink-3 hover:text-ink hover:bg-[var(--surface-2)]"
            >
              <X size={15} strokeWidth={2} />
            </button>
            <div className="flex items-start gap-3">
              <Lumi size={44} mood="pleased" />
              <div className="min-w-0">
                <p className="text-title-3 text-ink">{milestone.title}</p>
                <p className="text-body text-ink-2 mt-1 text-pretty">{milestone.detail}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 -ml-2"
                  onClick={() => dismiss(milestone.id)}
                >
                  Keep going
                </Button>
              </div>
            </div>
            {!reduce && <Sparkles />}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Capped at 18 particles, never over text, plays once. */
function Sparkles() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[var(--radius-md)]" aria-hidden="true">
      {Array.from({ length: 14 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute size-1 rounded-full bg-[var(--accent)]"
          style={{ left: `${8 + (i * 6.4) % 84}%`, top: '100%' }}
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: [0, 0.9, 0], y: -70 - (i % 5) * 14, x: (i % 3 - 1) * 16 }}
          transition={{ duration: 1.1, delay: i * 0.045, ease: 'easeOut' }}
        />
      ))}
    </div>
  )
}
