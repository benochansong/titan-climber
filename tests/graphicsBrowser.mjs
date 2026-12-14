import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const label = process.argv[2] || 'after',
  dir = '.test/' + label
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5291 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const names = ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god']
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  p.setDefaultTimeout(15000)
  const errors = [],
    results = []
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text())
      errors.push(m.text())
    }
  })
  const shot = (n) => p.screenshot({ path: dir + '/' + n + '.jpg', quality: 91 })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.evaluate((names) => {
    localStorage.setItem('titan-climber.hunt', JSON.stringify({ version: 3, unlocked: names }))
  }, names)
  await p.reload()
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  console.log(
    'load',
    await p.evaluate(() => {
      game.renderer.setAnimationLoop(null)
      return performance.now()
    }),
    browser.version(),
  )
  await shot('title')
  for (const quality of label === 'before' || label === 'stone'
    ? ['HIGH']
    : ['HIGH', 'LOW', 'MEDIUM', 'ULTRA']) {
    for (const boss of label === 'stone' ? ['guardian'] : quality === 'HIGH' ? names : ['guardian', 'god']) {
      const trial = await p.evaluate(
        async ({ boss, quality }) => {
          const g = game,
            r = g.renderer,
            h = g.hunt,
            cam = g.view.camera
          const click = (id) => document.querySelector('[data-action="' + id + '"]').click()
          document.querySelector('#quality').value = quality
          document.querySelector('#hunt').click()
          click(boss)
          click('standard')
          click('brief')
          const t = performance.now()
          click('start')
          const load = performance.now() - t
          g.advance(h.boss.intro * 0.57)
          function draw() {
            g.mission.update(0.016)
            g.rig?.detail(cam)
            g.field?.draw()
            g.beast?.arena?.draw(cam, quality)
            g.arena?.update(h.age, 1)
            g.visual?.draw(1 / 60)
            r.render(g.world.scene, cam)
          }
          for (let i = 0; i < 5; i++) {
            draw()
            await new Promise(requestAnimationFrame)
          }
          const frames = []
          let a = performance.now()
          for (let i = 0; i < 36; i++) {
            g.advance(1 / 60)
            draw()
            await new Promise(requestAnimationFrame)
            const now = performance.now()
            frames.push(now - a)
            a = now
          }
          const fps = 36000 / frames.reduce((a, b) => a + b)
          const bounds = g.titan.parts.map((o) => [
            o.name,
            ...o.surface.geometry.boundingBox.min.toArray().map(Math.round),
            ...o.surface.geometry.boundingBox.max.toArray().map(Math.round),
          ])
          return {
            boss,
            quality,
            load,
            fps,
            worst: Math.max(...frames),
            sampleMs: 36000 / fps,
            pixels: [r.domElement.width, r.domElement.height],
            p95: frames.sort((a, b) => a - b)[34],
            calls: r.info.render.calls,
            tris: r.info.render.triangles,
            ...r.info.memory,
            bounds,
          }
        },
        { boss, quality },
      )
      const { bounds, ...metric } = trial
      console.log(JSON.stringify(metric))
      results.push(metric)
      await writeFile(dir + '/stats.json', JSON.stringify(results, null, 2))
      await writeFile(dir + '/' + boss + '.json', JSON.stringify(bounds))
      await shot(quality + '-' + boss)
      const hp = await p.evaluate(() => {
        const g = game
        g.input.jump = true
        g.advance(1.1)
        g.mission.update(0.016)
        g.hud.update(g.player, g.ai)
        g.combatFX.update(0.016)
        g.beast?.arena?.draw(g.view.camera, document.querySelector('#quality').value)
        g.visual?.draw(0.016)
        if (g.beast?.divine && g.beast.end.field.decks[20].mesh.visible === false)
          throw Error('Hidden upper deck')
        g.renderer.render(g.world.scene, g.view.camera)
        return [g.player.health.value, g.hunt.fighting]
      })
      assert.deepEqual(hp, [100, true])
      if (quality === 'HIGH') await shot('play-' + boss)
      if (quality === 'HIGH') {
        const structure = await p.evaluate(() => {
          const g = game,
            l = g.visual.land,
            wall = l.structures[0]
          const p = g.player,
            delta = wall.root.position.clone().set(1, 0, 0)
          if (l.structures.length !== 4) throw Error('Structure count')
          const old = wall.anchors[0],
            a = wall.anchors.at(-1)
          wall.strike({ serial: 801, weapon: 'HAMMER' }, delta)
          wall.strike({ serial: 802, weapon: 'HAMMER' }, delta)
          for (let t = 0; t < 120; t++) l.step(1 / 120)
          return [
            wall.stage,
            !old.active,
            a.active,
            p.collision.feet.includes(wall.ledge),
            l.large,
            a.terrain,
          ]
        })
        assert.deepEqual(structure, [
          'DESTROYED',
          true,
          true,
          true,
          3,
          boss === 'frost' ? 'WARM PLATFORM' : boss === 'abyss' ? 'AIR POCKET PLATFORM' : 'RUIN',
        ])
      }
      await p.evaluate(() => game.change('title'))
    }
  }
  await p.click('#help')
  await p.locator('#quality').selectOption('MEDIUM')
  await p.locator('summary').filter({ hasText: '그래픽 세부 설정' }).click()
  await p.check('#autoquality')
  await p.uncheck('#shadows')
  await shot('options')
  await p.click('#close')
  await p.waitForFunction(() => game.hunt.records.data.settings.quality === 'MEDIUM')
  await p.reload()
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  assert.deepEqual(
    await p.evaluate(() => [
      document.querySelector('#quality').value,
      document.querySelector('#autoquality').checked,
      game.renderer.shadowMap.enabled,
    ]),
    ['MEDIUM', true, false],
  )
  await p.keyboard.press('F8')
  await p.waitForFunction(() => document.querySelector('pre:not([hidden])')?.textContent.includes('P95'))
  await shot('profile')
  assert.deepEqual(errors, [])
  console.log('Graphics, restoration and metrics OK')
} finally {
  await browser.close()
  await server.close()
}
