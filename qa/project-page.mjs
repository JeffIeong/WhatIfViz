import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { solve } from '../engine/physics.js'

const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: 'chrome' })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(new URL('../docs/index.html', import.meta.url).href)
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert.ok(await page.evaluate(() => {
      const canvas = document.querySelector('#sky')
      return document.body.scrollWidth <= innerWidth &&
        canvas.clientWidth <= canvas.closest('.experiment').clientWidth
    }), 'Clipped layout at ' + width)
  }
  const outcomes = await page.evaluate(() => {
    const input = document.querySelector('#gravity')
    return Array.from({ length: 51 }, (_, i) => {
      input.value = (50 + i) / 100
      input.dispatchEvent(new Event('input'))
      return document.querySelector('#outcome').textContent
    })
  })
  outcomes.forEach((label, i) => {
    const gravityRatio = (50 + i) / 100
    assert.equal(label, solve({ gravityRatio }).ok ? 'Clears the wall' : 'Hits the wall', String(gravityRatio))
  })
  // The preview must match the impact frame even when the apex precedes the wall.
  for (const ratio of [0.98, 0.99, 1]) {
    const preview = await page.evaluate(value => {
      const slider = document.querySelector('#gravity')
      slider.value = value
      slider.dispatchEvent(new Event('input'))
      return document.querySelector('#sky').toDataURL()
    }, ratio)
    await page.locator('#play').click()
    await page.waitForFunction(() => progress === 1)
    const impact = await page.locator('#sky').evaluate(canvas => canvas.toDataURL())
    assert.ok(preview === impact, 'Expected the collision pose at ' + ratio + ' g')
  }
  const buttons = await page.locator('[data-film]').all()
  assert.equal(buttons.length, 5)
  for (const button of buttons) {
    const slug = await button.getAttribute('data-film')
    await button.click()
    const frame = await page.locator('iframe').elementHandle().then(el => el.contentFrame())
    await frame.waitForURL('**/' + slug + '.html?embed=1')
    await frame.locator('canvas').waitFor()
    await frame.waitForFunction(() => document.body.scrollHeight <= innerHeight + 1, null, { timeout: 5000 })
    assert.ok(await frame.locator('input[type=range]').count())
  }
  await page.locator('video').evaluate(async video => {
    video.muted = true
    await video.play()
    video.currentTime = 30
  })
  await page.waitForFunction(() => document.querySelector('video').currentTime > 30.1)
  assert.deepEqual(errors, [])
  console.log('Project page passed 6 viewport checks, 51 gravity cases, 5 films and video playback.')
} finally {
  await browser.close()
}
