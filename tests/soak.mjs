import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const seconds = Number(process.argv[2] ?? 1800)
const server = await createServer({ server: { host: '127.0.0.1', port: 5310, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } }),
    errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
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
    const g = game
    g.input.lock = () => {}
    window.original = g.sound.mix.ctx
    window.frames = 0
    function count() {
      frames++
      requestAnimationFrame(count)
    }
    requestAnimationFrame(count)
  })
  const start = Date.now()
  let rounds = 0,
    retries = 0,
    active = 0
  do {
    const boss = ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god'][rounds % 8]
    await p.evaluate((id) => {
      const g = game
      g.change('title')
      document.querySelector('#hunt').click()
      for (const a of [id, 'standard', 'brief', 'start'])
        document.querySelector('[data-action="' + a + '"]').click()
      g.input.jump = true
    }, boss)
    await p.waitForFunction(() => game.hunt.fighting)
    const t = Date.now()
    await p.keyboard.down('w')
    await p.waitForTimeout(800)
    await p.keyboard.up('w')
    await p.keyboard.press('f')
    await p.mouse.wheel(0, -300)
    await p.waitForTimeout(700)
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => game.mode === 'pause')
    const paused = await p.evaluate(() => game.hunt.time)
    await p.waitForTimeout(120)
    assert.equal(await p.evaluate(() => game.hunt.time), paused)
    await p.click('#start')
    await p.waitForFunction(() => game.hunt.fighting)
    const frames = await p.evaluate(() => window.frames)
    let mark = Date.now()
    for (let j = 0; j < 30; j++) {
      if (!(await p.evaluate(() => game.hunt.fighting))) break
      await p.keyboard.press(['e', 'f', 'Space', 't', 'f', 'Shift'][j % 6])
      await p.mouse.click(430, 290)
      await p.waitForTimeout(970)
    }
    active += (Date.now() - mark) / 1000
    const row = await p.evaluate(() => {
      const g = game,
        m = g.sound.mix
      return {
        frames: window.frames,
        mode: g.mode,
        time: g.hunt.time,
        heap: Math.round(performance.memory.usedJSHeapSize / 1e6),
        ...g.renderer.info.memory,
        voices: m.voices.size,
        loops: [...m.voices].filter((v) => v.id.startsWith('bed:')).length,
        same: m.ctx === window.original,
        finite: g.player.position.toArray().every(Number.isFinite),
        wallet: g.hunt.records.data.wallet,
      }
    })
    console.log(
      JSON.stringify({
        boss,
        rounds,
        seconds: (Date.now() - start) / 1000,
        active,
        fps: Math.round((1000 * (row.frames - frames)) / (Date.now() - mark)),
        elapsed: (Date.now() - t) / 1000,
        ...row,
      }),
    )
    assert.ok(row.finite && row.same && row.voices <= 64 && row.loops <= 2)
    assert.deepEqual(row.wallet, [0, 0, 0, 0])
    if (row.mode === 'play')
      await p.evaluate(() => {
        game.player.health.value = 0
      })
    await p.waitForSelector('[data-action=retry]')
    await p.click('[data-action=retry]')
    await p.keyboard.press('Space')
    await p.waitForFunction(() => game.hunt.fighting)
    await p.waitForTimeout(450)
    retries++
    rounds++
    assert.deepEqual(errors, [])
  } while (active < seconds)
  console.log('SOAK OK', { rounds, retries, active, wall: (Date.now() - start) / 1000 })
} finally {
  await browser.close()
  await server.close()
}
