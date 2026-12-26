import { describe, expect, it } from 'vitest'
import { buckets, costOf, overview, periodLabel, periodRange, profitOf, shiftPeriod, summarize } from './calc'
import type { Item } from './types'

let n = 0
function item(p: Partial<Item> = {}): Item {
  n++
  return {
    id: `t${n}`, name: `ชิ้น ${n}`, category: '', buyPrice: 100, buyDate: '2026-12-01', extraCost: 0,
    note: '', askPrice: null, photoId: null, thumb: null, sale: null, createdAt: n, updatedAt: n, ...p,
  }
}

describe('สูตรต่อชิ้น', () => {
  it('ต้นทุน = ราคาซื้อ + ค่าใช้จ่ายเพิ่ม', () => {
    expect(costOf(item({ buyPrice: 1000, extraCost: 250 }))).toBe(1250)
  })
  it('กำไร = ราคาขาย - ค่าใช้จ่ายตอนขาย - ต้นทุน', () => {
    const i = item({ buyPrice: 1000, extraCost: 250, sale: { price: 2000, date: '2026-12-05', cost: 60 } })
    expect(profitOf(i)).toBe(690)
  })
  it('ขาดทุนเป็นค่าลบ', () => {
    expect(profitOf(item({ buyPrice: 500, extraCost: 50, sale: { price: 400, date: '2026-12-05', cost: 40 } }))).toBe(-190)
  })
  it('เท่าทุนได้ 0 พอดี', () => {
    expect(profitOf(item({ buyPrice: 100, extraCost: 20, sale: { price: 150, date: '2026-12-05', cost: 30 } }))).toBe(0)
  })
  it('ขายได้ 0 บาท (แจกฟรี) ถือว่าขายแล้วและขาดทุนเท่าต้นทุน', () => {
    expect(profitOf(item({ buyPrice: 100, sale: { price: 0, date: '2026-12-05', cost: 0 } }))).toBe(-100)
  })
  it('ยังไม่ขายไม่มีกำไรขาดทุน', () => {
    expect(profitOf(item())).toBeNull()
  })
  it('สตางค์ไม่เพี้ยน', () => {
    expect(costOf(item({ buyPrice: 0.1, extraCost: 0.2 }))).toBe(0.3)
    expect(profitOf(item({ buyPrice: 0.1, extraCost: 0.2, sale: { price: 1.1, date: '2026-12-05', cost: 0.7 } }))).toBe(0.1)
  })
})

describe('ภาพรวมหน้าแรก', () => {
  it('ไม่มีสินค้า', () => {
    expect(overview([])).toEqual({ stockCount: 0, stockCost: 0, totalCost: 0, totalProfit: 0, soldCount: 0 })
  })
  it('เงินทุนคงเหลือนับเฉพาะที่ยังไม่ขาย เงินทุนทั้งหมดนับทุกชิ้น กำไรหักลบขาดทุน', () => {
    const items = [
      item({ buyPrice: 1000, extraCost: 100 }),
      item({ buyPrice: 300 }),
      item({ buyPrice: 500, sale: { price: 900, date: '2026-12-05', cost: 50 } }),
      item({ buyPrice: 200, sale: { price: 100, date: '2026-12-06', cost: 0 } }),
    ]
    expect(overview(items)).toEqual({ stockCount: 2, stockCost: 1400, totalCost: 2100, totalProfit: 250, soldCount: 2 })
  })
})

describe('ขอบเขตช่วงเวลา', () => {
  it('สัปดาห์เริ่มวันจันทร์จบวันอาทิตย์', () => {
    const week = { start: '2026-12-21', end: '2026-12-27' }
    expect(periodRange('week', '2026-12-21')).toEqual(week) // จันทร์
    expect(periodRange('week', '2026-12-26')).toEqual(week) // เสาร์
    expect(periodRange('week', '2026-12-27')).toEqual(week) // อาทิตย์
    expect(periodRange('week', '2026-12-28').start).toBe('2026-12-28') // จันทร์ถัดไป
  })
  it('สัปดาห์ข้ามปี', () => {
    expect(periodRange('week', '2027-01-01')).toEqual({ start: '2026-12-28', end: '2027-01-03' })
  })
  it('เดือน รวมกุมภาพันธ์ปีอธิกสุรทิน', () => {
    expect(periodRange('month', '2026-12-26')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(periodRange('month', '2027-02-10').end).toBe('2027-02-28')
    expect(periodRange('month', '2028-02-10').end).toBe('2028-02-29')
  })
  it('ปี', () => {
    expect(periodRange('year', '2026-06-15')).toEqual({ start: '2026-01-01', end: '2026-12-31' })
  })
  it('เลื่อนช่วง ข้ามปีได้ และไม่ข้ามเดือนสั้น', () => {
    expect(shiftPeriod('week', '2027-01-01', -1)).toBe('2026-12-21')
    expect(shiftPeriod('month', '2027-01-15', -1)).toBe('2026-12-01')
    expect(shiftPeriod('month', '2027-03-31', -1)).toBe('2027-02-01')
    expect(shiftPeriod('month', '2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftPeriod('year', '2026-12-26', -1)).toBe('2025-01-01')
  })
  it('ชื่อช่วงเป็นปี พ.ศ.', () => {
    expect(periodLabel('week', '2026-12-26')).toBe('21–27 ธ.ค. 2569')
    expect(periodLabel('week', '2026-10-01')).toBe('28 ก.ย. – 4 ต.ค. 2569')
    expect(periodLabel('week', '2027-01-01')).toBe('28 ธ.ค. 2569 – 3 ม.ค. 2570')
    expect(periodLabel('month', '2026-12-26')).toBe('ธันวาคม 2569')
    expect(periodLabel('year', '2026-12-26')).toBe('ปี 2569')
  })
})

describe('สรุปตามช่วงเวลา', () => {
  // ซื้อเดือน พ.ย. ขายเดือน ธ.ค.
  const crossMonth = item({
    buyPrice: 1000, extraCost: 100, buyDate: '2026-11-20', sale: { price: 1500, date: '2026-12-22', cost: 50 },
  })
  const unsold = item({ buyPrice: 200, buyDate: '2026-12-27' })
  const loss = item({ buyPrice: 300, buyDate: '2026-12-21', sale: { price: 250, date: '2026-12-27', cost: 0 } })
  const items = [crossMonth, unsold, loss]

  it('ยอดซื้อนับตามวันที่ซื้อ ยอดขายและกำไรนับตามวันที่ขาย', () => {
    expect(summarize(items, periodRange('month', '2026-11-01'))).toEqual({
      bought: 1100, boughtCount: 1, sold: 0, soldCount: 0, profit: 0,
    })
    expect(summarize(items, periodRange('month', '2026-12-01'))).toEqual({
      bought: 500, boughtCount: 2, sold: 1750, soldCount: 2, profit: 300,
    })
  })
  it('นับวันแรกและวันสุดท้ายของสัปดาห์ แต่ไม่ล้นไปสัปดาห์ถัดไป', () => {
    expect(summarize(items, periodRange('week', '2026-12-24'))).toEqual({
      bought: 500, boughtCount: 2, sold: 1750, soldCount: 2, profit: 300,
    })
    expect(summarize(items, periodRange('week', '2026-12-28')).soldCount).toBe(0)
  })
  it('แท่งกราฟรวมกันเท่ากับยอดของช่วงเสมอ', () => {
    for (const kind of ['week', 'month', 'year'] as const) {
      const total = summarize(items, periodRange(kind, '2026-12-24'))
      const bars = buckets(items, kind, '2026-12-24')
      for (const key of ['bought', 'sold', 'profit', 'soldCount', 'boughtCount'] as const) {
        expect(bars.reduce((s, b) => s + b[key], 0)).toBe(total[key])
      }
    }
  })
  it('จำนวนและป้ายของแท่งกราฟ', () => {
    expect(buckets([], 'week', '2026-12-24').map((b) => b.label)).toEqual(['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'])
    expect(buckets([], 'month', '2026-12-24').map((b) => b.label)).toEqual(['1–6', '7–13', '14–20', '21–27', '28–31'])
    expect(buckets([], 'month', '2026-02-01').map((b) => b.label)).toEqual(['1', '2–8', '9–15', '16–22', '23–28'])
    expect(buckets([], 'year', '2026-12-24')).toHaveLength(12)
  })
})
