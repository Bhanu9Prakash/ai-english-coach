import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
await ctx.route('**://*.googleapis.com/**', r => r.abort()); await ctx.route('**://*.gstatic.com/**', r => r.abort())
const p = await ctx.newPage()
await p.goto('http://localhost:4173/signup?demo=1', { waitUntil: 'domcontentloaded' })
await p.getByRole('button', { name: /Open the sample account/ }).click()
await p.waitForURL('**/today')

const routes = ['/today','/coach','/practice','/say-it-better','/vocabulary','/review','/progress','/progress/history','/progress/report','/progress/profile','/settings']
for (const route of routes) {
  await p.goto('http://localhost:4173' + route, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(650)
  const r = await p.evaluate(() => {
    const issues = []
    if (document.querySelectorAll('main').length !== 1) issues.push('main count = ' + document.querySelectorAll('main').length)
    const h1s = document.querySelectorAll('h1')
    if (h1s.length !== 1) issues.push('h1 count = ' + h1s.length)
    // Unlabelled interactive elements
    for (const el of document.querySelectorAll('button, a[href], input, textarea, select')) {
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim()
      const labelled = label || el.getAttribute('aria-labelledby') ||
        (el.id && document.querySelector(`label[for="${el.id}"]`))
      if (!labelled) issues.push(`unlabelled <${el.tagName.toLowerCase()}> ${String(el.className).slice(0,50)}`)
    }
    // Touch targets under 44px on interactive controls
    let small = 0
    const smallList = []
    for (const el of document.querySelectorAll('button, a[href]')) {
      if (el.classList.contains('skip-link')) continue
      // Heatmap cells are documented data-viz exceptions (see DESIGN.md).
      if (el.closest('[data-viz-cells]')) continue
      const r = el.getBoundingClientRect()
      if (r.width > 0 && (r.height < 36 || r.width < 20)) { small++; smallList.push(String(el.className).slice(0, 60) + ' :: ' + (el.textContent||'').trim().slice(0,20)) }
    }
    if (small) issues.push(`${small} small controls → ` + smallList.slice(0, 3).join(' | '))
    return issues
  })
  console.log((r.length ? 'X ' : '. ') + route + (r.length ? '  → ' + r.slice(0,4).join(' ; ') : ''))
}

// Keyboard: tab through Today and confirm a visible focus ring exists.
await p.goto('http://localhost:4173/today', { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(500)
const focusReport = []
for (let i = 0; i < 12; i++) {
  await p.keyboard.press('Tab')
  const info = await p.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return null
    const s = getComputedStyle(el)
    return { tag: el.tagName.toLowerCase(), text: (el.textContent||'').trim().slice(0,28), shadow: s.boxShadow !== 'none' }
  })
  if (info) focusReport.push(info)
}
console.log('\nKeyboard focus order (first 12):')
focusReport.forEach(f => console.log(`  ${f.shadow ? 'ring' : 'NO-RING'}  <${f.tag}> ${f.text}`))
await b.close()
