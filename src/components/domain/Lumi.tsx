import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/components/ui/cn'

/**
 * Lumi — the coach character. A small lamp, not an animal, not a face with big
 * eyes. It appears in five places only (DESIGN.md §13) and never during a graded
 * exercise. It is decorative, so it is hidden from assistive technology.
 */
export function Lumi({
  size = 72,
  mood = 'calm',
  className,
}: {
  size?: number
  mood?: 'calm' | 'pleased' | 'thinking'
  className?: string
}) {
  const reduce = useReducedMotion()
  const glow = mood === 'pleased' ? 0.95 : mood === 'thinking' ? 0.55 : 0.75

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      aria-hidden="true"
      className={cn('shrink-0', className)}
      animate={reduce ? undefined : { y: [0, -2.5, 0] }}
      transition={reduce ? undefined : { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* Shade */}
      <path
        d="M48 14c-13.8 0-24.6 10.3-24.6 23.6 0 8.2 4 14.4 8.6 18.6 2.1 1.9 3.4 4.1 3.4 6.7v2.3h25.2v-2.3c0-2.6 1.3-4.8 3.4-6.7 4.6-4.2 8.6-10.4 8.6-18.6C72.6 24.3 61.8 14 48 14Z"
        fill="var(--secondary)"
      />
      {/* Filament — the only part that reacts, and only by opacity */}
      <motion.path
        d="M41 44c0-4 3.2-7 7-7s7 3 7 7c0 2.8-1.6 4.6-3 6-1 1-1.5 2-1.5 3.2V55h-5v-1.8c0-1.2-.5-2.2-1.5-3.2-1.4-1.4-3-3.2-3-6Z"
        fill="var(--primary)"
        animate={reduce ? undefined : { opacity: [glow, Math.min(1, glow + 0.25), glow] }}
        transition={reduce ? undefined : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Base */}
      <rect x="35.4" y="68.4" width="25.2" height="7.4" rx="3.7" fill="var(--primary)" opacity="0.9" />
      <rect x="40" y="77" width="16" height="5" rx="2.5" fill="var(--primary)" opacity="0.5" />
      {mood === 'pleased' && !reduce && (
        <>
          <motion.circle
            cx="20" cy="30" r="2.5" fill="var(--accent)"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.6], y: [0, -8, -14] }}
            transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.9 }}
          />
          <motion.circle
            cx="76" cy="38" r="2" fill="var(--accent)"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0], y: [0, -6, -12] }}
            transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2, delay: 0.4 }}
          />
        </>
      )}
    </motion.svg>
  )
}

/** Lumi with a line of copy. Used at the five moments, never as decoration. */
export function LumiSays({
  children,
  size = 56,
  mood = 'calm',
}: {
  children: React.ReactNode
  size?: number
  mood?: 'calm' | 'pleased' | 'thinking'
}) {
  return (
    <div className="flex items-start gap-3.5">
      <Lumi size={size} mood={mood} />
      <div className="min-w-0 pt-1 text-body text-ink-2 text-pretty">{children}</div>
    </div>
  )
}
