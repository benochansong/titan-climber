import { creatures } from './creatureBrowser.mjs'
import assert from 'node:assert/strict'
import { variantPilot } from './variantPilot.mjs'
import { pilot } from './missionPilot.mjs'
export async function huntBrowser(page, shot) {
  await page.reload()
  await page.click('#enter')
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
        g.rig?.detail(g.view.camera)
        g.field?.draw()
        g.arena?.update(g.hunt.time, 1)
      }
      g.visual.draw(1 / 60)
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
      g.visual.draw(1 / 60)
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
  await page.click('#enter')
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
  assert.ok(await page.locator('.cards button').nth(1).isEnabled())
  assert.ok(await page.locator('.cards button').nth(2).isDisabled())
  await shot('unlocked')
  await page.evaluate(() => {
    game.renderer.setAnimationLoop(null)
    window.phases = []
    game.hunt.subscribe((e) => {
      if (e.type === 'ON_BOSS_PHASE_ENTER') phases.push(e.phase)
    })
  })
  for (const boss of ['iron', 'magma']) {
    await click(boss)
    await click('gear-0')
    await click('brief')
    await click('start')
    await page.evaluate(() => {
      phases.length = 0
      game.advance(8)
    })
    await render(boss)
    await page.evaluate(() => {
      game.input.jump = true
      for (let n = 0; n < 240 && !game.hunt.fighting; n++) game.advance(1 / 120)
    })
    assert.deepEqual(
      await page.evaluate(() => [
        game.hunt.time,
        game.field.heat,
        game.field.jam,
        game.sound.theme,
        game.ai.automatic,
      ]),
      [0, 0, 0, boss, true],
    )
    await page.evaluate('window.run9=(' + variantPilot.toString() + ')(game);void 0')
    for (const step of ['approach', 'breach', 'finish']) {
      console.log(
        boss,
        step,
        await page.evaluate((k) => {
          run9[k]()
          return run9.trace.splice(0)
        }, step),
      )
      await render(boss + '-' + step)
      if (step === 'approach') {
        const fps = await page.evaluate(async () => {
          const g = game,
            start = performance.now()
          for (let j = 0; j < 36; j++) {
            g.visual.draw(1 / 60)
            g.renderer.render(g.world.scene, g.view.camera)
            await new Promise(requestAnimationFrame)
          }
          return [
            36000 / (performance.now() - start),
            g.renderer.info.render.calls,
            g.renderer.info.render.triangles,
          ]
        })
        console.log(boss, 'stationary WebGL fps, calls, triangles', fps)
      }
    }
    assert.equal(await state(), 'FINAL_STRIKE')
    assert.deepEqual(await page.evaluate(() => phases), [1, 2, 3, 4, 5])
    console.log(
      boss,
      'final',
      await page.evaluate(() => [
        game.hunt.time,
        game.field.maxHeat,
        game.field.cooled,
        game.field.coolant,
        game.hunt.tainted,
      ]),
    )
    await page.evaluate(() => game.advance(2))
    console.log(
      boss,
      'collapse simulation + WebGL',
      await page.evaluate(async () => {
        const g = game,
          ctx = g.renderer.getContext(),
          ext = ctx.getExtension('WEBGL_debug_renderer_info')
        const start = performance.now()
        for (let n = 0; n < 90; n++) {
          g.advance(1 / 60)
          g.rope.update(0.016)
          g.rig.detail(g.view.camera)
          g.arena.update(g.hunt.age, 1 - g.titan.fall)
          g.mission.update(0.016)
          g.visual.draw(1 / 60)
          g.renderer.render(g.world.scene, g.view.camera)
          await new Promise(requestAnimationFrame)
        }
        return [
          90000 / (performance.now() - start),
          ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
          g.renderer.domElement.width,
          g.renderer.domElement.height,
        ]
      }),
    )
    await page.evaluate(() => game.advance(18))
    assert.equal(await state(), 'RESULT_SCREEN')
    await shot(boss + '-result')
    assert.ok(await page.evaluate(() => game.hunt.receipt?.record && game.hunt.receipt.unlocked))
    await click('select')
  }
  // Run the 12 isolated drills before reloading. Rendering every scene exercises disposal too.
  const snapshots = []
  for (const boss of ['iron', 'magma']) {
    for (let n = 1; n <= 6; n++) {
      await page.locator('#campaign summary').first().click()
      await click('practice-' + boss + '-' + n)
      await page.evaluate(() => game.advance(0.52))
      assert.ok(await page.evaluate(() => game.hunt.tainted && !game.ai.automatic && game.hunt.fighting))
      if (n === 4)
        assert.equal(
          await page.evaluate(() => game.ai.action?.a.id),
          boss === 'iron' ? 'ENERGY_BEAM' : 'LAVA_ERUPTION',
        )
      if (n === 2 && boss === 'magma') {
        await page.keyboard.press('5')
        await page.evaluate(() => game.advance(0.08))
        assert.ok(await page.evaluate(() => game.mission.passed && game.field.coolant === 1))
      }
      if (n === 1) {
        await page.keyboard.down('w')
        await page.evaluate(() => game.advance(0.3))
        await page.keyboard.up('w')
        await page.evaluate(() => game.advance(1.55))
        assert.ok(await page.evaluate(() => game.mission.passed))
      }
      if (n === 5) {
        const test = await page.evaluate(() => {
          const g = game,
            i = g.input,
            p = g.player
          const launch = (id) => {
            const a = g.titan.anchors.find((a) => a.id === id)
            p.hook.aim.direction.subVectors(a.world, p.hook.aim.origin).normalize()
            i.fire = true
            g.advance(id === 'AR-7' ? 0.54 : 0.5)
            return p.hook.anchor?.id ?? p.hook.message
          }
          const first = launch('FIELD-15-16-10')
          if (g.hunt.boss.id === 'magma') {
            i.wheel = -6
            g.advance(0.1)
          } else {
            i.wheel = -10
            g.advance(0.95)
            i.grab = true
            g.advance(0.44)
          }
          const held = p.climb.current?.id ?? p.hook.anchor?.id
          if (p.hook.connected) {
            i.fire = true
            g.advance(0.18)
          }
          const second = launch('AR-7')
          return [first, held, second]
        })
        console.log('Grapple test', boss, test)
        assert.match(test[0], /^FIELD-/)
        if (boss === 'iron') assert.equal(test[2], 'AR-7')
        else {
          assert.match(test[1], /^FIELD-/)
          assert.equal(test[2], 'BR-11')
        }
      }
      if (n === 6) await render('drill-' + boss)
      await page.evaluate(() => {
        game.change('title')
        game.renderer.render(game.world.scene, game.view.camera)
      })
      snapshots.push(
        await page.evaluate(() => [
          game.world.scene.children.length,
          game.titan.anchors.length,
          game.player.collision.meshes.length,
          game.renderer.info.memory.geometries,
          game.renderer.info.memory.textures,
        ]),
      )
      await page.click('#hunt')
    }
  }
  // The first reactor drill uploads previously unseen shared fragment meshes.
  console.log('Arena teardown', snapshots[5], snapshots.at(-1))
  for (const sample of snapshots) assert.deepEqual(sample.slice(0, 3), snapshots[0].slice(0, 3))
  for (const sample of snapshots.slice(6)) assert.deepEqual(sample, snapshots[5])
  await page.reload()
  await page.click('#enter')
  await page.waitForFunction(() => !!window.game)
  await page.evaluate(() => game.renderer.setAnimationLoop(null))
  const save = await page.evaluate(() => game.hunt.records.data)
  console.log('After reload', save.materials, save.wallet, save.unlocked)
  assert.deepEqual(save.materials, { guardian: 1, iron: 1, magma: 1 })
  assert.equal(save.paid.length, 3)
  assert.ok(save.unlocked.includes('storm'))
  await page.click('#hunt')
  await creatures(page, shot)
  await shot('archive')
  await click('guardian')
  await click('brief')
  await click('start')
  assert.ok(
    await page.evaluate(
      () => !game.rig && !game.field && game.titan.root.scale.x === 1 && game.sound.theme === 'stone',
    ),
  )
}
