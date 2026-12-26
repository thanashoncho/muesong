/** วันที่ตามเวลาเครื่อง รูปแบบ YYYY-MM-DD */
export type DateStr = string

export interface Sale {
  price: number
  date: DateStr
  /** ค่าใช้จ่ายตอนขาย เช่น ค่าส่ง ค่าธรรมเนียม */
  cost: number
}

export interface Item {
  id: string
  name: string
  category: string
  buyPrice: number
  buyDate: DateStr
  /** ค่าใช้จ่ายเพิ่ม เช่น ค่าซ่อม ค่าส่ง */
  extraCost: number
  note: string
  /** ราคาที่ใช้ในข้อความลงขาย */
  askPrice: number | null
  /** รูปเต็มอยู่ใน store "photos" */
  photoId: string | null
  /** รูปย่อเป็น data URL เพื่อให้รายการแสดงผลได้ทันที */
  thumb: string | null
  /** null = ยังไม่ขาย */
  sale: Sale | null
  createdAt: number
  updatedAt: number
}

export interface Photo {
  id: string
  type: string
  /** เก็บเป็น ArrayBuffer เพราะ Safari บางรุ่นเก็บ Blob ใน IndexedDB แล้วอ่านกลับไม่ได้ */
  data: ArrayBuffer
}
