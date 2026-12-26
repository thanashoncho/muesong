const MAX = 1_000_000_000

/** รวมเงินเป็นหน่วยสตางค์ก่อน เพื่อไม่ให้ทศนิยมเพี้ยน (0.1 + 0.2) */
export function sumMoney(values: Iterable<number>): number {
  let satang = 0
  for (const v of values) satang += Math.round(v * 100)
  return satang / 100
}

/** ฿1,250 และแสดงสตางค์เฉพาะเมื่อมีเศษ เช่น ฿99.50 */
export function formatBaht(value: number): string {
  const satang = Math.round(Math.abs(value) * 100)
  const digits = satang % 100 === 0 ? 0 : 2
  const text = (satang / 100).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return `${value < 0 && satang > 0 ? '-' : ''}฿${text}`
}

/** กำไรขาดทุน มีเครื่องหมาย + หรือ - กำกับเสมอ ยกเว้นเท่าทุน */
export function formatProfit(value: number): string {
  return value > 0 ? `+${formatBaht(value)}` : formatBaht(value)
}

/** ตัวเลขสั้นสำหรับแกนกราฟ */
export function formatAxis(value: number, max: number): string {
  if (value === 0) return '0'
  if (max >= 1_000_000) return `${+(value / 1_000_000).toFixed(2)}M`
  if (max >= 10_000) return `${+(value / 1000).toFixed(1)}K`
  return value.toLocaleString('en-US')
}

/**
 * อ่านจำนวนเงินจากช่องกรอก รองรับลูกน้ำ ฿ และเลขไทย
 * คืน null ถ้าว่าง และ NaN ถ้าอ่านไม่ออกหรือติดลบ
 */
export function parseMoney(input: string): number | null {
  const text = input
    .replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))
    .replace(/[\s,฿]/g, '')
  if (text === '') return null
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return NaN
  const value = Number(text)
  return value < MAX ? value : NaN
}

/** ค่าสำหรับใส่กลับในช่องกรอก */
export function moneyInput(value: number | null): string {
  return value === null ? '' : String(value)
}
