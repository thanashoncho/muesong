import { describe, expect, it } from 'vitest'
import { formatDate, isValidDate, today } from './date'
import { formatBaht, formatProfit, parseMoney } from './money'

describe('แสดงเงิน', () => {
  it('บาทมีลูกน้ำ และแสดงสตางค์เฉพาะเมื่อมีเศษ', () => {
    expect(formatBaht(1250)).toBe('฿1,250')
    expect(formatBaht(99.5)).toBe('฿99.50')
    expect(formatBaht(0)).toBe('฿0')
    expect(formatBaht(-1250)).toBe('-฿1,250')
  })
  it('กำไรมี + ขาดทุนมี - เท่าทุนไม่มีเครื่องหมาย', () => {
    expect(formatProfit(1250)).toBe('+฿1,250')
    expect(formatProfit(-80)).toBe('-฿80')
    expect(formatProfit(0)).toBe('฿0')
  })
})

describe('อ่านจำนวนเงิน', () => {
  it('รับลูกน้ำ ฿ ช่องว่าง และเลขไทย', () => {
    expect(parseMoney('1,250')).toBe(1250)
    expect(parseMoney('฿ 1,250.50')).toBe(1250.5)
    expect(parseMoney('๑๒๕๐')).toBe(1250)
    expect(parseMoney('12.')).toBe(12)
    expect(parseMoney('0')).toBe(0)
  })
  it('ว่างได้ null และค่าที่ใช้ไม่ได้ได้ NaN', () => {
    expect(parseMoney('  ')).toBeNull()
    for (const bad of ['-5', 'abc', '1.234', '1.2.3', '.', '9999999999']) expect(parseMoney(bad)).toBeNaN()
  })
})

describe('วันที่', () => {
  it('ใช้วันตามเวลาเครื่อง', () => {
    expect(today(new Date(2026, 11, 26, 0, 30))).toBe('2026-12-26')
    expect(today(new Date(2026, 11, 26, 23, 59))).toBe('2026-12-26')
  })
  it('แสดงปี พ.ศ.', () => expect(formatDate('2026-12-26')).toBe('26 ธ.ค. 2569'))
  it('ตรวจวันที่ที่ไม่มีจริง', () => {
    expect(isValidDate('2028-02-29')).toBe(true)
    expect(isValidDate('2027-02-29')).toBe(false)
    expect(isValidDate('')).toBe(false)
  })
})
