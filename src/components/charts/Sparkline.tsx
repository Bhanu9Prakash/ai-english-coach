/** A 12-point sparkline for stat tiles. No axes, no labels — it shows shape. */
export function Sparkline({
  values,
  width = 76,
  height = 24,
  color = 'var(--series-1)',
  invert = false,
}: {
  values: number[]
  width?: number
  height?: number
  color?: string
  invert?: boolean
}) {
  if (values.length < 2) return null
  const pts = values.slice(-12)
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const span = max - min || 1
  const px = (i: number) => (i / (pts.length - 1)) * (width - 4) + 2
  const py = (v: number) => {
    const t = (v - min) / span
    return (invert ? t : 1 - t) * (height - 6) + 3
  }
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${px(i)},${py(v)}`).join(' ')
  return (
    <svg width={width} height={height} aria-hidden="true" className="overflow-visible shrink-0">
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.45} />
      <circle cx={px(pts.length - 1)} cy={py(pts[pts.length - 1])} r={2.5} fill={color} />
    </svg>
  )
}
