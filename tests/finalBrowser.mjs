import assert from 'node:assert/strict'
import { finalPilot } from './finalPilot.mjs'
export async function finale(page, shot) {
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

  const snapshots = []
  for (const boss of ['abyss', 'god']) {
    for (let n = 1; n <= (boss === 'god' ? 10 : 9); n++) {
      await page.locator('#campaign summary').first().click()
      await click('practice-' + boss + '-' + n)
      await page.evaluate(() => game.advance(0.35))
      const key = (
        boss === 'abyss'
          ? ['ControlLeft', 'Space', '5', 'f', 'w', 'a', 'd', '', '']
          : ['w', 'Space', 'w', '', 'f', 'w', '', 'd', 'w', 'f']
      )[n - 1]
      if (n === 7 && boss === 'abyss') await page.keyboard.down('Shift')
      if (boss === 'abyss' && n === 9) await page.mouse.click(640, 380)
      if (key) await page.keyboard.down(key)
      const state = await page.evaluate(() => {
        const g = game,
          p = g.player
        for (let j = 0; j < 280 && !g.mission.passed; j++) g.advance(0.05)
        return [
          g.mission.passed,
          p.climb.current?.owner,
          p.position.toArray().map(Math.round),
          p.hook.message,
          p.hook.anchor?.id,
          g.hunt.state,
          g.beast.end.field.flow,
        ]
      })
      if (key) await page.keyboard.up(key)
      await page.keyboard.up('Shift')
      console.log(boss, n, state)
      await render('drill-' + boss + n)
      assert.ok(state[0], boss + ' drill ' + n)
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

      snapshots.push(
        await page.evaluate(() => {
          const g = game
          g.change('title')
          g.visual.draw(1 / 60)
          g.renderer.render(g.world.scene, g.view.camera)
          return [
            g.world.scene.children.length,
            g.titan.anchors.length,
            g.player.collision.meshes.length,
            g.renderer.info.memory.geometries,
            g.renderer.info.memory.textures,
            !!g.player.field,
            g.hunt.records.data.paid.length,
          ]
        }),
      )
      await page.click('#hunt')
    }
  }
  console.log('Drill teardown', snapshots[0], snapshots.at(-1))
  for (const a of snapshots) {
    assert.deepEqual(a.slice(0, 3), snapshots[0].slice(0, 3))
    assert.equal(a[5], false)
    assert.equal(a[6], snapshots[0][6])
  }
  for (const boss of ['abyss', 'god']) {
    await click(boss)
    await click('gear-0')
    await click('brief')
    await click('start')
    await page.evaluate(() => game.advance(game.hunt.boss.intro * 0.66))
    await render(boss)
    await page.evaluate(() => {
      game.input.jump = true
      for (let k = 0; k < 180 && !game.hunt.fighting; k++) game.advance(1 / 120)
    })
    await render(boss + '-spawn')
    await page.evaluate('window.run11=(' + finalPilot.toString() + ')(game,game.beast.entry().id);void 0')
    for (const step of ['start', 'breach', 'finish']) {
      const trace = await page.evaluate((s) => {
        run11[s]()
        return run11.trace.splice(0)
      }, step)
      console.log(boss, step, trace.slice(-5))
      await render(boss + '-' + step)
    }
    const state = await page.evaluate(() => [
      game.hunt.state,
      game.hunt.tainted,
      game.hunt.strike?.weapon,
      game.beast.end.field.capsules,
      game.hunt.stats?.broken,
      game.hunt.stats?.special,
    ])
    console.log(boss, state)
    assert.deepEqual(state.slice(0, 4), ['FINAL_STRIKE', false, 'BLADE', 3])
    await page.evaluate(() => game.advance(3))
    await render(boss + '-escape')
    if (boss === 'god') {
      console.log(
        'Evac',
        await page.evaluate(() => {
          const g = game,
            p = g.player,
            i = g.input,
            res = []
          for (let next = 23; next <= 25; next++) {
            const goal = 'Haven' + next
            const aim = p.hook.aim.find(p, false, false)?.id
            i.fire = true
            for (let k = 0; k < 480; k++) {
              if (p.hook.connected) {
                i.wheel = -9
                i.grab = p.position.distanceTo(p.hook.anchor.world) < 3.7
              }
              g.advance(1 / 120)
              if (p.climb.current?.id === goal) break
            }
            g.advance(0.1)
            res.push([
              goal,
              aim,
              p.climb.current?.id,
              p.hook.message,
              p.position.toArray().map(Math.round),
              g.hunt.escaped,
            ])
          }
          return res
        }),
      )
    }
    if (boss === 'god') assert.ok(await page.evaluate(() => game.hunt.escaped))
    await page.evaluate(() => game.advance(game.hunt.boss.collapse - game.hunt.age + 0.1))
    if (boss === 'god') {
      for (const [dt, name, text] of [
        [17, 'memory', 'MEMORY'],
        [10, 'ending', 'ALL TITANS CONQUERED'],
        [5, 'credits', 'CREDITS'],
      ]) {
        await page.evaluate((time) => game.advance(time), dt)
        await render(name)
        assert.ok((await page.locator('#cinema').innerText()).includes(text))
      }
    }
    await page.evaluate(() => game.advance(8))
    await shot(boss + '-result')
    const result = await page.evaluate(() => [
      game.hunt.state,
      game.hunt.receipt,
      game.hunt.records.data.campaign,
    ])
    console.log(boss, result)
    assert.equal(result[0], 'RESULT_SCREEN')
    assert.equal(result[1].bonus, boss === 'god')
    await click('select')
  }
  await page.reload()
  await page.click('#enter')
  await page.waitForFunction(() => !!window.game)
  const data = await page.evaluate(() => {
    game.renderer.setAnimationLoop(null)
    return game.hunt.records.data
  })
  console.log('Archive', data.materials, data.campaign, data.wallet)
  assert.ok(data.campaign.date && data.materials.god === 1 && data.materials.abyss === 1)
  assert.equal(data.paid.length, snapshots[0][6] + 2)
  await page.click('#hunt')
}
