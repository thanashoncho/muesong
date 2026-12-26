// สร้างไอคอน PNG จาก public/icon.svg ด้วย Chrome ในเครื่อง: npm run icons
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const svg = readFileSync('public/icon.svg', 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 512, height: 512 } })

// maskable: Android ตัดขอบเป็นวงกลม จึงย่อภาพให้อยู่ใน safe zone กลาง 80%
for (const [name, size, scale] of [
  ['apple-touch-icon', 180, 1],
  ['icon-192', 192, 1],
  ['icon-512', 512, 1],
  ['icon-maskable-512', 512, 0.8],
]) {
  await page.setContent(
    `<style>body{margin:0;background:#fcc42e}svg{display:block;width:${size}px;height:${size}px;transform:scale(${scale})}</style>${svg}`,
  )
  await page.screenshot({ path: `public/${name}.png`, clip: { x: 0, y: 0, width: size, height: size } })
}
await browser.close()
