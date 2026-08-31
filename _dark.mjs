import { chromium } from 'playwright'
const OUT = process.env.SHOT_DIR
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.route('**://*.googleapis.com/**', (r) => r.abort())
await ctx.route('**://*.gstatic.com/**', (r) => r.abort())
const p = await ctx.newPage()
p.on('pageerror', e => console.log('PAGEERROR:', e.message))
await p.goto('http://localhost:4173/signup?demo=1', { waitUntil: 'domcontentloaded' })
await p.getByRole('button', { name: /Open the sample account/ }).click()
await p.waitForURL('**/today')
await p.goto('http://localhost:4173/settings', { waitUntil: 'domcontentloaded' })
await p.getByRole('radio', { name: 'Dark' }).click()
await p.waitForTimeout(400)
console.log('stamp after toggle:', await p.evaluate(() => document.documentElement.dataset.theme))
for (const [route, name] of [['/today','d-today'],['/progress','d-progress'],['/vocabulary','d-vocab'],['/coach','d-coach'],['/review','d-review'],['/say-it-better','d-sib']]) {
  await p.goto('http://localhost:4173' + route, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(700)
  console.log(route, 'stamp:', await p.evaluate(() => document.documentElement.dataset.theme))
  await p.screenshot({ path: `${OUT}/${name}.png` })
}
// mobile dark
const m = await b.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() })
await m.route('**://*.googleapis.com/**', (r) => r.abort())
await m.route('**://*.gstatic.com/**', (r) => r.abort())
const mp = await m.newPage()
for (const [route, name] of [['/today','m-today'],['/progress','m-progress'],['/vocabulary','m-vocab'],['/say-it-better','m-sib'],['/coach','m-coach'],['/settings','m-settings']]) {
  await mp.goto('http://localhost:4173' + route, { waitUntil: 'domcontentloaded' })
  await mp.waitForTimeout(700)
  const o = await mp.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }))
  if (o.s > o.c + 1) console.log('OVERFLOW', route, o)
  await mp.screenshot({ path: `${OUT}/${name}.png` })
}
await b.close()
