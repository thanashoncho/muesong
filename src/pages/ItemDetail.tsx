import type { ReactNode } from 'react'
import { ask, errorText, FullPhoto, Profit, Status, SubHeader, toast } from '../components/ui'
import { costOf, profitOf } from '../lib/calc'
import { formatDate } from '../lib/date'
import { formatBaht } from '../lib/money'
import type { Item } from '../lib/types'
import { goBack, Link } from '../router'
import { deleteItem, setSale } from '../store'

const Line = ({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) => (
  <div className={strong ? 'line line-strong' : 'line'}>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
)

export function ItemDetail({ item }: { item: Item }) {
  const { sale } = item
  const profit = profitOf(item)

  const undoSale = async () => {
    const ok = await ask({
      title: 'ยกเลิกสถานะขายแล้ว?',
      message: 'ราคาขาย วันที่ขาย และค่าใช้จ่ายตอนขายของชิ้นนี้จะถูกลบ และชิ้นนี้จะกลับไปเป็นคงเหลือ',
      confirm: 'ยกเลิกสถานะขายแล้ว',
      danger: true,
    })
    if (!ok) return
    try {
      await setSale(item, null)
      toast('กลับเป็นคงเหลือแล้ว')
    } catch (e) {
      toast(errorText(e))
    }
  }

  const remove = async () => {
    const ok = await ask({
      title: `ลบ "${item.name}"?`,
      message: 'ข้อมูลและรูปของชิ้นนี้จะหายไปจากทุกยอดสรุป และเรียกคืนไม่ได้',
      confirm: 'ลบสินค้า',
      danger: true,
    })
    if (!ok) return
    try {
      await deleteItem(item)
      toast('ลบแล้ว')
      goBack('/items')
    } catch (e) {
      toast(errorText(e))
    }
  }

  return (
    <main className="has-actions">
      <SubHeader title="รายละเอียด" back="/items" />
      <FullPhoto item={item} />
      <div className="detail-head">
        <h2>{item.name}</h2>
        <Status item={item} />
      </div>
      {item.category && <p className="detail-category">{item.category}</p>}

      {profit !== null && (
        <p className="detail-profit">
          <span>{profit > 0 ? 'กำไร' : profit < 0 ? 'ขาดทุน' : 'เท่าทุน'}</span>
          <Profit value={profit} />
        </p>
      )}

      {sale && (
        <dl className="card lines">
          <Line label="ราคาขาย">{formatBaht(sale.price)}</Line>
          <Line label="ค่าใช้จ่ายตอนขาย">{formatBaht(sale.cost)}</Line>
          <Line label="วันที่ขาย">{formatDate(sale.date)}</Line>
        </dl>
      )}
      <dl className="card lines">
        <Line label="ราคาซื้อ">{formatBaht(item.buyPrice)}</Line>
        <Line label="ค่าใช้จ่ายเพิ่ม">{formatBaht(item.extraCost)}</Line>
        <Line label="ต้นทุน" strong>
          {formatBaht(costOf(item))}
        </Line>
        <Line label="วันที่ซื้อ">{formatDate(item.buyDate)}</Line>
      </dl>
      {item.note && (
        <section className="card note">
          <h3>หมายเหตุ</h3>
          <p>{item.note}</p>
        </section>
      )}

      <div className="stack">
        {!sale && (
          <Link to={`/listing/${item.id}`} className="btn">
            ทำข้อความลงขาย
          </Link>
        )}
        {sale && (
          <button className="btn" onClick={undoSale}>
            ยกเลิกสถานะขายแล้ว
          </button>
        )}
        <button className="btn btn-danger-quiet" onClick={remove}>
          ลบสินค้า
        </button>
      </div>

      <div className="actions">
        <Link to={`/item/${item.id}/edit`} className="btn">
          แก้ไขสินค้า
        </Link>
        <Link to={`/item/${item.id}/sell`} className={`btn ${sale ? '' : 'btn-primary'}`}>
          {sale ? 'แก้ไขการขาย' : 'ขายแล้ว'}
        </Link>
      </div>
    </main>
  )
}
