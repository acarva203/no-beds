import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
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
  await p.click('#start')
  await p.click('#pause')
  await p.click('#compare')
  await p.click('#playBoth')
  await p.waitForFunction(() => +document.querySelector('.twinbar input').value > 2)
  await p.click('#playBoth')
  await p.locator('.twinbar input').press('End')
  await p.click('#continue')
  await p.click('#results')
  assert.match(await p.locator('.case').innerText(), /Leo Garcia/)
  await p.click('.case')
  assert.match(await p.locator('dialog').innerText(), /15 min/)
  await p.click('#returnReport')
  await p.click('#advance')
  await p.click('#shuffle')
  assert.equal(await p.locator('h1').innerText(), 'Boarding Crisis')
  assert.deepEqual(errors, [])
  console.log('PASS offline comparison, patient tradeoff, next scenario and new seed')
} finally {
  await b.close()
}
