import { useId, useState, type ReactNode } from 'react'
import { ChevronDown, Table2 } from 'lucide-react'
import { cn } from '@/components/ui/cn'

/**
 * Every chart in Lucid is wrapped in this: a real heading, a one-sentence text
 * summary (which is what a screen reader gets), and a "View as table"
 * disclosure. Nothing in a chart is available only by hover.
 */
export function ChartFrame({
  title,
  summary,
  legend,
  table,
  children,
  action,
  className,
  headingLevel = 'h3',
}: {
  title: string
  summary: string
  legend?: { label: string; color: string }[]
  table?: { columns: string[]; rows: (string | number)[][] }
  children: ReactNode
  action?: ReactNode
  className?: string
  headingLevel?: 'h2' | 'h3' | 'h4'
}) {
  const [showTable, setShowTable] = useState(false)
  const id = useId()
  const Heading = headingLevel

  return (
    <figure className={cn('m-0', className)}>
      <figcaption className="flex items-start justify-between gap-3 mb-1">
        <div className="min-w-0">
          <Heading className="text-title-3 text-ink">{title}</Heading>
          <p className="text-caption text-ink-2 mt-0.5 text-pretty">{summary}</p>
        </div>
        {action}
      </figcaption>

      {legend && legend.length > 1 && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 my-3 list-none p-0">
          {legend.map((l) => (
            <li key={l.label} className="flex items-center gap-1.5 text-caption text-ink-2">
              <span className="size-2.5 rounded-[2px] shrink-0" style={{ background: l.color }} aria-hidden="true" />
              {l.label}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3" role="img" aria-label={`${title}. ${summary}`}>
        {children}
      </div>

      {table && (
        <div className="mt-3">
          <button
            onClick={() => setShowTable((v) => !v)}
            aria-expanded={showTable}
            aria-controls={id}
            className="inline-flex items-center gap-1.5 text-caption text-ink-3 hover:text-ink-2 min-h-9 -ml-1 px-1 rounded-[var(--radius-xs)]"
          >
            <Table2 size={13} strokeWidth={1.75} />
            View as table
            <ChevronDown size={13} strokeWidth={2} className={cn('transition-transform duration-[var(--dur-2)]', showTable && 'rotate-180')} />
          </button>
          {showTable && (
            <div id={id} className="mt-2 overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border)]">
              <table className="w-full text-caption border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-2)]">
                    {table.columns.map((c) => (
                      <th key={c} scope="col" className="text-left font-medium text-ink-2 px-3 py-2 whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((r, i) => (
                    <tr key={i} className="border-t border-[var(--border)]">
                      {r.map((cell, j) => (
                        <td key={j} className={cn('px-3 py-1.5 text-ink', j > 0 && 'tabular')}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </figure>
  )
}
