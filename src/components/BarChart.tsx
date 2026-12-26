import { useEffect, useRef, useState } from 'react'
import type { Bucket } from '../lib/calc'
import { formatAxis, formatBaht, formatProfit } from '../lib/money'

export interface Series {
  key: 'bought' | 'sold' | 'profit'
  label: string
  color: string
  /** สีเมื่อค่าติดลบ */
  negative?: string
}

const HEIGHT = 168
const TOP = 8
const BOTTOM = 22
const LEFT = 42

function niceStep(raw: number): number {
  const mag = 10 ** Math.floor(Math.log10(raw))
  const n = raw / mag
  return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag)
}

/** แท่งปลายมน ฐานเหลี่ยมติดเส้นศูนย์ รองรับค่าติดลบ */
function barPath(x: number, w: number, zero: number, y: number): string {
  const h = Math.abs(y - zero)
  const r = Math.min(4, w / 2, h)
  const s = y < zero ? 1 : -1
  return `M${x} ${zero}V${y + s * r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + s * r}V${zero}Z`
}

export function BarChart({ title, buckets, series }: { title: string; buckets: Bucket[]; series: Series[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => e.contentRect.width > 0 && setWidth(e.contentRect.width))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => setActive(null), [buckets])

  const values = buckets.flatMap((b) => series.map((s) => b[s.key]))
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const step = niceStep((hi - lo || 1) / 3)
  const min = Math.floor(lo / step) * step
  const max = Math.max(Math.ceil(hi / step) * step, min + step)
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step)
  const y = (v: number) => TOP + ((max - v) / (max - min)) * (HEIGHT - TOP - BOTTOM)

  const band = (width - LEFT) / buckets.length
  const barW = Math.min(22, (band * 0.72 - 2 * (series.length - 1)) / series.length)
  const groupW = barW * series.length + 2 * (series.length - 1)
  const labelEvery = band < 32 ? 2 : 1
  const show = (s: Series, v: number) => (s.key === 'profit' ? formatProfit(v) : formatBaht(v))
  const picked = active === null ? null : buckets[active]

  return (
    <section className="card chart">
      <h2>{title}</h2>
      {series.length > 1 && (
        <ul className="legend">
          {series.map((s) => (
            <li key={s.key}>
              <i style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <p className="readout" aria-live="polite">
        {picked
          ? `${picked.title}: ${series.map((s) => `${series.length > 1 ? s.label + ' ' : ''}${show(s, picked[s.key])}`).join(' · ')}`
          : 'แตะที่แท่งเพื่อดูยอด'}
      </p>
      <div ref={box}>
        <svg width={width} height={HEIGHT} role="group" aria-label={title}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={LEFT} x2={width} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
              <text x={LEFT - 6} y={y(t) + 4} textAnchor="end">
                {formatAxis(t, Math.max(max, -min))}
              </text>
            </g>
          ))}
          {buckets.map((b, i) => {
            const x0 = LEFT + band * i
            return (
              <g key={b.title}>
                {active === i && <rect x={x0} y={TOP} width={band} height={HEIGHT - TOP - BOTTOM} className="band" />}
                {series.map((s, k) => {
                  const v = b[s.key]
                  if (v === 0) return null
                  return (
                    <path
                      key={s.key} fill={v < 0 ? s.negative : s.color}
                      d={barPath(x0 + (band - groupW) / 2 + k * (barW + 2), barW, y(0), y(v))}
                    />
                  )
                })}
                {i % labelEvery === 0 && (
                  <text x={x0 + band / 2} y={HEIGHT - 5} textAnchor="middle">
                    {b.label}
                  </text>
                )}
                <rect
                  x={x0} y={0} width={band} height={HEIGHT} fill="transparent" tabIndex={0} role="button"
                  aria-label={`${b.title}: ${series.map((s) => `${s.label} ${show(s, b[s.key])}`).join(', ')}`}
                  onClick={() => setActive(i)} onFocus={() => setActive(i)} onPointerEnter={() => setActive(i)}
                />
              </g>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
