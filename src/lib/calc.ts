import { addDays, formatDate, makeDate, MONTHS_FULL, MONTHS_SHORT, parts, weekdayMon0 } from './date'
import { sumMoney } from './money'
import type { DateStr, Item } from './types'

/* ---------- สูตรต่อชิ้น ---------- */

/** ต้นทุน = ราคาซื้อ + ค่าใช้จ่ายเพิ่ม */
export function costOf(item: Pick<Item, 'buyPrice' | 'extraCost'>): number {
  return sumMoney([item.buyPrice, item.extraCost])
}

/** กำไรขาดทุน = ราคาขาย - ค่าใช้จ่ายตอนขาย - ต้นทุน (null ถ้ายังไม่ขาย) */
export function profitOf(item: Pick<Item, 'buyPrice' | 'extraCost' | 'sale'>): number | null {
  if (!item.sale) return null
  return sumMoney([item.sale.price, -item.sale.cost, -costOf(item)])
}

/* ---------- ภาพรวมหน้าแรก ---------- */

export interface Overview {
  stockCount: number
  /** ผลรวมต้นทุนของชิ้นที่ยังไม่ขาย */
  stockCost: number
  /** ผลรวมต้นทุนของทุกชิ้นที่เคยซื้อ */
  totalCost: number
  /** ผลรวมกำไรขาดทุนของชิ้นที่ขายแล้ว */
  totalProfit: number
  soldCount: number
}

export function overview(items: Item[]): Overview {
  const stock = items.filter((i) => !i.sale)
  const sold = items.filter((i) => i.sale)
  return {
    stockCount: stock.length,
    stockCost: sumMoney(stock.map(costOf)),
    totalCost: sumMoney(items.map(costOf)),
    totalProfit: sumMoney(sold.map((i) => profitOf(i)!)),
    soldCount: sold.length,
  }
}

/* ---------- ช่วงเวลา ---------- */

export type PeriodKind = 'week' | 'month' | 'year'

/** ช่วงวันที่ รวมวันแรกและวันสุดท้าย */
export interface Range {
  start: DateStr
  end: DateStr
}

export function periodRange(kind: PeriodKind, date: DateStr): Range {
  const { year, month } = parts(date)
  if (kind === 'week') {
    const start = addDays(date, -weekdayMon0(date))
    return { start, end: addDays(start, 6) }
  }
  if (kind === 'month') return { start: makeDate(year, month, 1), end: makeDate(year, month + 1, 0) }
  return { start: makeDate(year, 1, 1), end: makeDate(year, 12, 31) }
}

/** เลื่อนไปช่วงก่อนหน้า (-1) หรือถัดไป (+1) คืนวันแรกของช่วงนั้น */
export function shiftPeriod(kind: PeriodKind, date: DateStr, n: number): DateStr {
  const { start } = periodRange(kind, date)
  const { year, month } = parts(start)
  if (kind === 'week') return addDays(start, 7 * n)
  if (kind === 'month') return makeDate(year, month + n, 1)
  return makeDate(year + n, 1, 1)
}

export function periodLabel(kind: PeriodKind, date: DateStr): string {
  const { start, end } = periodRange(kind, date)
  const a = parts(start)
  const b = parts(end)
  if (kind === 'year') return `ปี ${a.year + 543}`
  if (kind === 'month') return `${MONTHS_FULL[a.month - 1]} ${a.year + 543}`
  if (a.year !== b.year) return `${formatDate(start)} – ${formatDate(end)}`
  if (a.month !== b.month) return `${a.day} ${MONTHS_SHORT[a.month - 1]} – ${formatDate(end)}`
  return `${a.day}–${formatDate(end)}`
}

export interface Totals {
  /** ต้นทุนของชิ้นที่ซื้อในช่วงนี้ (นับตามวันที่ซื้อ) */
  bought: number
  boughtCount: number
  /** ราคาขายรวมของชิ้นที่ขายในช่วงนี้ (นับตามวันที่ขาย) */
  sold: number
  soldCount: number
  /** กำไรขาดทุนของชิ้นที่ขายในช่วงนี้ (นับตามวันที่ขาย) */
  profit: number
}

const within = (date: DateStr, r: Range) => date >= r.start && date <= r.end

export function summarize(items: Item[], range: Range): Totals {
  const bought = items.filter((i) => within(i.buyDate, range))
  const sold = items.filter((i) => i.sale && within(i.sale.date, range))
  return {
    bought: sumMoney(bought.map(costOf)),
    boughtCount: bought.length,
    sold: sumMoney(sold.map((i) => i.sale!.price)),
    soldCount: sold.length,
    profit: sumMoney(sold.map((i) => profitOf(i)!)),
  }
}

export interface Bucket extends Totals {
  /** ป้ายสั้นใต้กราฟ */
  label: string
  /** ป้ายเต็มตอนแตะดู */
  title: string
}

const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา']

/**
 * แบ่งช่วงเป็นแท่งกราฟ: สัปดาห์ = รายวัน, เดือน = รายสัปดาห์ (จันทร์ถึงอาทิตย์ ตัดที่ขอบเดือน), ปี = รายเดือน
 */
export function buckets(items: Item[], kind: PeriodKind, date: DateStr): Bucket[] {
  const { start, end } = periodRange(kind, date)
  const { year, month } = parts(start)
  const out: Bucket[] = []

  if (kind === 'week') {
    for (let i = 0; i < 7; i++) {
      const day = addDays(start, i)
      out.push({ label: WEEKDAYS[i], title: formatDate(day), ...summarize(items, { start: day, end: day }) })
    }
  } else if (kind === 'month') {
    for (let s = start; s <= end; ) {
      const sunday = periodRange('week', s).end
      const e = sunday < end ? sunday : end
      const from = parts(s).day
      const to = parts(e).day
      const label = from === to ? `${from}` : `${from}–${to}`
      out.push({
        label,
        title: `${label} ${MONTHS_SHORT[month - 1]} ${year + 543}`,
        ...summarize(items, { start: s, end: e }),
      })
      s = addDays(e, 1)
    }
  } else {
    for (let m = 1; m <= 12; m++) {
      out.push({
        label: MONTHS_SHORT[m - 1],
        title: `${MONTHS_FULL[m - 1]} ${year + 543}`,
        ...summarize(items, periodRange('month', makeDate(year, m, 1))),
      })
    }
  }
  return out
}
