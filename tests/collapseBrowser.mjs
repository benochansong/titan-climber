import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({ server: { host: '127.0.0.1', port: 5293 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  const startup = await p.evaluate(() => {
    const g = game
    g.renderer.setAnimationLoop(null)
    document.querySelector('#hunt').click()
    for (const name of ['guardian', 'standard', 'brief', 'start'])
      document.querySelector('[data-action="' + name + '"]').click()
    g.input.jump = true
    g.advance(1.2)
    g.ai.automatic = false
    const wall = g.visual.land.structures[0],
      p = g.player
    p.position.copy(wall.root.position)
    p.position.x += 3.24
    p.position.y = 1
    g.view.reset(p)
    g.view.track(p, wall.anchors[0].world)
    return [
      wall.id,
      wall.stage,
      g.hunt.state,
      p.position.toArray(),
      p.climb.anchors.includes(wall.anchors[0]),
    ]
  })
  console.log(startup)
  const states = []
  for (let i = 0; i < 6; i++) {
    const value = await p.evaluate((i) => {
      const g = game,
        o = g.visual.land.structures[0],
        p = g.player
      if (i < 3) {
        g.view.track(p, o.anchors[0].world)
        g.input.attack = true
      }
      g.advance(i === 5 ? 5.5 : i === 4 ? 0.9 : 0.48)
      const cam = g.view.camera
      g.mission.update(0.016)
      g.hud.update(p, g.ai)
      g.visual.draw(0.016)
      cam.position.copy(o.root.position).add(p.position.clone().set(10, 5, 11))
      cam.lookAt(o.root.position.clone().setY(4))
      g.renderer.render(g.world.scene, cam)
      return [o.stage, o.hp, g.visual.land.count, p.position.toArray(), g.combat.state]
    }, i)
    console.log(value)
    states.push(value[0])
    if (i !== 5) await p.screenshot({ path: '.test/break-' + i + '.jpg', quality: 90 })
    else assert.equal(value[2], 0)
  }
  assert.deepEqual(states.slice(0, 3), ['CRACKED', 'DAMAGED', 'COLLAPSING'])
  assert.equal(states.at(-1), 'DESTROYED')
  const result = await p.evaluate(() => {
    const g = game,
      o = g.visual.land.structures[0],
      p = g.player,
      a = o.anchors.at(-1),
      old = o.anchors[0]
    p.position.copy(a.world)
    p.position.x += 6
    p.position.y = 1
    p.velocity.setScalar(0)
    g.view.track(p, a.world)
    p.hook.aim.origin.copy(p.position)
    p.hook.aim.direction.subVectors(a.world, p.position).normalize()
    g.input.fire = true
    g.advance(0.14)
    const ok = [
      !old.active,
      a.active,
      p.hook.anchor === a,
      p.collision.meshes.includes(o.ledge),
      !p.collision.meshes.includes(o.proxy),
    ]
    p.hook.release()
    p.position.copy(a.world).addScaledVector(a.normal, 0.57)
    g.input.grab = true
    g.advance(0.38)
    ok.push(p.climb.current === a)
    g.change('title')
    ok.push(!p.climb.anchors.includes(a), !p.collision.meshes.includes(o.ledge))
    return ok
  })
  console.log('hook, climb, cleanup', result)
  assert.ok(result.every(Boolean))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
