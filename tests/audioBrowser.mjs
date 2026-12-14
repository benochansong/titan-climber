import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const dir = '.test/audio14'
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5297 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text())
      errors.push(m.text())
    }
  })
  const shot = (name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 92 })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  assert.equal(await p.evaluate(() => !!game.sound.mix), false)
  await p.click('#help')
  await p.getByText('AUDIO', { exact: true }).click()
  await p.waitForFunction(() => game.sound.mix?.ctx.state === 'running')
  await shot('mixer')
  await p.evaluate(() => {
    const m = game.sound.mix
    window.analyser = m.ctx.createAnalyser()
    m.output.connect(analyser)
    window.peak = () => {
      const v = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(v)
      return Math.max(...v.map(Math.abs))
    }
  })
  await p.waitForFunction(() => peak() > 0.003)
  console.log('Menu', await p.evaluate(() => [peak(), game.sound.initMs, game.sound.music.key]))
  await p.uncheck('#audio')
  await p.waitForFunction(() => peak() < 0.00001)
  await p.check('#audio')
  await p.waitForFunction(() => peak() > 0.001)
  await p.click('#close')
  await p.click('#enter')
  await p.click('#hunt')
  for (const a of ['guardian', 'standard', 'brief', 'start']) await p.click('[data-action="' + a + '"]')
  await p.waitForFunction(() => game.sound.music.key === 'stone')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => game.hunt.fighting)
  await p.waitForTimeout(600)
  await shot('guardian')
  await p.evaluate(() => (game.player.grip.value = 6))
  await p.waitForFunction(() => game.sound.mix.duckUntil > game.sound.mix.now)
  await p.keyboard.press('Escape')
  await p.waitForFunction(() => game.mode === 'pause' && game.sound.mix.ctx.state === 'suspended')
  const t = await p.evaluate(() => [game.hunt.time, game.sound.mix.now])
  await p.waitForTimeout(300)
  assert.deepEqual(await p.evaluate(() => [game.hunt.time, game.sound.mix.now]), t)
  await p.click('#start')
  await p.waitForFunction(() => game.sound.mix.ctx.state === 'running' && game.hunt.time > 1)
  console.log(
    'Guardian',
    await p.evaluate(() => [
      game.sound.music.key,
      game.sound.mix.nodes,
      game.sound.mix.voices.size,
      peak(),
      [...game.sound.registry.keys()],
    ]),
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
