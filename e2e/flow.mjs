// ทดสอบทั้งแอปที่ขนาดจอ iPhone: เพิ่ม → ค้นหา → ลงขาย → ขาย → สรุป → สำรอง → ลบ → กู้คืน → ออฟไลน์
// ข้อมูลทั้งหมดในนี้เป็นข้อมูลสมมติ
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium, devices } from 'playwright-core'
import { preview } from 'vite'

const OUT = 'e2e/output'
mkdirSync(OUT, { recursive: true })

// ตั้ง E2E_URL เพื่อทดสอบกับเว็บที่ deploy แล้ว ไม่อย่างนั้นใช้ไฟล์ใน dist
const server = process.env.E2E_URL ? null : await preview({ preview: { port: 4199, strictPort: true } })
const url = process.env.E2E_URL ?? 'http://localhost:4199/muesong/'
const browser = await chromium.launch({ channel: 'chrome' })

const { defaultBrowserType: _, ...iphone } = devices['iPhone 13']

/** เปิดแอปในเบราว์เซอร์ที่ข้อมูลว่างเปล่าของตัวเอง แต่ละชุดทดสอบจึงรันพร้อมกันได้ */
async function scenario(name, body) {
const context = await browser.newContext({
  ...iphone,
  viewport: { width: 390, height: 844 },
  locale: 'th-TH',
  timezoneId: 'Asia/Bangkok',
  acceptDownloads: true,
  permissions: ['clipboard-read', 'clipboard-write'],
})
// เวลาคงที่: เสาร์ 26 ธ.ค. 2569 เวลา 00:30 ในไทย (ยังเป็นวันที่ 25 ตาม UTC) เพื่อจับบั๊กเขตเวลา
await context.clock.setFixedTime(new Date('2026-12-25T17:30:00Z'))
// Chrome บนคอมพิวเตอร์ไม่มีแผงแชร์แบบ iPhone จึงให้ใช้ทางดาวน์โหลดแทน
await context.addInitScript(() => {
  navigator.canShare = () => false
})

const page = await context.newPage()
page.setDefaultTimeout(6000)
const problems = []
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`))

const text = () => page.locator('main').innerText()
/** รอจนข้อความครบ ไม่เกิน 4 วินาที */
const has = async (...parts) => {
  const until = performance.now() + 4000
  for (;;) {
    const t = (await text()).replace(/\s+/g, ' ')
    const missing = parts.filter((p) => !t.includes(p))
    if (missing.length === 0) return
    if (performance.now() > until) assert.fail(`ไม่พบ "${missing.join('", "')}" ใน:\n${t}`)
    await new Promise((r) => setTimeout(r, 50))
  }
}
const button = (name) => page.getByRole('button', { name, exact: true })
const tab = (name) => page.getByRole('navigation').getByRole('link', { name }).click()
const toast = (t) => page.getByRole('status').getByText(t).waitFor()
const field = (label) => page.getByLabel(label)
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` })
const noOverflow = async (where) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(over <= 0, `${where} ล้นจอแนวนอน ${over}px`)
}
const step = async (title, fn) => {
  await fn()
  await noOverflow(title)
  console.log(`ผ่าน  [${name}] ${title}`)
}

/** รูปทดสอบ 3000x2000 */
const bigPhoto = Buffer.from(
  await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 3000
    c.height = 2000
    const g = c.getContext('2d')
    g.fillStyle = '#7a9e9f'
    g.fillRect(0, 0, 3000, 2000)
    g.fillStyle = '#eef5db'
    g.beginPath()
    g.arc(1500, 1000, 700, 0, 7)
    g.fill()
    return c.toDataURL('image/png').split(',')[1]
  }),
  'base64',
)

async function add({ name, price, date, extra, category, note, photo }) {
  await tab('เพิ่ม')
  if (photo) {
    await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: bigPhoto })
    await page.getByAltText('รูปสินค้าที่เลือก').waitFor()
  }
  await field('ชื่อสินค้า').fill(name)
  await field('ราคาซื้อ').fill(price)
  if (date) await field('วันที่ซื้อ').fill(date)
  if (extra) await field('ค่าใช้จ่ายเพิ่ม').fill(extra)
  if (category) await field('หมวดหมู่').fill(category)
  if (note) await field('หมายเหตุ').fill(note)
  if (photo) await shot('02-add')
  await button('บันทึก').click()
  await page.getByRole('heading', { name: 'รายการ' }).waitFor()
  await has(name)
}

async function sell(name, { price, date, cost }) {
  await tab('รายการ')
  await page.getByRole('link', { name }).click()
  await page.getByRole('link', { name: 'ขายแล้ว', exact: true }).click()
  await field('ราคาขาย').fill(price)
  if (date) await field('วันที่ขาย').fill(date)
  if (cost) await field('ค่าใช้จ่ายตอนขาย').fill(cost)
}

const photoInfo = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('muesong')
        open.onsuccess = () => {
          const req = open.result.transaction('photos').objectStore('photos').getAll()
          req.onsuccess = async () => {
            const out = []
            for (const p of req.result) {
              const b = await createImageBitmap(new Blob([p.data], { type: p.type }))
              out.push({ width: b.width, height: b.height, bytes: p.data.byteLength })
            }
            open.result.close()
            resolve(out)
          }
        }
      }),
  )

try {
  await page.goto(url)
  await body({ page, context, text, has, button, tab, toast, field, shot, noOverflow, step, add, sell, photoInfo })
  assert.deepEqual(problems, [])
} catch (e) {
  await shot(`fail-${name}`)
  console.error(`ไม่ผ่าน [${name}]\n${problems.join('\n')}`)
  throw e
} finally {
  await context.close()
}
}

const flow = async ({ page, text, has, button, tab, toast, field, shot, step, add, sell, photoInfo }) => {
  let backupPath
  let csvPath

  await step('เปิดครั้งแรก', async () => {
    await has('0 ชิ้น', '฿0', 'ยังไม่มีสินค้า', 'เพิ่มลงหน้าจอโฮมก่อนเริ่มจด')
    await shot('01-empty')
  })

  await step('บังคับกรอกเฉพาะที่จำเป็น และใส่วันนี้ให้', async () => {
    await tab('เพิ่ม')
    assert.equal(await field('วันที่ซื้อ').inputValue(), '2026-12-26')
    await button('บันทึก').click()
    await has('กรอกชื่อสินค้า', 'กรอกราคาซื้อ')
    assert.equal(await page.locator('[aria-invalid=true]').count(), 2)
    await button('ยกเลิก').click()
  })

  await step('เพิ่มสินค้าพร้อมรูป และรูปถูกย่อ', async () => {
    await add({
      name: 'กล้องฟิล์มทดสอบ', price: '1,000', date: '2026-11-20', extra: '250', category: 'กล้อง',
      note: 'มีรอยเล็กน้อย', photo: true,
    })
    const [p] = await photoInfo()
    assert.deepEqual([p.width, p.height], [1280, 853])
    await add({ name: 'เสื้อยืดทดสอบ', price: '300', date: '2026-12-21' })
    await add({ name: 'โคมไฟทดสอบ', price: '๔๕๐' })
    await has('3 ชิ้น', 'ซื้อ ฿1,000', 'ซื้อ ฿450')
    await shot('03-list')
  })

  await step('ทำข้อความลงขายจากหลายรายการ', async () => {
    await button('เลือกไปลงขาย').click()
    await page.getByRole('checkbox', { name: /กล้องฟิล์มทดสอบ/ }).click()
    await page.getByRole('checkbox', { name: /โคมไฟทดสอบ/ }).click()
    await shot('04-select')
    await button('ทำข้อความ (2)').click()
    await field('ราคาลงขาย: กล้องฟิล์มทดสอบ').fill('1990')
    await button('คัดลอกข้อความ').click()
    await toast('คัดลอกแล้ว')
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r', '')
    assert.equal(
      copied,
      '1. กล้องฟิล์มทดสอบ\nราคา ฿1,990\nหมวดหมู่: กล้อง\nรายละเอียด: มีรอยเล็กน้อย\n\n2. โคมไฟทดสอบ',
    )
    await shot('05-listing')
    await page.getByRole('button', { name: 'ย้อนกลับ' }).click()
    await button('ยกเลิก').click()
  })

  await step('ขายแล้วเห็นกำไร และกันวันที่ขายก่อนวันที่ซื้อ', async () => {
    await sell('กล้องฟิล์มทดสอบ', { price: '1990', date: '2026-11-01', cost: '60' })
    await has('+฿680')
    await button('บันทึกการขาย').click()
    await has('วันที่ขายอยู่ก่อนวันที่ซื้อ')
    await field('วันที่ขาย').fill('2026-12-22')
    await shot('06-sell')
    await button('บันทึกการขาย').click()
    await toast('บันทึกการขายแล้ว')
    await has('ขายแล้ว', '+฿680', '22 ธ.ค. 2569', 'ต้นทุน ฿1,250')
    await shot('07-detail')
    await page.getByRole('button', { name: 'ย้อนกลับ' }).click()

    await sell('เสื้อยืดทดสอบ', { price: '200', cost: '20' })
    await button('บันทึกการขาย').click()
    await has('ขาดทุน', '-฿120')
  })

  await step('แก้ไขสินค้า', async () => {
    await page.getByRole('link', { name: 'แก้ไขสินค้า' }).click()
    await field('ค่าใช้จ่ายเพิ่ม').fill('30')
    await button('บันทึก').click()
    await toast('บันทึกการแก้ไขแล้ว')
    await has('-฿150', 'ต้นทุน ฿330')
  })

  await step('ค้นหาและกรอง', async () => {
    await page.getByRole('button', { name: 'ย้อนกลับ' }).click()
    await button('ขายแล้ว').click()
    await has('2 ชิ้น', '+฿680', '-฿150')
    await button('คงเหลือ').click()
    await has('1 ชิ้น', 'โคมไฟทดสอบ')
    await button('ทั้งหมด').click()
    await page.getByRole('searchbox').fill('กล้อง')
    await has('1 ชิ้น', 'กล้องฟิล์มทดสอบ')
    await page.getByRole('searchbox').fill('ไม่มีแน่นอน')
    await has('ไม่พบสินค้า')
    await button('ล้างตัวกรอง').click()
    await has('3 ชิ้น')
    await shot('08-list-sold')
  })

  await step('หน้าแรก: คงเหลือ เงินทุนจม เงินทุนทั้งหมด กำไรสะสม', async () => {
    await tab('หน้าแรก')
    await has('1 ชิ้น', 'เงินทุนที่จมอยู่ ฿450', '+฿530', '฿2,030')
    await shot('09-home')
  })

  await step('สรุปรายเดือน สัปดาห์ ปี และเลื่อนช่วง', async () => {
    await tab('สรุป')
    await has('ธันวาคม 2569', '+฿530', 'ขายได้ 2 ชิ้น', '฿780', '฿2,190')
    await page.getByRole('button', { name: /^21–27 ธ.ค. 2569: กำไรขาดทุน/ }).click()
    await has('21–27 ธ.ค. 2569: +฿530')
    await shot('10-summary-month')
    await button('ช่วงก่อนหน้า').click()
    await has('พฤศจิกายน 2569', '฿1,250', 'ขายได้ 0 ชิ้น')
    await button('ช่วงก่อนหน้า').click()
    await has('ตุลาคม 2569', 'ช่วงนี้ไม่มีการซื้อหรือขาย')
    await button('กลับมาเดือนนี้').click()
    await button('สัปดาห์').click()
    await has('21–27 ธ.ค. 2569', '+฿530')
    await page.screenshot({ path: `${OUT}/11-summary-week.png`, fullPage: true })
    assert.ok(await button('ช่วงถัดไป').isDisabled())
    await button('ปี').click()
    await has('ปี 2569', '฿2,030', '+฿530')
    await page.getByText('ดูเป็นตาราง').click()
    await page.screenshot({ path: `${OUT}/12-summary-year.png`, fullPage: true })
  })

  await step('สำรองเป็นไฟล์เดียว และส่งออก CSV', async () => {
    await tab('ข้อมูล')
    await button('สำรองข้อมูล').click()
    const save = page.getByRole('button', { name: /^บันทึกไฟล์/ })
    await save.waitFor()
    let wait = page.waitForEvent('download')
    await save.click()
    let d = await wait
    assert.equal(d.suggestedFilename(), 'muesong-backup-2026-12-26.zip')
    backupPath = `${OUT}/${d.suggestedFilename()}`
    await d.saveAs(backupPath)
    await has('สำรองล่าสุด 26 ธ.ค. 2569')
    wait = page.waitForEvent('download')
    await button('ส่งออก CSV').click()
    d = await wait
    csvPath = `${OUT}/${d.suggestedFilename()}`
    await d.saveAs(csvPath)
    const csv = readFileSync(csvPath)
    assert.deepEqual([...csv.subarray(0, 3)], [0xef, 0xbb, 0xbf])
    assert.match(csv.toString('utf8'), /กล้องฟิล์มทดสอบ,กล้อง,ขายแล้ว,2026-11-20,1000,250,1250,2026-12-22,1990,60,680,มีรอยเล็กน้อย/)
    await shot('13-settings')
  })

  await step('ยกเลิกสถานะขายแล้ว', async () => {
    await tab('รายการ')
    await page.getByRole('link', { name: 'เสื้อยืดทดสอบ' }).click()
    await button('ยกเลิกสถานะขายแล้ว').click()
    await page.getByRole('dialog').getByRole('button', { name: 'ยกเลิกสถานะขายแล้ว' }).click()
    await toast('กลับเป็นคงเหลือแล้ว')
    await has('คงเหลือ')
    assert.ok(!(await text()).includes('-฿150'))
    await page.getByRole('button', { name: 'ย้อนกลับ' }).click()
  })

  await step('ลบต้องถามก่อน และลบรูปไปด้วย', async () => {
    await page.getByRole('link', { name: 'กล้องฟิล์มทดสอบ' }).click()
    await button('ลบสินค้า').click()
    await page.waitForTimeout(300)
    await shot('14-confirm')
    await button('ไม่ใช่ตอนนี้').click()
    await has('กล้องฟิล์มทดสอบ')
    await button('ลบสินค้า').click()
    await page.getByRole('dialog').getByRole('button', { name: 'ลบสินค้า' }).click()
    await toast('ลบแล้ว')
    await page.getByRole('heading', { name: 'รายการ' }).waitFor()
    await has('2 ชิ้น')
    assert.equal((await photoInfo()).length, 0)
  })

  await step('ไฟล์ผิดไม่ทำให้ข้อมูลหาย', async () => {
    await tab('ข้อมูล')
    await page.locator('input[type=file]').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip') })
    await toast('ไฟล์สำรองเสียหาย')
    await tab('รายการ')
    await has('2 ชิ้น')
  })

  await step('กู้คืนครบทั้งข้อมูลและรูป', async () => {
    await tab('ข้อมูล')
    await page.locator('input[type=file]').setInputFiles(backupPath)
    await page.getByRole('dialog').getByText('ไฟล์นี้มี 3 ชิ้น').waitFor()
    await button('กู้คืนจากไฟล์นี้').click()
    await toast('กู้คืนแล้ว 3 ชิ้น')
    await tab('หน้าแรก')
    await has('1 ชิ้น', '฿450', '+฿530', '฿2,030')
    const [p] = await photoInfo()
    assert.deepEqual([p.width, p.height], [1280, 853])
  })

}

const offline = async ({ page, context, has, step, add }) => {
  await add({ name: 'กล้องฟิล์มทดสอบ', price: '1000', photo: true })
  await step('ปิดเน็ตแล้วเปิดใหม่ ข้อมูลและรูปยังอยู่', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.waitForFunction(() => navigator.serviceWorker.controller)
    await context.setOffline(true)
    await page.reload()
    await has('1 ชิ้น', 'ซื้อ ฿1,000')
    await page.getByRole('link', { name: 'กล้องฟิล์มทดสอบ' }).click()
    await page.waitForFunction(() => document.querySelector('.full-photo')?.naturalWidth === 1280)
    await page.goBack()
    await context.setOffline(false)
  })

}

const layout = async ({ page, button, tab, shot, noOverflow, step, add, sell, has }) => {
  await add({ name: 'ชื่อสินค้ายาวมากสำหรับทดสอบการตัดบรรทัดบนจอขนาดเล็กRolexSubmariner116610LN', price: '9,876,543.50', date: '2026-12-01', photo: true })
  await add({ name: 'ของชิ้นที่สอง', price: '1,234,567', date: '2026-10-05' })
  await sell('ของชิ้นที่สอง', { price: '2,345,678.25', cost: '999' })
  await button('บันทึกการขาย').click()
  await has('+฿1,110,112.25')
  await page.getByRole('button', { name: 'ย้อนกลับ' }).click()
  await step('โหมดมืด จอ 375 และ 320 ชื่อยาวและเงินหลักล้านไม่ล้นจอ', async () => {
    await tab('หน้าแรก')
    await page.emulateMedia({ colorScheme: 'dark' })
    await shot('15-dark-home')
    await tab('สรุป')
    await page.screenshot({ path: `${OUT}/16-dark-summary.png`, fullPage: true })
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 667 })
      for (const t of ['หน้าแรก', 'รายการ', 'สรุป', 'ข้อมูล']) {
        await tab(t)
        await noOverflow(`${t} ที่ ${width}px`)
      }
      await tab('หน้าแรก')
      await shot(`18-home-${width}`)
      await tab('สรุป')
      await shot(`19-summary-${width}`)
      await tab('เพิ่ม')
      await noOverflow(`เพิ่ม ที่ ${width}px`)
      await shot(`17-add-${width}`)
      await button('ยกเลิก').click()
    }
  })

}

try {
  const results = await Promise.allSettled([
    scenario('ใช้งานหลัก', flow),
    scenario('ออฟไลน์', offline),
    scenario('หน้าจอ', layout),
  ])
  const failed = results.filter((r) => r.status === 'rejected')
  for (const f of failed) console.error(f.reason)
  if (failed.length) process.exitCode = 1
  else console.log('\nผ่านทั้งหมด')
} finally {
  await browser.close()
  await server?.close()
}