// Run the real decision state machine with controlled positions and phase gates.
// No scripted attack IDs, fabricated cooldowns or individual score overrides.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { registry } from '../src/BossConfig.ts'
import { TitanController } from '../src/TitanController.ts'
import { TitanAIController } from '../src/TitanAIController.ts'
import { PlayerController } from '../src/PlayerController.ts'
import { ClimbingSystem } from '../src/ClimbingSystem.ts'
import { CollisionSystem } from '../src/CollisionSystem.ts'
import { CombatSystem } from '../src/CombatSystem.ts'
import { BossEncounterSystem } from '../src/BossEncounter.ts'
import { BossRig } from '../src/BossRig.ts'
import { BossField } from '../src/BossField.ts'
import { Creature } from '../src/Creature.ts'
import { Controls } from '../src/InputManager.ts'
import { Vector3 } from 'three'
const dir = '.test/selection'
await mkdir(dir, { recursive: true })
const report = []
for (const [index, boss] of registry.entries()) {
  if (process.argv[2] && !new RegExp(process.argv[2]).test(boss.id)) continue
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave)
  const ai = new TitanAIController(t, p),
    c = new CombatSystem(ai),
    h = new BossEncounterSystem(c)
  p.survival.difficulty = 'NORMAL'
  c.damage.boss = h.boss = boss
  c.reset()
  const rig = index === 1 || index === 2 ? new BossRig(c.damage) : undefined
  const field = rig ? new BossField(h) : undefined
  const b = index > 2 ? new Creature(h) : undefined
  t.reset()
  p.reset()
  ai.reset()
  b?.spawn()
  h.begin()
  h.cinema(1, true)
  t.update(0, undefined, ai)
  h.cinema(1)
  h.tainted = true
  p.health.invincible = true
  const ids = new Set(boss.phases.flatMap((ph) => ph.attacks))
  assert.equal(ids.size, index === 7 ? 28 : 20)
  const seen = new Map(),
    last = new Map()
  let active
  ai.onEvent = (event, serial, x) => {
    if (event === 'ON_ATTACK_TELEGRAPH') {
      assert.ok(h.config.attacks.includes(x.a.id) && x.warning >= 0.9)
      assert.ok((last.get(x.a.id) ?? 0) <= ai.time + 1e-6, 'cooldown ' + x.a.id)
      last.set(x.a.id, ai.time + x.a.cooldown)
      active = {
        id: x.a.id,
        phase: h.phase,
        serial,
        warning: x.warning,
        position: ai.sense.current?.zone,
        at: ai.time,
      }
    }
    if (event === 'ON_ATTACK_START') {
      assert.equal(active.serial, serial)
      assert.ok(x.elapsed >= x.warning && x.active)
      active.start = ai.time
    }
    if (event === 'ON_ATTACK_END') {
      assert.equal(active.serial, serial)
      assert.ok(active.start && x.done && x.recovery > 0)
      active.end = ai.time
      if (!seen.has(x.a.id)) seen.set(x.a.id, active)
    }
  }
  const up = new Vector3(0, 1, 0)
  function pose(key) {
    p.climb.current = undefined
    p.hook.anchor = undefined
    p.fsm.enter('IDLE')
    const [mode, x, y, z] = key
    if (mode === 'ground' || mode === 'air') {
      p.position.set(x, y, z).applyAxisAngle(up, ai.yaw).add(ai.position)
      if (mode === 'air') p.fsm.enter('FALLING')
    } else {
      const a =
        t.anchors.find((a) => a.active && a.part.name.includes(x) && (!y || a.route === y)) ??
        t.anchors.find((a) => a.active)
      if (mode === 'rope') p.hook.anchor = a
      else p.climb.current = a
      p.position.copy(a.world).addScaledVector(a.normal, 0.55)
    }
  }
  const positions = [
    ['ground', 1, 0, 16],
    ['ground', 5, 0, 8],
    ['mount', 'Calf'],
    ['mount', 'Chest', 'B'],
    ['mount', 'Chest', 'A'],
    ['mount', 'Head'],
    ['air', 6, 16, 7],
    ['rope', 'Chest'],
    ['mount', 'Shoulder'],
    ['mount', 'Wing'],
    ['mount', 'Tail'],
    ['ground', 1, 0, 4],
    ['mount', 'Knee'],
    ['mount', 'Hand'],
  ]
  const controls = new Controls()
  function inspect() {
    const phase = h.phase,
      catalog = h.config.attacks
    if (!catalog.some((k) => !seen.has(k))) return
    for (const key of rig ? [['ground', 0, 0, 12], ...positions] : positions) {
      const begin = ai.time
      while (ai.time - begin < (rig && phase === 1 ? 20 : 110) || ai.action) {
        assert.ok(ai.time - begin < 150, 'attack never ended: ' + boss.id)
        pose(key)
        ai.step(0.1)
        if (!ai.action && !catalog.some((k) => !seen.has(k))) break
      }
      if (!catalog.some((k) => !seen.has(k))) break
    }
    console.log(boss.id, phase, seen.size, 'remaining', catalog.filter((k) => !seen.has(k)).join(','))
  }
  const reduce = (id) => {
    c.destruction.reduce(id)
    c.destruction.step(3)
    h.resolve(1 / 120)
  }
  inspect()
  if (b?.end) {
    for (let phase = 2; phase < boss.phases.length; phase++) {
      b.end.reach(phase)
      assert.equal(h.phase, phase)
      inspect()
    }
  } else {
    for (const id of boss.goals.slice(0, -1)) {
      if (b?.dragon) {
        if (id === 'Port') reduce('WingArmor0')
        if (id === 'Starboard') reduce('WingArmor1')
        if (id === 'Chest')
          for (let k = 0; k < 100; k++) {
            ai.step(0.05)
            b.step(0.05, controls)
            h.resolve(0.05)
          }
      }
      const before = h.phase
      reduce(id)
      if (h.phase !== before) inspect()
    }
  }
  const row = { boss: boss.id, count: seen.size, missing: [...ids].filter((id) => !seen.has(id)) }
  console.log('SUMMARY', row)
  report.push(row)
  await writeFile(
    dir + '/' + boss.id + '.json',
    JSON.stringify({ ...row, executions: [...seen.values()] }, null, 2),
  )
  b?.dispose()
  field?.dispose()
  rig?.dispose()
}
assert.ok(report.length)
if (!process.argv[2]) assert.equal(report.length, 8)
assert.deepEqual(
  report.flatMap((r) => r.missing),
  [],
)
