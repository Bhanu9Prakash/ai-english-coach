import { chromium } from 'playwright'
const OUT = process.env.SHOT_DIR
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } })
await ctx.route('**://*.googleapis.com/**', r => r.abort()); await ctx.route('**://*.gstatic.com/**', r => r.abort())
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message))
p.on('console', m => { if (m.type()==='error' && !/net::/.test(m.text())) errs.push('CONSOLE: ' + m.text()) })

const vis = async (loc) => loc.isVisible().catch(() => false)

await p.goto('http://localhost:4173/signup?demo=1', { waitUntil: 'domcontentloaded' })
await p.getByRole('button', { name: /Open the sample account/ }).click()
await p.waitForURL('**/today'); await p.waitForTimeout(400)
await p.getByRole('button', { name: /^Start ·/ }).click()
await p.waitForURL('**/session/**'); await p.waitForTimeout(700)

let retriesSeen = 0, feedbackSeen = 0
for (let i = 0; i < 60; i++) {
  // Poll until something actionable is on screen. Waiting on the absence of the
  // analysis skeleton is unreliable, because the outgoing exercise animates out
  // first and there is a frame where neither is mounted.
  let ready = false
  for (let w = 0; w < 40; w++) {
    await p.waitForTimeout(250)
    const names = (await p.getByRole('button').allInnerTexts()).join('|')
    const boxes = await p.locator('textarea').count()
    const radios = await p.getByRole('radio').count()
    if (radios > 0 || /Back to today|Next activity|Finish session|Check my version|Check my answer|Type instead|Next word|Finish|Check|Show the next level|Show a worked example|Check my sentence|That is my answer/.test(names) || boxes > 0) { ready = true; break }
  }
  if (!ready) { console.log('\nSTUCK — nothing actionable after 10s'); break }

  if (await vis(p.getByRole('button', { name: 'Back to today' }))) {
    await p.screenshot({ path: `${OUT}/loop-complete.png` })
    console.log('\n### SESSION COMPLETE')
    console.log((await p.locator('body').innerText()).replace(/\n{2,}/g, '\n').slice(0, 800))
    break
  }

  // Retry step — the load-bearing part of the loop.
  const retryBox = p.getByLabel('Say it again, your way')
  if (await vis(retryBox)) {
    retriesSeen++
    if (retriesSeen === 1) {
      await p.screenshot({ path: `${OUT}/loop-retry-prompt.png` })
      console.log('\n### RETRY REQUIRED (correction hidden)')
      console.log((await p.locator('main').innerText()).slice(-700).replace(/\n{2,}/g, '\n'))
    }
    await retryBox.fill('We never load-tested that path, which is the real constraint, so I would rather commit to Thursday.')
    await p.getByRole('button', { name: 'Check my version' }).click()
    await p.waitForTimeout(1500)
    if (retriesSeen === 1) {
      await p.screenshot({ path: `${OUT}/loop-retry-result.png` })
      console.log('RETRY RESULT →', (await p.locator('main').innerText()).slice(-320).replace(/\n{2,}/g, ' '))
    }
    const moveOn = p.getByRole('button', { name: 'Move on for now' })
    if (await vis(moveOn)) await moveOn.click()
    continue
  }

  const nextAct = p.getByRole('button', { name: /Next activity|Finish session/ })
  if (await vis(nextAct)) {
    feedbackSeen++
    if (feedbackSeen === 1) {
      await p.screenshot({ path: `${OUT}/loop-feedback.png` })
      console.log('\n### FEEDBACK')
      console.log((await p.locator('main').innerText()).slice(0, 1000).replace(/\n{2,}/g, '\n'))
    }
    await nextAct.click(); continue
  }

  // Review / recall
  const sentence = p.getByLabel('Your sentence')
  if (await vis(sentence)) {
    await sentence.fill('There is a trade-off between shipping on Thursday and finishing the load tests.')
    const check = p.getByRole('button', { name: /^Check$/ })
    if (await vis(check)) { await check.click(); await p.waitForTimeout(350) }
    const nxt = p.getByRole('button', { name: /^(Next|Finish review|Finish)$/ })
    if (await vis(nxt)) { await nxt.click(); continue }
  }

  // Contextual multiple choice
  const radios = p.getByRole('radio')
  if (await radios.count() > 0 && await vis(radios.first())) {
    await radios.first().click(); await p.waitForTimeout(350)
    const nxt = p.getByRole('button', { name: /Next word|^Finish$/ })
    if (await vis(nxt)) { await nxt.click(); continue }
  }

  // Written exercise — some demand specific words, so read them off the chips.
  const answer = p.getByLabel('Your answer')
  if (await vis(answer)) {
    const required = await p.evaluate(() => {
      const label = [...document.querySelectorAll('span')].find((s) => s.textContent?.trim() === 'Use:')
      if (!label?.parentElement) return []
      return [...label.parentElement.querySelectorAll('span')]
        .map((s) => s.textContent?.trim() ?? '')
        .filter((t) => t && t !== 'Use:')
    })
    const base = 'The main constraint is that we never load-tested that path, and the fix was straightforward once we found it.'
    const text = required.length
      ? `${base} ${required.map((w) => `I want to mention ${w} here as part of my reasoning.`).join(' ')}`
      : base
    await answer.fill(text)
    await p.waitForTimeout(250)
    const submit = p.getByRole('button', { name: /Check my answer/ })
    if (await submit.isEnabled().catch(() => false)) { await submit.click(); continue }
    console.log('  submit still disabled; required =', JSON.stringify(required))
  }

  // Speaking → typed path
  const typeInstead = p.getByRole('button', { name: /Type instead/ })
  if (await vis(typeInstead)) {
    await typeInstead.click()
    await p.getByLabel('Your answer').fill('The hardest part this quarter was the settlement migration. The underlying cause of the delay was that we had never load-tested that path, although the fix was straightforward once we found it. In hindsight I should have raised the gap earlier.')
    await p.getByRole('button', { name: /That is my answer/ }).click()
    continue
  }

  const step = p.getByRole('button', { name: /Show the next level|Show a worked example|Check my sentence/ })
  if (await vis(step)) { await step.click(); await p.waitForTimeout(300); continue }

  console.log('\n(no handler) buttons:', JSON.stringify((await p.getByRole('button').allInnerTexts()).slice(0, 10)))
  console.log((await p.locator('main').innerText()).slice(0, 400))
  break
}

console.log('\nfeedback screens:', feedbackSeen, '| retries prompted:', retriesSeen)
console.log('ERRORS:', errs.length); errs.forEach(e => console.log(' ', e))
await b.close()
