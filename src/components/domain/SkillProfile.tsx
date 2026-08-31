import { Fragment } from 'react'
import { cn } from '@/components/ui/cn'
import { GROUP_LABEL, GROUP_ORDER, SKILLS, toCEFR } from '@/data/skills'
import type { SkillId, SkillScore } from '@/types/model'

/**
 * The communication profile. Per-dimension bands, never a single overall level —
 * averaging C1 recognition with B1 production to "B2" destroys the one insight
 * this product exists to deliver.
 */
export function SkillProfile({
  skills,
  compareTo,
  compact,
  onlyGroups,
}: {
  skills: Record<SkillId, SkillScore>
  /** Diagnostic values, drawn as a reference tick behind the bar. */
  compareTo?: Record<SkillId, number> | null
  compact?: boolean
  onlyGroups?: (typeof GROUP_ORDER)[number][]
}) {
  const groups = onlyGroups ?? GROUP_ORDER
  return (
    <div className="space-y-7">
      {groups.map((group) => {
        const items = SKILLS.filter((s) => s.group === group)
        return (
          <section key={group}>
            <h3 className="text-overline uppercase tracking-[0.08em] text-ink-3 mb-3">
              {GROUP_LABEL[group]}
            </h3>
            <ul className="list-none p-0 m-0 divide-y divide-[var(--border)]">
              {items.map((meta) => {
                const s = skills[meta.id]
                if (!s) return null
                const before = compareTo?.[meta.id]
                const delta = before != null ? Math.round(s.value - before) : null
                return (
                  <li key={meta.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-label font-medium text-ink">{meta.label}</p>
                      <p className="flex items-baseline gap-2 shrink-0">
                        {delta != null && delta !== 0 && (
                          <span
                            className={cn(
                              'text-caption tabular font-medium',
                              delta > 0 ? 'text-[var(--good)]' : 'text-[var(--serious)]',
                            )}
                          >
                            {delta > 0 ? '+' : ''}
                            {delta}
                          </span>
                        )}
                        <span className="text-label font-semibold text-ink tabular">
                          {toCEFR(s.value)}
                        </span>
                      </p>
                    </div>

                    <div className="relative mt-2 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[var(--series-1)] transition-[width] duration-[var(--dur-5)] ease-[var(--ease-out-lucid)]"
                        style={{ width: `${s.value}%` }}
                      />
                      {before != null && (
                        <span
                          className="absolute top-1/2 -translate-y-1/2 h-3 w-0.5 bg-[var(--ink-3)] opacity-60 rounded-full"
                          style={{ left: `${before}%` }}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {!compact && (
                      <p className="text-caption text-ink-3 mt-1.5 text-pretty">
                        {meta.blurb}
                        {s.confidence < 0.3 && (
                          <span className="text-ink-3"> · Low confidence so far — more practice will sharpen this.</span>
                        )}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      {compareTo && (
        <p className="text-caption text-ink-3 flex items-center gap-2">
          <span className="inline-block h-3 w-0.5 bg-[var(--ink-3)] opacity-60 rounded-full" aria-hidden="true" />
          Marker shows your diagnostic result.
        </p>
      )}
    </div>
  )
}

/** Compact horizontal view for the Today header and session summaries. */
export function SkillPills({ skills, ids }: { skills: Record<SkillId, SkillScore>; ids: SkillId[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {ids.map((id) => {
        const meta = SKILLS.find((s) => s.id === id)
        const s = skills[id]
        if (!meta || !s) return null
        return (
          <Fragment key={id}>
            <span className="inline-flex items-baseline gap-1.5 text-caption">
              <span className="text-ink-2">{meta.label}</span>
              <span className="text-ink font-medium tabular">{toCEFR(s.value)}</span>
            </span>
          </Fragment>
        )
      })}
    </div>
  )
}
