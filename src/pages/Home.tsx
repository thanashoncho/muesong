import { ItemRowContent, Tile } from '../components/ui'
import { Icon } from '../components/Icon'
import { overview } from '../lib/calc'
import { addDays, today } from '../lib/date'
import { isIOS, isStandalone } from '../lib/device'
import { formatBaht } from '../lib/money'
import { Link, navigate } from '../router'
import { getLastBackup, listView, resetListView, useItems } from '../store'

export function Home() {
  const items = useItems()
  const o = overview(items)
  const recent = [...items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4)
  const last = getLastBackup()
  const needsBackup = last ? items.length > 0 && last < addDays(today(), -30) : items.length >= 5

  const openStock = () => {
    resetListView()
    listView.filter = 'stock'
    navigate('/items')
  }

  return (
    <main>
      <h1 className="page-title">มือสอง</h1>

      {isIOS() && !isStandalone() && (
        <div className="notice">
          <strong>เพิ่มลงหน้าจอโฮมก่อนเริ่มจด</strong>
          <p>
            แตะปุ่มแชร์ของ Safari แล้วเลือก "เพิ่มไปยังหน้าจอโฮม" ข้อมูลที่จดใน Safari จะไม่ย้ายตามไปในแอปบนหน้าจอโฮม
          </p>
        </div>
      )}
      {needsBackup && (
        <Link to="/settings" className="notice">
          <strong>{last ? 'ไม่ได้สำรองข้อมูลเกิน 30 วันแล้ว' : 'ยังไม่เคยสำรองข้อมูล'}</strong>
          <p>ข้อมูลอยู่ในเครื่องนี้ที่เดียว แตะเพื่อไปสำรอง</p>
        </Link>
      )}

      <button className="price-tag" onClick={openStock}>
        <span className="price-tag-label">ของคงเหลือ</span>
        <span className="price-tag-value">{o.stockCount.toLocaleString('en-US')} ชิ้น</span>
        <span className="price-tag-foot">
          เงินทุนที่จมอยู่ <strong>{formatBaht(o.stockCost)}</strong>
        </span>
      </button>

      <dl className="tiles">
        <Tile label="กำไรสะสม" value={o.totalProfit} profit note={`จากที่ขายแล้ว ${o.soldCount.toLocaleString('en-US')} ชิ้น`} />
        <Tile label="เงินทุนซื้อเข้าทั้งหมด" value={o.totalCost} note="รวมค่าใช้จ่ายเพิ่ม" />
      </dl>

      {items.length === 0 ? (
        <div className="empty">
          <p>ยังไม่มีสินค้า เริ่มจากชิ้นแรกที่เพิ่งซื้อมาได้เลย</p>
          <Link to="/add" className="btn btn-primary">
            <Icon name="plus" /> เพิ่มสินค้าชิ้นแรก
          </Link>
        </div>
      ) : (
        <section>
          <h2 className="section-title">เพิ่มล่าสุด</h2>
          <ul className="rows">
            {recent.map((i) => (
              <li key={i.id}>
                <Link to={`/item/${i.id}`} className="row">
                  <ItemRowContent item={i} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
