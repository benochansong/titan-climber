import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const dir = '.test/audio14'
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5299 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.setDefaultTimeout(16000)
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.game?.renderer.info.render.calls)
  await p.click('#enter')
  await p.waitForFunction(() => game.sound.mix?.ctx.state === 'running')
  await p.evaluate(async () => {
    const g = game,
      m = g.sound.mix,
      c = m.ctx
    g.renderer.setAnimationLoop(null)
    g.input.lock = () => {}
    const recorder =
      'class Capture extends AudioWorkletProcessor{process(inputs){const input=inputs[0];if(input[0])this.port.postMessage(input);return true}}registerProcessor("capture",Capture)'
    const url = URL.createObjectURL(new Blob([recorder], { type: 'text/javascript' }))
    await c.audioWorklet.addModule(url)
    URL.revokeObjectURL(url)
    window.capture = new AudioWorkletNode(c, 'capture')
    window.clearSamples = () => {
      window.frames14 = []
    }
    clearSamples()
    capture.port.onmessage = (e) => frames14.push(e.data)
    m.output.connect(capture).connect(c.destination)
    window.readout = () => {
      let peak = 0,
        left = 0,
        right = 0,
        n = 0
      for (const [l, r = l] of frames14)
        for (let i = 0; i < l.length; i++) {
          peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
          left += l[i] ** 2
          right += r[i] ** 2
          n++
        }
      return {
        peak,
        rms: Math.sqrt((left + right) / (2 * n)),
        left: Math.sqrt(left / n),
        right: Math.sqrt(right / n),
        n,
      }
    }
    window.sample = () => {
      const n = frames14.length * 128
      const data = new ArrayBuffer(n * 4 + 44),
        v = new DataView(data)
      function word(o, str) {
        for (const a of str) v.setUint8(o++, a.charCodeAt(0))
      }
      word(0, 'RIFF')
      v.setUint32(4, n * 4 + 36, true)
      word(8, 'WAVEfmt ')
      v.setUint32(16, 16, true)
      v.setUint16(20, 1, true)
      v.setUint16(22, 2, true)
      v.setUint32(24, c.sampleRate, true)
      v.setUint32(28, c.sampleRate * 4, true)
      v.setUint16(32, 4, true)
      v.setUint16(34, 16, true)
      word(36, 'data')
      v.setUint32(40, n * 4, true)
      let pos = 44
      for (const [l, r = l] of frames14)
        for (let i = 0; i < 128; i++)
          for (const s of [l[i], r[i]]) {
            v.setInt16(pos, Math.min(1, Math.max(-1, s)) * 32767, true)
            pos += 2
          }
      let raw = ''
      for (let i = 0; i < data.byteLength; i += 8192)
        raw += String.fromCharCode(...new Uint8Array(data, i, Math.min(data.byteLength - i, 8192)))
      return btoa(raw)
    }
  })
  const write = async (name) =>
    await writeFile(dir + '/' + name + '.wav', Buffer.from(await p.evaluate(() => sample()), 'base64'))
  await p.waitForTimeout(4200)
  await write('menu')
  await p.evaluate(() => {
    game.sound.reset()
    game.sound.mix.listen(game.view.camera)
  })
  const spatial = async (x) => {
    await p.waitForTimeout(300)
    await p.evaluate((x) => {
      clearSamples()
      const g = game
      g.sound.fx(
        'TITAN',
        'direction',
        [[320, 0.29, 0.55]],
        g.view.camera.position
          .clone()
          .addScalar(0)
          .setX(g.view.camera.position.x + x),
      )
    }, x)
    await p.waitForTimeout(360)
    return p.evaluate(() => readout())
  }
  const a = await spatial(-12),
    b = await spatial(12),
    far = await spatial(132)
  console.log('spatial', a, b, far)
  assert.ok(a.left > a.right && b.left < b.right && b.rms > far.rms * 2)
  await p.evaluate(() => {
    const g = game
    const d = g.hunt.records.data
    d.unlocked = ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god']
    localStorage.setItem('titan-climber.hunt', JSON.stringify(d))
    g.change('title')
  })
  const results = []
  for (const boss of ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god']) {
    const info = await p.evaluate((id) => {
      const g = game,
        h = g.hunt,
        s = g.sound,
        m = s.mix
      const click = (a) => document.querySelector('[data-action="' + a + '"]').click()
      document.querySelector('#hunt').click()
      click(id)
      click('standard')
      click('brief')
      const t = performance.now()
      click('start')
      const load = performance.now() - t
      g.input.jump = true
      g.advance(1.1)
      clearSamples()
      s.tick()
      g.hud.update(g.player, g.ai)
      g.integrity.update()
      g.hookHUD.update(g.player, g.view)
      g.combatHUD.update()
      g.guide.tick()
      g.mission.update(0.016)
      g.visual.draw(0.016)
      g.renderer.render(g.world.scene, g.view.camera)
      if (!h.fighting || s.music.key !== h.boss.model) throw Error(id + ' not live')
      const initial = s.music.levels.slice()
      s.event('ROAR')
      let peak = 0,
        frames = 0,
        ui = 0,
        nodes = 0
      window.counter = setInterval(() => {
        s.tick()
        const t = performance.now()
        g.hud.update(g.player, g.ai)
        g.integrity.update()
        g.hookHUD.update(g.player, g.view)
        g.combatHUD.update()
        g.mission.update(0.016)
        g.guide.tick()
        ui += performance.now() - t
        frames++
        peak = Math.max(peak, m.voices.size)
        nodes = Math.max(nodes, m.nodes + 7)
      }, 32)
      window.metrics = () => ({
        peak,
        nodes,
        ui: ui / frames,
        frames,
        voices: m.voices.size,
        memory: performance.memory?.usedJSHeapSize,
      })
      return { id, key: s.music.key, initial, load }
    }, boss)
    await p.waitForTimeout(650)
    await p.screenshot({ path: dir + '/' + boss + '.jpg', quality: 90 })
    const phase = await p.evaluate(() => {
      const g = game,
        h = g.hunt,
        s = g.sound
      if (g.beast?.ocean) {
        g.player.field.submerged = true
        s.tick()
        if (!s.mix.underwater) throw Error('water')
        g.player.field.submerged = false
        s.tick()
        if (s.mix.underwater) throw Error('surface')
      }
      if (g.beast?.divine) {
        g.player.field.gravity.mode = 'REVERSE'
        s.tick()
        if (!s.registry.has('CINEMATICgravity')) throw Error('gravity')
      }
      h.tainted = true
      h.phase = h.boss.phases.length - 1
      h.rage(100)
      s.tick()
      return s.music.levels.slice()
    })
    assert.notDeepEqual(phase, info.initial)
    await p.waitForTimeout(boss === 'god' ? 4000 : 1350)
    const r = await p.evaluate(() => {
      clearInterval(counter)
      return { ...metrics(), signal: readout() }
    })
    if (['guardian', 'god'].includes(boss)) await write(boss)
    console.log(JSON.stringify({ ...info, ...r, phase }))
    assert.ok(r.signal.rms > 0.001 && r.signal.peak < 1 && r.peak <= 64)
    results.push({ ...info, ...r, phase })
    await p.evaluate(() => {
      game.change('title')
      if ([...game.sound.mix.voices].some((v) => v.bus !== 'MUSIC')) throw Error('stale sources')
    })
  }
  assert.equal(new Set(results.map((x) => x.key)).size, 8)
  await writeFile(dir + '/metrics.json', JSON.stringify(results, null, 2))
  const stress = await p.evaluate(() => {
    const g = game,
      m = g.sound.mix
    g.sound.reset()
    for (let j = 0; j < 100; j++) g.sound.fx('AMBIENCE', 'crowd' + j, [[480, 0.28, 0.03]])
    g.sound.alarm('test')
    const cap = m.voices.size,
      stolen = m.stolen,
      duck = m.duckUntil > m.now
    g.sound.reset()
    return [cap, stolen, duck, m.voices.size]
  })
  assert.deepEqual(stress.slice(2), [true, 0])
  assert.ok(stress[0] === 64 && stress[1] > 0)
  console.log('priority and cleanup', stress)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
