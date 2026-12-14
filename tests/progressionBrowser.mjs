import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { pilot } from './missionPilot.mjs'
import { mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5288 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  p.setDefaultTimeout(9500)
  const errors = []
  p.on('dialog', (d) => d.accept())
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const shot = (name) => p.screenshot({ path: '.test/' + name + '.jpg', quality: 90 })
  const ready = async () => {
    await p.waitForFunction(() => window.game?.renderer.info.render.calls)
    await p.click('#enter')
    await p.evaluate(() => game.renderer.setAnimationLoop(null))
  }
  const click = (id) => p.click('[data-action="' + id + '"]')
  const doIt = async (id) => {
    await p.click('#workshop [data-do="' + id + '"]')
    if (!/^(tab|pick|node|close)/.test(id))
      await p.waitForFunction(() => performance.now() - game.mission.workshop.last > 360)
  }
  const stats = () => p.evaluate(() => game.hunt.records.data)
  await p.goto(server.resolvedUrls.local[0])
  await ready()
  await shot('camp12')
  await p.click('#basecamp [data-do="tab:0"]')
  await shot('gear12')
  await doIt('close')
  async function run(mode, lv = 'NORMAL') {
    await p.click('#hunt')
    await click('level-' + lv)
    await click('guardian')
    await click(mode)
    await click('gear-0')
    await click('brief')
    await click('start')
    await p.evaluate(() => {
      game.input.jump = true
      for (let n = 0; n < 400 && !game.hunt.fighting; n++) game.advance(1 / 120)
    })
    const deployed = await p.evaluate(() => [
      game.player.health.value,
      game.player.grip.value,
      game.player.survival.stats.attack,
      game.hunt.records.fighting,
    ])
    console.log('deployment', mode, lv, deployed)
    await p.evaluate('window.bot=(' + pilot.toString() + ')(game);void 0')
    for (const k of ['approach', 'breach', 'ascend', 'finish']) await p.evaluate((k) => bot[k](), k)
    const state = await p.evaluate(() => [
      game.hunt.state,
      game.hunt.time,
      game.hunt.tainted,
      bot.trace.slice(-4),
    ])
    console.log(state)
    assert.equal(state[0], 'FINAL_STRIKE')
    await p.evaluate(() => game.advance(26))
    await shot('growth-' + mode)
    assert.equal(await p.evaluate(() => game.hunt.state), 'RESULT_SCREEN')
  }
  await run('standard')
  await click('camp-4')
  await doIt('node:5')
  await doIt('learn:5')
  await shot('tree12')
  await doIt('tab:0')
  await doIt('upgrade:BLADE')
  await shot('upgrade12')
  let s = await stats()
  assert.equal(s.growth.ranks[5], 1)
  assert.equal(s.growth.items[0].plus, 1)
  await doIt('close')
  await click('home')
  await run('open')
  s = await stats()
  assert.ok(s.growth.runs['STANDARD-guardian-NORMAL'] && s.growth.runs['OPEN-guardian-NORMAL'])
  console.log('rematch', s.wallet, s.materials)
  await click('camp-3')
  await doIt('craft:earth')
  await shot('forge12')
  await doIt('tab:1')
  await p.fill('#find', 'earth')
  await doIt('equip:i1:1')
  await doIt('tab:5')
  await p.fill('#kitName', 'STONE BREAKER')
  await doIt('save:0')
  await doIt('close')
  await p.reload()
  await ready()
  s = await stats()
  assert.equal(s.growth.kit.ids[1], 'i1')
  assert.equal(s.growth.presets[0].name, 'STONE BREAKER')
  // Separate fixture exercises a returning endgame player with enough crafting materials.
  await p.evaluate(() => {
    const s = game.hunt.records.data
    s.wallet = [500000, 1000, 4000, 140000]
    s.first = s.unlocked = ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god']
    for (const id of s.first) s.materials[id] = 8
    localStorage.setItem('titan-climber.hunt', JSON.stringify(s))
  })
  await p.reload()
  await ready()
  await p.click('#basecamp [data-do="tab:3"]')
  for (const id of ['dBlade', 'dArmor', 'dGrip', 'dBoots', 'dHook', 'dCore']) {
    await doIt('pick:' + id)
    await doIt('craft:' + id)
  }
  await doIt('tab:5')
  await doIt('build:5')
  await doIt('tab:2')
  await doIt('pick:m3')
  await doIt('buy:m3')
  await doIt('pick:s0')
  await doIt('buy:s0')
  await doIt('tab:0')
  await doIt('pick:i8')
  await doIt('equip:i8:11')
  await doIt('close')
  await p.click('#hunt')
  await click('level-NIGHTMARE')
  await click('god')
  await click('brief')
  await shot('prep12')
  await click('start')
  const values = await p.evaluate(() => {
    const g = game,
      s = g.player.survival
    g.input.jump = true
    g.advance(2)
    g.mission.update(0.016)
    return [
      s.gear.build.pieces,
      s.health.value,
      s.stats.range,
      s.stats.heat,
      s.bag.stock[0] - s.rules.stock[0],
      s.difficulty,
      g.hunt.fighting,
    ]
  })
  await p.evaluate(() => {
    const g = game,
      cam = g.view.camera
    g.visual.draw(1 / 60)
    g.hud.update(g.player, g.ai)
    g.combatHUD.update()
    g.beast.arena.draw(cam, 'HIGH')
    g.combatFX.update(1 / 60)
    cam.position.copy(g.player.position)
    cam.position.z += 2.2
    cam.position.x += 0.83
    cam.position.y += 0.34
    cam.lookAt(g.player.position)
    g.renderer.render(g.world.scene, cam)
  })
  await shot('divine13')
  console.log('divine', values)
  assert.deepEqual(values, [6, 184, 55, 38, 1, 'NIGHTMARE', true])
  await p.reload()
  await ready()
  s = await stats()
  assert.equal(s.growth.stock[0], 0)
  assert.ok(s.growth.awards.includes('DIVINE CONQUEROR'))
  assert.deepEqual(errors, [])
  console.log('Progression browser OK')
} finally {
  await browser.close()
  await server.close()
}
