import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.BASE_URL || 'http://localhost:5173/'
const output = 'test-results'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless: true,
})
console.log('Testing', base, 'with Chromium', browser.version())
const errors = []
async function session(width, height, run) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 600,
    isMobile: width < 600,
  })
  page.setDefaultTimeout(7000)
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  const capture = async (stage) => {
    const path = output + '/' + width + '-' + stage + '.png'
    await page.screenshot({ path, fullPage: true })
    const excess = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(excess <= 1, path + ' overflowed horizontally by ' + excess + 'px')
  }
  try {
    await page.goto(base)
    await page.locator('canvas').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    await capture('setup')
    await run(page, capture)
    console.log('PASS', width, height)
  } catch (e) {
    await page.screenshot({ path: output + '/' + width + '-error.png', fullPage: true })
    errors.push(width + 'px: ' + e.stack)
  } finally {
    await page.close()
  }
}

async function patient(page, x, y) {
  const canvas = page.locator('canvas:visible').first()
  const box = await canvas.boundingBox()
  const position = { x: (box.width * x) / 600, y: (box.height * y) / 400 }
  if (page.viewportSize().width < 600) await canvas.tap({ position })
  else await canvas.click({ position })
}

const strategies = [
  ['nurses', 'nurses', 'beds', 'doctor', 'hold'],
  ['beds', 'doctor', 'hold', 'nurses', 'hold'],
  ['hold', 'hold', 'hold', 'hold', 'hold'],
]

async function checkStart(page) {
  await page.locator('#start').waitFor()
  assert.ok(await page.locator('#start').isDisabled(), 'Start allowed without a decision')
  assert.equal(await page.locator('[data-key][aria-pressed=true]').count(), 0)
  assert.ok(await page.locator('[data-key=hold]').isEnabled())
}

async function round(page, strategy, inspect) {
  let funds = 7
  for (const [index, key] of strategy.entries()) {
    await checkStart(page)
    assert.equal(parseInt(await page.locator('.wallet').innerText()), funds)
    for (const card of await page.locator('[data-key]').all()) {
      const price = parseInt(await card.locator('.price').innerText()) || 0
      assert.equal(await card.isDisabled(), price > funds)
    }
    const selected = page.locator('[data-key=' + key + ']')
    funds -= parseInt(await selected.locator('.price').innerText()) || 0
    await selected.click()
    const start = page.locator('#start')
    if (index === 0 && inspect && page.viewportSize().width === 1366) await start.dblclick()
    else if (inspect) await start.click()
    else await start.press('Enter')
    await page.locator('#finish').waitFor()
    if (index === 0 && inspect) await inspect()
    await page.click('#finish')
  }
  await page.locator('dialog[open] #share').waitFor()
  return page.locator('dialog table').first().innerText()
}

async function play(page, capture) {
  const at = (sel) => page.locator(sel)
  const click = (sel) => at(sel).click()
  const width = page.viewportSize().width
  const scenario = width === 1366 ? 0 : width === 390 ? 1 : 2
  await click('#help')
  await at('dialog[open]').waitFor()
  await page.keyboard.press('Escape')
  await click('#audio')
  await click('#audio')
  await patient(page, 65, 185)
  await at('dialog[open]').waitFor()
  await click('#close')
  await page.getByRole('button', { name: 'Patient timelines', exact: true }).click()
  await page.getByRole('dialog', { name: 'Patient timelines' }).waitFor()
  assert.ok((await at('[data-person]').count()) > 0)
  await page
    .getByRole('button', { name: /^Open timeline for/ })
    .first()
    .click()
  const history = page.getByRole('region', { name: /^Patient timeline for/ })
  assert.equal(await history.getByRole('list').count(), 2)
  assert.ok((await history.locator('time[datetime]').count()) >= 2)
  await click('#close')
  for (let i = 0; i < scenario; i++) await click('#next')
  const title = await at('h1').innerText()
  const strategy = strategies[scenario]
  const report = await round(page, strategy, async () => {
    const range = page.getByRole('slider', { name: 'Shift timeline' })
    assert.equal(await range.getAttribute('max'), '48')
    await page.waitForFunction(() => +document.querySelector('#time').value > 1)
    await click('#pause')
    const paused = await range.inputValue()
    await page.waitForTimeout(400)
    assert.equal(await range.inputValue(), paused)
    await range.press('Home')
    await range.press('ArrowRight')
    assert.equal(await range.inputValue(), '1')
    assert.equal(await range.getAttribute('aria-valuetext'), '7:01 PM')
    await capture('paused')
    if (width === 390) {
      await page.setViewportSize({ width: 844, height: 390 })
      await capture('landscape')
      assert.equal(await range.inputValue(), '1')
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await click('#compare')
    assert.equal(await at('dialog canvas').count(), 2)
    await click('#playBoth')
    await page.waitForFunction(() => +document.querySelector('dialog input[type=range]').value > 2)
    await click('#playBoth')
    await capture('compare')
    await click('#continue')
  })
  await capture('report')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await click('#share')
  const href = await at('#link input').inputValue()
  const challenge = await page.context().browser().newPage()
  challenge.setDefaultTimeout(6000)
  challenge.on('pageerror', (e) => errors.push(e.stack))
  try {
    await challenge.goto(href)
    await checkStart(challenge)
    assert.equal(await challenge.locator('h1').innerText(), title)
    assert.equal(await round(challenge, strategy), report)
    assert.match(await challenge.locator('.scoreboard').innerText(), /Tie game/i)
    await challenge.click('#switchCompare')
    assert.match(await challenge.locator('dialog table').innerText(), /friend/i)
    await challenge.click('#switchCompare')
    await challenge.click('#advance')
    await checkStart(challenge)
  } finally {
    await challenge.close()
  }
  await click('[data-retry="4"]')
  await checkStart(page)
  assert.equal(await at('#time').inputValue(), '192')
  await click('[data-key=hold]')
  await click('#start')
  await click('#finish')
  assert.equal(await at('dialog table').first().innerText(), report)
  await click('#again')
  await checkStart(page)
  if (width === 1366) {
    await click('[data-key=hold]')
    await click('#start')
    await click('#reset')
    await click('#leave')
    await checkStart(page)
    await click('#sandbox')
    await at('#set-doctors').press('End')
    await click('#apply')
    await checkStart(page)
    await capture('sandbox')
    assert.match(await at('.resources').innerText(), /5 doctors/)
    await click('#shuffle')
    await click('#daily')
    await checkStart(page)
    await capture('daily')
    await page.goto(base + '?shift=999&seed=bad&vs=%%&settings=invalid')
    await checkStart(page)
    assert.equal(await at('h1').innerText(), 'Friday Night')
    assert.doesNotMatch(await at('.eyebrow').innerText(), /friend/i)
  }
}
try {
  await Promise.all(
    [
      [1366, 768],
      [390, 844],
      [320, 680],
    ].map(([w, h]) => session(w, h, play)),
  )
} finally {
  await browser.close()
}
assert.deepEqual(errors, [])
