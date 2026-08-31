import { TriangleAlert } from 'lucide-react'
import { useStore } from '@/store/useStore'

/** A storage failure is recoverable and says so — it never silently loses work. */
export function SaveBanner() {
  const error = useStore((s) => s.saveError)
  if (!error) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 border-b border-[var(--critical)]/30 bg-[var(--critical-soft)] px-4 sm:px-6 py-2.5"
    >
      <TriangleAlert size={16} className="text-[var(--critical)] mt-0.5 shrink-0" strokeWidth={2} />
      <p className="text-label text-ink">{error}</p>
    </div>
  )
}
