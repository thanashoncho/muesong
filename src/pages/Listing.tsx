import { useEffect, useRef, useState } from 'react'
import { errorText, MoneyField, SubHeader, toast } from '../components/ui'
import { getPhoto } from '../lib/db'
import { moneyInput, parseMoney } from '../lib/money'
import { listingText } from '../lib/text'
import type { Item } from '../lib/types'
import { setAskPrice } from '../store'

const MAX_SHARED_PHOTOS = 10

export function Listing({ items }: { items: Item[] }) {
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((i) => [i.id, moneyInput(i.askPrice)])),
  )
  const [options, setOptions] = useState({ category: true, note: true })
  /** ข้อความที่ผู้ใช้แก้เอง จะถูกสร้างใหม่เมื่อเปลี่ยนราคาหรือตัวเลือก */
  const [edited, setEdited] = useState<string | null>(null)
  const [photos, setPhotos] = useState<File[]>([])
  const area = useRef<HTMLDivElement>(null)

  const priceOf = (id: string) => {
    const p = parseMoney(prices[id])
    return p === null || Number.isNaN(p) ? null : p
  }
  const text = edited ?? listingText(items.map((i) => ({ ...i, askPrice: priceOf(i.id) })), options)

  // เตรียมรูปไว้ก่อน เพราะ Safari ยอมเปิดแผงแชร์เฉพาะตอนที่เพิ่งแตะปุ่มเท่านั้น
  const photoIds = items.flatMap((i) => (i.photoId ? [i.photoId] : [])).slice(0, MAX_SHARED_PHOTOS).join(',')
  useEffect(() => {
    let live = true
    Promise.all(photoIds.split(',').filter(Boolean).map(getPhoto))
      .then((found) => {
        if (live) setPhotos(found.flatMap((p, n) => (p ? [new File([p.data], `photo-${n + 1}.jpg`, { type: p.type })] : [])))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [photoIds])

  const savePrice = async (item: Item) => {
    const p = parseMoney(prices[item.id])
    if (Number.isNaN(p) || p === item.askPrice) return
    try {
      await setAskPrice(item, p)
    } catch (e) {
      toast(errorText(e))
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      area.current!.querySelector('textarea')!.select()
      if (!document.execCommand('copy')) return toast('คัดลอกไม่สำเร็จ แตะค้างที่ข้อความแล้วเลือกคัดลอก')
    }
    toast('คัดลอกแล้ว นำไปวางในโพสต์ได้เลย')
  }

  const canShare = photos.length > 0 && !!navigator.canShare?.({ files: photos })
  const share = async () => {
    try {
      await navigator.share({ files: photos, text })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('เปิดแผงแชร์ไม่ได้ ใช้ปุ่มคัดลอกแทน')
    }
  }

  const toggle = (key: keyof typeof options, label: string) => (
    <label className="switch">
      <span>{label}</span>
      <input
        type="checkbox" role="switch" checked={options[key]}
        onChange={(e) => {
          setOptions((o) => ({ ...o, [key]: e.target.checked }))
          setEdited(null)
        }}
      />
    </label>
  )

  return (
    <main className="has-actions">
      <SubHeader title="ข้อความลงขาย" back="/items" />
      {items.map((i) => (
        <MoneyField
          key={i.id} label={items.length > 1 ? `ราคาลงขาย: ${i.name}` : 'ราคาลงขาย'} value={prices[i.id]} placeholder="ไม่ใส่ก็ได้"
          error={Number.isNaN(parseMoney(prices[i.id])) ? 'กรอกเป็นตัวเลข เช่น 1250' : undefined}
          onChange={(v) => {
            setPrices((p) => ({ ...p, [i.id]: v }))
            setEdited(null)
          }}
          onBlur={() => savePrice(i)}
        />
      ))}
      <div className="card switches">
        {toggle('category', 'ใส่หมวดหมู่')}
        {toggle('note', 'ใส่หมายเหตุ')}
      </div>
      <div className="field" ref={area}>
        <label htmlFor="listing-text">ข้อความ (แก้ได้)</label>
        <textarea
          id="listing-text" value={text} rows={Math.min(14, Math.max(6, text.split('\n').length + 1))}
          onChange={(e) => setEdited(e.target.value)}
        />
        <p className="field-hint">ไม่มีราคาซื้อและต้นทุนในข้อความนี้</p>
      </div>
      <div className="actions">
        {canShare && (
          <button className="btn" onClick={share}>
            แชร์พร้อมรูป
          </button>
        )}
        <button className="btn btn-primary" disabled={!text.trim()} onClick={copy}>
          คัดลอกข้อความ
        </button>
      </div>
    </main>
  )
}
