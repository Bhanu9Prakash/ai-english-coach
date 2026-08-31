import { useMemo, useState } from 'react'
import { addDays, formatDate, toISODate } from '@/lib/date'
import { cn } from '@/components/ui/cn'
import type { DailyGoal } from '@/types/model'

/**
 * Practice calendar. Intensity uses the validated ordinal indigo ramp, which is
 * one hue with monotone lightness — never a rainbow, never a hue at the low end.
 */
const RAMP = ['var(--ramp-0)', 'var(--ramp-1)', 'var(--ramp-2)', 'var(--ramp-3)', 'var(--ramp-4)']

function bucket(minutes: number, target: number): number {
  if (minutes <= 0) return 0
  if (minutes < target * 0.5) return 1
  if (minutes < target) return 2
  if (minutes < target * 1.75) return 3
  return 4
}

export function PracticeCalendar({
  goals,
  weeks = 14,
  onSelect,
}: {
  goals: DailyGoal[]
  weeks?: number
  onSelect?: (date: string) => void
}) {
  const [focused, setFocused] = useState<string | null>(null)
  const byDate = useMemo(() => new Map(goals.map((g) => [g.date, g])), [goals])

  const { columns, monthMarks } = useMemo(() => {
    const end = new Date()
    // Land on the Sunday that ends the current week so columns are whole weeks.
    const endOfWeek = addDays(end, 6 - ((end.getDay() + 6) % 7))
    const cols: { date: string; inFuture: boolean }[][] = []
    const marks: { index: number; label: string }[] = []
    let seenMonth = -1
    for (let w = weeks - 1; w >= 0; w--) {
      const col: { date: string; inFuture: boolean }[] = []
      for (let d = 0; d < 7; d++) {
        const day = addDays(endOfWeek, -(w * 7) - (6 - d))
        col.push({ date: toISODate(day), inFuture: day.getTime() > end.getTime() })
        if (d === 0) {
          const m = day.getMonth()
          if (m !== seenMonth) {
            seenMonth = m
            marks.push({ index: weeks - 1 - w, label: day.toLocaleDateString(undefined, { month: 'short' }) })
          }
        }
      }
      cols.push(col)
    }
    return { columns: cols, monthMarks: marks }
  }, [weeks])

  const target = goals[goals.length - 1]?.targetMinutes ?? 15

  return (
    <div className="w-full">
      <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
        <div className="inline-block min-w-full">
          <div className="flex gap-[3px] mb-1.5 pl-[26px]">
            {columns.map((_, i) => {
              const mark = monthMarks.find((m) => m.index === i)
              return (
                <span key={i} className="w-[13px] text-caption text-ink-3 shrink-0">
                  {mark ? mark.label : ''}
                </span>
              )
            })}
          </div>
          <div className="flex gap-[3px]" data-viz-cells>
            <div className="flex flex-col gap-[3px] w-[23px] shrink-0">
              {['M', '', 'W', '', 'F', '', ''].map((d, i) => (
                <span key={i} className="h-[13px] text-caption text-ink-3 leading-[13px]">
                  {d}
                </span>
              ))}
            </div>
            {columns.map((col, ci) => (
              <div key={ci} className="flex flex-col gap-[3px] shrink-0">
                {col.map((cell) => {
                  const g = byDate.get(cell.date)
                  const level = g ? bucket(g.minutesDone, g.targetMinutes || target) : 0
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={cell.inFuture}
                      onMouseEnter={() => setFocused(cell.date)}
                      onFocus={() => setFocused(cell.date)}
                      onMouseLeave={() => setFocused(null)}
                      onBlur={() => setFocused(null)}
                      onClick={() => onSelect?.(cell.date)}
                      aria-label={
                        cell.inFuture
                          ? `${formatDate(cell.date)}: upcoming`
                          : `${formatDate(cell.date)}: ${g?.minutesDone ?? 0} minutes practised`
                      }
                      className={cn(
                        'size-[13px] rounded-[3px] transition-transform duration-[var(--dur-1)]',
                        !cell.inFuture && 'hover:scale-125',
                        cell.inFuture && 'opacity-25',
                      )}
                      style={{ background: RAMP[level] }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        <p className="text-caption text-ink-2 min-h-4" aria-live="polite">
          {focused
            ? `${formatDate(focused, { weekday: 'short', month: 'short', day: 'numeric' })} — ${
                byDate.get(focused)?.minutesDone ?? 0
              } min`
            : `${goals.filter((g) => g.minutesDone > 0).length} practice days recorded`}
        </p>
        <div className="flex items-center gap-1.5">
          <span className="text-caption text-ink-3">Less</span>
          {RAMP.map((c) => (
            <span key={c} className="size-[11px] rounded-[3px]" style={{ background: c }} aria-hidden="true" />
          ))}
          <span className="text-caption text-ink-3">More</span>
        </div>
      </div>
    </div>
  )
}
