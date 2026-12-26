import { useEffect, useState } from 'react'
import { ask, errorText, toast } from '../components/ui'
import { buildBackup, readBackup } from '../lib/backup'
import { formatDate, isValidDate, today } from '../lib/date'
import { getPhoto } from '../lib/db'
import { formatSize, requestPersistence, saveFile } from '../lib/device'
import { toCsv } from '../lib/text'
import { getLastBackup, resetListView, restore, setLastBackup, useItems } from '../store'

export function Settings() {
  const items = useItems()
  const [busy, setBusy] = useState<'backup' | 'restore' | null>(null)
  const [ready, setReady] = useState<File | null>(null)
  const [last, setLast] = useState(getLastBackup)
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    void requestPersistence().then(setPersisted)
  }, [])
  // ไฟล์ที่เตรียมไว้เก่าไปแล้วถ้ารายการเปลี่ยน
  useEffect(() => setReady(null), [items])

  const prepare = async () => {
    setBusy('backup')
    try {
      const blob = await buildBackup(items, getPhoto)
      setReady(new File([blob], `muesong-backup-${today()}.zip`, { type: 'application/zip' }))
    } catch (e) {
      toast(errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const saveBackup = async () => {
    if (!(await saveFile(ready!))) return
    setLastBackup(today())
    setLast(today())
    setReady(null)
    toast('ส่งไฟล์สำรองออกไปแล้ว')
  }

  const pickRestore = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setBusy('restore')
    try {
      const backup = await readBackup(file)
      const day = backup.exportedAt.slice(0, 10)
      const ok = await ask({
        title: 'แทนที่ข้อมูลในเครื่อง?',
        message:
          `ไฟล์นี้มี ${backup.items.length} ชิ้น${isValidDate(day) ? ` สำรองเมื่อ ${formatDate(day)}` : ''} ` +
          `ข้อมูลในเครื่องตอนนี้ ${items.length} ชิ้นจะถูกลบและแทนที่ทั้งหมด`,
        confirm: 'กู้คืนจากไฟล์นี้',
        danger: items.length > 0,
      })
      if (!ok) return
      await restore(backup)
      resetListView()
      toast(`กู้คืนแล้ว ${backup.items.length} ชิ้น`)
    } catch (e) {
      toast(errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const exportCsv = async () => {
    try {
      await saveFile(new File([toCsv(items)], `muesong-${today()}.csv`, { type: 'text/csv' }))
    } catch (e) {
      toast(errorText(e))
    }
  }

  return (
    <main>
      <h1 className="page-title">ข้อมูล</h1>

      <section className="card block">
        <h2>สำรองข้อมูล</h2>
        <p>รวมทุกรายการและรูปเป็นไฟล์เดียว เก็บไว้ใน iCloud Drive หรือที่อื่นนอกเครื่องนี้</p>
        <p className="muted">{last ? `สำรองล่าสุด ${formatDate(last)}` : 'ยังไม่เคยสำรอง'}</p>
        {ready ? (
          <button className="btn btn-primary" onClick={saveBackup}>
            บันทึกไฟล์ ({formatSize(ready.size)})
          </button>
        ) : (
          <button className="btn btn-primary" disabled={busy !== null || items.length === 0} onClick={prepare}>
            {busy === 'backup' ? 'กำลังรวมไฟล์…' : 'สำรองข้อมูล'}
          </button>
        )}
        {ready && <p className="field-hint">ไฟล์พร้อมแล้ว แตะอีกครั้งแล้วเลือก "บันทึกไปยังไฟล์"</p>}
      </section>

      <section className="card block">
        <h2>กู้คืนข้อมูล</h2>
        <p>เลือกไฟล์สำรองเพื่อนำข้อมูลกลับมา ข้อมูลที่อยู่ในเครื่องจะถูกแทนที่</p>
        <label className={`btn ${busy ? 'is-disabled' : ''}`}>
          {busy === 'restore' ? 'กำลังอ่านไฟล์…' : 'เลือกไฟล์สำรอง'}
          <input
            type="file" className="visually-hidden" aria-label="เลือกไฟล์สำรอง" disabled={busy !== null}
            onChange={(e) => pickRestore(e.target)}
          />
        </label>
      </section>

      <section className="card block">
        <h2>ส่งออกเป็น CSV</h2>
        <p>เปิดใน Excel ได้ ไม่มีรูป และใช้กู้คืนข้อมูลไม่ได้</p>
        <button className="btn" disabled={items.length === 0} onClick={exportCsv}>
          ส่งออก CSV
        </button>
      </section>

      <section className="card block">
        <h2>ที่เก็บข้อมูล</h2>
        <p>ข้อมูลและรูปอยู่ในเครื่องนี้เท่านั้น ถ้าลบแอปหรือเปลี่ยนเครื่องโดยไม่สำรอง ข้อมูลจะหาย</p>
        {persisted !== null && (
          <p className="muted">
            {persisted
              ? 'ระบบอนุญาตให้เก็บข้อมูลแบบถาวรแล้ว'
              : 'ระบบยังไม่รับรองการเก็บแบบถาวร และอาจลบข้อมูลเมื่อพื้นที่เครื่องเหลือน้อย ควรสำรองบ่อยๆ'}
          </p>
        )}
      </section>
    </main>
  )
}
