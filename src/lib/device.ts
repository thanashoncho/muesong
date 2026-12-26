/* ---------- รูป ---------- */

const FULL_SIZE = 1280
const THUMB_SIZE = 168

export interface ResizedPhoto {
  data: ArrayBuffer
  thumb: string
}

function canvas(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!
  // รูป PNG โปร่งใสจะกลายเป็นพื้นดำเมื่อแปลงเป็น JPEG ถ้าไม่ปูพื้นขาวก่อน
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  return { c, ctx }
}

/** ย่อด้านยาวไม่เกิน 1280px เป็น JPEG และทำรูปย่อสี่เหลี่ยมจัตุรัสสำหรับรายการ */
export async function resizePhoto(file: Blob): Promise<ResizedPhoto> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    // ใช้ onload แทน decode() เพราะ decode() อาจค้างรอการวาดเฟรม
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('เปิดรูปนี้ไม่ได้ ลองเลือกรูปอื่น'))
      img.src = url
    })
    const { naturalWidth: w, naturalHeight: h } = img
    const scale = Math.min(1, FULL_SIZE / Math.max(w, h))
    const full = canvas(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)))
    full.ctx.drawImage(img, 0, 0, full.c.width, full.c.height)
    const blob = await new Promise<Blob | null>((r) => full.c.toBlob(r, 'image/jpeg', 0.82))
    if (!blob) throw new Error('ย่อรูปไม่สำเร็จ ลองใหม่อีกครั้ง')

    const side = Math.min(full.c.width, full.c.height)
    const thumb = canvas(THUMB_SIZE, THUMB_SIZE)
    thumb.ctx.drawImage(
      full.c, (full.c.width - side) / 2, (full.c.height - side) / 2, side, side, 0, 0, THUMB_SIZE, THUMB_SIZE,
    )
    return { data: await blob.arrayBuffer(), thumb: thumb.c.toDataURL('image/jpeg', 0.75) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/* ---------- ไฟล์ ---------- */

const isTouch = () => matchMedia('(pointer: coarse)').matches

/**
 * บน iPhone เปิดแผงแชร์เพื่อเลือก "บันทึกไปยังไฟล์" เพราะแอปบนหน้าจอโฮมดาวน์โหลดตรงๆ ไม่ค่อยได้
 * บนคอมพิวเตอร์ดาวน์โหลดตามปกติ คืน false ถ้าผู้ใช้กดยกเลิก
 */
export async function saveFile(file: File): Promise<boolean> {
  if (isTouch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/* ---------- เครื่อง ---------- */

export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** ขอให้ระบบไม่ลบข้อมูลทิ้งเมื่อพื้นที่เหลือน้อย */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    return false
  }
}
