import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = process.env.BASE_URL || 'http://localhost:5173/'
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
const errors = []
await mkdir('test-results', { recursive: true })
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(4000)
  page.on('pageerror', (e) => errors.push(e.message))
  const click = async (sel) => page.locator(sel).first().click()
  const text = (sel) => page.locator(sel).first().innerText()
  const shot = async (name) => {
    await page.screenshot({ path: 'test-results/' + name + '.png' })
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('dialog').scrollWidth <=
            document.querySelector('dialog').clientWidth + 1,
      ),
    )
  }
  const play = async (path, plan) => {
    await page.goto(url + path)
    for (const k of plan) {
      await click('[data-key=' + k + ']')
      await click('#start')
      await click('#finish')
    }
    await page.locator('#share').waitFor()
  }
  await play('?shift=1&seed=21', ['hold', 'doctor', 'hold', 'hold', 'hold'])
  await shot('mina')
  assert.match(await text('.guard'), /Mina Adams/)
  assert.match(await text('.scoreboard'), /112/)
  await click('.guard button')
  await shot('timeline')
  assert.match(await text('dialog'), /26 min/)
  await click('#returnReport')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: (data) => data.files?.length === 1 })
    Object.defineProperty(navigator, 'share', {
      value: async (payload) => {
        window.testInvite = [payload.text, payload.url, payload.files?.[0]?.type]
      },
    })
  })
  await click('#share')
  await page.waitForFunction(() => window.testInvite)
  const [invite, link, type] = await page.evaluate(() => window.testInvite)
  assert.match(invite, /Mina/)
  assert.equal(type, 'image/png')
  const decode = async () => {
    const buf = Buffer.from(
      (await page.locator('.share-wrap img').getAttribute('src')).split(',')[1],
      'base64',
    )
    const { width, height, data } = PNG.sync.read(buf)
    const code = jsQR(new Uint8ClampedArray(data), width, height)
    assert.equal(code?.data, await page.locator('#link input').inputValue())
    await writeFile('test-results/qr.png', buf)
    return code.data
  }
  assert.equal(await decode(), link)
  await shot('share-preview')
  await click('#strategy')
  await shot('options')
  assert.match(await text('.swaplist'), /Mina/)
  assert.equal(await text('.wait-cell'), 'Unseen')
  const previous = await page.evaluate(() => JSON.stringify(localStorage))
  await click('[data-swap]')
  assert.match(await text('.practice'), /Personal best unchanged/)
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), previous)
  await click('#share')
  const assisted = await decode()
  assert.ok(assisted.includes('practice=1'))
  await click('#undo')
  assert.equal(await page.locator('.practice').count(), 0)
  assert.match(await text('.scoreboard'), /112/)
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), previous)
  await play(new URL(link).search, Array(5).fill('hold'))
  assert.match(await text('.tracked'), /Mina Adams/)
  await click('.tracked')
  assert.match(await text('dialog table'), /Friend/i)
  await click('#returnReport')
  assert.match(await text('dialog table'), /Original/i)
  await click('#share')
  assert.match(await text('#link'), /Mina seen in 18 min/)
  const comeback = await decode()
  await play(new URL(comeback).search, Array(5).fill('hold'))
  assert.match(await text('.tracked'), /Mina Adams/)
  await click('[data-retry="4"]')
  await click('[data-key=hold]')
  await click('#start')
  await click('#finish')
  assert.match(await text('.practice'), /Personal best unchanged/)
  await play('?shift=1&seed=21&play=n3', Array(5).fill('hold'))
  assert.match(await text('.scoreboard'), /Trade-offs vs friend/i)
  await click('#otherWarning')
  assert.match(await text('.guard'), /Jules/)
  await page.goto(assisted)
  assert.match(await text('.eyebrow'), /practice/i)
  await play('?shift=2&seed=11', ['doctor', 'beds', 'doctor', 'doctor', 'hold'])
  assert.match(await text('.guard'), /Ash Moore/)
  await click('#again')
  await click('#lab')
  await shot('lab')
  for (let i = 0; i < 3; i++) {
    await click('[data-lab="' + i + '"]')
    assert.match(await text('dialog'), /trained fixed/i)
  }
  await click('#close')
  await click('#sandbox')
  await click('#fixed')
  await click('#apply')
  await click('#sandbox')
  assert.ok(await page.isChecked('#fixed'))
  await click('.reference summary')
  assert.match(await text('.reference'), /40.5%/)
  await click('#reference')
  assert.match(await text('.resources'), /8 nurses/)
  for (const path of ['?shift=0&seed=2&vs=33333', '?shift=0&seed=2'])
    await play(path, ['doctor', 'hold', 'hold', 'hold', 'hold'])
  const scores = await page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([k]) => k.endsWith('?shift=0&seed=2'))
      .map(([, v]) => Number(v))
      .sort((a, b) => a - b),
  )
  assert.deepEqual(scores, [16, 320])
  assert.deepEqual(errors, [])
  console.log(
    'PASS priority & urgent alerts, native share stub, decoded QR, practice, undo, lab, preset',
  )
} finally {
  await b.close()
}
