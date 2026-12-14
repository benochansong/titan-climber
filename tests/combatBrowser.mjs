import assert from 'node:assert/strict'
export async function combatBrowser(page, shot) {
  const start = async (n) =>
    page.evaluate((n) => {
      const g = game
      document.querySelector('#training').selectedIndex = n ? 8 + n : 0
      g.change('play', true)
    }, n)
  const render = async (name) => {
    await page.evaluate(() => {
      const g = game
      g.hud.update(g.player, g.ai)
      g.combatHUD.update()
      g.hookHUD.update(g.player, g.view)
      g.rope.update(0)
      document.querySelector('#lesson').textContent = g.practice.label
      g.renderer.render(g.world.scene, g.view.camera)
    })
    await shot(name)
  }
  await start(1)
  await page.keyboard.press('Tab')
  await page.waitForSelector('#arsenal', { state: 'visible', timeout: 3000 })
  await render('weapons')
  await page.keyboard.press('v')
  await page.evaluate(() => game.advance(0.25))
  assert.equal(await page.evaluate(() => game.combat.weapon), 3)
  await page.keyboard.press('z')
  await page.evaluate(() => game.advance(0.25))
  await page.mouse.down()
  await page.evaluate(() => game.advance(1.3))
  assert.equal(await page.evaluate(() => game.combat.state), 'CHARGED')
  await page.mouse.up()
  await page.evaluate(() => game.advance(0.14))
  await render('blade')
  assert.equal(await page.evaluate(() => game.combat.last?.base), 65)
  await page.keyboard.press('Escape')
  assert.ok(
    await page.evaluate(() => {
      const x = game.combat.action.elapsed
      game.advance(3)
      return game.mode === 'pause' && x === game.combat.action.elapsed
    }),
  )
  const results = []
  for (let n = 1; n <= 10; n++) {
    await start(n)
    const row = await page.evaluate((n) => {
      const g = game,
        p = g.player,
        c = g.combat,
        i = g.input
      const tick = (dt) => g.advance(dt)
      if (g.practice.ready) i.jump = true
      const attack = (dt = 0.52) => {
        i.attack = true
        tick(dt)
      }
      if (n === 1) {
        tick(0.25)
        attack()
        attack()
        attack()
      }
      if (n === 2 || n === 4) {
        tick(0.8)
        attack(0.55)
      }
      if (n === 3) {
        i.aim = true
        tick(0.35)
        attack(0.46)
      }
      if (n === 5) {
        i.jump = true
        tick(0.13)
        attack(0.3)
      }
      if (n === 6) {
        tick(0.18)
        attack(0.32)
      }
      if (n === 7) {
        tick(40 / 120)
        i.fire = true
        tick(5 / 120)
        attack(44 / 120)
        if (!c.last?.exposed || c.last.momentum < 1.5) throw Error('Momentum weakpoint missed')
        i.fire = true
        tick(10 / 120)
        if (!p.hook.connected) throw Error('Re-grapple missed')
        i.grab = true
        tick(0.55)
        if (!p.climb.active) throw Error('E did not reattach')
      }
      if (n === 8) {
        tick(1.92)
        i.hold = true
        tick(0.45)
        i.hold = false
        tick(0.22)
        attack()
      }
      if (n === 9) {
        tick(0.6)
        i.bomb = true
        tick(0.94)
        i.jump = true
        i.y = 0
        tick(0.02)
        i.y = -1
        tick(3.1)
      }
      if (n === 10) {
        tick(0.35)
        for (let j = 0; j < 8 && c.gauge < 100; j++) attack()
        i.special = true
        attack()
        attack()
      }
      return {
        n,
        passed: g.practice.passed,
        part: c.last?.partId,
        technique: c.last?.technique,
        weak: c.last?.surface,
        k: c.last?.momentum,
        state: p.state,
        status: c.notice,
        mode: g.mode,
      }
    }, n)
    results.push(row)
    if ([3, 6, 7, 8, 10].includes(n)) await render('lesson' + n)
  }
  console.table(results)
  assert.ok(results.every((r) => r.passed))
  await start(10)
  const pool = await page.evaluate(() => {
    const g = game,
      p = g.player,
      c = g.combat,
      i = g.input
    const repeat = () => {
      for (let cycle = 0; cycle < 6; cycle++) {
        g.titan.reset()
        g.ai.reset()
        g.ai.automatic = false
        p.reset()
        c.reset()
        g.world.reset()
        g.combatFX.reset()
        g.practice.start(10, g.view)
        i.reset()
        i.equip = 3
        i.attacking = true
        for (let k = 0; k < 45; k++) {
          if (c.gauge >= 100) i.special = true
          g.advance(0.1)
          if (k % 5 === 0) g.renderer.render(g.world.scene, g.view.camera)
        }
      }
      return [
        g.renderer.info.memory.geometries,
        g.renderer.info.memory.textures,
        g.renderer.info.programs.length,
        g.world.scene.children.length,
        c.shots.length,
      ]
    }
    return [repeat(), repeat()]
  })
  console.log('54s combat pools', pool)
  assert.deepEqual(pool[0], pool[1])
  await start(0)
}
