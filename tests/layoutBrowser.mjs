import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const dir = '.test/layout14'
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5300 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  p.setDefaultTimeout(18000)
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.evaluate(() => {
    game.renderer.setAnimationLoop(null)
    game.input.lock = () => {}
  })
  await p.click('#enter')
  const screens = [
    [1280, 720],
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
    [2560, 1080],
  ]
  for (const [width, height] of screens) {
    await p.setViewportSize({ width, height })
    for (const lang of ['ko', 'en']) {
      const overflow = await p.evaluate((lang) => {
        const g = game
        document.querySelector('#lang').value = lang
        document.querySelector('#uisize').value = lang === 'en' ? '1.2' : '1'
        g.mission.settings.apply()
        const ids = ['#help', '#hunt', '#start', '#deploy', '#basecamp', '#teach', '#training']
        return ids.filter((k) => {
          const r = document.querySelector(k).getBoundingClientRect()
          return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth
        })
      }, lang)
      assert.deepEqual(overflow, [])
      await p.click('#hunt')
      const clipped = await p.evaluate(
        () =>
          Array.from(document.querySelectorAll('.cards button')).filter(
            (n) => n.scrollWidth > n.clientWidth + 2 || n.scrollHeight > n.clientHeight + 2,
          ).length,
      )
      assert.equal(clipped, 0)
      for (const a of ['guardian', 'brief', 'start']) await p.click('[data-action="' + a + '"]')
      await p.evaluate(() => {
        const g = game
        g.input.jump = true
        g.advance(1.1)
        g.hud.update(g.player, g.ai)
        g.integrity.update()
        g.hookHUD.update(g.player, g.view)
        g.combatHUD.update()
        g.guide.tick()
        g.mission.update(0.016)
        g.sound.tick()
        g.visual.draw(0.016)
        g.renderer.render(g.world.scene, g.view.camera)
      })
      const collisions = await p.evaluate(() => {
        const keys = [
          'stats',
          'level',
          'integrity',
          'gear',
          'quick',
          'attack',
          'grappler',
          'item',
          'altitude',
          'phaseLine',
          'objective',
          'radio',
          'hint',
          'warning',
          'fieldHud',
        ]
        const visible = keys
          .map((id) => ({ id, r: document.getElementById(id).getBoundingClientRect() }))
          .filter(({ r }) => r.width && r.height)
        return visible.flatMap(({ id, r }, i) => [
          ...(r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth ? [id] : []),
          ...visible
            .slice(i + 1)
            .filter(
              ({ r: b }) =>
                Math.min(b.right, r.right) - Math.max(b.left, r.left) > 2 &&
                Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 2,
            )
            .map((b) => id + '-' + b.id),
        ])
      })
      console.log(width, height, lang, collisions)
      if (lang === 'en') await p.screenshot({ path: dir + '/' + width + 'x' + height + '.jpg', quality: 87 })
      if (collisions.length) errors.push({ width, height, lang, collisions })
      await p.evaluate(() => game.change('title'))
    }
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.click('#hunt')
  assert.equal(await p.evaluate(() => document.getElementById('campaign').scrollWidth <= innerWidth), true)
  assert.deepEqual(errors, [])
  console.log('Layout OK')
} finally {
  await browser.close()
  await server.close()
}
