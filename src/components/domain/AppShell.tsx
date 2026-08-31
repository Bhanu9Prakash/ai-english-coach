import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpen,
  Flame,
  Home,
  Layers,
  MessagesSquare,
  Settings,
  Target,
  TrendingUp,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/components/ui/cn'
import { useData, useLevel, useStore } from '@/store/useStore'
import { MilestoneToast } from './MilestoneToast'
import { SaveBanner } from './SaveBanner'

const NAV = [
  { to: '/today', label: 'Today', icon: Home },
  { to: '/coach', label: 'Coach', icon: MessagesSquare },
  { to: '/practice', label: 'Practice', icon: Target },
  { to: '/vocabulary', label: 'Vocabulary', icon: BookOpen },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
]

const SECONDARY = [
  { to: '/review', label: 'Review', icon: Layers },
  { to: '/settings', label: 'Profile', icon: Settings },
]

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const data = useData()
  const level = useLevel()
  const dueCount = useStore((s) =>
    s.data.reviewItems.filter((r) => new Date(r.schedule.dueAt).getTime() <= Date.now()).length,
  )

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      <a href="#main" className="skip-link">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-60 xl:w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] sticky top-0 h-dvh">
        <div className="px-5 py-5">
          <Wordmark />
        </div>
        <nav aria-label="Main" className="px-3 flex-1 overflow-y-auto">
          <ul className="space-y-0.5 list-none p-0 m-0">
            {NAV.map((n) => (
              <SideLink key={n.to} {...n} />
            ))}
          </ul>
          <hr className="my-3 border-[var(--border)]" />
          <ul className="space-y-0.5 list-none p-0 m-0">
            {SECONDARY.map((n) => (
              <SideLink key={n.to} {...n} badge={n.to === '/review' ? dueCount : undefined} />
            ))}
          </ul>
        </nav>
        <div className="p-3 border-t border-[var(--border)]">
          <div className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption text-ink-2">Level {level.level}</span>
              <span className="inline-flex items-center gap-1 text-caption text-ink-2">
                <Flame size={13} strokeWidth={2} className="text-[var(--serious)]" />
                <span className="tabular">{data.streak.current}</span>
              </span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[var(--surface)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-[var(--dur-5)]"
                style={{ width: `${(level.into / level.needed) * 100}%` }}
              />
            </div>
            <p className="text-caption text-ink-3 mt-1.5">{level.title}</p>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <SaveBanner />
        <main id="main" className="flex-1 min-w-0 pb-[calc(var(--nav-h)+2rem)] lg:pb-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname.split('/').slice(0, 3).join('/')}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="Main"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm safe-b"
      >
        <ul className="flex list-none p-0 m-0">
          {NAV.map((n) => (
            <TabLink key={n.to} {...n} />
          ))}
        </ul>
      </nav>

      <MilestoneToast />
    </div>
  )
}

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid place-items-center size-8 rounded-[var(--radius-xs)] bg-[var(--primary)]">
        <svg width="18" height="18" viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M16 6c-4.4 0-7.8 3.2-7.8 7.4 0 2.7 1.3 4.6 2.8 6 .7.6 1.1 1.3 1.1 2.1v.7h7.8v-.7c0-.8.4-1.5 1.1-2.1 1.5-1.4 2.8-3.3 2.8-6C23.8 9.2 20.4 6 16 6Z"
            fill="var(--secondary)"
          />
          <rect x="12.2" y="24" width="7.6" height="2.4" rx="1.2" fill="var(--secondary)" />
        </svg>
      </span>
      <span className="text-title-3 font-semibold tracking-[-0.02em] text-ink">Lucid</span>
    </div>
  )
}

function SideLink({
  to,
  label,
  icon: Icon,
  badge,
}: {
  to: string
  label: string
  icon: typeof Home
  badge?: number
}) {
  return (
    <li>
      <NavLink
        to={to}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 text-label font-medium min-h-11',
            'transition-colors duration-[var(--dur-2)]',
            isActive
              ? 'bg-[var(--surface-accent)] text-[var(--primary-soft-ink)]'
              : 'text-ink-2 hover:bg-[var(--surface-2)] hover:text-ink',
          )
        }
      >
        {({ isActive }) => (
          <>
            <Icon size={18} strokeWidth={isActive ? 2 : 1.6} />
            <span className="flex-1">{label}</span>
            {badge != null && badge > 0 && (
              <span className="tabular text-caption rounded-full bg-[var(--primary)] text-white px-1.5 py-0.5 min-w-5 text-center">
                {badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    </li>
  )
}

function TabLink({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Home }) {
  return (
    <li className="flex-1">
      <NavLink
        to={to}
        className={({ isActive }) =>
          cn(
            'relative flex flex-col items-center justify-center gap-1 py-2 min-h-[3.25rem]',
            'text-caption font-medium transition-colors duration-[var(--dur-2)]',
            isActive ? 'text-[var(--primary)]' : 'text-ink-3',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId="tab-indicator"
                className="absolute top-0 h-0.5 w-8 rounded-full bg-[var(--primary)]"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <Icon size={20} strokeWidth={isActive ? 2 : 1.6} />
            <span>{label}</span>
          </>
        )}
      </NavLink>
    </li>
  )
}

export function Page({
  title,
  eyebrow,
  description,
  action,
  children,
  wide,
}: {
  title?: string
  eyebrow?: string
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className={cn('mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 lg:pt-9', wide ? 'max-w-[1400px]' : 'max-w-[1200px]')}>
      {title && (
        <header className="mb-6 sm:mb-8 flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-1.5">{eyebrow}</p>
            )}
            <h1 className="text-title-1 text-ink">{title}</h1>
            {description && (
              <div className="text-body text-ink-2 mt-2 max-w-[68ch] text-pretty">{description}</div>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </div>
  )
}
