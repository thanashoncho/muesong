import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** ต้องตรงกับชื่อ repo เพราะ GitHub Pages เปิดที่ https://<user>.github.io/muesong/ */
const BASE = '/muesong/'

/** ห้ามหน้าเว็บส่งข้อมูลออกไปที่อื่น ใส่เฉพาะตอน build เพราะ dev server ต้องใช้ inline script */
const CSP = [
  "default-src 'self'",
  "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** หลัง build เสร็จ ใส่รายชื่อไฟล์ทั้งหมดและเลขรุ่นลงใน sw.js เพื่อให้เปิดออฟไลน์ได้ครบ */
function offline(): Plugin {
  let outDir = 'dist'
  return {
    name: 'muesong-offline',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }]
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js')
        .map((f) => relative(outDir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
        .sort()
      const hash = createHash('sha256')
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)))
      const source = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(files))
      writeFileSync(join(outDir, 'sw.js'), source)
    },
  }
}

export default defineConfig({
  base: BASE,
  plugins: [react(), offline()],
  build: { target: 'safari16' },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
