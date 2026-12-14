import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const dir = '.test/ui14'
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5298 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(12000)
  let errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const click = (id) => p.click('#' + id),
    shot = async (name) => {
      await p.waitForTimeout(280)
      await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 91 })
    }
  const go = async () => {
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  }
  await go()
  await shot('title')
  assert.ok(await p.isDisabled('#continue'))
  await click('credits')
  await p.keyboard.press('Escape')
  await click('enter')
  await shot('hub')
  for (const n of [2, 3, 0, 1, 5, 4, 6, 7, 8]) {
    await p.click('#basecamp [data-do="tab:' + n + '"]')
    await shot('tab' + n)
    await p.click('#workshop [data-do=close]')
  }
  await click('hunt')
  await shot('cards')
  await p.click('[data-action=guardian]')
  await shot('prep')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await click('help')
  await p.selectOption('#lang', 'en')
  await p.click('dialog nav button:nth-child(2)')
  await p.locator('#volmusic').press('ArrowRight')
  await p.click('dialog nav button:nth-child(3)')
  await p.click('[data-key=KeyF]')
  await p.keyboard.press('e')
  assert.ok((await p.innerText('#conflict')).includes('reserved'))
  await p.keyboard.press('h')
  await shot('keys')
  await p.click('dialog nav button:nth-child(5)')
  await p.locator('#uisize').press('End')
  await click('close')
  await p.waitForFunction(() => game.hunt.records.data.settings.lang === 'en')
  await p.reload()
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  assert.deepEqual(
    await p.evaluate(() => [
      document.documentElement.lang,
      game.input.bindings.action('KeyH'),
      document.querySelector('#volmusic').value,
    ]),
    ['en', 'KeyF', '66'],
  )
  await click('enter')
  await shot('english')
  await click('hunt')
  await shot('english-cards')
  for (const a of ['guardian', 'standard', 'brief', 'start']) await p.click('[data-action="' + a + '"]')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => game.hunt.fighting)
  assert.ok((await p.innerText('#quick')).includes('H Hook'))
  await p.keyboard.press('h')
  await p.waitForFunction(() => game.sound.registry.has('GRAPPLEON_GRAPPLE_FIRE'))
  await shot('english-hud')
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await p.waitForFunction(() => game.mode === 'pause')
  await click('home')
  await p.reload()
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await click('continue')
  await p.waitForSelector('[data-action=brief]')
  console.log(
    'Continue, menu, 9 workshop tabs, cards, mission prep, EN, rebinding, audio settings, blur pause OK',
  )

  await p.click('[data-action=brief]')
  await p.click('[data-action=start]')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => game.hunt.fighting)
  await p.evaluate(() => {
    game.player.health.value = 0
  })
  await p.waitForSelector('[data-action=retry]')
  await shot('failed')
  const wallet = await p.evaluate(() => game.hunt.records.data.wallet)
  assert.deepEqual(wallet, [0, 0, 0, 0])
  await p.click('[data-action=retry]')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => game.hunt.fighting)
  const retry = await p.evaluate(async () => {
    const g = game,
      s = g.sound,
      c = s.mix.ctx
    g.renderer.setAnimationLoop(null)
    g.input.lock = () => {}
    const counts = [],
      heaps = []
    for (let i = 0; i < 12; i++) {
      g.change('play', true, true, true)
      g.input.jump = true
      g.advance(1.1)
      s.tick()
      await new Promise((r) => setTimeout(r, 65))
      if (c !== s.mix.ctx) throw Error('New context')
      counts.push([...s.mix.voices].filter((v) => v.id.startsWith('bed:')).length)
      heaps.push(performance.memory?.usedJSHeapSize)
    }
    return { counts, heaps }
  })
  console.log('Retry and memory', retry)
  assert.ok(retry.counts.every((n) => n === 2))
  await p.evaluate(() => game.change('title'))
  await p.click('#teach')
  await p.evaluate(() => {
    game.input.turned = true
    game.input.y = 1
    game.advance(0.4)
    game.guide.tick()
  })
  assert.equal(await p.evaluate(() => game.hunt.records.data.settings.lesson), '1')
  await p.evaluate(() => game.change('title'))
  await p.click('#teach')
  assert.equal(await p.evaluate(() => game.hunt.records.data.settings.tutor), 'off')
  const fallback = await browser.newPage()
  await fallback.addInitScript(() => {
    window.AudioContext = class {
      constructor() {
        throw new Error('No audio')
      }
    }
  })
  await fallback.goto(server.resolvedUrls.local[0])
  await fallback.waitForFunction(() => window.game?.renderer.info.render.calls)
  await fallback.click('#enter')
  await fallback.click('#start')
  await fallback.waitForFunction(() => game.mode === 'play' && !game.sound.mix)
  await fallback.close()
  console.log('Defeat without payout, retries, tutorial, unavailable AudioContext OK')

  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
