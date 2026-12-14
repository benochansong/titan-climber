import test from 'node:test'
import assert from 'node:assert/strict'
import { HuntRecords, saveKey, validate } from '../src/HuntRecords'
test('backup validates before confirmation, restores once and preserves the exact previous save', () => {
  const source = new HuntRecords(
    file(JSON.stringify(validate({ wallet: [999, 10, 9, 1000], first: ['guardian'] }))).db,
  )
  source.trade('save', '0', 'First')
  source.trade('upgrade', 'BLADE')
  const text = source.backup(),
    old = '{',
    f = file(old),
    r = new HuntRecords(f.db)
  assert.throws(() =>
    r.importBackup(text.replace('"plus":1', '"plus":11'), () => assert.fail('must reject before prompting')),
  )
  assert.equal(
    r.importBackup(text, () => false),
    false,
  )
  assert.equal(f.map.get(saveKey), old)
  assert.equal(
    r.importBackup(text, () => true),
    true,
  )
  assert.equal(f.map.get(saveKey + '.before-import'), old)
  assert.equal(new HuntRecords(f.db).backup(), text)
  assert.equal(r.data.growth.items[0].plus, 1)
  assert.equal(r.data.wallet[0], 699)
  f.map.set(saveKey, 'different')
  assert.throws(() => r.importBackup(text, () => true))
  assert.equal(f.map.get(saveKey), 'different')
})
function file(raw: string | null) {
  const map = new Map<string, string>()
  if (raw !== null) map.set(saveKey, raw)
  let full = false,
    denied = false
  return {
    map,
    fill() {
      full = true
    },
    deny() {
      denied = true
    },
    db: {
      getItem(k: string) {
        if (denied) throw Error('denied')
        return map.get(k) ?? null
      },
      setItem(k: string, v: string) {
        if (full) throw Error('quota')
        map.set(k, v)
      },
    },
  }
}
for (const raw of [
  '{',
  '[]',
  'null',
  '{}',
  '{"version":4,"wallet":[700]}',
  '{"version":3,"wallet":"invalid"}',
]) {
  test('preserve unreadable or newer saves on playtime and options: ' + raw, () => {
    const f = file(raw),
      r = new HuntRecords(f.db)
    r.settings({ lang: 'en' })
    r.playtime(9)
    assert.equal(f.map.get(saveKey), raw)
    assert.equal(r.local, false)
    assert.equal(r.data.campaign.played, 9)
  })
}
test('quota cannot hide existing progress or permit partial purchases', () => {
  const f = file(JSON.stringify({ version: 2, wallet: [1200, 40, 20, 650] }))
  f.fill()
  const r = new HuntRecords(f.db)
  assert.equal(r.data.wallet[0], 1200)
  assert.throws(() => r.trade('upgrade', 'BLADE'))
  assert.equal(r.data.growth.items[0].plus, 0)
})
test('read failure cannot clobber the last saved profile', () => {
  const f = file(JSON.stringify(validate({ wallet: [980] }))),
    r = new HuntRecords(f.db)
  const old = f.map.get(saveKey)
  f.deny()
  r.settings({ lang: 'en' })
  assert.equal(f.map.get(saveKey), old)
})
test('invalid inherited gear ids are ignored', () => {
  const s = validate({
    growth: {
      items: [
        { id: 'constructor', uid: 'i1' },
        { id: '__proto__', uid: 'i2' },
      ],
    },
  })
  assert.equal(s.growth.items.length, 11)
})
