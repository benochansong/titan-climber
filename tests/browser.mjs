import { huntBrowser } from './huntBrowser.mjs'
import { destructionBrowser } from './destructionBrowser.mjs'
import { combatBrowser } from './combatBrowser.mjs'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5278, watch: null, hmr: false } })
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
    console.log(e.stack)
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.game?.renderer.info.render.calls > 0, null, { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  const shot = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 90 })
  await shot('title')
  await page.click('#enter')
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
  await page.keyboard.press('Escape')
  await page.click('#home')
  const train = async (n) => {
    await page.selectOption('#training', { index: n })
    await page.click('#start')
    await page.waitForFunction((n) => game.drills.lesson === n, n)
  }
  await train(2)
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => game.player.hook.precision)
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('f')
  await page.waitForFunction(() => game.player.hook.connected, null, { timeout: 3500 })
  await page.mouse.wheel(0, -300)
  await page.mouse.wheel(0, -300)
  await page.waitForFunction(() => game.player.height > 5, null, { timeout: 4500 })
  await shot('rope')
  console.log(
    'Reel frame sample',
    await page.evaluate(async () => {
      const times = []
      for (let n = 0; n < 31; n++) times.push(await new Promise(requestAnimationFrame))
      return 30000 / (times.at(-1) - times[0])
    }),
  )
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => game.mode === 'pause')
  assert.ok(
    await page.evaluate(() => {
      const before = game.player.hook.rope.length
      game.advance(3)
      return before === game.player.hook.rope.length
    }),
  )
  await page.click('#start')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => !game.player.hook.connected)
  await page.keyboard.press('Shift')
  await page.waitForFunction(() => game.player.hook.boostCD > 0, null, { timeout: 1800 })
  await page.keyboard.press('Escape')
  await page.click('#home')
  await train(6)
  await page.keyboard.press('f')
  await page.waitForFunction(() => game.drills.passed, null, { timeout: 3000 })
  await shot('rescue')
  await page.keyboard.press('Escape')
  await page.click('#home')
  await train(0)
  await page.evaluate(() => game.renderer.setAnimationLoop(null))
  await combatBrowser(page, shot)
  await destructionBrowser(page, shot)
  await page.evaluate(() => {
    const g = game,
      p = g.player
    p.reset()
    g.titan.reset()
    g.ai.reset()
    g.view.reset(p)
    g.input.reset()
    const a = g.titan.anchors.find((a) => a.id === 'AR-94')
    p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
    g.advance(80 / 120)
  })
  await page.keyboard.press('Space')
  await page.evaluate(() => game.advance(87 / 120))
  await page.keyboard.press('f')
  await page.evaluate(() => {
    for (let n = 0; n < 40; n++) {
      game.advance(1 / 120)
      if (game.player.hook.connected) break
    }
  })
  await page.keyboard.down('d')
  await page.evaluate(() => {
    game.advance(41 / 120)
    game.rope.update(0.016)
    game.hud.update(game.player, game.ai)
    game.hookHUD.update(game.player, game.view)
    game.renderer.render(game.world.scene, game.view.camera)
  })
  await page.keyboard.up('d')
  await shot('swing')
  await page.keyboard.press('e')
  const returned = await page.evaluate(() => {
    game.advance(0.64)
    const p = game.player
    return [p.state, p.climb.current?.part.name, p.height, p.health.value]
  })
  console.log('Head rescue + E', returned)
  assert.equal(returned[1], 'Chest')
  assert.ok(returned[2] > 15 && returned[3] > 0)
  await page.evaluate(() => {
    game.input.reset()
    game.player.reset()
    game.titan.reset()
    game.ai.reset()
    game.view.reset(game.player)
    game.rope.update(0)
  })
  const trials = await page.evaluate(() => {
    const g = game,
      p = g.player,
      i = g.input,
      t = g.titan,
      ai = g.ai
    const stats = []
    for (const level of ['NOVICE', 'NORMAL', 'VETERAN', 'NIGHTMARE']) {
      t.reset()
      p.survival.difficulty = level
      p.reset()
      ai.reset()
      i.reset()
      g.view.reset(p)
      i.y = 1
      const seen = new Set()
      for (let j = 0; j < 60 * 30; j++) {
        if (!p.climb.active && p.climb.nearest(p.position)) i.grab = true
        i.hold = !!(p.climb.active && t.wave.until < 0.14 && t.wave.until > -0.25)
        g.advance(1 / 60)
        if (ai.action?.active) seen.add(ai.action.a.id)
        if (p.climb.current?.part.name === 'Head' && p.climb.current.rest) break
      }
      stats.push([level, p.climb.current?.part.name, p.height, p.health.value, Array.from(seen)])
    }
    p.survival.difficulty = 'NORMAL'
    return stats
  })
  console.log('AI summit', trials)
  assert.ok(trials.every(([, part, , hp, seen]) => part === 'Head' && hp > 0 && seen.length > 0))
  const patterns = await page.evaluate(async () => {
    const g = game,
      p = g.player,
      i = g.input,
      t = g.titan,
      ai = g.ai
    const ids = [...new Set(ai.selector.library.map((a) => a.id))]
    const outcomes = []
    for (const id of ids) {
      t.reset()
      p.reset()
      ai.reset()
      i.reset()
      g.view.reset(p)
      g.world.reset()
      if (id === 'WALL_CRUSH') p.position.set(9, 20, 1)
      if (id === 'BACK_SLAM') p.position.set(2, 20, -4)
      if (id === 'TITAN_FIST') p.position.set(6, 0.9, 9)
      if (
        id === 'SWEEPING_HAND' ||
        id === 'HEAD_THRASH' ||
        id === 'LEG_SHAKE' ||
        id === 'BODY_SHAKE' ||
        id === 'BACK_SLAM'
      ) {
        const a = t.anchors.find(
          (a) =>
            a.route === (id === 'BACK_SLAM' ? 'B' : 'A') &&
            a.part.name === (id === 'HEAD_THRASH' ? 'Head' : id === 'LEG_SHAKE' ? 'R Calf' : 'Chest'),
        )
        p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
      }
      if (id === 'GRAPPLE_BREAKER') {
        const a = t.anchors.find((a) => a.id === 'AR-88')
        p.position.copy(a.world)
        p.position.z += 9
        p.hook.anchor = a
        p.hook.rope.reset(9)
      }
      if (!ai.force(id)) throw Error('Could not start ' + id)
      const x = ai.action
      for (const dt of [x.warning * 0.55, x.warning * 0.45 + x.a.impact + 0.08, x.a.duration - x.a.impact]) {
        g.advance(dt)
        g.hud.update(p, ai)
        g.hookHUD.update(p, g.view)
        g.rope.update(dt)
        g.renderer.render(g.world.scene, g.view.camera)
        if (g.mode !== 'play') throw Error(id + ' unexpected death')
      }
      outcomes.push([id, x.started, x.struck, x.done, ai.state, p.health.value])
    }
    return outcomes
  })
  console.table(patterns)
  assert.equal(patterns.length, 15)
  assert.ok(
    patterns.every(([, started, struck, done, state]) => started && struck && done && state === 'RECOVERY'),
  )
  const renderAttack = async (id, time) => {
    await page.evaluate(
      ([id, time]) => {
        const g = game,
          p = g.player,
          i = g.input,
          t = g.titan,
          ai = g.ai
        t.reset()
        p.reset()
        ai.reset()
        i.reset()
        g.view.reset(p)
        g.world.reset()
        if (id === 'LEG_SHAKE') {
          const a = t.anchors.find((a) => a.part.name === 'R Calf')
          p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
        }
        if (id === 'STONE_STOMP') p.position.z = 12
        ai.force(id)
        g.advance(time)
        g.hud.update(p, ai)
        g.hookHUD.update(p, g.view)
        g.rope.update(0)
        g.renderer.render(g.world.scene, g.view.camera)
      },
      [id, time],
    )
    await shot(id)
  }
  await renderAttack('RAMPAGE_CHARGE', 1.6)
  await renderAttack('STONE_STOMP', 2.26)
  await renderAttack('LEG_SHAKE', 0.77)
  assert.ok(
    await page.evaluate(() => {
      const g = game,
        x = g.ai.action,
        v = x.elapsed
      g.mode = 'pause'
      g.advance(4)
      g.mode = 'play'
      return v === x.elapsed && g.ai.state === 'TELEGRAPH'
    }),
  )

  const ascent = await page.evaluate(() => {
    const g = game,
      p = g.player,
      c = p.climb,
      t = g.titan,
      i = g.input
    const reset = () => {
      p.reset()
      t.reset()
      g.ai.reset()
      g.view.reset(p)
      i.reset()
      g.world.reset()
    }
    const render = () => {
      g.rope.update(0)
      g.hookHUD.update(p, g.view)
      g.hud.update(p, g.ai)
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
    g.ai.reset()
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
    for (let k = 0; k < 1600; k++) {
      advance(1)
      peak = Math.max(peak, p.height)
      names.add(p.climb.current?.part.name)
      if (peak > 28.1) break
    }
    i.y = 0
    g.hookHUD.update(p, g.view)
    g.hud.update(p, g.ai)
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
    if (g.ai.state !== 'DORMANT' || g.ai.action) throw Error('AI still active after death')
    const mode = g.mode,
      size = g.world.scene.children.length
    for (let i = 0; i < 10; i++) {
      g.player.reset()
      g.titan.reset()
      g.ai.reset()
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
      g.ai.reset()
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
      g.ai.reset()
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
  await huntBrowser(page, shot)
  const built = await preview({ preview: { host: '127.0.0.1', port: 5281 } })
  try {
    await page.goto(built.resolvedUrls.local[0])
    await page.click('#enter')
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
