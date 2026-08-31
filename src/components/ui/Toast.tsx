import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CircleCheck, Info, TriangleAlert } from 'lucide-react'

type Tone = 'info' | 'success' | 'error'
interface Toast { id: number; message: string; tone: Tone }

const ToastCtx = createContext<(message: string, tone?: Tone) => void>(() => {})

export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const push = useCallback((message: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  const value = useMemo(() => push, [push])

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div
        className="fixed left-1/2 -translate-x-1/2 bottom-[calc(var(--nav-h)+1rem)] lg:bottom-6 z-[60] w-[min(30rem,calc(100vw-2rem))] pointer-events-none"
        aria-live="polite"
        aria-atomic="false"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="mb-2 flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-3)] px-3.5 py-3 shadow-lg pointer-events-auto"
            >
              <span className="mt-0.5 shrink-0">
                {t.tone === 'success' ? (
                  <CircleCheck size={16} className="text-[var(--good)]" strokeWidth={2} />
                ) : t.tone === 'error' ? (
                  <TriangleAlert size={16} className="text-[var(--critical)]" strokeWidth={2} />
                ) : (
                  <Info size={16} className="text-ink-3" strokeWidth={2} />
                )}
              </span>
              <p className="text-label text-ink">{t.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}
