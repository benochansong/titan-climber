import assert from 'node:assert/strict'
import { finale } from './finalBrowser.mjs'
import { creaturePilot } from './creaturePilot.mjs'
function exercise(g) {
  const { hunt: h, player: p, input: i, beast: b, mission: m } = g,
    z = b.hazards,
    n = m.lesson
  const tick = (time) => g.advance(time)
  if (b.dragon && [1, 3].includes(n)) {
    const a = b.entry()
    p.hook.aim.direction.subVectors(a.world, p.hook.aim.origin).normalize()
    i.fire = true
    tick(0.6)
    i.wheel = -10
    tick(1)
  } else if (b.mech && n === 2) {
    const aim = p.hook.aim
    for (const a of g.titan.anchors) {
      if (!a.owner.startsWith('Leg') || a.owner.startsWith('Leg6')) continue
      aim.direction.subVectors(a.world, aim.origin).normalize()
      if (aim.find(p, false, false) === a) {
        i.fire = true
        tick(0.6)
        if (!m.passed) tick(1)
        if (m.passed) break
      }
    }
  } else if ((b.dragon && n === 6) || (!b.dragon && n === 7)) {
    for (let k = 0; k < 26 && !m.passed; k++) {
      i.attack = true
      tick(0.49)
    }
  } else if (b.ice && n === 2) {
    for (let j = 0; j < 80 && z.slip < 0.24; j++) tick(0.04)
    i.hold = true
    tick(0.3)
  } else if (b.dragon && n === 7) tick(5)
  else {
    i.y = 1
    i.run = true
    for (let j = 0; j < 160 && !m.passed; j++) tick(0.05)
  }
  return [
    h.boss.id,
    n,
    m.passed,
    p.climb.current?.owner,
    p.hook.message,
    p.health.value,
    g.combat.last?.partId,
  ]
}
export async function creatures(page, shot) {
  const click = (id) => page.click('[data-action="' + id + '"]')
  const render = async (name) => {
    await page.evaluate(() => {
      const g = game
      g.rope.update(0.016)
      g.hud.update(g.player, g.ai)
      g.integrity.update()
      g.combatHUD.update()
      g.hookHUD.update(g.player, g.view)
      g.mission.update(0.016)
      g.beast.arena.draw(g.view.camera, 'HIGH')
      g.visual.draw(1 / 60)
      g.renderer.render(g.world.scene, g.view.camera)
    })
    await shot(name)
  }
  const bosses = ['storm', 'frost', 'desert']
  for (const [j, boss] of bosses.entries()) {
    await click(boss)
    await click('gear-0')
    await click('brief')
    await click('start')
    await page.evaluate(() => {
      game.advance(7)
      game.change('pause')
      game.advance(2)
    })
    await page.click('#start')
    await render(boss)
    await page.evaluate(() => {
      game.input.jump = true
      for (let n = 0; n < 240 && !game.hunt.fighting; n++) game.advance(1 / 120)
    })
    await page.evaluate(
      'window.run10=(' + creaturePilot.toString() + ')(game,"' + ['A-64', 'B-78', 'B-35'][j] + '");void 0',
    )
    for (const step of ['start', 'breach', 'finish']) {
      const trace = await page.evaluate((s) => {
        run10[s]()
        return run10.trace.splice(0)
      }, step)
      console.log(boss, step, trace.slice(-3))
      await render(boss + '-' + step)
    }
    const victory = await page.evaluate(() => [
      game.hunt.state,
      game.hunt.stats?.broken,
      game.hunt.stats?.special,
      game.hunt.tainted,
    ])
    console.log('Outcome', victory)
    assert.equal(victory[0], 'FINAL_STRIKE')
    assert.ok(!victory[3])
    if (j === 2) assert.ok(victory[1].includes('Leg3') && victory[1].includes('Tail2'))
    console.log(
      boss,
      'collapse fps',
      await page.evaluate(async () => {
        const g = game,
          ctx = g.renderer.getContext(),
          ext = ctx.getExtension('WEBGL_debug_renderer_info')
        const start = performance.now()
        for (let k = 0; k < 90; k++) {
          g.advance(1 / 60)
          g.rope.update(0.016)
          g.mission.update(0.016)
          g.beast.arena.draw(g.view.camera, 'HIGH')
          g.visual.draw(1 / 60)
          g.renderer.render(g.world.scene, g.view.camera)
          await new Promise(requestAnimationFrame)
        }
        return [
          90000 / (performance.now() - start),
          ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
          g.renderer.domElement.width,
          g.renderer.domElement.height,
          g.renderer.info.render.calls,
        ]
      }),
    )
    await page.evaluate(() => game.advance(18))
    assert.ok(
      await page.evaluate(
        () => game.hunt.state === 'RESULT_SCREEN' && game.hunt.receipt?.record && game.hunt.receipt.unlocked,
      ),
    )
    await shot(boss + '-result')
    await click('select')
  }
  const snapshots = []
  for (const boss of bosses)
    for (let n = 1; n <= 7; n++) {
      await page.locator('#campaign summary').first().click()
      await click('practice-' + boss + '-' + n)
      await page.evaluate(() => game.advance(0.48))
      assert.ok(await page.evaluate(() => game.hunt.tainted && !game.ai.automatic && game.hunt.fighting))
      if (n === 1 && boss === 'storm') await page.evaluate('(' + exercise.toString() + ')(game)')
      if (n === 1)
        console.log(
          boss,
          'training fps',
          await page.evaluate(async () => {
            const g = game,
              start = performance.now()
            let sim = 0
            for (let k = 0; k < 90; k++) {
              const before = performance.now()
              g.advance(1 / 60)
              sim += performance.now() - before
              g.rope.update(0.016)
              g.hud.update(g.player, g.ai)
              g.integrity.update()
              g.combatHUD.update()
              g.hookHUD.update(g.player, g.view)
              g.mission.update(0.016)
              g.beast.arena.draw(g.view.camera, 'HIGH')
              g.visual.draw(1 / 60)
              g.renderer.render(g.world.scene, g.view.camera)
              await new Promise(requestAnimationFrame)
            }
            return [
              90000 / (performance.now() - start),
              sim / 90,
              g.renderer.info.render.calls,
              document.getElementById('quality').value,
            ]
          }),
        )
      if (boss === 'frost' && (n === 3 || n === 4)) {
        if (n === 4) assert.ok(await page.evaluate(() => game.beast.hazards.frozen > 0))
        await page.keyboard.press('5')
        assert.ok(
          await page.evaluate(() => {
            game.advance(0.1)
            return game.mission.passed
          }),
        )
      }
      if (boss === 'desert' && n === 6) {
        await page.keyboard.down('d')
        await page.evaluate(() => game.advance(7))
        await page.keyboard.up('d')
        assert.ok(await page.evaluate(() => game.mission.passed))
      }
      if (boss === 'storm' && n === 7)
        assert.ok(
          await page.evaluate(() => {
            game.advance(5)
            return game.mission.passed
          }),
        )
      if (!(await page.evaluate(() => game.mission.passed))) {
        const result = await page.evaluate('(' + exercise.toString() + ')(game)')
        assert.ok(result[2], JSON.stringify(result))
      }
      await render('training-' + boss + '-' + n)
      snapshots.push(
        await page.evaluate(() => {
          game.change('title')
          game.renderer.render(game.world.scene, game.view.camera)
          return [
            game.world.scene.children.length,
            game.titan.anchors.length,
            game.player.collision.meshes.length,
            game.renderer.info.memory.geometries,
            game.renderer.info.memory.textures,
          ]
        }),
      )
      await page.click('#hunt')
    }
  console.log('Creature teardown', snapshots[0], snapshots.at(-1))
  for (const snap of snapshots) assert.deepEqual(snap, snapshots[0])
  await page.reload()
  await page.click('#enter')
  await page.waitForFunction(() => !!window.game)
  await page.evaluate(() => game.renderer.setAnimationLoop(null))
  const save = await page.evaluate(() => game.hunt.records.data)
  console.log('Six clears', save.materials, save.wallet, save.unlocked)
  assert.equal(save.paid.length, 6)
  assert.ok(save.unlocked.includes('abyss'))
  assert.deepEqual(save.materials, { guardian: 1, iron: 1, magma: 1, storm: 1, frost: 1, desert: 1 })
  await page.click('#hunt')
  assert.ok(await page.locator('.cards button').nth(6).isEnabled())
  await finale(page, shot)
}
