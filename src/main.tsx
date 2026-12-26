import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadItems } from './store'
import './styles.css'

const root = createRoot(document.getElementById('root')!)

loadItems().then(
  () =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  () =>
    root.render(
      <main>
        <div className="empty">
          <p>เปิดที่เก็บข้อมูลในเครื่องไม่ได้ ปิดโหมดเลือกชมเว็บแบบส่วนตัว แล้วเปิดแอปใหม่อีกครั้ง</p>
          <button className="btn" onClick={() => location.reload()}>
            ลองใหม่
          </button>
        </div>
      </main>,
    ),
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .then((reg) => {
      // แอปบนหน้าจอโฮมมักถูกพับไว้นานโดยไม่โหลดใหม่ จึงเช็กรุ่นใหม่ทุกครั้งที่กลับมาเปิด
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
      })
    })
    .catch(() => {})
}
