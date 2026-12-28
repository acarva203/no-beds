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
    const gold = () => p.locator('[data-bed][aria-label*=gold]').first().click()
    const next = () => click('#lesson-next')
    await p.locator('[data-bed][aria-label*=blue]').first().click()
    assert.match(await p.innerText('.lesson-hint'), /still in treatment/)
    await gold()
    await check('gold')
    await next()
    assert.ok(await p.isDisabled('#lesson-next'))
    for (const k of ['doctor', 'nurses', 'hold', 'beds']) {
      await click('[data-lesson=' + k + ']')
      await check('budget')
      await next()
      await click('#l-pause')
      await p.locator('.lesson-slider').press('End')
      assert.equal(await p.innerText('#l-time'), '7:48 PM')
      await p.locator('.lesson-slider').press('Home')
      assert.equal(await p.innerText('#l-time'), '7:00 PM')
      await check('clock')
      await next()
      await click('[data-answer="0"]')
      assert.match(await p.innerText('.lesson-hint'), /Try again/)
      await click(k === 'beds' ? '[data-answer="2"]' : '[data-answer="1"]')
      if (k !== 'beds') {
        await next()
        assert.equal(await p.getAttribute('[data-lesson=beds]', 'aria-pressed'), 'true')
      }
    }
    assert.match(await p.innerText('.lesson'), /3 more patients/)
    await check('round')
    await next()
    await click('#l-mina')
    await check('report')
    assert.match(await p.innerText('.lesson'), /2406 pts/)
    assert.match(await p.innerText('.lesson-person'), /Mina Adams/)
    await next()
    await click('[data-round="3"]')
    assert.match(await p.innerText('.lesson-hint'), /still waiting/)
    await click('[data-round="5"]')
    assert.match(await p.innerText('.lesson-person'), /13m/)
    await click('[data-round="2"]')
    assert.match(await p.innerText('.lesson-person'), /10m/)
    await check('timing')
    await click('#lesson-back')
    await p.keyboard.press('Escape')
    await click('[data-key=doctor]')
    await click('#help')
    await click('#learn')
    await gold()
    await next()
    await click('[data-lesson=hold]')
    await next()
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
