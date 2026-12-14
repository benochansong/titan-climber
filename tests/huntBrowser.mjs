import assert from 'node:assert/strict'
import { pilot } from './missionPilot.mjs'
export async function huntBrowser(page, shot) {
  await page.reload()
  await page.waitForFunction(() => window.game?.renderer.info.render.calls > 0)
  await page.evaluate(() => game.renderer.setAnimationLoop(null))
  const click = (action) => page.click('[data-action="' + action + '"]')
  const state = () => page.evaluate(() => game.hunt.state)
  const render = async (name) => {
    await page.evaluate(() => {
      const g = game
      if (g.mode === 'play') {
        g.rope.update(0.016)
        g.hud.update(g.player, g.ai)
        g.integrity.update()
        g.combatHUD.update()
        g.hookHUD.update(g.player, g.view)
        g.mission.update(0.016)
      }
      g.renderer.render(g.world.scene, g.view.camera)
    })
    await shot(name)
  }
  await page.click('#hunt')
  await click('level-VETERAN')
  await click('level-NORMAL')
  await shot('hunt')
  await click('guardian')
  await click('gear-0')
  await click('brief')
  await shot('brief')
  await click('start')
  assert.equal(await state(), 'BOSS_INTRO')
  await page.evaluate(() => {
    window.phases = []
    game.hunt.subscribe((e) => {
      if (e.type === 'ON_BOSS_PHASE_ENTER') phases.push(e.phase)
    })
    game.advance(8)
  })
  await render('awakening')
  assert.deepEqual(
    await page.evaluate(() => [game.hunt.time, game.ai.time, game.player.grip.value]),
    [0, 0, 100],
  )
  await page.evaluate(() => {
    for (let n = 0; n < 480 && !game.hunt.fighting; n++) game.advance(1 / 120)
  })
  assert.equal(await state(), 'BATTLE_ACTIVE')
  await page.evaluate(() => {
    game.change('pause')
    game.advance(5)
  })
  assert.equal(await page.evaluate(() => game.hunt.time), 0)
  await page.click('#start')
  await page.evaluate('window.pilotRun=(' + pilot.toString() + ')(game); void 0')
  for (const step of ['approach', 'breach', 'ascend', 'finish']) {
    const trace = await page.evaluate((step) => {
      pilotRun[step]()
      return pilotRun.trace.splice(0)
    }, step)
    console.log(step, trace)
    await render('hunt-' + step)
  }
  assert.equal(await state(), 'FINAL_STRIKE')
  assert.deepEqual(await page.evaluate(() => phases), [1, 2, 3, 4, 5])
  assert.equal(await page.evaluate(() => game.hunt.strike?.weapon), 'BLADE')
  await page.evaluate(() => {
    game.advance(1.5)
    const i = game.input
    i.jump = true
    game.advance(0.35)
    i.x = 1
    i.boost = true
    game.advance(3.2)
  })
  await render('escape')
  const perf = await page.evaluate(async () => {
    const g = game,
      t = performance.now()
    for (let n = 0; n < 90; n++) {
      g.advance(1 / 60)
      g.rope.update(0.016)
      g.mission.update(0.016)
      g.renderer.render(g.world.scene, g.view.camera)
      await new Promise(requestAnimationFrame)
    }
    return 90000 / (performance.now() - t)
  })
  console.log('Collapse 90 rendered frames fps', perf)
  await page.evaluate(() => {
    game.input.x = 0
    game.advance(7)
  })
  assert.equal(await state(), 'VICTORY')
  await render('conquered')
  await page.keyboard.press('Space')
  await page.evaluate(() => game.advance(0.1))
  assert.equal(await state(), 'RESULT_SCREEN')
  await shot('results')
  const report = await page.evaluate(() => {
    const h = game.hunt
    return [h.id, h.stats, h.result, h.receipt, h.escaped, h.records.data.wallet]
  })
  console.log('Hunt', report)
  assert.ok(report[3]?.record && report[3]?.unlocked)
  assert.ok(report[4])
  await click('reward')
  await shot('rewards')
  await click('result')
  await click('retry')
  assert.equal(await state(), 'BOSS_INTRO')
  assert.ok(
    await page.evaluate(
      (id) =>
        game.hunt.id !== id &&
        !game.hunt.pressure.rage &&
        !game.player.hook.connected &&
        game.combat.damage.get('Head').fraction === 1 &&
        game.combat.shots.every((s) => !s.remaining) &&
        game.combat.bombs.length === 0,
      report[0],
    ),
  )
  await page.keyboard.press('Space')
  await page.evaluate(() => game.advance(1))
  assert.equal(await state(), 'BATTLE_ACTIVE')
  await page.evaluate(() => {
    game.player.survival.damage(200, 'FALL_DAMAGE')
    game.advance(0.1)
  })
  assert.equal(await state(), 'GAME_OVER')
  await shot('hunt-fail')
  await click('retry')
  await page.evaluate(() => {
    game.input.jump = true
    game.advance(1)
  })
  await page.keyboard.press('F3')
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('#tools button')) if (b.textContent === '결과 테스트') b.click()
  })
  assert.equal(await state(), 'RESULT_SCREEN')
  assert.equal(await page.evaluate(() => game.hunt.receipt), undefined)
  await page.reload()
  await page.waitForFunction(() => !!window.game)
  assert.deepEqual(await page.evaluate(() => game.hunt.records.data.wallet), report[5])
  assert.deepEqual(
    await page.evaluate(() => [
      game.hunt.records.data.records['guardian-NORMAL'].count,
      game.hunt.records.data.paid.length,
    ]),
    [1, 1],
  )
  await page.click('#hunt')
  assert.ok(await page.locator('.cards button').nth(1).isDisabled())
  assert.match(await page.locator('.cards button').nth(1).innerText(), /UNLOCKED/)
  await shot('unlocked')
}
