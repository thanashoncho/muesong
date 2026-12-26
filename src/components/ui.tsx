import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { profitOf } from '../lib/calc'
import { today } from '../lib/date'
import { getPhoto } from '../lib/db'
import { formatBaht, formatProfit } from '../lib/money'
import type { Item } from '../lib/types'
import { goBack } from '../router'
import { Icon } from './Icon'

/* ---------- ส่วนหัวของหน้าย่อย ---------- */

export function SubHeader({ title, back, onBack }: { title: string; back: string; onBack?: () => void }) {
  return (
    <header className="subheader">
      <button className="icon-btn" aria-label="ย้อนกลับ" onClick={onBack ?? (() => goBack(back))}>
        <Icon name="back" />
      </button>
      <h1>{title}</h1>
    </header>
  )
}

/* ---------- เงินและสถานะ ---------- */

export function Profit({ value, className = '' }: { value: number; className?: string }) {
  const tone = value > 0 ? 'gain' : value < 0 ? 'loss' : ''
  return <span className={`${tone} ${className}`}>{formatProfit(value)}</span>
}

/** กล่องตัวเลขสรุป */
export function Tile({ label, value, profit, note }: { label: string; value: number; profit?: boolean; note: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={formatProfit(value).length > 11 ? 'long' : ''}>{profit ? <Profit value={value} /> : formatBaht(value)}</dd>
      <dd className="tile-note">{note}</dd>
    </div>
  )
}

export function Status({ item }: { item: Item }) {
  return <span className={`status ${item.sale ? 'status-sold' : ''}`}>{item.sale ? 'ขายแล้ว' : 'คงเหลือ'}</span>
}

/* ---------- รูป ---------- */

export function Thumb({ item }: { item: Item }) {
  return item.thumb ? (
    <img className="thumb" src={item.thumb} alt="" />
  ) : (
    <span className="thumb thumb-empty">
      <Icon name="tag" />
    </span>
  )
}

/** แสดงรูปย่อไปก่อนจนกว่ารูปเต็มจะอ่านเสร็จ */
export function FullPhoto({ item }: { item: Item }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!item.photoId) return
    let live = true
    let made: string | null = null
    getPhoto(item.photoId)
      .then((p) => {
        if (!p || !live) return
        made = URL.createObjectURL(new Blob([p.data], { type: p.type }))
        setUrl(made)
      })
      .catch(() => {})
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [item.photoId])
  const src = url ?? item.thumb
  return src ? <img className="full-photo" src={src} alt={`รูป ${item.name}`} /> : null
}

/* ---------- แถวสินค้า ---------- */

export function ItemRowContent({ item }: { item: Item }) {
  const profit = profitOf(item)
  return (
    <>
      <Thumb item={item} />
      <span className="row-main">
        <span className="row-name">{item.name}</span>
        <span className="row-sub">ซื้อ {formatBaht(item.buyPrice)}</span>
      </span>
      <span className="row-end">
        <Status item={item} />
        {profit !== null && <Profit value={profit} className="row-profit" />}
      </span>
    </>
  )
}

/* ---------- ช่องกรอก ---------- */

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  error?: string
  hint?: string
  placeholder?: string
}

function Field({
  label, required, error, hint, children,
}: Pick<FieldProps, 'label' | 'required' | 'error' | 'hint'> & {
  children: (a: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required"> จำเป็น</span>}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </div>
  )
}

export function TextField({ value, onChange, placeholder, ...rest }: FieldProps) {
  return (
    <Field {...rest}>
      {(a) => (
        <input {...a} value={value} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  )
}

export function MoneyField({ value, onChange, placeholder = '0', onBlur, ...rest }: FieldProps & { onBlur?: () => void }) {
  return (
    <Field {...rest}>
      {(a) => (
        <span className="money-input">
          <span aria-hidden="true">฿</span>
          <input
            {...a} value={value} placeholder={placeholder} inputMode="decimal" autoComplete="off"
            onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
          />
        </span>
      )}
    </Field>
  )
}

export function DateField({ value, onChange, ...rest }: FieldProps) {
  return (
    <Field {...rest}>
      {(a) => <input {...a} type="date" value={value} max={today()} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}

export function AreaField({ value, onChange, placeholder, rows = 3, ...rest }: FieldProps & { rows?: number }) {
  return (
    <Field {...rest}>
      {(a) => (
        <textarea {...a} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  )
}

/** เลื่อนไปช่องแรกที่กรอกผิด หลังจาก React วาดข้อความเตือนแล้ว */
export function focusFirstError() {
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
}

/* ---------- ตัวเลือกแบบแถบ ---------- */

export function Segmented<T extends string>({
  label, options, value, onChange,
}: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} aria-pressed={key === value} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/* ---------- กล่องยืนยันและข้อความแจ้ง ---------- */

interface Ask {
  title: string
  message: string
  confirm: string
  danger?: boolean
}

let openDialog: ((ask: Ask, done: (ok: boolean) => void) => void) | null = null
let openToast: ((text: string) => void) | null = null

export const ask = (a: Ask) => new Promise<boolean>((resolve) => openDialog?.(a, resolve))
export const toast = (text: string) => openToast?.(text)
export const errorText = (e: unknown) => {
  if ((e as Error | null)?.name === 'QuotaExceededError') return 'พื้นที่ในเครื่องเต็ม ลบไฟล์อื่นออกแล้วลองใหม่'
  return e instanceof Error && e.message ? e.message : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'
}

export function Overlays() {
  const [dialog, setDialog] = useState<{ ask: Ask; done: (ok: boolean) => void } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  const timer = useRef(0)

  useEffect(() => {
    openDialog = (a, done) => setDialog({ ask: a, done })
    openToast = (text) => {
      setMessage(text)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setMessage(null), 2800)
    }
  }, [])
  useEffect(() => {
    if (dialog) ref.current?.showModal()
  }, [dialog])

  const close = (ok: boolean) => {
    ref.current?.close()
    dialog?.done(ok)
    setDialog(null)
  }

  return (
    <>
      {dialog && (
        <dialog
          ref={ref} className="sheet" aria-labelledby="ask-title"
          onCancel={(e) => {
            e.preventDefault()
            close(false)
          }}
          onClick={(e) => e.target === ref.current && close(false)}
        >
          <div className="sheet-body">
            <h2 id="ask-title">{dialog.ask.title}</h2>
            <p>{dialog.ask.message}</p>
            <button className={`btn ${dialog.ask.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>
              {dialog.ask.confirm}
            </button>
            <button className="btn" onClick={() => close(false)}>
              ไม่ใช่ตอนนี้
            </button>
          </div>
        </dialog>
      )}
      <div className="toast-area" role="status">
        {message && <div className="toast">{message}</div>}
      </div>
    </>
  )
}
