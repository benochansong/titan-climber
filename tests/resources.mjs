import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({ server: { host: '127.0.0.1', port: 5317, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.click('#enter')
  const ids = await p.evaluate(async () => {
    const g = game
    g.renderer.setAnimationLoop(null)
    g.input.lock = () => {}
    const { registry } = await import('/src/BossConfig.ts')
    const ids = registry.map((x) => x.id)
    const r = g.hunt.records
    r.data.unlocked = ids
    r.settings({})
    document.querySelector('#quality').value = 'LOW'
    const tracked = new Map()
    const draw = g.renderer.renderBufferDirect.bind(g.renderer)
    window.live = tracked
    g.renderer.renderBufferDirect = (...args) => {
      const geom = args[2],
        o = args[4]
      if (!tracked.has(geom.id)) {
        const id = geom.id
        tracked.set(id, [
          window.current,
          geom.type,
          geom.attributes.position.count,
          o.type,
          o.name,
          o.parent?.name,
        ])
        const remove = () => {
          tracked.delete(id)
          geom.removeEventListener('dispose', remove)
        }
        geom.addEventListener('dispose', remove)
      }
      return draw(...args)
    }
    return ids
  })
  const history = []
  for (let cycle = 0; cycle < 4; cycle++) {
    const samples = []
    for (const id of ids) {
      samples.push(
        await p.evaluate((id) => {
          const g = game
          window.current = id
          document.querySelector('#hunt').click()
          const click = (id) => document.querySelector('[data-action="' + id + '"]').click()
          for (const a of [id, 'standard', 'brief', 'start']) click(a)
          g.input.jump = true
          g.advance(1.1)
          function render() {
            g.sound.tick()
            g.visual.draw(0.016)
            g.renderer.render(g.world.scene, g.view.camera)
          }
          render()
          g.input.fire = true
          g.advance(0.4)
          render()
          g.change('play', true, true, true)
          g.input.jump = true
          g.advance(1.2)
          render()
          g.change('title')
          render()
          const reachable = new Set()
          g.world.scene.traverse((o) => {
            if (o.geometry) reachable.add(o.geometry.id)
          })
          const missing = [...live].filter(([id]) => !reachable.has(id)).map(([, meta]) => meta)
          return {
            geo: g.renderer.info.memory.geometries,
            tex: g.renderer.info.memory.textures,
            programs: g.renderer.info.programs.length,
            miss: missing.length,
            details: missing.slice(-4),
            children: g.world.scene.children.length,
            beds: [...g.sound.mix.voices].filter((x) => x.id.startsWith('bed:')).length,
          }
        }, id),
      )
    }
    console.log(
      cycle,
      samples.map((x) => x.geo),
      samples.at(-1),
    )
    history.push(samples)
  }
  const key = (round) => round.map(({ geo, tex, children, beds }) => [geo, tex, children, beds])
  assert.deepEqual(key(history.at(-1)), key(history.at(-2)))
  assert.ok(history.every((row) => row.every((x) => x.beds === 0)))
  assert.deepEqual(errors, [])
  console.log('Resources OK')
} finally {
  await browser.close()
  await server.close()
}
