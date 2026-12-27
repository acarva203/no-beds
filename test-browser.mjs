import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { report } from './src/report.js'
import { simulate } from './src/sim.js'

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

function expectedRowValues(frame) {
  const wait = (acuity) => {
    const patients = frame.patients.filter(
      (p) => p.seen !== null && p.seen >= 0 && (!acuity || p.acuity === acuity),
    )
    return patients.length
      ? Math.round(patients.reduce((sum, p) => sum + p.seen - p.arrival, 0) / patients.length) + ' min'
      : '—'
  }
  return [
    String(frame.treated),
    String(frame.waiting),
    String(frame.left),
    frame.waiting ? frame.longest + ' min' : '—',
    wait(),
    wait('Critical'),
    wait('Urgent'),
    wait('Stable'),
  ]
}
async function checkReport(page, scenario, choice, seed) {
  const table = page.locator('table[aria-label="Shift comparison"]:visible')
  await table.waitFor()
  for (const [i, policy] of [choice, 'baseline'].entries()) {
    const values = await table.locator('tbody td:nth-child(' + (2 + i) + ')').allTextContents()
    assert.deepEqual(values, expectedRowValues(simulate(scenario, policy, seed).at(-1)))
  }
}

async function checkComparisons() {
  const page = await browser.newPage()
  for (let shift = 0; shift < 3; shift++) {
    const baseline = simulate(shift, 'baseline', 42).at(-1)
    for (const policy of ['doctor', 'nurses', 'beds']) {
      await page.setContent(report(simulate(shift, policy, 42).at(-1), baseline))
      await checkReport(page, shift, policy, 42)
    }
  }
  await page.close()
  console.log('PASS 9 report comparisons')
}

async function play(page, capture) {
  const at = (sel) => page.locator(sel)
  const click = (sel) => at(sel).click()
  const width = page.viewportSize().width
  const scenario = width === 1366 ? 0 : width === 390 ? 1 : 2
  const policy = ['doctor', 'beds', 'nurses'][scenario]
  const range = at('.controls input[type=range]')
  await click('#help')
  await at('dialog[open]').waitFor()
  await page.keyboard.press('Escape')
  await click('#audio')
  await click('#audio')
  await patient(page, 65, 185)
  await at('dialog[open]').waitFor()
  assert.match(await at('dialog').innerText(), /Jo Reyes/)
  await click('#back')
  assert.equal(await at('[data-person]').count(), 24)
  await click('[data-person="1"]')
  assert.match(await at('dialog').innerText(), /Boarding/)
  await click('#close')
  for (let i = 0; i < scenario; i++) await click('#next')
  for (const key of ['nurses', 'beds', policy]) {
    await click('[data-key=' + key + ']')
    assert.equal(await at('.card[aria-pressed=true]').count(), 1)
  }
  if (width === 1366) await at('#start').dblclick()
  else await click('#start')
  assert.equal(await at('dialog[open]').count(), 0, 'Unexpected modal after starting')
  await click('[data-speed="4"]')
  await page.waitForFunction(() => +document.querySelector('input').value > 1)
  await click('#pause')
  const paused = await range.inputValue()
  await page.waitForTimeout(350)
  assert.equal(await range.inputValue(), paused)
  await range.press('Home')
  await range.press('PageUp')
  const minute = Number(await range.inputValue())
  assert.ok(minute > 0 && minute < 240)
  const f = simulate(scenario, policy, 42)[minute]
  assert.equal(await at('#waiting').innerText(), String(f.waiting))
  await capture('paused')
  if (width === 390) {
    await page.setViewportSize({ width: 844, height: 390 })
    await capture('landscape')
    assert.equal(Number(await range.inputValue()), minute)
    await page.setViewportSize({ width: 390, height: 844 })
  }
  await click('#compare')
  assert.equal(await at('.twins canvas').count(), 2)
  await capture('compare')
  await click('#continue')
  await click('#finish')
  await checkReport(page, scenario, policy, 42)
  await capture('report')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await click('#share')
  assert.match(await at('#link p').innerText(), /Copy this challenge link/i)
  const href = await at('#link input').inputValue()
  assert.equal(new URL(href).search, '?shift=' + scenario + '&seed=42')
  await click('#again')
  await at('#start').press('Enter')
  await range.press('End')
  await click('#results')
  await checkReport(page, scenario, policy, 42)
  await click('#advance')
  assert.equal(await range.inputValue(), '0')
  await click('#start')
  await click('#reset')
  assert.equal(await range.isDisabled(), true)
  await page.goto(href)
  await at('#start').waitFor()
  assert.equal(await at('h1').innerText(), ['Friday Night', 'Boarding Crisis', 'Flu Season'][scenario])
}

try {
  await checkComparisons()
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
