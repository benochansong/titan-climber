import test from 'node:test'
import assert from 'node:assert/strict'
import { Bindings, bindings, codes, valid } from '../src/Bindings'
import { scores, themes } from '../src/DynamicMusic'
import { levels } from '../src/AudioMixer'
import { HuntRecords, validate } from '../src/HuntRecords'
import { registry } from '../src/BossConfig'
import { translate } from '../src/Localization'
import { GrappleSystem } from '../src/GrappleSystem'
import type { PlayerController } from '../src/PlayerController'
test('binds logical keys once, rejects aliases and broken saves, preserves Ctrl context', () => {
  const b = new Bindings()
  for (const code of codes) {
    assert.ok(valid(code), code)
    assert.equal(b.action(code), code)
  }
  assert.equal(b.action('ControlRight'), 'ControlLeft')
  assert.equal(b.action('ShiftRight'), 'ShiftLeft')
  b.restore({ bindgrapple: 'KeyH' })
  assert.equal(b.action('KeyH'), 'KeyF')
  assert.equal(b.action('KeyF'), '')
  for (const code of ['Escape', 'KeyE', 'F3', 'Enter', 'KeyY']) {
    b.restore({ bindgrapple: code })
    assert.equal(b.get('KeyF'), 'KeyF')
  }
})
test('old saves retain settings, playtime and progression across key changes', () => {
  let raw = JSON.stringify({ version: 3, settings: { zoom: '1.2' }, wallet: [42, 1, 3, 50] })
  const db = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s
    },
  }
  const r = new HuntRecords(db)
  const settings = { ...r.data.settings, lang: 'en', volmusic: '0', lesson: '7', bindgrapple: 'KeyH' }
  for (const k of codes) assert.ok(/^[a-z]+$/.test(bindings[k].toLowerCase()))
  r.settings(settings)
  r.playtime(4.5)
  r.playtime(3)
  r.playtime(NaN)
  const saved = validate(JSON.parse(raw))
  assert.deepEqual(saved.settings, settings)
  assert.equal(saved.campaign.played, 7.5)
  assert.deepEqual(saved.wallet, [42, 1, 3, 50])
})
test('all scores have distinct motifs, pulse, title and registered provenance', () => {
  assert.deepEqual(Object.values(levels), [80, 65, 55, 85, 80, 75, 65, 55, 80, 80, 90])
  const ids = ['menu', ...registry.map((b) => b.model)]
  for (const key of ['motif', 'beat', 'title'] as const)
    assert.equal(new Set(ids.map((id) => String(scores[id][key]))).size, 9)
  for (const id of ids) {
    assert.equal(themes[id].bus, 'MUSIC')
    assert.match(themes[id].path, /^synth:/)
    assert.ok(themes[id].license)
  }
})
test('all mission goals and boss lessons have English copy', () => {
  for (const b of registry) {
    for (const line of [
      ...b.lessons,
      ...b.briefing.split('<br>'),
      ...b.plan.split('<br>'),
      ...b.phases.map((p) => p.goal),
    ]) {
      assert.doesNotMatch(translate(line, 'en'), /[가-힣]/, line)
    }
  }
})
test('checking grapple readiness never spends the one-shot rescue battery', () => {
  const gear = { energyCost: (x: number) => x, has: () => true, timers: new Map() }
  const p = {
    height: 4,
    velocity: { y: -7 },
    climb: { active: false },
    energy: 0,
    survival: { gear, difficulty: 'NORMAL', bag: { remaining: 0 } },
  } as unknown as PlayerController
  const hook = new GrappleSystem(p)
  assert.equal(hook.blocked, '')
  assert.equal(gear.timers.size, 0)
  gear.timers.set('battery', Infinity)
  assert.equal(hook.blocked, 'LOW ENERGY')
  hook.cooldown = 1
  assert.equal(hook.blocked, 'WAIT')
  hook.jammed = true
  assert.equal(hook.blocked, 'GRAPPLE JAMMER')
})
