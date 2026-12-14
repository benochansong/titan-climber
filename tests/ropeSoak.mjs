// Real-time load test in a disposable profile. No progression or balance results.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const duration = Number(process.argv[2] ?? 1200)
assert.ok(Number.isFinite(duration) && duration >= 10)
const server = await createServer({ server: { host: '127.0.0.1', port: 5370, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('crash', () => errors.push('crash'))
  await p.addInitScript(() =>
    localStorage.setItem(
      'titan-climber.hunt',
      JSON.stringify({
        version: 3,
        unlocked: ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god'],
        settings: { quality: 'LOW' },
      }),
    ),
  )
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.click('#enter')
  await p.evaluate(() => {
    const g = game,
      p = g.player,
      h = g.hunt,
      i = g.input,
      a = p.hook
    i.lock = () => {}
    document.querySelector('#hunt').click()
    for (const act of ['god', 'standard', 'brief', 'start'])
      document.querySelector('[data-action="' + act + '"]').click()
    i.jump = true
    const stat = (window.stat = {
      links: 0,
      frames: 0,
      attached: 0,
      swing: 0,
      streak: 0,
      peak: 0,
      finite: true,
    })
    let running = false,
      last = 0,
      connected = false,
      next = 0
    function pump() {
      if (!running && !h.fighting) {
        requestAnimationFrame(pump)
        return
      }
      if (!running) {
        running = true
        h.tainted = true
        p.health.invincible = g.debug.infiniteEnergy = true
      }
      if (!h.fighting) return
      const dt = h.time - last
      last = h.time
      stat.frames++
      stat.finite &&= [...p.position.toArray(), ...p.velocity.toArray(), a.rope.length, a.rope.load].every(
        Number.isFinite,
      )
      if (a.connected) {
        if (!connected) {
          stat.links++
          i.wheel = -6
        }
        stat.attached += dt
        i.x = Math.sin(last * 1.6) > 0.0 ? 1 : -1
        if (a.motion === 'GRAPPLE_SWINGING' && p.height > 0.5) {
          stat.swing += dt
          stat.streak += dt
          stat.peak = Math.max(stat.peak, stat.streak)
        } else stat.streak = 0
      } else {
        stat.streak = 0
        i.x = 0
        if (!a.firing && last > next) {
          const visible = g.titan.anchors
            .filter(
              (x) =>
                x.active &&
                x.connectable &&
                x.world.distanceTo(p.position) < a.aim.range &&
                x.world.y > p.position.y + 2,
            )
            .sort((a, b) => b.world.y - a.world.y)
            .find((x) => !p.collision.obstruction(p.position, x.world, 0.19))
          const target = visible ?? g.beast.entry()
          if (target) a.aim.direction.subVectors(target.world, a.aim.origin).normalize()
          i.fire = true
          next = last + 0.55
        }
      }
      connected = a.connected
      requestAnimationFrame(pump)
    }
    requestAnimationFrame(pump)
  })
  await p.waitForFunction(() => game.hunt.fighting)
  const start = Date.now()
  let sample
  do {
    await p.waitForTimeout(Math.min(15000, Math.max(1000, duration * 1000 - (Date.now() - start))))
    sample = await p.evaluate(() => {
      const g = game,
        h = g.hunt,
        m = g.sound.mix
      return {
        ...window.stat,
        time: h.time,
        fight: h.fighting && g.ai.automatic && h.boss.id === 'god',
        paid: h.records.data.paid.length,
        heap: Math.round(performance.memory.usedJSHeapSize / 1e6),
        voices: m.voices.size,
        loops: [...m.voices].filter((v) => v.id.startsWith('bed:')).length,
        ...g.renderer.info.memory,
      }
    })
    console.log(JSON.stringify({ ...sample, wall: (Date.now() - start) / 1000 }))
    assert.ok(sample.fight && sample.finite && sample.voices <= 64 && sample.loops <= 2 && !sample.paid)
    assert.deepEqual(errors, [])
  } while (Date.now() - start < duration * 1000)
  assert.ok(sample.swing > 0 && sample.links > 0)
  console.log('ROPE OK')
} finally {
  await browser.close()
  await server.close()
}
