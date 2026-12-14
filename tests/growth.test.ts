import test from 'node:test'
import assert from 'node:assert/strict'
import { HuntRecords, validate, saveKey, type Stats } from '../src/HuntRecords'
import { catalog, divine, costs, skills, bosses } from '../src/Gear'
import { levelOf, calculate, points, transact, Loadout } from '../src/Progression'
import { stone, registry } from '../src/BossConfig'
import { SurvivalSystem } from '../src/SurvivalSystem'
import { ShakePattern } from '../src/ShakePattern'
function rich() {
  return validate({
    wallet: [1000000, 5000, 10000, 200000],
    first: bosses,
    materials: Object.fromEntries(bosses.map((b) => [b, 10])),
  })
}
const win = {
  level: 'NORMAL',
  broken: ['Final'],
  exposed: true,
  time: 100,
  combat: 50,
  weak: 0,
  distance: 1,
  peak: 10,
  combo: 0,
  rescues: 0,
  falls: 0,
  retries: 0,
} as Stats
test('v2 backup, 8 boss curve, spent materials stay spent, repeated saves do not award extra SP', () => {
  const files = new Map([
    [saveKey, JSON.stringify({ version: 2, wallet: [0, 0, 0, 800], first: ['guardian'] })],
  ])
  const r = new HuntRecords({
    getItem: (k) => files.get(k) ?? null,
    setItem: (k, v) => {
      files.set(k, v)
    },
  })
  assert.ok(files.has(saveKey + '.pre12'))
  assert.equal(points(r.data), 2)
  assert.equal(r.data.materials.guardian, 1)
  r.trade('learn', '5')
  r.data.materials.guardian = 0
  assert.equal(validate(r.data).materials.guardian, 0)
  assert.equal(points(validate(r.data)), 1)
  const h = new HuntRecords()
  for (const b of registry) assert.ok(h.grant(b.id, b, win, 49)?.first)
  assert.equal(h.data.wallet[3], 23800)
  assert.equal(points(h.data), 19)
  assert.equal(levelOf(299).level, 1)
  assert.equal(levelOf(132300).level, 50)
  assert.equal(h.grant('guardian', stone, win, 49), undefined)
  assert.deepEqual(h.grant('repeat', stone, win, 49)?.reward, [600, 0, 7, 350])
})
test('stale tab, storage failure, invalid IDs and failed purchases do not partially apply', () => {
  let raw = JSON.stringify(rich()),
    fail = false
  const db = {
    getItem: () => raw,
    setItem: (_: string, v: string) => {
      if (fail) throw Error()
      raw = v
    },
  }
  const r = new HuntRecords(db),
    other = new HuntRecords(db)
  r.trade('buy', 'speed')
  assert.throws(() => other.trade('buy', 'speed'))
  const before = structuredClone(r.data)
  fail = true
  for (const [k, id] of [
    ['buy', 'grip'],
    ['craft', 'earth'],
    ['upgrade', 'BLADE'],
    ['learn', '5'],
  ] as const)
    assert.throws(() => r.trade(k, id))
  assert.deepEqual(before, r.data)
  r.fighting = true
  fail = false
  assert.throws(() => r.trade('upgrade', 'BLADE'))
  r.fighting = false
  assert.throws(() => r.trade('buy', '__proto__'))
  const bad = validate({
    growth: { items: [{ id: 'BLADE', uid: 'BLADE', plus: 11 }], ranks: [-3, 10, 1] },
    wallet: [-12],
  })
  assert.equal(bad.growth.items[0].plus, 0)
  assert.throws(() => transact(bad, 'buy', 'grip'))
  assert.equal(points(bad), 0)
})
for (const name of [
  'BLADE',
  'HAMMER',
  'RIFLE',
  'PISTOL',
  'SPEAR',
  'hunter',
  'basic',
  'standard',
  'titan',
  'core',
]) {
  test('upgrade curve, milestones and spending ' + name, () => {
    const s = rich(),
      g = s.growth
    for (let i = 0; i < 10; i++) {
      const before = [...s.wallet]
      transact(s, 'upgrade', name)
      assert.deepEqual(
        before.slice(0, 3).map((n, j) => n - s.wallet[j]),
        costs[i],
      )
      const d = catalog[name],
        a = calculate(g, 1, d.weapon).stats
      if (!d.slot) assert.equal(a.attack, (i + 1) * 5)
      if (name === 'titan') {
        assert.equal(a.range, 42 + i * 2)
        assert.equal(a.length, 47.5 + 2.5 * i)
        assert.equal(a.shot, 2 * (i + 1))
      }
    }
    assert.throws(() => transact(s, 'upgrade', name))
    assert.ok(validate(s).growth.maxed.includes(name))
  })
}
test('eight boss recipes, nonstacking modules, active weapon set 2/4/6 and breakpoints', () => {
  const s = rich(),
    g = s.growth
  for (const d of Object.values(catalog).filter((x) => x.boss !== undefined)) {
    const b = bosses[d.boss!],
      n = s.materials[b]
    transact(s, 'craft', d.id)
    assert.equal(s.materials[b], n - 1)
    if (d.rarity === 4) {
      transact(s, 'equip', g.items.at(-1)!.uid)
      const count = divine.indexOf(d.id) + 1,
        v = calculate(g, 50)
      assert.equal(v.pieces, count)
      assert.equal(v.set.hp, count >= 2 ? 10 : undefined)
      assert.equal(v.set.shot, count >= 4 ? 10 : undefined)
    }
  }
  assert.equal(calculate(g, 50).stats.drive, 12)
  assert.equal(calculate(g, 50, 1).stats.drive, 0)
  for (let i = 0; i < 12; i++) {
    transact(s, 'buy', 'm' + i)
    const x = g.items.at(-1)!
    transact(s, 'equip', x.uid, '11')
    assert.throws(() => transact(s, 'equip', x.uid, '12'))
  }
})
test('independent copies, preset repair, locking, sale and salvage protect the collection', () => {
  const s = rich(),
    g = s.growth
  for (let i = 0; i < 2; i++) transact(s, 'buy', 'speed')
  const a = g.items.at(-2)!,
    b = g.items.at(-1)!
  transact(s, 'upgrade', a.uid)
  assert.equal(b.plus, 0)
  transact(s, 'equip', a.uid)
  transact(s, 'save', '7', 'FROST')
  assert.throws(() => transact(s, 'sell', a.uid))
  transact(s, 'remove', a.uid)
  transact(s, 'lock', a.uid)
  assert.throws(() => transact(s, 'salvage', a.uid))
  transact(s, 'lock', a.uid)
  transact(s, 'salvage', a.uid)
  transact(s, 'sell', b.uid)
  transact(s, 'load', '7')
  assert.equal(g.kit.ids[8], 'standard')
  assert.ok(g.presets[7]?.missing)
  assert.ok(validate(s).growth.seen.includes('speed'))
  assert.throws(() => transact(s, 'sell', 'BLADE'))
})
for (let j = 0; j < 4; j++)
  test('tree ' + j + ' progression, prerequisites, cap, respec', () => {
    const s = rich()
    assert.throws(() => transact(s, 'learn', String(j * 5 + 1)))
    for (let k = 0; k < 5; k++) {
      const id = String(j * 5 + k)
      for (let n = 0; n < 3; n++) transact(s, 'learn', id)
      assert.throws(() => transact(s, 'learn', id))
    }
    assert.equal(skills.length, 20)
    assert.equal(points(s), 34)
    transact(s, 'reset', '')
    assert.equal(points(s), 49)
    assert.equal(s.wallet[0], 1e6)
    transact(s, 'learn', '0')
    transact(s, 'reset', '')
    assert.equal(s.wallet[0], 999500)
  })
test('last grip, second chance and battery are limited; max stats, caps and energy floor', () => {
  const s = rich(),
    g = s.growth,
    sv = new SurvivalSystem(new ShakePattern())
  g.ranks.fill(3)
  sv.deploy(g, 50, 0)
  assert.equal(sv.stats.hp, 179)
  assert.equal(sv.stats.grip, 153.4)
  assert.equal(sv.energy, 129.4)
  sv.damage(300, 'TITAN_ATTACK_DAMAGE')
  assert.equal(sv.health.value, 12)
  sv.health.tick(5)
  sv.damage(300, 'TITAN_ATTACK_DAMAGE')
  assert.equal(sv.health.value, 0)
  const gear = new Loadout()
  for (const k of ['last', 'battery', 'oxygen']) {
    assert.ok(gear.trigger(k))
    gear.tick(100)
    assert.ok(!gear.trigger(k))
  }
  gear.stats.power = 65
  gear.stats.shot = 20
  assert.equal(gear.energyCost(10, 'shot'), 4)
})
