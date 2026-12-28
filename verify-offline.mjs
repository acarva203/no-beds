import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
})
try {
  const p = await b.newPage({ offline: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => errors.push(r.url().slice(0, 100)))
  p.setDefaultTimeout(6000)
  await p.route('https://offline.invalid/', (route) =>
    route.fulfill({ path: 'dist/No-Beds.html', contentType: 'text/html' }),
  )
  await p.goto('https://offline.invalid/')
  await p.click('#tutorial')
  await p.locator('[data-bed][aria-label*=gold]').first().click()
  await p.click('#lesson-next')
  await p.click('[data-lesson=beds]')
  await p.click('#lesson-next')
  await p.click('#lesson-next')
  await p.click('[data-answer="2"]')
  await p.click('#lesson-next')
  await p.click('#l-mina')
  assert.match(await p.innerText('.lesson-person'), /Mina Adams/)
  await p.click('#lesson-next')
  await p.click('[data-round="2"]')
  await p.click('[data-wait="2"]')
  await p.click('[data-points="1"]')
  assert.match(await p.innerText('#l-done'), /Start Friday Night/)
  await p.click('#l-done')
  for (const action of ['doctor', 'hold', 'nurses', 'hold', 'beds']) {
    await p.click('[data-key=' + action + ']')
    await p.click('#start')
    if (action === 'doctor') {
      await p.click('#pause')
      await p.click('#compare')
      await p.click('#playBoth')
      await p.waitForFunction(() => +document.querySelector('dialog input[type=range]').value > 2)
      await p.click('#playBoth')
      await p.click('#continue')
    }
    await p.click('#finish')
  }
  await p.locator('dialog[open] #advance').waitFor()
  await p.click('#advance')
  await p.click('#shuffle')
  await p.locator('[data-key=hold]').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS offline five decisions, comparison, next shift and shuffle')
} finally {
  await b.close()
}
