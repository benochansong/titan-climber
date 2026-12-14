import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { Breakables } from '../src/Breakables'
import { Adaptive, particles, resolution } from '../src/VisualDirector'
import { CollisionSystem } from '../src/CollisionSystem'
import { ClimbingSystem } from '../src/ClimbingSystem'
import type { GameEngine } from '../src/GameEngine'
import type { Strike } from '../src/CombatConfig'
import { trim } from '../src/EquipmentVisuals'
import { starter, equipped } from '../src/Progression'
import { PlayerModel } from '../src/PlayerModel'
import { Group, Mesh } from 'three'
import { divine, catalog } from '../src/Gear'

test('AUTO spends one level at a time, ignores outliers and recovers within the configured ceiling', () => {
  const auto = new Adaptive()
  assert.deepEqual(resolution, [0.65, 0.85, 1, 1])
  assert.deepEqual(particles, [0.3, 0.6, 1, 1.5])
  const run = (ms: number, frames: number) => {
    for (let j = 0; j < frames; j++) auto.sample(ms)
  }
  run(1000, 400)
  run(33, 75)
  assert.equal(auto.debt, 0)
  run(33, 80)
  assert.equal(auto.debt, 1)
  run(33, 1600)
  assert.equal(auto.debt, 6)
  run(16.7, 800)
  assert.equal(auto.debt, 6)
  run(11, 6000)
  assert.equal(auto.debt, 0)
})

function scene(id: number, q: number) {
  const climb = new ClimbingSystem([]),
    collision = new CollisionSystem([])
  const ai = {
    action: { serial: 1, active: true, a: { kind: 'quake' } },
    hitboxes: { count: 0, radius: 5, ground: new Vector3() },
  }
  const g = {
    ai,
    titan: { anchors: climb.anchors },
    hunt: { fighting: true },
    combat: { tell() {}, destruction: { debris: { reserve() {} } } },
    world: { scene: new Scene(), burst() {} },
    player: { climb, hook: {}, collision, position: new Vector3(0, 0, 500) },
  } as unknown as GameEngine
  const land = new Breakables(g, id)
  land.quality(q, 0, 1)
  return { g, land, ai, climb, collision }
}

for (let id = 0; id < 8; id++)
  test('stage ' + id + ' swaps only the struck landmark and clears debris and anchors', () => {
    const { land, ai, climb, collision } = scene(id, 2),
      o = land.structures[0],
      a = o.anchors.at(-1)!
    const dt = 1 / 120
    land.step(dt)
    assert.ok(land.structures.every((x) => x.hp === 100))
    ai.hitboxes.ground.copy(o.root.position)
    for (let i = 0; i < 30; i++) land.step(dt)
    assert.equal(o.hp, 45)
    ai.action.serial++
    land.step(dt)
    assert.equal(o.stage, 'COLLAPSING')
    assert.equal(a.active, false)
    for (let i = 0; i < 120; i++) land.step(dt)
    assert.equal(o.stage, 'DESTROYED')
    assert.equal(land.large, 3)
    assert.equal(land.medium, 6)
    assert.ok(land.structures.slice(1).every((x) => x.hp === 100))
    assert.ok(o.anchors.slice(0, -1).every((x) => !x.active && !x.connectable))
    assert.ok(a.active && a.connectable && a.rest)
    assert.equal(climb.nearest(a.world), a)
    if (id === 4) assert.equal(a.terrain, 'WARM PLATFORM')
    if (id === 6) assert.equal(a.terrain, 'AIR POCKET PLATFORM')
    assert.ok(!collision.meshes.includes(o.proxy) && collision.feet.includes(o.ledge))
    for (let i = 0; i < 660; i++) land.step(dt)
    assert.equal(land.count, 0)
    land.dispose()
    assert.equal(climb.anchors.length + collision.meshes.length + collision.feet.length, 0)
  })

test('render budget cannot change falling physical debris or double-count one attack', () => {
  const compare = [0, 1, 2, 3].map((q) => {
    const { land } = scene(0, q)
    for (const o of land.structures) {
      for (const serial of [1, 1, 2]) {
        o.strike({ serial, weapon: 'HAMMER' } as Strike, new Vector3(1, 0, 0))
        if (serial === 1) assert.equal(o.hp, 45)
      }
    }
    for (let j = 0; j < 115; j++) land.step(1 / 120)
    const positions = land['bodies'].slice(0, 36).map((b) => b.p.toArray())
    assert.equal(land.large, 12)
    assert.equal(land.medium, 24)
    land.dispose()
    return positions
  })
  for (const v of compare) assert.deepEqual(v, compare[0])
})

test('upgrade tiers, legendary and divine skins detach cleanly without mutating inventory', () => {
  const model = new PlayerModel(),
    arms = Array.from({ length: 5 }, () => new Group()),
    growth = starter()
  const fx = { arms, tint: Array(5).fill(0) }
  const g = {
    hunt: { active: true, records: { standard: false, data: { growth } } },
    player: { model },
    combatFX: fx,
    mission: {},
  } as unknown as GameEngine
  const total = () => {
    let n = 0
    for (const x of [model.root, ...arms])
      x.traverse((m) => {
        if (m instanceof Mesh) n += m.geometry.attributes.position.count
      })
    return n
  }
  const base = total()
  const sample = () => {
    const data = JSON.stringify(growth)
    const undo = trim(g),
      v = total()
    undo?.()
    assert.equal(total(), base)
    assert.equal(JSON.stringify(growth), data)
    return v
  }
  let previous = base
  for (const plus of [3, 6, 9, 10]) {
    equipped(growth, 0)!.plus = plus
    const size = sample()
    assert.ok(size > previous)
    previous = size
  }
  equipped(growth, 0)!.plus = 0
  for (const id of ['earth', 'fire', 'storm', 'frost', 'iron', 'reaper', 'abyss', ...divine]) {
    const d = catalog[id],
      i = d.weapon ?? d.slot + 4,
      x = equipped(growth, i)!,
      before = x.id
    x.id = id
    assert.ok(sample() > base, id)
    x.id = before
  }
})
