import { useMemo, useState } from 'react'
import { BarChart, type Series } from '../components/BarChart'
import { Icon } from '../components/Icon'
import { Profit, Segmented, Tile } from '../components/ui'
import { buckets, periodLabel, periodRange, type PeriodKind, shiftPeriod, summarize } from '../lib/calc'
import { today } from '../lib/date'
import { formatBaht } from '../lib/money'
import { useItems } from '../store'

const KINDS: [PeriodKind, string][] = [
  ['week', 'สัปดาห์'],
  ['month', 'เดือน'],
  ['year', 'ปี'],
]
const NOW_LABEL = { week: 'สัปดาห์นี้', month: 'เดือนนี้', year: 'ปีนี้' }

const FLOW: Series[] = [
  { key: 'bought', label: 'ซื้อเข้า', color: 'var(--series-buy)' },
  { key: 'sold', label: 'ขาย', color: 'var(--series-sell)' },
]
const PROFIT: Series[] = [
  { key: 'profit', label: 'กำไรขาดทุน', color: 'var(--mark-gain)', negative: 'var(--mark-loss)' },
]

/** จำช่วงที่ดูอยู่เมื่อสลับไปหน้าอื่นแล้วกลับมา */
let remembered: { kind: PeriodKind; date: string } | null = null

export function Summary() {
  const items = useItems()
  const [{ kind, date }, setState] = useState(() => remembered ?? { kind: 'month' as PeriodKind, date: today() })
  const go = (next: { kind: PeriodKind; date: string }) => {
    remembered = next
    setState(next)
  }

  const range = periodRange(kind, date)
  const isCurrent = range.end >= today()
  const t = summarize(items, range)
  const bars = useMemo(() => buckets(items, kind, date), [items, kind, date])
  const empty = t.boughtCount === 0 && t.soldCount === 0

  return (
    <main>
      <h1 className="page-title">สรุปยอด</h1>
      <Segmented
        label="ช่วงเวลา" options={KINDS} value={kind}
        // เปลี่ยนแบบช่วงแล้วยังอยู่ใกล้ช่วงเดิม แต่ถ้ากำลังดูช่วงปัจจุบันให้ยึดวันนี้
        onChange={(k) => go({ kind: k, date: isCurrent ? today() : range.start })}
      />
      <div className="period">
        <button className="icon-btn" aria-label="ช่วงก่อนหน้า" onClick={() => go({ kind, date: shiftPeriod(kind, date, -1) })}>
          <Icon name="back" />
        </button>
        <div>
          <strong aria-live="polite">{periodLabel(kind, date)}</strong>
          {isCurrent ? (
            <span>{NOW_LABEL[kind]}</span>
          ) : (
            <button className="link-btn" onClick={() => go({ kind, date: today() })}>
              กลับมา{NOW_LABEL[kind]}
            </button>
          )}
        </div>
        <button
          className="icon-btn" aria-label="ช่วงถัดไป" disabled={isCurrent}
          onClick={() => go({ kind, date: shiftPeriod(kind, date, 1) })}
        >
          <Icon name="next" />
        </button>
      </div>

      <div className="card profit-hero">
        <span>กำไรขาดทุน</span>
        <Profit value={t.profit} />
        <span>ขายได้ {t.soldCount.toLocaleString('en-US')} ชิ้น</span>
      </div>
      <dl className="tiles">
        <Tile label="ยอดซื้อเข้า" value={t.bought} note={`${t.boughtCount.toLocaleString('en-US')} ชิ้น รวมค่าใช้จ่ายเพิ่ม`} />
        <Tile label="ยอดขาย" value={t.sold} note="ก่อนหักค่าใช้จ่ายตอนขาย" />
      </dl>

      {empty ? (
        <div className="empty">
          <p>ช่วงนี้ไม่มีการซื้อหรือขาย ลองเลื่อนดูช่วงก่อนหน้า</p>
        </div>
      ) : (
        <>
          <BarChart title="กำไรขาดทุน" buckets={bars} series={PROFIT} />
          <BarChart title="ซื้อเข้าและขาย" buckets={bars} series={FLOW} />
          <details className="card table-card">
            <summary>ดูเป็นตาราง</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">ช่วง</th>
                  <th scope="col">ซื้อเข้า</th>
                  <th scope="col">ขาย</th>
                  <th scope="col">กำไร</th>
                  <th scope="col">ชิ้น</th>
                </tr>
              </thead>
              <tbody>
                {bars.map((b) => (
                  <tr key={b.title}>
                    <th scope="row">{b.label}</th>
                    <td>{formatBaht(b.bought)}</td>
                    <td>{formatBaht(b.sold)}</td>
                    <td>
                      <Profit value={b.profit} />
                    </td>
                    <td>{b.soldCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </main>
  )
}
