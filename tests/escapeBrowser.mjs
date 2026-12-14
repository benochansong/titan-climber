import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { pilot } from './missionPilot.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const server = await createServer({ server: { host: '127.0.0.1', port: 5295 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const tag = process.argv[2] === 'baseline' ? 'baseline' : 'optimized'
await mkdir('.test', { recursive: true })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.evaluate(() => {
    const g = game
    g.renderer.setAnimationLoop(null)
    document.querySelector('#hunt').click()
    for (const id of ['guardian', 'gear-0', 'brief', 'start'])
      document.querySelector('[data-action="' + id + '"]').click()
    for (let j = 0; j < 1800 && !g.hunt.fighting; j++) g.advance(1 / 120)
  })
  await p.evaluate('window.escapePilot=(' + pilot.toString() + ')(game);void 0')
  for (const key of ['approach', 'breach', 'ascend', 'finish'])
    await p.evaluate((k) => {
      escapePilot[k]()
    }, key)
  assert.equal(await p.evaluate(() => game.hunt.state), 'FINAL_STRIKE')
  const result = await p.evaluate(async (baseline) => {
    const g = game,
      wall = g.world.ruins,
      original = wall.raycast,
      raycast = baseline ? Object.getPrototypeOf(wall).raycast : original,
      frames = [],
      sim = [],
      rays = []
    let rayMs = 0,
      calls = 0
    wall.raycast = function (...args) {
      const start = performance.now()
      raycast.apply(this, args)
      rayMs += performance.now() - start
      calls++
    }
    const render = () => {
      g.rope.update(0.016)
      g.mission.update(0.016)
      g.visual.draw(1 / 60)
      g.renderer.render(g.world.scene, g.view.camera)
    }
    g.advance(1.5)
    g.input.jump = true
    g.advance(0.35)
    g.input.x = 1
    g.input.boost = true
    g.advance(3.2)
    g.hud.update(g.player, g.ai)
    render()
    await new Promise(requestAnimationFrame)
    calls = 0
    for (let i = 0; i < 90; i++) {
      const t = performance.now()
      rayMs = 0
      g.advance(1 / 60)
      sim.push(performance.now() - t)
      rays.push(rayMs)
      render()
      await new Promise(requestAnimationFrame)
      frames.push(performance.now() - t)
    }
    wall.raycast = original
    const avg = (a) => a.reduce((s, n) => s + n, 0) / a.length
    const p95 = (a) => [...a].sort((a, b) => a - b)[Math.ceil(0.95 * a.length) - 1]
    return {
      quality: document.querySelector('#quality').value,
      fps: 1000 / avg(frames),
      frame: avg(frames),
      p95: p95(frames),
      max: Math.max(...frames),
      sim: avg(sim),
      wall: avg(rays),
      calls,
      position: g.player.position.toArray(),
      state: g.hunt.state,
      escaped: g.hunt.escaped,
      camera: g.view.camera.position.toArray(),
      targets: [g.player.position, g.titan.head.motion.position, g.titan.pelvis.motion.position].map((v) =>
        v.clone().project(g.view.camera).toArray(),
      ),
      triangles: g.renderer.info.render.triangles,
    }
  }, tag === 'baseline')
  console.log(result)
  await writeFile('.test/escape-' + tag + '.json', JSON.stringify(result, null, 2))
  await p.screenshot({ path: '.test/escape-' + tag + '.jpg', quality: 90 })
  assert.equal(result.quality, 'HIGH')
  assert.ok(result.calls > 0 && result.escaped)
  assert.ok(Math.hypot(result.camera[0], result.camera[2]) <= 30.001)
  for (const [x, y, z] of result.targets) assert.ok(Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(z) <= 1)
  assert.equal(result.state, 'ESCAPE_SEQUENCE')
  assert.equal(
    await p.evaluate(() => {
      game.input.x = 0
      game.advance(7)
      return game.hunt.state
    }),
    'VICTORY',
  )
  await p.evaluate(() => {
    const g = game
    g.mission.update(0.016)
    g.visual.draw(1 / 60)
    g.renderer.render(g.world.scene, g.view.camera)
  })
  await p.screenshot({ path: '.test/victory-' + tag + '.jpg', quality: 90 })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
