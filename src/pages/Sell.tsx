import { useState } from 'react'
import { DateField, errorText, focusFirstError, MoneyField, Profit, SubHeader, toast } from '../components/ui'
import { costOf, profitOf } from '../lib/calc'
import { formatDate, isValidDate, today } from '../lib/date'
import { formatBaht, moneyInput, parseMoney } from '../lib/money'
import type { Item } from '../lib/types'
import { goBack } from '../router'
import { setSale } from '../store'

export function Sell({ item }: { item: Item }) {
  const back = `/item/${item.id}`
  const [priceText, setPrice] = useState(moneyInput(item.sale?.price ?? null))
  const [date, setDate] = useState(item.sale?.date ?? today())
  const [costText, setCost] = useState(moneyInput(item.sale?.cost || null))
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  const price = parseMoney(priceText)
  const cost = parseMoney(costText) ?? 0
  const priceError = price === null ? 'กรอกราคาขาย' : Number.isNaN(price) ? 'กรอกเป็นตัวเลข เช่น 1250' : undefined
  const costError = Number.isNaN(cost) ? 'กรอกเป็นตัวเลข เช่น 50' : undefined
  const dateError = !isValidDate(date)
    ? 'เลือกวันที่ขาย'
    : date > today()
      ? 'วันที่ขายเป็นวันในอนาคต'
      : date < item.buyDate
        ? `วันที่ขายอยู่ก่อนวันที่ซื้อ (${formatDate(item.buyDate)})`
        : undefined
  const preview = priceError || costError ? null : profitOf({ ...item, sale: { price: price!, date, cost } })

  const save = async () => {
    setTried(true)
    if (priceError || costError || dateError) return focusFirstError()
    setSaving(true)
    try {
      await setSale(item, { price: price!, date, cost })
      toast('บันทึกการขายแล้ว')
      goBack(back)
    } catch (e) {
      toast(errorText(e))
      setSaving(false)
    }
  }

  return (
    <main className="has-actions">
      <SubHeader title={item.sale ? 'แก้ไขการขาย' : 'บันทึกการขาย'} back={back} />
      <p className="sell-item">
        <strong>{item.name}</strong>
        <span>ต้นทุน {formatBaht(costOf(item))}</span>
      </p>
      <MoneyField label="ราคาขาย" required value={priceText} onChange={setPrice} error={tried ? priceError : undefined} />
      <DateField label="วันที่ขาย" required value={date} onChange={setDate} error={tried ? dateError : undefined} />
      <MoneyField
        label="ค่าใช้จ่ายตอนขาย" value={costText} onChange={setCost} error={tried ? costError : undefined}
        hint="เช่น ค่าส่ง ค่าธรรมเนียมแอป"
      />
      <p className="detail-profit" aria-live="polite">
        <span>กำไรขาดทุน</span>
        {preview === null ? <span className="muted">กรอกราคาขายเพื่อดู</span> : <Profit value={preview} />}
      </p>
      <div className="actions">
        <button className="btn" onClick={() => goBack(back)}>
          ยกเลิก
        </button>
        <button className="btn btn-primary" disabled={saving} onClick={save}>
          {saving ? 'กำลังบันทึก…' : 'บันทึกการขาย'}
        </button>
      </div>
    </main>
  )
}
