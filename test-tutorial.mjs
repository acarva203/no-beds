import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
})
await mkdir('test-results', { recursive: true })
try {
  for (const [width, height] of [
    [390, 844],
    [320, 680],
    [1366, 768],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 600,
      hasTouch: width < 600,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(5000)
    await p.goto((process.env.BASE_URL || 'http://127.0.0.1:5173/') + '?shift=2&seed=11')
    const click = (s) => p.locator(s).click()
    const check = async (step) => {
      await p.screenshot({ path: 'test-results/tutorial-' + width + '-' + step + '.png' })
      assert.ok(
        await p
          .locator('dialog')
          .evaluate(
            (d) =>
              d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth,
          ),
      )
    }
    const url = p.url()
    await click('#tutorial')
    await check('intro')
    for (const k of ['doctor', 'nurses', 'hold']) {
      await click('[data-lesson=' + k + ']')
      assert.match(await p.innerText('.lesson'), /same number/)
      await click('#lesson-back')
    }
    await click('[data-lesson=beds]')
    assert.match(await p.innerText('.lesson'), /3 more patients/)
    await check('round')
    await click('#lesson-end')
    await check('report')
    assert.match(await p.innerText('.lesson'), /2406 pts/)
    assert.match(await p.innerText('.lesson-person'), /Mina Adams/)
    await click('#lesson-back')
    await p.keyboard.press('Escape')
    await click('[data-key=doctor]')
    await click('#help')
    await click('#learn')
    await click('[data-lesson=hold]')
    await click('#lesson-beds')
    await click('#lesson-end')
    await click('#continue')
    assert.equal(p.url(), url)
    assert.equal(await p.getAttribute('[data-key=doctor]', 'aria-pressed'), 'true')
    assert.equal(await p.evaluate(() => localStorage.length), 0)
    await click('#start')
    await click('#finish')
    await click('#help')
    await click('#learn')
    await click('#close')
    assert.equal(await p.inputValue('#time'), '48')
    assert.match(await p.innerText('.pick'), /Decision 2/)
    assert.deepEqual(errors, [])
    console.log('PASS tutorial', width)
    await p.goto(url + '&tutorial=1')
    await p.locator('dialog[open] .lesson').waitFor()
    await click('#close')
    assert.equal(p.url(), url)
    await p.close()
  }
} finally {
  await browser.close()
}
