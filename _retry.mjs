import { chromium } from 'playwright'
const OUT = process.env.SHOT_DIR
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } })
await ctx.route('**://*.googleapis.com/**', r => r.abort()); await ctx.route('**://*.gstatic.com/**', r => r.abort())
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message))
const vis = (l) => l.isVisible().catch(() => false)

await p.goto('http://localhost:4173/signup?demo=1', { waitUntil: 'domcontentloaded' })
await p.getByRole('button', { name: /Open the sample account/ }).click()
await p.waitForURL('**/today'); await p.waitForTimeout(400)

// Go straight at the grammar-fix exercise via the Practice library.
await p.goto('http://localhost:4173/practice', { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(600)
await p.getByRole('button', { name: 'Work on this now' }).click()
await p.waitForURL('**/session/**'); await p.waitForTimeout(900)

console.log('### EXERCISE')
console.log((await p.locator('main').innerText()).slice(0, 500).replace(/\n{2,}/g, '\n'))
await p.screenshot({ path: `${OUT}/retry-01-exercise.png` })

// Deliberately flawed answer, so the loop must demand a retry.
await p.getByLabel('Your answer').fill("I am engineer and yesterday I didn't went to the review because I was having some other works, so I discussed about it with my manager.")
await p.getByRole('button', { name: /Check my answer/ }).click()

for (let w = 0; w < 40; w++) {
  await p.waitForTimeout(250)
  if (await vis(p.getByLabel('Say it again, your way'))) break
  if (await vis(p.getByRole('button', { name: /Next activity|Finish session/ }))) break
}
await p.waitForTimeout(400)
console.log('\n### FEEDBACK + RETRY')
console.log((await p.locator('main').innerText()).slice(0, 1600).replace(/\n{2,}/g, '\n'))
await p.screenshot({ path: `${OUT}/retry-02-feedback.png`, fullPage: true })

const retryBox = p.getByLabel('Say it again, your way')
if (!(await vis(retryBox))) { console.log('!!! NO RETRY DEMANDED'); await b.close(); process.exit(1) }

// 1. A retry that just echoes the correction should be refused.
await retryBox.fill("I am an engineer and yesterday I didn't go to the review because I had some other work, so I discussed it with my manager.")
await p.getByRole('button', { name: 'Check my version' }).click()
await p.waitForTimeout(1200)
console.log('\n### RETRY (verbatim copy):', (await p.locator('main').innerText()).slice(-420).replace(/\n{2,}/g, ' '))

// 2. A genuine re-expression should pass.
await retryBox.fill("I am a backend engineer, and I did not go to the review yesterday because I had other work on.")
await p.getByRole('button', { name: 'Check my version' }).click()
await p.waitForTimeout(1600)
console.log('\n### RETRY (own words):', (await p.locator('main').innerText()).slice(-420).replace(/\n{2,}/g, ' '))
await p.screenshot({ path: `${OUT}/retry-03-passed.png` })

console.log('\nERRORS:', errs.length); errs.forEach(e => console.log(' ', e))
await b.close()
