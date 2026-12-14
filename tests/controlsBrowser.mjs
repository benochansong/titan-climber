import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const server = await createServer({ server: { host: '127.0.0.1', port: 5312, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  const ready = () => p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.goto(server.resolvedUrls.local[0])
  await ready()
  const seed = JSON.stringify({ version: 2, first: ['guardian', 'iron'], wallet: [1000, 3, 5, 2500] })
  await p.evaluate((raw) => localStorage.setItem('titan-climber.hunt', raw), seed)
  await p.reload()
  await ready()
  const settings = async () => {
    await p.click('#help')
    await p.click('dialog nav button:nth-child(4)')
  }
  await settings()
  const dl = p.waitForEvent('download')
  await p.click('#saveExport')
  const data = await readFile(await (await dl).path())
  assert.deepEqual(JSON.parse(data).data.wallet, [1000, 3, 5, 2500])
  await p.click('#close')
  await p.evaluate(() => game.hunt.records.trade('upgrade', 'BLADE'))
  assert.equal(await p.evaluate(() => game.hunt.records.data.wallet[0]), 700)
  await settings()
  const restore = async (buffer) => {
    const chooser = p.waitForEvent('filechooser')
    await p.click('#saveRestore')
    await (await chooser).setFiles({ name: 'backup.json', mimeType: 'application/json', buffer })
  }
  await restore(Buffer.from('{'))
  await p.waitForFunction(() => document.querySelector('#saveTools p').textContent.includes('실패'))
  p.once('dialog', (d) => d.dismiss())
  await restore(data)
  await p.waitForFunction(() => document.querySelector('#saveTools p').textContent.includes('취소'))
  assert.equal(await p.evaluate(() => game.hunt.records.data.wallet[0]), 700)
  p.once('dialog', (d) => d.accept())
  await Promise.all([p.waitForEvent('load'), restore(data)])
  await ready()
  assert.deepEqual(
    await p.evaluate(() => [
      game.hunt.records.data.wallet[0],
      JSON.parse(localStorage.getItem('titan-climber.hunt.before-import')).wallet[0],
    ]),
    [1000, 700],
  )
  console.log('Legacy save, download, invalid file, cancellation, confirmation, backup and reload OK')
  await p.click('#enter')
  await p.click('#hunt')
  for (const a of ['magma', 'standard', 'brief', 'start']) await p.click('[data-action="' + a + '"]')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => game.hunt.fighting)
  await p.keyboard.down('w')
  await p.waitForTimeout(350)
  await p.keyboard.press('Tab')
  await p.keyboard.up('w')
  await p.waitForFunction(() => game.combat.menu)
  await p.evaluate(() => {
    game.field.heat = 70
  })
  const read = () =>
    p.evaluate(() => {
      const g = game
      return [
        g.hunt.time,
        g.ai.time,
        g.field.heat,
        g.field.coolant,
        g.player.grip.value,
        g.player.energy,
        g.player.hook.rope.length,
        g.player.position.toArray(),
        g.combat.cooldown,
        g.combat.shots.map((s) => s.remaining),
        g.combat.bombs.map((b) => b.clock),
        g.sound.mix.ctx.state,
      ]
    })
  const state = await read()
  await p.keyboard.press('5')
  await p.keyboard.press('q')
  await p.waitForTimeout(380)
  assert.deepEqual(await read(), state)
  await p.keyboard.press('Tab')
  await p.waitForFunction(() => !game.combat.menu)
  await p.keyboard.press('5')
  assert.equal(await p.evaluate(() => game.field.coolant), state[3] - 1)
  await p.keyboard.down('w')
  await p.keyboard.press('Escape')
  await p.waitForFunction(() => game.mode === 'pause' && game.sound.mix.ctx.state === 'suspended')
  const frozen = await read()
  await p.waitForTimeout(500)
  assert.deepEqual(await read(), frozen)
  await p.keyboard.up('w')
  await p.click('#start')
  await p.waitForFunction(() => game.hunt.fighting)
  assert.equal(await p.evaluate(() => game.input.y), 0)
  assert.equal(await p.evaluate(() => document.body.classList.contains('selecting')), false)
  console.log('Pause, armory, consumables, key release OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
