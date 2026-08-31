import { useMemo, useRef, useState } from 'react'
import { cn } from '@/components/ui/cn'

export interface Series {
  label: string
  color: string
  points: { x: string; y: number }[]
}

/**
 * Line/area chart. 2px stroke, 10% area wash, ≥8px end markers with a 2px
 * surface ring, horizontal hairline grid only, selective labels (endpoint), and
 * a full-height hover band per x so the hit target is far bigger than the mark.
 */
export function LineChart({
  series,
  height = 180,
  yLabel,
  formatY = (n) => String(Math.round(n)),
  area = true,
  zeroBased = false,
  className,
}: {
  series: Series[]
  height?: number
  yLabel?: string
  formatY?: (n: number) => string
  area?: boolean
  zeroBased?: boolean
  className?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)

  const W = 600
  const H = height
  const pad = { top: 14, right: 14, bottom: 24, left: 38 }

  const { min, max, xs } = useMemo(() => {
    const all = series.flatMap((s) => s.points.map((p) => p.y))
    const lo = zeroBased ? 0 : Math.min(...all)
    const hi = Math.max(...all)
    const span = hi - lo || 1
    return {
      min: zeroBased ? 0 : lo - span * 0.12,
      max: hi + span * 0.12,
      xs: series[0]?.points.map((p) => p.x) ?? [],
    }
  }, [series, zeroBased])

  const n = xs.length
  const px = (i: number) => pad.left + (n <= 1 ? 0 : (i / (n - 1)) * (W - pad.left - pad.right))
  const py = (v: number) => pad.top + (1 - (v - min) / (max - min || 1)) * (H - pad.top - pad.bottom)

  const ticks = useMemo(() => {
    const count = 3
    return Array.from({ length: count + 1 }, (_, i) => min + ((max - min) / count) * i)
  }, [min, max])

  if (!n) return null

  return (
    <div ref={wrapRef} className={cn('relative w-full', className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full block"
        style={{ height }}
        preserveAspectRatio="none"
        onMouseLeave={() => setHover(null)}
      >
        {/* Horizontal hairline grid only — never vertical. */}
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={pad.left}
            x2={W - pad.right}
            y1={py(t)}
            y2={py(t)}
            stroke="var(--grid)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {series.map((s) => {
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${px(i)},${py(p.y)}`).join(' ')
          const areaD = `${d} L${px(n - 1)},${py(min)} L${px(0)},${py(min)} Z`
          return (
            <g key={s.label}>
              {area && <path d={areaD} fill={s.color} opacity={0.1} />}
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              {/* End marker: >=8px, with a 2px surface ring. */}
              <circle
                cx={px(n - 1)}
                cy={py(s.points[n - 1].y)}
                r={4.5}
                fill={s.color}
                stroke="var(--chart-surface)"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}

        {hover != null && (
          <g>
            <line
              x1={px(hover)}
              x2={px(hover)}
              y1={pad.top}
              y2={H - pad.bottom}
              stroke="var(--axis)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            {series.map((s) => (
              <circle
                key={s.label}
                cx={px(hover)}
                cy={py(s.points[hover].y)}
                r={4.5}
                fill={s.color}
                stroke="var(--chart-surface)"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        )}

        {/* Hit bands, one per x, full height. */}
        {xs.map((_, i) => (
          <rect
            key={i}
            x={px(i) - (W - pad.left - pad.right) / Math.max(n - 1, 1) / 2}
            y={0}
            width={(W - pad.left - pad.right) / Math.max(n - 1, 1)}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onClick={() => setHover((h) => (h === i ? null : i))}
          />
        ))}
      </svg>

      {/* Axis labels live in HTML so they never scale with preserveAspectRatio. */}
      <div className="absolute inset-y-0 left-0 w-9 pointer-events-none" aria-hidden="true">
        {ticks.map((t, i) => (
          <span
            key={i}
            className="absolute right-1.5 -translate-y-1/2 text-caption text-ink-3 tabular"
            style={{ top: `${(py(t) / H) * 100}%` }}
          >
            {formatY(t)}
          </span>
        ))}
      </div>
      <div className="flex justify-between pl-9 pr-3 mt-0.5" aria-hidden="true">
        <span className="text-caption text-ink-3">{xs[0]}</span>
        {n > 2 && <span className="text-caption text-ink-3 hidden sm:inline">{xs[Math.floor(n / 2)]}</span>}
        <span className="text-caption text-ink-3">{xs[n - 1]}</span>
      </div>

      {hover != null && (
        <div
          className={cn(
            'absolute -top-1 z-10 pointer-events-none rounded-[var(--radius-sm)] border border-[var(--border)]',
            'bg-[var(--surface-3)] px-2.5 py-2 shadow-lg min-w-[7rem]',
          )}
          style={{
            left: `${(px(hover) / W) * 100}%`,
            transform: `translateX(${hover > n / 2 ? '-100%' : '0'}) translateX(${hover > n / 2 ? '-8px' : '8px'})`,
          }}
        >
          <p className="text-caption text-ink-3 mb-1">{xs[hover]}</p>
          {series.map((s) => (
            <p key={s.label} className="flex items-center gap-1.5 text-caption text-ink">
              <span className="size-2 rounded-[2px] shrink-0" style={{ background: s.color }} />
              {series.length > 1 && <span className="text-ink-2">{s.label}</span>}
              <span className="tabular font-medium ml-auto">{formatY(s.points[hover].y)}</span>
            </p>
          ))}
          {yLabel && <p className="text-caption text-ink-3 mt-1">{yLabel}</p>}
        </div>
      )}
    </div>
  )
}
