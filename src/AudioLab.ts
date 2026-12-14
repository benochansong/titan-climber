import type { GameEngine } from './GameEngine'
import { levels, type Channel } from './AudioMixer'
import { scores, themes } from './DynamicMusic'
import { input } from './Settings'
import { registry } from './BossConfig'
import { el } from './HUDManager'

// Mounted only in the memory-only development save. Audio probes never mutate campaign data.
export function audioLab(g: GameEngine) {
  if (!g.hunt.records.lab) return
  const s = g.sound,
    box = document.createElement('details')
  box.style.cssText =
    'position:fixed;right:0;bottom:0;background:#061422ef;padding:12px;z-index:51;width:320px;max-height:65vh;overflow:auto'
  box.innerHTML = '<summary>LAB / AUDIO + HUD</summary><pre></pre>'
  const inspect = () => {
    const m = s.mix
    box.querySelector('pre')!.textContent = JSON.stringify(
      {
        score: s.music?.key,
        phase: s.music?.phase,
        layers: s.music?.levels,
        water: m?.underwater,
        voices: m?.voices.size,
        nodes: m ? m.nodes + 7 : 0,
        peak: m?.peak,
        assets: s.registry.size,
        init: s.initMs,
      },
      null,
      1,
    )
  }
  function button(text: string, click: () => void) {
    const b = document.createElement('button')
    b.textContent = text
    b.style.cssText =
      'display:inline-flex;font-size:12px;width:auto;margin:2px;padding:5px;height:auto;letter-spacing:0'
    b.onclick = () => {
      s.play()
      click()
      inspect()
    }
    box.append(b)
  }
  function list(names: string[]) {
    const sel = document.createElement('select')
    for (const n of names) sel.add(new Option(n, n))
    box.append(sel)
    return sel
  }
  const key = list(Object.keys(scores)),
    phase = list(['1', '2', '3', '4', '5', '6', '7'])
  button('Score', () => {
    s.music?.start(key.value)
    const p = +phase.value
    s.music?.arrange(p, 0, +!!(p % 2), +(p > 3), p > 4, p > 5, 'fight')
  })
  button('HUD', () => {
    const b = registry.find((b) => b.model === key.value)
    if (b) {
      g.change('title')
      g.mission.quick(b)
      el('campaign').querySelector<HTMLButtonElement>('[data-action=brief]')?.click()
      el('campaign').querySelector<HTMLButtonElement>('[data-action=start]')?.click()
      g.hunt.tainted = true
    }
  })
  const bus = list(Object.keys(levels))
  button('Bus', () =>
    s.fx(bus.value === 'MASTER' ? 'UI' : (bus.value as Exclude<Channel, 'MASTER'>), 'test', [
      [320, 0.5, 0.55, 'triangle'],
    ]),
  )
  const cue = list([
    'ROAR',
    'STEP',
    'BLADE',
    'HAMMER',
    'RIFLE',
    'PISTOL',
    'SPEAR',
    'HOOK',
    'RESCUE',
    'CRACK',
    'BREAK',
  ])
  const range = document.createElement('input')
  range.type = 'range'
  range.min = '-160'
  range.max = '160'
  box.append(range)
  button('Cue', () => {
    const pos = g.view.camera.position.clone()
    pos.x += +range.value
    const i = cue.selectedIndex
    if (i === 0) s.event('ROAR')
    else if (i === 1) s.step(pos)
    else if (i < 7) s.combat('ON_WEAPON_ATTACK', i - 2)
    else if (i < 9) s.event(i === 7 ? 'ON_GRAPPLE_FIRE' : 'ON_RESCUE_SUCCESS')
    else s.fracture(i === 9 ? 'ON_PART_CRACKED' : 'ON_ARMOR_DETACHED', pos)
  })
  button('Water', () => s.mix?.water(!s.mix.underwater))
  button('Priority', () => {
    for (let i = 0; i < 70; i++) s.fx('AMBIENCE', 'stress' + i, [[144, 0.6, 0.012]])
    s.alarm('test')
  })
  button('Info', () => console.table([...Object.values(themes), ...s.registry.values()]))
  button('HP / GRIP', () => {
    g.player.health.value = g.player.grip.value = g.player.health.value > 20 ? 9 : 100
  })
  button('KO / EN', () => {
    input('lang').value = input('lang').value === 'ko' ? 'en' : 'ko'
    g.mission.settings.apply()
  })
  button('Scale', () => {
    input('uisize').value = input('uisize').value === '1' ? '1.2' : '1'
    g.mission.settings.apply()
  })
  button('Long text', () => g.guide.notice('TEST　' + scores.god.title.repeat(5), 5))
  document.body.append(box)
  box.ontoggle = () => {
    if (box.open) inspect()
  }
}
