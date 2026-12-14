import assert from 'node:assert/strict'
export async function destructionBrowser(page, shot) {
  const results = []
  for (let n = 11; n <= 20; n++) {
    await page.evaluate((n) => {
      document.querySelector('#training').selectedIndex = 8 + n
      game.change('play', true)
    }, n)
    if (n === 14) await page.keyboard.press('t')
    const row = await page.evaluate((n) => {
      const g = game,
        p = g.player,
        c = g.combat,
        d = c.destruction,
        i = g.input
      const tick = (x) => g.advance(x),
        hit = (dt = 0.52) => {
          i.attack = true
          tick(dt)
        }
      function walk(y = 1, n = 1) {
        for (let j = 0; j < n; j++) {
          i.y = y
          tick(0.04)
          i.y = 0
          tick(1.1)
        }
      }
      if (n === 20) {
        tick(0.65)
        hit(0.22)
        i.y = 1
        tick(0.06)
        i.y = 0
        tick(1.26)
        if (g.ai.body.bend < 0.8) throw Error('Kneel did not lower the torso')
        const anchor = g.titan.anchors.find((a) => a.id === 'AR-87'),
          aim = p.hook.aim
        aim.direction.subVectors(anchor.world, aim.origin).normalize()
        i.fire = true
        tick(0.23)
        if (p.hook.anchor !== anchor) throw Error('Chest grapple missed')
        i.wheel = -8
        tick(0.93)
        i.grab = true
        tick(0.62)
        if (!p.climb.current) throw Error('Chest reattach failed')
        walk()
        hit(0.25)
        walk()
        hit(0.25)
        walk()
        tick(0.6)
        i.x = -1
        walk(-1)
        i.x = 0
        hit()
        walk(1, 5)
        hit(0.21)
        i.y = -1
        tick(1.12)
        i.y = 0
        tick(0.92)
        i.x = -1
        i.y = 1
        tick(0.04)
        i.y = i.x = 0
        tick(1.1)
        walk()
        hit()
      } else if (n === 18) {
        i.jump = true
        hit(0.38)
      } else {
        tick(0.65)
        if (n !== 14) hit()
        if ([15, 16, 19].includes(n)) walk()
        if (n === 15 || n === 19) {
          hit()
          walk()
          tick(0.4)
        }
        if (n === 19) {
          i.x = -1
          walk(-1)
          i.x = 0
          hit()
        }
        if (n === 17) {
          tick(1.64)
          i.fire = true
          tick(0.7)
        }
        if ([12, 16].includes(n)) tick(1.6)
        if (n === 13) tick(0.6)
      }
      g.hud.update(p, g.ai)
      g.combatHUD.update()
      g.integrity.update()
      g.hookHUD.update(p, g.view)
      g.rope.update(0)
      document.querySelector('#lesson').textContent = g.practice.label
      g.renderer.render(g.world.scene, g.view.camera)
      return {
        n: n - 10,
        pass: g.practice.passed,
        hit: c.last?.partId,
        state: p.state,
        health: p.health.value,
        phase: d.phase,
        score: d.score,
        posture: g.ai.body.posture,
        anchor: p.climb.current?.id ?? p.hook.anchor?.id,
        events: d.log.length,
      }
    }, n)
    results.push(row)
    await shot('break' + (n - 10))
    if (n === 15) {
      assert.ok(
        await page.evaluate(() => {
          const g = game,
            d = g.combat.destruction,
            f = d.debris.pool.get('Chest')
          const pos = f.mesh.position.clone(),
            len = d.log.length
          g.change('pause')
          g.advance(2)
          return f.active && pos.equals(f.mesh.position) && d.log.length === len
        }),
      )
    }
  }
  console.table(results)
  assert.ok(results.every((row) => row.pass && row.health > 0))
  assert.equal(results[9].phase, 5)
  const pools = await page.evaluate(() => {
    const g = game,
      d = g.combat.destruction
    document.querySelector('#training').selectedIndex = 0
    function cycle() {
      for (let j = 0; j < 4; j++) {
        g.change('play', true)
        g.ai.automatic = false
        for (const z of d.d.zones.values()) if (z.plate) d.reduce(z.id)
        for (const dt of [0.32, 1.41, 2.5, 7.2]) {
          g.advance(dt)
          g.renderer.render(g.world.scene, g.view.camera)
        }
      }
      const info = g.renderer.info
      return [
        info.memory.geometries,
        info.memory.textures,
        info.programs.length,
        g.world.scene.children.length,
        d.log.length,
        [...d.debris.pool.values()].filter((f) => f.active).length,
      ]
    }
    const a = cycle(),
      b = cycle()
    g.change('play', true)
    if (d.score || d.log.length || g.titan.anchors.filter((a) => a.active).length !== 156)
      throw Error('reset')
    return [a, b]
  })
  console.log('Destruction pools', pools)
  assert.deepEqual(pools[0], pools[1])
  assert.equal(pools[1].at(-1), 0)
}
