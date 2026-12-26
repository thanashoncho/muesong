import { useSyncExternalStore } from 'react'
import * as db from './lib/db'
import type { ResizedPhoto } from './lib/device'
import { requestPersistence } from './lib/device'
import type { Backup } from './lib/backup'
import type { Item, Photo, Sale } from './lib/types'

/* ---------- รายการสินค้า: IndexedDB เป็นตัวจริง ตัวแปรนี้เป็นสำเนาสำหรับแสดงผล ---------- */

let items: Item[] = []
const listeners = new Set<() => void>()

function set(next: Item[]) {
  items = next
  listeners.forEach((l) => l())
}

export function useItems(): Item[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => items,
  )
}

export async function loadItems() {
  set(await db.getItems())
}

export type ItemDraft = Pick<Item, 'name' | 'category' | 'buyPrice' | 'buyDate' | 'extraCost' | 'note'>

/** photo: undefined = ไม่เปลี่ยน, null = ลบรูป */
export async function saveItem(existing: Item | null, draft: ItemDraft, photo?: ResizedPhoto | null): Promise<Item> {
  const now = Date.now()
  const base: Item = existing ?? {
    ...draft, id: crypto.randomUUID(), askPrice: null, photoId: null, thumb: null, sale: null, createdAt: now, updatedAt: now,
  }
  const next: Item = { ...base, ...draft, updatedAt: now }
  let add: Photo | undefined
  if (photo !== undefined) {
    if (photo) add = { id: crypto.randomUUID(), type: 'image/jpeg', data: photo.data }
    next.photoId = add?.id ?? null
    next.thumb = photo?.thumb ?? null
  }
  await db.putItem(next, { add, removeId: photo !== undefined ? existing?.photoId : null })
  set(existing ? items.map((i) => (i.id === next.id ? next : i)) : [...items, next])
  if (!existing) void requestPersistence()
  return next
}

async function patch(item: Item, change: Partial<Item>) {
  const next = { ...item, ...change, updatedAt: Date.now() }
  await db.putItem(next)
  set(items.map((i) => (i.id === next.id ? next : i)))
}

export const setSale = (item: Item, sale: Sale | null) => patch(item, { sale })
export const setAskPrice = (item: Item, askPrice: number | null) => patch(item, { askPrice })

export async function deleteItem(item: Item) {
  await db.removeItem(item)
  set(items.filter((i) => i.id !== item.id))
}

export async function restore(backup: Backup) {
  set(await db.replaceAll(backup.items, backup.readPhoto))
}

/* ---------- จำสถานะหน้าจอระหว่างเปลี่ยนหน้า ---------- */

export type Filter = 'all' | 'stock' | 'sold'
export const listView = { query: '', filter: 'all' as Filter, selecting: false, selected: new Set<string>() }

export function resetListView() {
  Object.assign(listView, { query: '', filter: 'all', selecting: false, selected: new Set() })
}

/* ---------- วันที่สำรองล่าสุด ---------- */

const BACKUP_KEY = 'muesong:lastBackup'
export const getLastBackup = (): string | null => localStorage.getItem(BACKUP_KEY)
export const setLastBackup = (date: string) => localStorage.setItem(BACKUP_KEY, date)
