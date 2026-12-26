import type { DateStr } from './types'

export const MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
]
export const MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
]

const pad = (n: number, len = 2) => String(n).padStart(len, '0')

/** สร้างวันที่จาก ปี ค.ศ. เดือน (1-12) วัน โดยทบข้ามเดือนให้เอง เช่น (2026, 13, 1) = 2027-01-01 */
export function makeDate(year: number, month: number, day: number): DateStr {
  const d = new Date(Date.UTC(year, month - 1, day))
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function parts(date: DateStr): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number)
  return { year, month, day }
}

/** วันนี้ตามเวลาในเครื่อง ไม่ใช่ UTC ไม่อย่างนั้นช่วงเช้าในไทยจะได้วันเมื่อวาน */
export function today(now = new Date()): DateStr {
  return makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function isValidDate(value: unknown): value is DateStr {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const { year, month, day } = parts(value)
  return makeDate(year, month, day) === value
}

export function addDays(date: DateStr, n: number): DateStr {
  const { year, month, day } = parts(date)
  return makeDate(year, month, day + n)
}

/** จันทร์ = 0 ... อาทิตย์ = 6 */
export function weekdayMon0(date: DateStr): number {
  const { year, month, day } = parts(date)
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7
}

/** 26 ธ.ค. 2569 */
export function formatDate(date: DateStr): string {
  const { year, month, day } = parts(date)
  return `${day} ${MONTHS_SHORT[month - 1]} ${year + 543}`
}
