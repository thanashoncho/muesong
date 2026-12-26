import { isValidDate } from './date'
import type { Item, Photo, Sale } from './types'
import { openZip, ZipWriter } from './zip'

const APP = 'muesong'
const VERSION = 1

const photoPath = (id: string) => `photos/${id}.jpg`

/** รวมข้อมูลและรูปทั้งหมดเป็นไฟล์ ZIP ไฟล์เดียว อ่านรูปทีละรูปเพื่อประหยัดหน่วยความจำ */
export async function buildBackup(
  items: Item[],
  getPhoto: (id: string) => Promise<Photo | undefined>,
  now = new Date(),
): Promise<Blob> {
  const zip = new ZipWriter()
  const out: Item[] = []
  for (const item of items) {
    const photo = item.photoId ? await getPhoto(item.photoId) : undefined
    if (photo) zip.add(photoPath(photo.id), new Uint8Array(photo.data))
    out.push({ ...item, photoId: photo ? photo.id : null })
  }
  const json = JSON.stringify({ app: APP, version: VERSION, exportedAt: now.toISOString(), items: out })
  zip.add('data.json', new TextEncoder().encode(json))
  return zip.finish()
}

export interface Backup {
  exportedAt: string
  items: Item[]
  readPhoto: (photoId: string) => Promise<Photo>
}

/** อ่านและตรวจทั้งไฟล์ให้ผ่านก่อน ค่อยให้หน้าจอถามยืนยันแทนที่ข้อมูล */
export async function readBackup(file: Blob): Promise<Backup> {
  const zip = await openZip(file)
  if (!zip.names.has('data.json')) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปมือสอง')
  let data: unknown
  try {
    data = JSON.parse(new TextDecoder().decode(await zip.read('data.json')))
  } catch {
    throw new Error('อ่านข้อมูลในไฟล์สำรองไม่ได้ ไฟล์อาจเสียหาย')
  }
  if (!isObject(data) || data.app !== APP || !Array.isArray(data.items)) {
    throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปมือสอง')
  }
  if (typeof data.version !== 'number' || data.version > VERSION) {
    throw new Error('ไฟล์นี้มาจากแอปรุ่นใหม่กว่า กรุณาอัปเดตแอปก่อน')
  }

  const items = data.items.map(parseItem)
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new Error('ไฟล์สำรองมีรายการซ้ำกัน')

  const readPhoto = async (id: string): Promise<Photo> => ({
    id,
    type: 'image/jpeg',
    data: (await zip.read(photoPath(id))).buffer,
  })
  for (const item of items) if (item.photoId) await readPhoto(item.photoId)

  return { exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '', items, readPhoto }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function parseItem(raw: unknown, index: number): Item {
  const fail = (field: string): never => {
    throw new Error(`ไฟล์สำรองมีข้อมูลไม่ถูกต้อง (รายการที่ ${index + 1}: ${field})`)
  }
  if (!isObject(raw)) return fail('รูปแบบ')

  const money = (v: unknown, field: string): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fail(field)
  const date = (v: unknown, field: string): string => (isValidDate(v) ? v : fail(field))
  const text = (v: unknown): string => (typeof v === 'string' ? v : '')
  const time = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

  let sale: Sale | null = null
  if (isObject(raw.sale)) {
    sale = {
      price: money(raw.sale.price, 'ราคาขาย'),
      date: date(raw.sale.date, 'วันที่ขาย'),
      cost: money(raw.sale.cost, 'ค่าใช้จ่ายตอนขาย'),
    }
  }
  return {
    id: text(raw.id) || fail('รหัส'),
    name: text(raw.name) || fail('ชื่อ'),
    category: text(raw.category),
    buyPrice: money(raw.buyPrice, 'ราคาซื้อ'),
    buyDate: date(raw.buyDate, 'วันที่ซื้อ'),
    extraCost: money(raw.extraCost, 'ค่าใช้จ่ายเพิ่ม'),
    note: text(raw.note),
    askPrice: raw.askPrice == null ? null : money(raw.askPrice, 'ราคาลงขาย'),
    photoId: text(raw.photoId) || null,
    thumb: text(raw.thumb).startsWith('data:image/') ? text(raw.thumb) : null,
    sale,
    createdAt: time(raw.createdAt),
    updatedAt: time(raw.updatedAt),
  }
}
