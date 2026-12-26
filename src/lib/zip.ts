/**
 * ZIP แบบไม่บีบอัด (รูป JPEG บีบอัดอยู่แล้ว) เขียนเองเพื่อไม่ต้องโหลดทุกรูปเข้าหน่วยความจำพร้อมกัน
 * ไฟล์ที่ได้เปิดดูรูปบนคอมพิวเตอร์ได้ตามปกติ
 */
type Bytes = Uint8Array<ArrayBuffer>

const TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const END = 0x06054b50
/** 1 ม.ค. 1980 */
const DOS_DATE = 0x21

export class ZipWriter {
  private parts: Blob[] = []
  private central: Bytes[] = []
  private offset = 0

  add(name: string, data: Bytes) {
    const nameBytes = new TextEncoder().encode(name)
    const crc = crc32(data)

    const local = new Uint8Array(30 + nameBytes.length)
    const l = new DataView(local.buffer)
    l.setUint32(0, LOCAL, true)
    l.setUint16(4, 20, true)
    l.setUint16(6, 0x0800, true)
    l.setUint16(12, DOS_DATE, true)
    l.setUint32(14, crc, true)
    l.setUint32(18, data.length, true)
    l.setUint32(22, data.length, true)
    l.setUint16(26, nameBytes.length, true)
    local.set(nameBytes, 30)

    const central = new Uint8Array(46 + nameBytes.length)
    const c = new DataView(central.buffer)
    c.setUint32(0, CENTRAL, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, 0x0800, true)
    c.setUint16(14, DOS_DATE, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, data.length, true)
    c.setUint32(24, data.length, true)
    c.setUint16(28, nameBytes.length, true)
    c.setUint32(42, this.offset, true)
    central.set(nameBytes, 46)

    this.parts.push(new Blob([local, data]))
    this.central.push(central)
    this.offset += local.length + data.length
  }

  finish(): Blob {
    const size = this.central.reduce((s, c) => s + c.length, 0)
    const end = new Uint8Array(22)
    const e = new DataView(end.buffer)
    e.setUint32(0, END, true)
    e.setUint16(8, this.central.length, true)
    e.setUint16(10, this.central.length, true)
    e.setUint32(12, size, true)
    e.setUint32(16, this.offset, true)
    return new Blob([...this.parts, ...this.central, end], { type: 'application/zip' })
  }
}

const bytesOf = async (b: Blob): Promise<Bytes> => new Uint8Array(await b.arrayBuffer())

/** คืนฟังก์ชันอ่านทีละไฟล์ ตรวจ CRC ทุกครั้งเพื่อจับไฟล์ที่เสียหาย */
export async function openZip(file: Blob): Promise<{ names: Set<string>; read: (name: string) => Promise<Bytes> }> {
  const bad = () => new Error('ไฟล์สำรองเสียหายหรือไม่ใช่ไฟล์ของแอปนี้')
  const tailStart = Math.max(0, file.size - 65557)
  const tail = await bytesOf(file.slice(tailStart))
  const t = new DataView(tail.buffer)
  let at = tail.length - 22
  while (at >= 0 && t.getUint32(at, true) !== END) at--
  if (at < 0) throw bad()

  const count = t.getUint16(at + 10, true)
  const dirSize = t.getUint32(at + 12, true)
  const dirOffset = t.getUint32(at + 16, true)
  if (dirOffset + dirSize > file.size) throw bad()
  const dir = await bytesOf(file.slice(dirOffset, dirOffset + dirSize))
  const d = new DataView(dir.buffer)

  const entries = new Map<string, { method: number; crc: number; size: number; offset: number }>()
  let p = 0
  for (let i = 0; i < count; i++) {
    if (p + 46 > dir.length || d.getUint32(p, true) !== CENTRAL) throw bad()
    const nameLen = d.getUint16(p + 28, true)
    entries.set(new TextDecoder().decode(dir.subarray(p + 46, p + 46 + nameLen)), {
      method: d.getUint16(p + 10, true),
      crc: d.getUint32(p + 16, true),
      size: d.getUint32(p + 20, true),
      offset: d.getUint32(p + 42, true),
    })
    p += 46 + nameLen + d.getUint16(p + 30, true) + d.getUint16(p + 32, true)
  }

  return {
    names: new Set(entries.keys()),
    async read(name) {
      const entry = entries.get(name)
      if (!entry || entry.method !== 0) throw bad()
      const head = await bytesOf(file.slice(entry.offset, entry.offset + 30))
      const h = new DataView(head.buffer)
      if (head.length < 30 || h.getUint32(0, true) !== LOCAL) throw bad()
      const start = entry.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true)
      const data = await bytesOf(file.slice(start, start + entry.size))
      if (data.length !== entry.size || crc32(data) !== entry.crc) throw bad()
      return data
    },
  }
}
