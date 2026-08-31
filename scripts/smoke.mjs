import { chromium } from 'playwright'

const OUT = process.env.SHOT_DIR ?? './.smoke-shots'
const errors = []

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })

async function run(name, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  // The app links Google Fonts with display=swap, so it never blocks rendering.
  // Block it here so the test does not wait on a third-party host.
  await ctx.route('**://*.googleapis.com/**', (r) => r.abort())
  await ctx.route('**://*.gstatic.com/**', (r) => r.abort())
  const page = await ctx.newPage()
  page.on('console', (m) => {
    // The font requests this test deliberately aborts surface as console errors.
    if (m.type() === 'error' && !/net::ERR_(FAILED|CONNECTION_RESET|BLOCKED)/.test(m.text())) {
      errors.push(`[${name}] console: ${m.text()}`)
    }
  })
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`))
  return { ctx, page }
}

async function shot(page, name) {
  await page.waitForTimeout(450)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })
}

// Check for horizontal overflow — a hard requirement on mobile.
async function overflow(page, label) {
  const o = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }))
  if (o.scroll > o.client + 1) errors.push(`[${label}] HORIZONTAL OVERFLOW: ${o.scroll} > ${o.client}`)
}

/* ---------------------------------------------- Journey A: first-time user */
{
  const { ctx, page } = await run('mobile-first-run', 390, 844)
  await page.goto('http://localhost:4173/', { waitUntil: 'domcontentloaded' })
  await shot(page, '01-landing-mobile')
  await overflow(page, 'landing-mobile')

  await page.getByRole('link', { name: /Take the 15-minute diagnostic/ }).click()
  await page.waitForURL('**/signup')
  await page.getByLabel('First name').fill('Priya')
  await page.getByLabel('Email').fill('priya@example.com')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding')
  await shot(page, '02-onboarding-goals')
  await overflow(page, 'onboarding')

  await page.getByRole('checkbox', { name: /Speak confidently/ }).click()
  await page.getByRole('checkbox', { name: /Communicate better at work/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('What do you do?').fill('a data analyst at a logistics company')
  await page.getByRole('button', { name: /Start the diagnostic/ }).click()
  await page.waitForURL('**/diagnostic')
  await shot(page, '03-diagnostic-intro')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.waitForTimeout(300)

  // Speaking stage: no mic in headless, so use the typed path (equal standing).
  await page.getByRole('button', { name: /Type instead/ }).click()
  await page.getByLabel('Your answer').fill(
    "So recently I was working on a dashboard project and basically it didn't went well at first. The stakeholders they was expecting something very different from what we build. I discussed about it with my manager and we had one meeting to fix the requirements. After that I am working on it since two weeks and now it is very good."
  )
  await shot(page, '04-diagnostic-speaking')
  await page.getByRole('button', { name: /That is my answer/ }).click()
  await page.waitForTimeout(400)

  // Writing
  await page.getByLabel('Your reply').fill(
    "Hi Sam, Thanks for thinking of me. Unfortunately I don't have capacity this month because I am already having two other works running. I would appreciate if we can revisit in October, or I am happy to advice someone else who could take it on."
  )
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(300)

  // Three reconstruction items
  const rewrites = [
    "Yesterday I didn't go to the review because I had some other work.",
    "I have a question about the timeline — could you get back to me when you have a moment?",
    "The project is delayed because we did not think through several things at the outset.",
  ]
  for (const r of rewrites) {
    await page.getByLabel('Your version').fill(r)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.waitForTimeout(250)
  }
  await shot(page, '05-diagnostic-vocab')

  // Vocabulary: two multiple choice, two production
  await page.getByRole('radio', { name: 'marginal' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(250)
  await page.getByRole('radio', { name: 'mitigate' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(250)
  await page.getByLabel('Your sentence').fill('The new onboarding flow made a substantial difference to how many people finish signup.')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(250)
  await page.getByLabel('Your sentence').fill('The migration took longer than planned; nevertheless, we shipped before the deadline.')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(250)

  // Situational
  await page.getByRole('button', { name: /Type instead/ }).click().catch(() => {})
  await page.getByLabel('Your answer').fill("I appreciate that approach, and I want to push back a little on the timing. The trade-off I see is that we lose a week of testing.")
  await page.getByRole('button', { name: /That is my answer/ }).click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: /Type instead/ }).click().catch(() => {})
  await page.getByLabel('Your answer').fill("Sorry, could you clarify what you mean by that? I want to make sure I follow before we move on.")
  await page.getByRole('button', { name: /That is my answer/ }).click()

  await page.waitForURL('**/diagnostic/results', { timeout: 15000 })
  await page.waitForTimeout(700)
  await shot(page, '06-results-mobile')
  await overflow(page, 'results-mobile')

  await page.getByRole('button', { name: /See today's practice/ }).click()
  await page.waitForURL('**/today')
  await page.waitForTimeout(500)
  await shot(page, '07-today-mobile')
  await overflow(page, 'today-mobile')

  const planText = await page.locator('main').innerText()
  console.log('--- TODAY PLAN (new learner, mobile) ---')
  console.log(planText.slice(0, 1400))

  await ctx.close()
}

/* ---------------------------------- Journey B/E/F: demo learner on desktop */
{
  const { ctx, page } = await run('desktop-demo', 1440, 900)
  await page.goto('http://localhost:4173/signup?demo=1', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Open the sample account/ }).click()
  await page.waitForURL('**/today')
  await page.waitForTimeout(700)
  await shot(page, '10-today-desktop')
  await overflow(page, 'today-desktop')

  console.log('\n--- TODAY (demo learner, desktop) ---')
  console.log((await page.locator('main').innerText()).slice(0, 1600))

  // Say It Better
  await page.goto('http://localhost:4173/say-it-better', { waitUntil: 'domcontentloaded' })
  await page.getByPlaceholder(/Paste anything/).fill('I think this thing is good but there can be some problems and it is very important that we discuss about it soon.')
  await page.getByRole('button', { name: /Say it better/ }).click()
  await page.waitForTimeout(1600)
  await shot(page, '11-sayitbetter')
  await overflow(page, 'sayitbetter')
  console.log('\n--- SAY IT BETTER ---')
  console.log((await page.locator('main').innerText()).slice(0, 2200))

  // Progress
  await page.goto('http://localhost:4173/progress', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  await shot(page, '12-progress-desktop')
  await overflow(page, 'progress-desktop')
  console.log('\n--- PROGRESS ---')
  console.log((await page.locator('main').innerText()).slice(0, 1800))

  // Vocabulary
  await page.goto('http://localhost:4173/vocabulary', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await shot(page, '13-vocabulary')
  await overflow(page, 'vocabulary')

  // Review
  await page.goto('http://localhost:4173/review', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
  await shot(page, '14-review')
  await overflow(page, 'review')

  // Weekly report
  await page.goto('http://localhost:4173/progress/report', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  await shot(page, '15-weekly-report')
  console.log('\n--- WEEKLY REPORT ---')
  console.log((await page.locator('main').innerText()).slice(0, 1400))

  // History (the then/now comparison)
  await page.goto('http://localhost:4173/progress/history', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  await shot(page, '16-history')
  await overflow(page, 'history')

  // Profile / all 22 dimensions
  await page.goto('http://localhost:4173/progress/profile', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
  await shot(page, '17-profile')

  // Practice library
  await page.goto('http://localhost:4173/practice', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
  await shot(page, '18-practice')
  await overflow(page, 'practice')

  // Coach
  await page.goto('http://localhost:4173/coach', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await shot(page, '19-coach')
  await overflow(page, 'coach')
  console.log('\n--- COACH ---')
  console.log((await page.locator('main').innerText()).slice(0, 1200))

  // Settings + dark mode
  await page.goto('http://localhost:4173/settings', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(400)
  await page.getByRole('radio', { name: 'Dark' }).click()
  await page.waitForTimeout(500)
  await shot(page, '20-settings-dark')
  await ctx.close()
}

/* --------------------------------------------- Dark mode across key routes */
{
  const { ctx, page } = await run('dark', 1440, 900)
  await page.goto('http://localhost:4173/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => localStorage.setItem('lucid.theme', 'dark'))
  for (const [route, name] of [['/today', '21-today-dark'], ['/progress', '22-progress-dark'], ['/vocabulary', '23-vocab-dark']]) {
    await page.goto('http://localhost:4173' + route, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(800)
    await shot(page, name)
  }
  const theme = await page.evaluate(() => document.documentElement.dataset.theme)
  console.log('\nDark theme stamp:', theme)
  await ctx.close()
}

await browser.close()

console.log('\n=== ERRORS (' + errors.length + ') ===')
for (const e of errors) console.log(e)
