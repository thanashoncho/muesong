import { useState } from 'react'
import { Icon } from '../components/Icon'
import { AreaField, ask, DateField, errorText, focusFirstError, FullPhoto, MoneyField, SubHeader, TextField, toast } from '../components/ui'
import { isValidDate, today } from '../lib/date'
import { type ResizedPhoto, resizePhoto } from '../lib/device'
import { formatBaht, moneyInput, parseMoney, sumMoney } from '../lib/money'
import type { Item } from '../lib/types'
import { goBack, navigate } from '../router'
import { resetListView, saveItem, useItems } from '../store'

const DEFAULT_CATEGORIES = ['เสื้อผ้า', 'กระเป๋า', 'รองเท้า', 'อิเล็กทรอนิกส์', 'ของแต่งบ้าน']

/** หมวดที่ใช้บ่อยขึ้นก่อน */
function categories(items: Item[]): string[] {
  const counts = new Map<string, number>()
  for (const i of items) if (i.category) counts.set(i.category, (counts.get(i.category) ?? 0) + 1)
  const used = [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name)
  return [...new Set([...used, ...DEFAULT_CATEGORIES])].slice(0, 8)
}

export function ItemForm({ item }: { item: Item | null }) {
  const items = useItems()
  const back = item ? `/item/${item.id}` : '/items'
  const [initial] = useState(() => ({
    name: item?.name ?? '',
    category: item?.category ?? '',
    buyPrice: moneyInput(item?.buyPrice ?? null),
    buyDate: item?.buyDate ?? today(),
    extraCost: moneyInput(item?.extraCost || null),
    note: item?.note ?? '',
  }))
  const [form, setForm] = useState(initial)
  /** undefined = ใช้รูปเดิม, null = ลบรูป */
  const [photo, setPhoto] = useState<ResizedPhoto | null | undefined>(undefined)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (v: string) => setForm((f) => ({ ...f, [key]: v })),
  })

  const buyPrice = parseMoney(form.buyPrice)
  const extraCost = parseMoney(form.extraCost) ?? 0
  const errors = {
    name: form.name.trim() ? undefined : 'กรอกชื่อสินค้า',
    buyPrice: buyPrice === null ? 'กรอกราคาซื้อ' : Number.isNaN(buyPrice) ? 'กรอกเป็นตัวเลข เช่น 1250' : undefined,
    buyDate: !isValidDate(form.buyDate)
      ? 'เลือกวันที่ซื้อ'
      : form.buyDate > today()
        ? 'วันที่ซื้อเป็นวันในอนาคต'
        : item?.sale && form.buyDate > item.sale.date
          ? 'วันที่ซื้ออยู่หลังวันที่ขาย'
          : undefined,
    extraCost: Number.isNaN(extraCost) ? 'กรอกเป็นตัวเลข เช่น 100' : undefined,
  }
  const shownError = tried ? errors : {} as Partial<typeof errors>

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setPhotoBusy(true)
    try {
      setPhoto(await resizePhoto(file))
    } catch (e) {
      toast(errorText(e))
    } finally {
      setPhotoBusy(false)
    }
  }

  const save = async () => {
    setTried(true)
    if (Object.values(errors).some(Boolean)) return focusFirstError()
    setSaving(true)
    try {
      await saveItem(
        item,
        {
          name: form.name.trim(), category: form.category.trim(), buyPrice: buyPrice!, buyDate: form.buyDate,
          extraCost, note: form.note.trim(),
        },
        photo,
      )
      toast(item ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มสินค้าแล้ว')
      if (item) goBack(back)
      else {
        resetListView()
        navigate('/items', { replace: true })
      }
    } catch (e) {
      toast(errorText(e))
      setSaving(false)
    }
  }

  const leave = async () => {
    const dirty = photo !== undefined || JSON.stringify(form) !== JSON.stringify(initial)
    if (dirty && !(await ask({
      title: 'ทิ้งข้อมูลที่กรอกไว้?', message: 'สิ่งที่กรอกในหน้านี้ยังไม่ได้บันทึก', confirm: 'ทิ้งข้อมูล', danger: true,
    }))) return
    goBack(back)
  }

  const hasPhoto = photo ? true : photo === undefined && !!item?.photoId

  return (
    <main className="has-actions">
      <SubHeader title={item ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'} back={back} onBack={leave} />

      <div className="photo-box">
        {photo ? <img className="photo-preview" src={photo.thumb} alt="รูปสินค้าที่เลือก" /> : hasPhoto && <FullPhoto item={item!} />}
        <div className="photo-buttons">
          <label className="btn">
            <Icon name="camera" /> ถ่ายรูป
            <input type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={(e) => pick(e.target)} />
          </label>
          <label className="btn">
            <Icon name="image" /> เลือกจากคลัง
            <input type="file" accept="image/*" className="visually-hidden" onChange={(e) => pick(e.target)} />
          </label>
        </div>
        {photoBusy && <p className="field-hint">กำลังย่อรูป…</p>}
        {hasPhoto && !photoBusy && (
          <button className="link-btn" onClick={() => setPhoto(null)}>
            ลบรูปนี้
          </button>
        )}
      </div>

      <TextField label="ชื่อสินค้า" required placeholder="เช่น กล้องฟิล์ม Olympus" error={shownError.name} {...field('name')} />
      <MoneyField label="ราคาซื้อ" required error={shownError.buyPrice} {...field('buyPrice')} />
      <DateField label="วันที่ซื้อ" required error={shownError.buyDate} {...field('buyDate')} />
      <MoneyField
        label="ค่าใช้จ่ายเพิ่ม" error={shownError.extraCost} {...field('extraCost')}
        hint={
          buyPrice && extraCost
            ? `ต้นทุนรวม ${formatBaht(sumMoney([buyPrice, extraCost]))}`
            : 'เช่น ค่าซ่อม ค่าส่ง'
        }
      />
      <TextField label="หมวดหมู่" placeholder="พิมพ์เอง หรือแตะเลือกด้านล่าง" {...field('category')} />
      <div className="chips">
        {categories(items).map((c) => (
          <button
            key={c} aria-pressed={form.category === c}
            onClick={() => setForm((f) => ({ ...f, category: f.category === c ? '' : c }))}
          >
            {c}
          </button>
        ))}
      </div>
      <AreaField label="หมายเหตุ" placeholder="สภาพ ขนาด ตำหนิ" {...field('note')} />

      <div className="actions">
        <button className="btn" onClick={leave}>
          ยกเลิก
        </button>
        <button className="btn btn-primary" disabled={saving || photoBusy} onClick={save}>
          {saving ? 'กำลังบันทึก…' : 'บันทึก'}
        </button>
      </div>
    </main>
  )
}
