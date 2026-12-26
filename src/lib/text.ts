import { costOf, profitOf } from './calc'
import { formatBaht } from './money'
import type { Item } from './types'

/* ---------- CSV ---------- */

function cell(value: string | number | null): string {
  if (value === null) return ''
  if (typeof value === 'number') return String(value)
  // ข้อความที่ขึ้นต้นแบบสูตร Excel จะถูกคำนวณเป็นสูตร จึงเติม ' นำหน้า
  const safe = /^[=+\-@\t]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** มี BOM นำหน้าเพื่อให้ Excel รู้ว่าเป็น UTF-8 ภาษาไทยจึงไม่เพี้ยน */
export function toCsv(items: Item[]): string {
  const rows: (string | number | null)[][] = [
    [
      'ชื่อ', 'หมวดหมู่', 'สถานะ', 'วันที่ซื้อ', 'ราคาซื้อ', 'ค่าใช้จ่ายเพิ่ม', 'ต้นทุน',
      'วันที่ขาย', 'ราคาขาย', 'ค่าใช้จ่ายตอนขาย', 'กำไรขาดทุน', 'หมายเหตุ',
    ],
    ...items.map((i) => [
      i.name, i.category, i.sale ? 'ขายแล้ว' : 'คงเหลือ', i.buyDate, i.buyPrice, i.extraCost, costOf(i),
      i.sale?.date ?? null, i.sale?.price ?? null, i.sale?.cost ?? null, profitOf(i), i.note,
    ]),
  ]
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',') + '\r\n').join('')
}

/* ---------- ข้อความลงขาย ---------- */

export interface ListingOptions {
  category: boolean
  note: boolean
}

/** ไม่ใส่ราคาซื้อ ต้นทุน หรือวันที่ซื้อ เพราะผู้ซื้อจะเห็นข้อความนี้ */
export function listingText(items: Item[], options: ListingOptions): string {
  return items
    .map((item, i) => {
      const lines = [items.length > 1 ? `${i + 1}. ${item.name}` : item.name]
      if (item.askPrice !== null) lines.push(`ราคา ${formatBaht(item.askPrice)}`)
      if (options.category && item.category) lines.push(`หมวดหมู่: ${item.category}`)
      if (options.note && item.note) lines.push(`รายละเอียด: ${item.note}`)
      return lines.join('\n')
    })
    .join('\n\n')
}
