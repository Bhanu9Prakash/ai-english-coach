/**
 * Captures the screenshots embedded in README.md.
 *
 * Run against a production preview so what lands in the docs is what ships:
 *   npm run build && npx vite preview --port 4173 &
 *   node scripts/screenshots.mjs
 */
import { chromium } from 'playwright'
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const OUT = process.env.SHOT_DIR ?? 'docs/screenshots'
const BASE = process.env.BASE_URL ?? 'http://localhost:4173'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' })

async function context({ width, height, theme }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  // The app links Google Fonts with display=swap; block it so captures are
  // deterministic and do not wait on a third-party host.
  await ctx.route('**://*.googleapis.com/**', (r) => r.abort())
  await ctx.route('**://*.gstatic.com/**', (r) => r.abort())
  await ctx.addInitScript((t) => localStorage.setItem('lucid.theme', t), theme)
  return ctx
}

async function signIn(page) {
  await page.goto(`${BASE}/signup?demo=1`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Open the sample account/ }).click()
  await page.waitForURL('**/today')
  await page.waitForTimeout(500)
}

async function shot(page, name, opts = {}) {
  await page.waitForTimeout(opts.settle ?? 800)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: opts.fullPage ?? false })
  console.log('  ✓', name)
}

/* ------------------------------------------------------ desktop, light --- */
{
  const ctx = await context({ width: 1440, height: 940, theme: 'light' })
  const page = await ctx.newPage()
  await signIn(page)
  await shot(page, 'today-desktop')

  await page.goto(`${BASE}/say-it-better`, { waitUntil: 'domcontentloaded' })
  await page.getByPlaceholder('Paste anything you have written').fill(
    'Kindly do the needful regarding the deployment and revert back at the earliest, I am having some doubt about the timeline.',
  )
  await page.getByRole('button', { name: /Say it better/ }).click()
  await shot(page, 'say-it-better', { settle: 2200 })

  await page.goto(`${BASE}/vocabulary`, { waitUntil: 'domcontentloaded' })
  await shot(page, 'vocabulary')

  await page.goto(`${BASE}/progress/profile`, { waitUntil: 'domcontentloaded' })
  await shot(page, 'communication-profile')
  await ctx.close()
}

/* ------------------------------------------------------- desktop, dark --- */
{
  const ctx = await context({ width: 1440, height: 940, theme: 'dark' })
  const page = await ctx.newPage()
  await signIn(page)
  await page.goto(`${BASE}/progress`, { waitUntil: 'domcontentloaded' })
  await shot(page, 'progress-dark', { settle: 1400 })

  await page.goto(`${BASE}/progress/history`, { waitUntil: 'domcontentloaded' })
  await shot(page, 'history-dark', { settle: 1200 })

  await page.goto(`${BASE}/coach`, { waitUntil: 'domcontentloaded' })
  await shot(page, 'coach-dark')
  await ctx.close()
}

/* -------------------------------------------------------- mobile, light -- */
{
  const ctx = await context({ width: 390, height: 844, theme: 'light' })
  const page = await ctx.newPage()
  await signIn(page)
  await shot(page, 'today-mobile')

  // The core loop: a deliberately flawed answer, so the retry is demanded.
  await page.goto(`${BASE}/practice`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: 'Work on this now' }).click()
  await page.waitForURL('**/session/**')
  await page.waitForTimeout(800)
  await page.getByLabel('Your answer').fill(
    "I am engineer and yesterday I didn't went to the review because I was having some other works, so I discussed about it with my manager.",
  )
  await page.getByRole('button', { name: /Check my answer/ }).click()
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250)
    if (await page.getByLabel('Say it again, your way').isVisible().catch(() => false)) break
  }
  await shot(page, 'core-loop-mobile', { fullPage: true, settle: 600 })
  await ctx.close()
}

/* --------------------------------------------------------- mobile, dark -- */
{
  const ctx = await context({ width: 390, height: 844, theme: 'dark' })
  const page = await ctx.newPage()
  await signIn(page)

  // A full conversation, then its end-of-session feedback.
  await page.goto(`${BASE}/coach`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await page.getByRole('radio', { name: 'Text' }).click()
  await page.getByRole('button', { name: 'Start this conversation' }).click()
  await page.waitForURL(/\/coach\/conv/)
  await page.waitForTimeout(700)

  const replies = [
    'Thanks for making time. I wanted to flag that the settlement work is going to slip by three days.',
    'The underlying cause is that we never load-tested that path, so the index problem only showed up under real volume.',
    'What I propose is shipping the read path on Thursday and holding the write path until the tests are green.',
    'So I would tell people Monday, and I will send an update on Thursday either way.',
    'Understood — thank you for being direct about it.',
  ]
  for (const r of replies) {
    if (await page.getByRole('dialog').isVisible().catch(() => false)) break
    const box = page.getByPlaceholder('Type your reply')
    if (!(await box.isVisible().catch(() => false))) break
    await box.fill(r)
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await page.waitForTimeout(1500)
  }
  await page.screenshot({ path: `${OUT}/conversation-mobile.png` })
  console.log('  ✓ conversation-mobile')

  if (!(await page.getByRole('dialog').isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /^End$/ }).click()
    await page.waitForTimeout(500)
  }
  await page.getByRole('button', { name: 'End and see feedback' }).click()
  await page.waitForURL(/feedback/)
  await shot(page, 'conversation-feedback', { fullPage: true, settle: 1200 })
  await ctx.close()
}

await browser.close()

// Recompress in place. Committed screenshots at 2x are ~350KB raw; palette PNG
// brings that to ~100KB with no visible loss on UI text.
let before = 0
let after = 0
for (const file of readdirSync(OUT).filter((f) => f.endsWith('.png'))) {
  const path = `${OUT}/${file}`
  const size = statSync(path).size
  before += size
  const buf = await sharp(path).png({ compressionLevel: 9, quality: 82, effort: 10, palette: true }).toBuffer()
  if (buf.length < size) writeFileSync(path, buf)
  after += statSync(path).size
}
console.log(`\nWrote ${OUT} — ${(before / 1e6).toFixed(2)}MB compressed to ${(after / 1e6).toFixed(2)}MB`)
