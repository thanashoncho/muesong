import { describe, expect, it } from 'vitest'
import { buildBackup, readBackup } from './backup'
import { listingText, toCsv } from './text'
import type { Item, Photo } from './types'
import { crc32, ZipWriter } from './zip'

const base: Item = {
  id: 'a', name: 'กล้องฟิล์ม', category: 'กล้อง', buyPrice: 1000, buyDate: '2026-12-01', extraCost: 250,
  note: 'มีรอยเล็กน้อย', askPrice: 1990, photoId: 'p1', thumb: 'data:image/jpeg;base64,AAAA', sale: null,
  createdAt: 1, updatedAt: 2,
}
const sold: Item = {
  ...base, id: 'b', name: 'เสื้อ, "วินเทจ"', photoId: null, thumb: null, askPrice: null, note: '-ซักแล้ว\nพร้อมส่ง',
  sale: { price: 900, date: '2026-12-20', cost: 40 },
}
const bytes = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7) % 256)
const photo: Photo = { id: 'p1', type: 'image/jpeg', data: bytes.buffer }
const getPhoto = async (id: string) => (id === 'p1' ? photo : undefined)

describe('สำรองและกู้คืน', () => {
  it('CRC32 ตรงค่ามาตรฐาน', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
  it('ได้ข้อมูลและรูปกลับมาครบทุกไบต์', async () => {
    const backup = await readBackup(await buildBackup([base, sold], getPhoto))
    expect(backup.items).toEqual([base, sold])
    expect(new Uint8Array((await backup.readPhoto('p1')).data)).toEqual(bytes)
  })
  it('สำรองตอนยังไม่มีสินค้าได้', async () => {
    expect((await readBackup(await buildBackup([], getPhoto))).items).toEqual([])
  })
  it('ปฏิเสธไฟล์ที่ไม่ใช่ไฟล์สำรอง ไฟล์ขาด และไฟล์ที่ข้อมูลรูปเพี้ยน', async () => {
    await expect(readBackup(new Blob(['hello']))).rejects.toThrow()
    const good = new Uint8Array(await (await buildBackup([base], getPhoto)).arrayBuffer())
    await expect(readBackup(new Blob([good.slice(0, good.length - 40)]))).rejects.toThrow()
    const flipped = good.slice()
    flipped[2000] ^= 0xff
    await expect(readBackup(new Blob([flipped]))).rejects.toThrow('เสียหาย')
  })
  it('ปฏิเสธข้อมูลที่ผิดรูปแบบและไฟล์จากรุ่นใหม่กว่า', async () => {
    const make = (data: unknown) => {
      const zip = new ZipWriter()
      zip.add('data.json', new TextEncoder().encode(JSON.stringify(data)))
      return zip.finish()
    }
    const plain = { ...base, photoId: null }
    await expect(readBackup(make({ app: 'other', version: 1, items: [] }))).rejects.toThrow('ไม่ใช่ไฟล์สำรอง')
    await expect(readBackup(make({ app: 'muesong', version: 2, items: [] }))).rejects.toThrow('รุ่นใหม่กว่า')
    await expect(readBackup(make({ app: 'muesong', version: 1, items: [{ ...plain, buyPrice: 'x' }] }))).rejects.toThrow('ราคาซื้อ')
    await expect(readBackup(make({ app: 'muesong', version: 1, items: [{ ...plain, buyDate: '2026-02-31' }] }))).rejects.toThrow('วันที่ซื้อ')
    await expect(readBackup(make({ app: 'muesong', version: 1, items: [plain, plain] }))).rejects.toThrow('ซ้ำ')
  })
})

describe('CSV', () => {
  const csv = toCsv([base, sold])
  it('ขึ้นต้นด้วย BOM เพื่อให้ Excel อ่านภาษาไทยถูก', () => {
    expect([...new TextEncoder().encode(csv).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  })
  it('คำนวณและครอบเครื่องหมายถูกต้อง', () => {
    expect(csv).toContain('กล้องฟิล์ม,กล้อง,คงเหลือ,2026-12-01,1000,250,1250,,,,,มีรอยเล็กน้อย\r\n')
    expect(csv).toContain('"เสื้อ, ""วินเทจ""",กล้อง,ขายแล้ว,2026-12-01,1000,250,1250,2026-12-20,900,40,-390,"\'-ซักแล้ว\nพร้อมส่ง"\r\n')
  })
})

describe('ข้อความลงขาย', () => {
  it('ชิ้นเดียว', () => {
    expect(listingText([base], { category: true, note: true })).toBe(
      'กล้องฟิล์ม\nราคา ฿1,990\nหมวดหมู่: กล้อง\nรายละเอียด: มีรอยเล็กน้อย',
    )
  })
  it('หลายชิ้นใส่ลำดับ และไม่เปิดเผยราคาซื้อหรือต้นทุน', () => {
    const text = listingText([base, sold], { category: false, note: false })
    expect(text).toBe('1. กล้องฟิล์ม\nราคา ฿1,990\n\n2. เสื้อ, "วินเทจ"')
    expect(text).not.toMatch(/1,000|1,250/)
  })
})
