import { Monitor, Moon, Sun } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import { useStore } from '@/store/useStore'
import type { ThemePref } from '@/types/model'

const OPTIONS: { id: ThemePref; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
]

export function ThemeToggle({ expanded }: { expanded?: boolean }) {
  const theme = useStore((s) => s.data.preferences.theme)
  const setTheme = useStore((s) => s.setTheme)

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)]"
    >
      {OPTIONS.map((o) => {
        const active = theme === o.id
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={active}
            aria-label={o.label}
            onClick={() => setTheme(o.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] px-2.5 min-h-9 text-label font-medium',
              'transition-colors duration-[var(--dur-2)]',
              active ? 'bg-[var(--surface-3)] text-ink border border-[var(--border)] shadow-sm' : 'text-ink-3 hover:text-ink-2',
            )}
          >
            <o.icon size={15} strokeWidth={1.75} />
            {expanded && <span>{o.label}</span>}
          </button>
        )
      })}
    </div>
  )
}
