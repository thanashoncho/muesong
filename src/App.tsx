import { Icon, type IconName } from './components/Icon'
import { Overlays } from './components/ui'
import type { Item } from './lib/types'
import { Home } from './pages/Home'
import { ItemDetail } from './pages/ItemDetail'
import { ItemForm } from './pages/ItemForm'
import { Items } from './pages/Items'
import { Listing } from './pages/Listing'
import { Sell } from './pages/Sell'
import { Settings } from './pages/Settings'
import { Summary } from './pages/Summary'
import { Link, usePath } from './router'
import { useItems } from './store'

const TABS: [string, string, IconName][] = [
  ['/', 'หน้าแรก', 'home'],
  ['/items', 'รายการ', 'list'],
  ['/add', 'เพิ่ม', 'plus'],
  ['/summary', 'สรุป', 'chart'],
  ['/settings', 'ข้อมูล', 'gear'],
]

function NotFound() {
  return (
    <main>
      <div className="empty">
        <p>ไม่พบสินค้านี้ อาจถูกลบไปแล้ว</p>
        <Link to="/items" className="btn">
          กลับไปที่รายการ
        </Link>
      </div>
    </main>
  )
}

function page(path: string, items: Item[]) {
  if (path === '/') return <Home />
  if (path === '/items') return <Items />
  if (path === '/add') return <ItemForm key="add" item={null} />
  if (path === '/summary') return <Summary />
  if (path === '/settings') return <Settings />

  const [, section, arg = '', action] = path.split('/')
  if (section === 'listing') {
    const found = arg.split(',').flatMap((id) => items.find((i) => i.id === id) ?? [])
    return found.length ? <Listing key={arg} items={found} /> : <NotFound />
  }
  const item = section === 'item' ? items.find((i) => i.id === arg) : undefined
  if (!item) return <NotFound />
  if (action === 'edit') return <ItemForm key={arg} item={item} />
  if (action === 'sell') return <Sell key={arg} item={item} />
  return <ItemDetail key={arg} item={item} />
}

export function App() {
  const path = usePath()
  const items = useItems()
  return (
    <>
      {page(path, items)}
      <nav className="tabs" aria-label="เมนูหลัก">
        {TABS.map(([to, label, icon]) => (
          <Link key={to} to={to} className={to === '/add' ? 'tab tab-add' : 'tab'} aria-current={path === to ? 'page' : undefined}>
            <Icon name={icon} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <Overlays />
    </>
  )
}
