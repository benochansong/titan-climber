import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5278 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    console.log(m.text().slice(0, 180))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.game?.renderer.info.render.calls > 0, null, { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  const shot = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 90 })
  await shot('title')
  await page.click('#start')
  await page.waitForFunction(() => game.mode === 'play')
  await shot('play')
  console.log(
    'Frame sample',
    await page.evaluate(async () => {
      const frames = []
      for (let i = 0; i < 181; i++) frames.push(await new Promise(requestAnimationFrame))
      const ms = (frames.at(-1) - frames[0]) / 180
      return {
        ms,
        fps: 1000 / ms,
        calls: game.renderer.info.render.calls,
        triangles: game.renderer.info.render.triangles,
      }
    }),
  )
  await page.keyboard.down('w')
  await page.waitForFunction(() => game.player.state === 'WALKING')
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => game.mode === 'pause')
  assert.ok(
    await page.evaluate(() => {
      const before = game.player.survival.score.seconds
      game.advance(8)
      return game.player.survival.score.seconds === before
    }),
  )
  await shot('pause')
  await page.click('#start')
  await page.keyboard.press('F3')
  await page.waitForFunction(() => !document.querySelector('#tools').hidden)
  await page.keyboard.press('F3')
  await page.keyboard.press('2')
  assert.equal(
    await page.evaluate(() => game.input.item === 1 || game.player.survival.bag.selected === 1),
    true,
  )
  await page.evaluate(() => game.renderer.setAnimationLoop(null))
  const ascent = await page.evaluate(() => {
    const g = game,
      p = g.player,
      c = p.climb,
      t = g.titan,
      i = g.input
    const reset = () => {
      p.reset()
      t.reset()
      g.view.reset(p)
      i.reset()
      g.world.reset()
    }
    const render = () => {
      g.hud.update(p)
      g.renderer.render(g.world.scene, g.view.camera)
    }
    const results = []
    for (const route of ['A', 'B', 'C', 'D']) {
      reset()
      const a = t.anchors.find((n) => n.id.startsWith(route + 'R'))
      for (let k = 0; k < 900 && a.world.y > 2.55; k++) g.advance(1 / 60)
      p.position.copy(a.world).addScaledVector(a.normal, 1.04)
      p.position.y = 0.9
      i.grab = true
      i.y = 1
      let contacts = 4
      for (let k = 0; k < 1300 && p.height < 27.9; k++) {
        if (c.current?.kind === 'JUMP' && !c.target) i.jump = true
        if (c.leap) i.grab = true
        g.advance(1 / 60)
        if (c.target && c.current && c.current.kind !== 'OVERHANG')
          contacts = Math.min(contacts, c.limbs.count)
        if (k % 45 === 0) render()
      }
      render()
      results.push({
        route,
        height: p.height,
        seconds: p.survival.score.climbing,
        grip: p.grip.value,
        contacts,
      })
    }
    reset()
    return results
  })
  console.table(ascent)
  assert.ok(ascent.every((r) => r.height >= 27.9 && r.contacts >= 2))
  const stats = await page.evaluate(() => {
    game.renderer.setAnimationLoop(null)
    const g = game,
      p = g.player,
      i = g.input
    function advance(n) {
      for (let k = 0; k < n; k++) g.advance(1 / 60)
    }
    p.reset()
    g.titan.reset()
    i.jump = true
    advance(15)
    const jump = p.height
    advance(60)
    const landed = p.state
    i.y = 1
    i.run = true
    for (let k = 0; k < 300 && !p.climb.nearest(p.position); k++) advance(1)
    const z = p.position.z
    i.grab = true
    i.run = false
    let peak = 0,
      names = new Set()
    for (let k = 0; k < 1000; k++) {
      advance(1)
      peak = Math.max(peak, p.height)
      names.add(p.climb.current?.part.name)
      if (peak > 28.1) break
    }
    i.y = 0
    g.hud.update(p)
    g.renderer.render(g.world.scene, g.view.camera)
    return { jump, landed, z, peak, names: [...names], state: p.state }
  })
  console.log(stats)
  await shot('climb')
  assert.ok(stats.jump > 1 && stats.landed === 'IDLE' && stats.z < 9 && stats.peak > 28)
  const result = await page.evaluate(() => {
    const g = game
    g.input.y = -1
    g.advance(0.05)
    g.input.y = 0
    for (let k = 0; k < 12; k++) g.advance(0.1)
    g.player.grip.value = 0.01
    for (let k = 0; k < 400 && g.mode === 'play'; k++) g.advance(0.1)
    const mode = g.mode,
      size = g.world.scene.children.length
    for (let i = 0; i < 10; i++) {
      g.player.reset()
      g.titan.reset()
      g.world.reset()
      g.view.reset(g.player)
    }
    return [
      mode,
      g.player.state,
      g.player.health.value,
      g.player.grip.value,
      size === g.world.scene.children.length,
    ]
  })
  assert.deepEqual(result, ['dead', 'IDLE', 100, 100, true])
  await shot('dead')
  await page.click('#start')
  assert.equal(await page.evaluate(() => game.mode), 'play')
  const cadence = await page.evaluate(() => {
    const g = game
    return [30, 60, 144].map((fps) => {
      g.titan.reset()
      g.player.reset()
      g.world.reset()
      g.view.reset(g.player)
      g.input.reset()
      g.input.y = 1
      for (let frame = 0; frame < 9 * fps; frame++) {
        if (!g.player.climb.active && g.player.climb.nearest(g.player.position)) g.input.grab = true
        g.advance(1 / fps)
      }
      return [g.player.height, g.player.grip.value]
    })
  })
  console.log('30 / 60 / 144', cadence)
  assert.ok(cadence[0][0] > 8)
  assert.ok(
    cadence.every(([h, grip]) => Math.abs(h - cadence[0][0]) < 0.12 && Math.abs(grip - cadence[0][1]) < 0.1),
  )
  await page.evaluate(() => game.input.reset())
  const memory = await page.evaluate(() => {
    const g = game
    const sample = () => ({
      ...g.renderer.info.memory,
      children: g.world.scene.children.length,
      programs: g.renderer.info.programs.length,
    })
    const before = sample()
    for (let cycle = 0; cycle < 20; cycle++) {
      g.titan.reset()
      g.player.reset()
      g.world.reset()
      g.view.reset(g.player)
      for (let j = 0; j < 150; j++) g.advance(0.1)
      g.renderer.render(g.world.scene, g.view.camera)
    }
    return [before, sample()]
  })
  console.log('5 min simulation', memory)
  assert.deepEqual(memory[0], memory[1])
  const built = await preview({ preview: { host: '127.0.0.1', port: 5281 } })
  try {
    await page.goto(built.resolvedUrls.local[0])
    await page.click('#start')
    await page.waitForSelector('#hud', { state: 'visible' })
    await page.keyboard.press('F3')
    assert.equal(await page.evaluate(() => !!window.game || !!document.querySelector('#tools')), false)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => document.querySelector('#state').textContent === 'JUMPING')
    console.log('Production launch, jump and debug isolation OK')
  } finally {
    built.httpServer.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
