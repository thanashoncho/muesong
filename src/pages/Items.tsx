import { useState } from 'react'
import { Icon } from '../components/Icon'
import { ItemRowContent, Segmented } from '../components/ui'
import type { Item } from '../lib/types'
import { Link, navigate } from '../router'
import { type Filter, listView, useItems } from '../store'

const FILTERS: [Filter, string][] = [
  ['all', 'ทั้งหมด'],
  ['stock', 'คงเหลือ'],
  ['sold', 'ขายแล้ว'],
]

function visible(items: Item[], filter: Filter, query: string): Item[] {
  const q = query.trim().toLowerCase()
  const day = (i: Item) => (filter === 'sold' ? i.sale!.date : i.buyDate)
  return items
    .filter((i) => filter === 'all' || (filter === 'sold') === !!i.sale)
    .filter((i) => !q || `${i.name}\n${i.category}\n${i.note}`.toLowerCase().includes(q))
    .sort((a, b) => day(b).localeCompare(day(a)) || b.createdAt - a.createdAt)
}

export function Items() {
  const items = useItems()
  const [view, setView] = useState({ ...listView })
  const update = (change: Partial<typeof listView>) => {
    Object.assign(listView, change)
    setView({ ...listView })
  }
  const { filter, query, selecting, selected } = view
  const shown = visible(items, filter, query)
  const chosen = items.filter((i) => selected.has(i.id))
  const allChosen = shown.length > 0 && shown.every((i) => selected.has(i.id))

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    update({ selected: next })
  }

  return (
    <main className={selecting ? 'has-actions' : ''}>
      <div className="title-line">
        <h1 className="page-title">รายการ</h1>
        {items.length > 0 && (
          <button className="btn btn-small" onClick={() => update({ selecting: !selecting, selected: new Set() })}>
            {selecting ? 'ยกเลิก' : 'เลือกไปลงขาย'}
          </button>
        )}
      </div>

      <label className="search">
        <Icon name="search" />
        <input
          type="search" placeholder="ค้นหาชื่อ หมวดหมู่ หมายเหตุ" aria-label="ค้นหาสินค้า" value={query}
          enterKeyHint="search" autoComplete="off" onChange={(e) => update({ query: e.target.value })}
        />
      </label>
      <Segmented label="กรองตามสถานะ" options={FILTERS} value={filter} onChange={(f) => update({ filter: f })} />

      {shown.length === 0 ? (
        <div className="empty">
          <p>{items.length === 0 ? 'ยังไม่มีสินค้า' : 'ไม่พบสินค้าที่ตรงกับที่ค้นหาหรือกรองไว้'}</p>
          {items.length === 0 ? (
            <Link to="/add" className="btn btn-primary">
              <Icon name="plus" /> เพิ่มสินค้าชิ้นแรก
            </Link>
          ) : (
            <button className="btn" onClick={() => update({ filter: 'all', query: '' })}>
              ล้างตัวกรอง
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="count">{shown.length.toLocaleString('en-US')} ชิ้น</p>
          <ul className="rows">
            {shown.map((i) => (
              <li key={i.id}>
                {selecting ? (
                  <button className="row" role="checkbox" aria-checked={selected.has(i.id)} onClick={() => toggle(i.id)}>
                    <span className="checkbox">
                      <Icon name="check" />
                    </span>
                    <ItemRowContent item={i} />
                  </button>
                ) : (
                  <Link to={`/item/${i.id}`} className="row">
                    <ItemRowContent item={i} />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {selecting && (
        <div className="actions">
          <button
            className="btn" disabled={shown.length === 0}
            onClick={() => {
              const next = new Set(selected)
              for (const i of shown) allChosen ? next.delete(i.id) : next.add(i.id)
              update({ selected: next })
            }}
          >
            {allChosen ? 'ไม่เลือกเลย' : 'เลือกทั้งหมด'}
          </button>
          <button
            className="btn btn-primary" disabled={chosen.length === 0}
            onClick={() => navigate(`/listing/${chosen.map((i) => i.id).join(',')}`)}
          >
            ทำข้อความ ({chosen.length})
          </button>
        </div>
      )}
    </main>
  )
}
