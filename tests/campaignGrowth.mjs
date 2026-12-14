// Same save throughout. Bots send fixed-step movement, aim and combat controls, leaving the AI active.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { pilot } from './missionPilot.mjs'
import { variantPilot } from './variantPilot.mjs'
import { creaturePilot } from './creaturePilot.mjs'
import { finalPilot } from './finalPilot.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const dir = '.test/journey15'
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5316, watch: null, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1280, height: 760 } }),
  errors = []
p.setDefaultTimeout(12000)
p.on('dialog', (d) => d.accept())
p.on('pageerror', (e) => {
  console.log(e.stack)
  errors.push(e.message)
})
try {
  await p.goto(server.resolvedUrls.local[0])
  const enter = async () => {
    await p.waitForFunction(() => window.game?.renderer.info.render.calls)
    await p.click('#enter')
    await p.evaluate(() => {
      game.renderer.setAnimationLoop(null)
      game.input.lock = () => {}
    })
  }
  await enter()
  const click = (a) => p.click('[data-action="' + a + '"]')
  const shop = async (...actions) => {
    await click('camp-' + actions.shift())
    for (const action of [...actions, 'close']) {
      await p.click('#workshop [data-do="' + action + '"]')
      if (!/^(pick|node|tab|close)/.test(action)) await p.waitForTimeout(380)
    }
  }
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('titan-climber.hunt')))
  await p.click('#hunt')
  await click('level-NORMAL')
  const names = ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god', 'guardian']
  const result = []
  for (const [index, boss] of names.entries()) {
    if (index === 8) await click('select')
    await click(boss)
    await click(index === 8 ? 'open' : 'standard')
    await click('gear-0')
    await click('brief')
    await click('start')
    await p.evaluate(() => {
      const g = game
      window.recap = { ids: [], phase: [], hooks: 0 }
      window.stopwatch = [
        g.ai.onEvent,
        g.hunt.subscribe((e) => {
          if (e.type === 'ON_BOSS_PHASE_ENTER') recap.phase.push(e.phase)
        }),
        g.player.survival.events.subscribe((e) => {
          if (e === 'ON_GRAPPLE_ATTACH') recap.hooks++
        }),
      ]
      g.ai.onEvent = (...args) => {
        const [event, , x] = args
        if (event === 'ON_ATTACK_START') recap.ids.push([g.hunt.phase, x.a.id])
        stopwatch[0]?.(...args)
      }
      g.input.jump = true
      for (let n = 0; n < 300 && !g.hunt.fighting; n++) g.advance(1 / 120)
    })
    const runner = index === 8 ? 0 : index
    const controller =
      runner === 0 ? pilot : runner <= 2 ? variantPilot : runner <= 5 ? creaturePilot : finalPilot
    const entry =
      runner < 3
        ? ''
        : runner < 6
          ? ',"' + ['A-64', 'B-78', 'B-35'][runner - 3] + '"'
          : ',game.beast.entry().id'
    await p.evaluate('window.bot=(' + controller.toString() + ')(game' + entry + ');void 0')
    for (const step of [
      runner < 3 ? 'approach' : 'start',
      'breach',
      ...(runner === 0 ? ['ascend'] : []),
      'finish',
    ]) {
      await p.evaluate((s) => {
        bot[s]()
        game.sound.tick()
        game.mission.update(0.016)
      }, step)
    }
    const finish = await p.evaluate(() => {
      const g = game,
        h = g.hunt
      return {
        boss: h.boss.id,
        level: g.ai.level,
        state: h.state,
        assisted: h.tainted || !g.ai.automatic,
        time: h.time,
        damage: h.stats?.damage,
        grip: h.stats?.grip,
        broken: h.stats?.broken,
        last: h.strike?.weapon,
        ...recap,
      }
    })
    console.log(JSON.stringify(finish))
    assert.equal(finish.assisted, false)
    assert.equal(finish.state, 'FINAL_STRIKE')
    assert.ok(finish.broken.includes('Final'))
    const receipt = await p.evaluate(() => {
      const g = game,
        h = g.hunt,
        i = g.input
      g.advance(3)
      if (h.boss.id === 'god') {
        for (let j = 23; j <= 25; j++) {
          if (g.player.hook.aim.find(g.player, false, false)?.id !== 'Haven' + j)
            throw Error('Escape target ' + j)
          i.fire = true
          for (let k = 0; k < 480; k++) {
            if (g.player.hook.connected) {
              i.wheel = -9
              i.grab = g.player.position.distanceTo(g.player.hook.anchor.world) < 3.7
            }
            g.advance(1 / 120)
            if (g.player.climb.current?.id === 'Haven' + j) break
          }
          if (g.player.climb.current?.id !== 'Haven' + j) throw Error('Escape attachment ' + j)
          g.advance(0.1)
        }
      } else {
        i.jump = true
        i.x = 1
        i.boost = true
        g.advance(3)
        i.x = 0
      }
      g.advance(h.boss.collapse + h.boss.victory + 1)
      g.ai.onEvent = stopwatch[0]
      stopwatch[1]()
      stopwatch[2]()
      return { state: h.state, escaped: h.escaped, ...h.receipt }
    })
    assert.equal(receipt.state, 'RESULT_SCREEN')
    assert.equal(receipt.first, index !== 8)
    assert.equal(receipt.bonus, index === 7)
    if (index === 7) assert.equal(receipt.escaped, true)
    if (index === 0) await shop(0, 'upgrade:BLADE')
    if (index === 1) await shop(3, 'pick:earth', 'craft:earth')
    if (index === 2) await shop(4, 'node:5', 'learn:5')
    if (index === 3) await shop(0, 'pick:titan', 'upgrade:titan')
    if (index === 4) await shop(3, 'pick:frost', 'craft:frost', 'tab:1', 'pick:i2', 'equip:i2:6')
    if (index === 5) await shop(3, 'pick:reaper', 'craft:reaper')
    if (index === 6) await shop(3, 'pick:abyss', 'craft:abyss', 'tab:1', 'pick:i4', 'equip:i4:6')
    if (index === 7) await shop(3, 'pick:dBlade', 'craft:dBlade')
    const s = await save()
    console.log(
      'earned',
      boss,
      s.wallet,
      s.growth.items.slice(11).map((x) => x.id),
    )
    assert.equal(s.first.length, Math.min(8, index + 1))
    assert.equal(s.growth.items[0].plus, 1)
    if (index >= 2) assert.equal(s.growth.ranks[5], 1)
    if (index >= 3) assert.equal(s.growth.items.find((x) => x.uid === 'titan').plus, 1)
    if (index === 4) assert.equal(s.growth.kit.ids[6], 'i2')
    if (index === 6) assert.equal(s.growth.kit.ids[6], 'i4')
    result.push({ ...finish, receipt, wallet: s.wallet })
    await writeFile(dir + '/results.json', JSON.stringify(result, null, 2))
  }
  const before = await save()
  await p.reload()
  await enter()
  const after = await save()
  for (const k of ['wallet', 'records', 'growth', 'materials', 'paid', 'first'])
    assert.deepEqual(after[k], before[k])
  assert.equal(after.records['guardian-NORMAL'].count, 2)
  assert.equal(after.paid.length, 9)
  assert.ok(after.growth.items.some((x) => x.id === 'dBlade'))
  assert.ok(after.campaign.date)
  assert.deepEqual(errors, [])
  console.log('Campaign economy + reload OK', after.wallet, after.records['guardian-NORMAL'])
} catch (e) {
  await p.screenshot({ path: dir + '/failure.jpg' })
  throw e
} finally {
  await browser.close()
  await server.close()
}
