import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = '.test/' + (process.argv[2] ?? 'performance15')
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5311, watch: null, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
    errors = [],
    rows = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  console.log(
    browser.version(),
    await p.evaluate(() => {
      const g = game,
        gl = g.renderer.getContext(),
        driver = gl.getExtension('WEBGL_debug_renderer_info')
      g.input.lock = () => {}
      window.timing = { sim: 0, ui: 0 }
      for (const [o, name, key] of [
        [g, 'advance', 'sim'],
        [g.hud, 'update', 'ui'],
        [g.integrity, 'update', 'ui'],
        [g.hookHUD, 'update', 'ui'],
        [g.combatHUD, 'update', 'ui'],
        [g.guide, 'tick', 'ui'],
        [g.mission, 'update', 'ui'],
      ]) {
        const orig = o[name].bind(o)
        o[name] = (...args) => {
          const t = performance.now(),
            value = orig(...args)
          timing[key] += performance.now() - t
          return value
        }
      }
      return [performance.now(), driver ? gl.getParameter(driver.UNMASKED_RENDERER_WEBGL) : 'unknown']
    }),
  )
  await p.click('#enter')
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
  ]) {
    await p.setViewportSize({ width, height })
    for (const preset of ['HIGH', 'MEDIUM', 'LOW', 'ULTRA', 'AUTO']) {
      const row = await p.evaluate(async (preset) => {
        const g = game,
          q = document.querySelector('#quality'),
          auto = document.querySelector('#autoquality')
        g.change('title')
        q.value = preset === 'AUTO' ? 'HIGH' : preset
        auto.checked = preset === 'AUTO'
        document.querySelector('#hunt').click()
        const click = (id) => document.querySelector('[data-action="' + id + '"]').click()
        for (const id of ['guardian', 'standard', 'brief']) click(id)
        let before = performance.now()
        click('start')
        const load = performance.now() - before
        g.input.jump = true
        const frame = () => new Promise(requestAnimationFrame)
        for (let n = 0; !g.hunt.fighting && n < 1000; n++) await frame()
        if (!g.hunt.fighting) throw Error('no battle')
        for (let i = 0; i < 12; i++) await frame()
        const intervals = []
        let ai = 0,
          calls = 0,
          tris = 0,
          live = 0,
          particles = 0
        let last = await frame()
        timing.sim = timing.ui = 0
        const count = 72
        for (let j = 0; j < count; j++) {
          const t = await frame()
          intervals.push(t - last)
          last = t
          ai += g.visual.ai
          const r = g.renderer.info.render
          calls += r.calls
          tris += r.triangles
          live = Math.max(
            live,
            [...g.combat.destruction.debris.pool.values()].filter((x) => x.large && x.active).length,
          )
          particles = Math.max(
            particles,
            g.visual.weather.visible ? g.visual.weather.geometry.drawRange.count : 0,
          )
        }
        const ms = intervals.reduce((a, b) => a + b) / count
        const sorted = [...intervals].sort((a, b) => a - b)
        return {
          w: innerWidth,
          h: innerHeight,
          preset,
          pixels: [g.canvas.width, g.canvas.height],
          fps: 1000 / ms,
          ms,
          p95: sorted[Math.ceil(0.95 * count) - 1],
          max: sorted.at(-1),
          slow: intervals.filter((n) => n > 33.34).length,
          calls: Math.round(calls / count),
          tris: Math.round(tris / count),
          particles,
          live,
          sim: timing.sim / count,
          ai: ai / count,
          ui: timing.ui / count,
          load,
          heap: performance.memory?.usedJSHeapSize / 1e6,
          ...g.renderer.info.memory,
          voices: g.sound.mix.voices.size,
          init: g.sound.initMs,
          playing: g.hunt.fighting,
        }
      }, preset)
      console.log(JSON.stringify(row))
      assert.ok(row.playing && Number.isFinite(row.fps) && row.calls > 0)
      rows.push(row)
      await writeFile(dir + '/stats.json', JSON.stringify(rows, null, 2))
    }
  }
  assert.deepEqual(errors, [])
  console.log('Frames OK', rows.length)
} finally {
  await browser.close()
  await server.close()
}
