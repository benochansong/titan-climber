// Deliberately controlled destruction and death. This complements, never replaces, input-only pilots.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5314, watch: null, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const results = []
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
    errors = []
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.click('#enter')
  const grid = await p.evaluate(async () => {
    const { registry } = await import('/src/BossConfig.ts')
    const { validate, levels, saveKey } = await import('/src/HuntRecords.ts')
    const { divine } = await import('/src/Gear.ts')
    const g = game
    g.renderer.setAnimationLoop(null)
    g.input.lock = () => {}
    const ids = registry.map((b) => b.id)
    window.profile = (tier) => {
      const s = validate({
        version: 3,
        unlocked: ids,
        first: ids,
        wallet: [0, 0, 0, [0, 23800, 132300][tier]],
      })
      const a = s.growth
      if (tier === 2) {
        for (const [i, id] of divine.entries()) {
          const uid = 'i' + ++a.serial
          a.items.push({ uid, id, plus: 10, lock: false, fav: false })
          a.kit.ids[[0, 6, 7, 8, 9, 10][i]] = uid
        }
        a.ranks = Array.from({ length: 20 }, (_, i) => (i < 16 ? 3 : i === 16 ? 1 : 0))
      }
      if (tier === 1) {
        a.items.forEach((x) => (x.plus = 5))
        a.ranks = [3, 2, 0, 0, 0, 3, 2, 0, 0, 0, 3, 2, 0, 0, 0, 3, 1, 0, 0, 0]
      }
      localStorage.setItem(saveKey, JSON.stringify(s))
      g.hunt.records.settings({})
    }
    return { ids, levels }
  })
  for (const tier of [0, 1, 2]) {
    await p.evaluate((tier) => profile(tier), tier)
    for (const id of grid.ids)
      for (const level of grid.levels) {
        const result = await p.evaluate(
          ({ id, level, tier }) => {
            const g = game,
              h = g.hunt,
              c = g.combat,
              d = c.damage,
              s = c.destruction,
              r = h.records,
              p = g.player
            const check = (cond, what) => {
              if (!cond) throw Error([id, level, tier, h.phase, h.state, what].join(' '))
            }
            const click = (a) => document.querySelector('[data-action="' + a + '"]').click()
            g.change('title')
            document.querySelector('#hunt').click()
            for (const k of ['level-' + level, id, tier ? 'open' : 'standard', 'brief', 'start']) click(k)
            const load = () => {
              g.input.jump = true
              g.advance(1.05)
              check(h.fighting && h.phase === 1 && h.boss.id === id && g.ai.level === level, 'launch')
              check(r.snapshot.level === [1, 20, 50][tier], 'level ' + r.snapshot.level)
              check(p.survival.gear.build.pieces === (tier === 2 ? 6 : 0), 'set')
              check(
                g.titan.anchors.some((a) => a.active) && p.position.toArray().every(Number.isFinite),
                'spawn',
              )
              check(!d.open('Final') && !d.open('Primary'), 'bypass')
            }
            load()
            const wallet = JSON.stringify(r.data.wallet)
            const attempt = h.id
            p.health.value = 0
            g.advance(0.1)
            check(h.state === 'GAME_OVER' && !h.receipt && JSON.stringify(r.data.wallet) === wallet, 'death')
            click('retry')
            load()
            check(h.id !== attempt, 'retry id')
            const hp = p.health.value,
              attack = p.survival.stats.attack
            const phases = [1],
              actions = []
            const off = h.subscribe((e) => {
              if (e.type === 'ON_BOSS_PHASE_ENTER') phases.push(e.phase)
            })
            h.tainted = true
            g.ai.automatic = false
            p.health.invincible = true
            const probe = () => {
              const declared = h.config.attacks
              check(
                declared.every((k) => g.ai.selector.pool.some((a) => a.id === k)),
                'missing attack',
              )
              check(
                g.ai.selector.pool.every((a) => a.warning > 0 && a.duration > 0 && a.recovery >= 0),
                'invalid timings',
              )
              actions.push(...declared)
            }
            probe()
            s.reduce('Final')
            check(d.get('Final').fraction === 1, 'final lock')
            if (g.beast?.end) {
              for (let n = 2; n <= h.boss.phases.length; n++) {
                g.beast.end.reach(n)
                check(h.phase === n, 'end gate ' + n)
                probe()
              }
            } else {
              const goals = [...h.boss.goals]
              for (const key of goals) {
                if (id === 'storm') {
                  if (key === 'Port') s.reduce('WingArmor0')
                  if (key === 'Starboard') s.reduce('WingArmor1')
                  if (key === 'Chest') {
                    g.advance(5)
                    check(g.beast.landed, 'landing')
                  }
                }
                check(d.open(key), 'locked ' + key)
                s.reduce(key)
                s.step(3)
                h.resolve(1 / 120)
                check(d.get(key).detached, 'detach ' + key)
                if (key !== 'Head' && key !== 'Final') check(!d.open('Final'), 'premature final')
                probe()
              }
            }
            off()
            check(h.state === 'FINAL_STRIKE' && g.ai.state === 'DEFEATED', 'strike')
            check(phases.join() === h.boss.phases.map((_, i) => i + 1).join(), 'phase order ' + phases)
            for (const duration of [2, 1, 1, h.boss.collapse + 1, h.boss.victory + 1])
              h.cinema(duration, false, true)
            check(h.result && !h.receipt && JSON.stringify(r.data.wallet) === wallet, 'fixture payout')
            g.change('title')
            check(
              !p.hook.connected &&
                !g.field &&
                !g.beast &&
                !c.bombs.length &&
                !c.shots.some((x) => x.remaining > 0),
              'teardown',
            )
            return { id, level, tier, hp, attack, phases, actions: [...new Set(actions)] }
          },
          { id, level, tier },
        )
        results.push(result)
        console.log('gate', id, level, tier, result.hp, result.attack, result.actions.length)
        await writeFile('.test/matrix15.json', JSON.stringify(results))
      }
  }
  assert.equal(results.length, 96)
  assert.equal(new Set(results.flatMap((x) => x.actions)).size, 168)
  assert.deepEqual(errors, [])
  console.log('Controlled matrix OK', results.length)
} finally {
  await browser.close()
  await server.close()
}
