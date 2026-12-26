import type { Item, Photo } from './types'

const DB_NAME = 'muesong'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('items', { keyPath: 'id' })
      req.result.createObjectStore('photos', { keyPath: 'id' })
    }
    req.onsuccess = () => {
      const db = req.result
      db.onclose = () => (dbPromise = null)
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }
    req.onerror = () => reject(req.error)
  }).catch((e) => {
    dbPromise = null
    throw e
  })
  return dbPromise
}

type Stores = 'items' | 'photos'

/** iOS อาจตัดการเชื่อมต่อฐานข้อมูลเมื่อพับแอปไว้นาน จึงเปิดใหม่แล้วลองอีกครั้ง */
async function begin(stores: Stores[], mode: IDBTransactionMode): Promise<IDBTransaction> {
  try {
    return (await open()).transaction(stores, mode)
  } catch {
    dbPromise = null
    return (await open()).transaction(stores, mode)
  }
}

/** สำเร็จเมื่อทั้ง transaction เขียนครบ ถ้าพลาดจุดใดจะไม่มีอะไรถูกบันทึกเลย */
async function run<T>(
  stores: Stores[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
  const tx = await begin(stores, mode)
  return new Promise<T>((resolve, reject) => {
    const fail = () => reject(tx.error ?? new Error('บันทึกฐานข้อมูลไม่สำเร็จ'))
    tx.onabort = fail
    tx.onerror = fail
    const req = work(tx)
    tx.oncomplete = () => resolve(req ? req.result : (undefined as T))
  })
}

export const getItems = () =>
  run<Item[]>(['items'], 'readonly', (tx) => tx.objectStore('items').getAll())

export const getPhoto = (id: string) =>
  run<Photo | undefined>(['photos'], 'readonly', (tx) => tx.objectStore('photos').get(id))

/** บันทึกสินค้า พร้อมเพิ่มรูปใหม่และลบรูปเก่าในคราวเดียว */
export const putItem = (item: Item, change: { add?: Photo; removeId?: string | null } = {}) =>
  run<void>(['items', 'photos'], 'readwrite', (tx) => {
    if (change.removeId) tx.objectStore('photos').delete(change.removeId)
    if (change.add) tx.objectStore('photos').put(change.add)
    tx.objectStore('items').put(item)
  })

export const removeItem = (item: Item) =>
  run<void>(['items', 'photos'], 'readwrite', (tx) => {
    tx.objectStore('items').delete(item.id)
    if (item.photoId) tx.objectStore('photos').delete(item.photoId)
  })

const addPhoto = (photo: Photo) =>
  run<void>(['photos'], 'readwrite', (tx) => void tx.objectStore('photos').put(photo))

const photoKeys = () =>
  run<IDBValidKey[]>(['photos'], 'readonly', (tx) => tx.objectStore('photos').getAllKeys())

const deletePhotos = (ids: IDBValidKey[]) =>
  run<void>(['photos'], 'readwrite', (tx) => {
    for (const id of ids) tx.objectStore('photos').delete(id)
  })

/**
 * แทนที่ข้อมูลทั้งหมดตอนกู้คืน
 * เขียนรูปใหม่ (ใช้ id ใหม่) ทีละรูปก่อน แล้วค่อยสลับรายการในขั้นเดียว
 * ถ้าพลาดกลางทาง ข้อมูลเดิมยังอยู่ครบ
 */
export async function replaceAll(items: Item[], readPhoto: (photoId: string) => Promise<Photo>): Promise<Item[]> {
  const oldKeys = await photoKeys()
  const added: string[] = []
  const next: Item[] = []
  try {
    for (const item of items) {
      if (!item.photoId) {
        next.push(item)
        continue
      }
      const id = crypto.randomUUID()
      await addPhoto({ ...(await readPhoto(item.photoId)), id })
      added.push(id)
      next.push({ ...item, photoId: id })
    }
    await run<void>(['items', 'photos'], 'readwrite', (tx) => {
      const store = tx.objectStore('items')
      store.clear()
      for (const item of next) store.put(item)
      for (const key of oldKeys) tx.objectStore('photos').delete(key)
    })
  } catch (e) {
    await deletePhotos(added).catch(() => {})
    throw e
  }
  return next
}
