// ค่าในสองบรรทัดนี้ถูกแทนที่ตอน build (ดู vite.config.ts)
const VERSION = '__VERSION__'
const FILES = __FILES__

// ใช้คำนำหน้าเฉพาะแอป เพราะทุก repo บน GitHub Pages ของบัญชีเดียวกันใช้ cache ร่วมกัน
const PREFIX = 'muesong-'
const CACHE = PREFIX + VERSION
// ไฟล์มีเลขรุ่นในชื่ออยู่แล้ว จึงไม่ต้องสนใจ header Vary ที่ทำให้หาไฟล์ใน cache ไม่เจอ
const ANY = { ignoreVary: true }

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = request.mode === 'navigate' ? await cache.match('index.html', ANY) : await cache.match(request, ANY)
      return hit ?? fetch(request)
    }),
  )
})
