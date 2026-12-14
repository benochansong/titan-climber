import { audioLab } from './AudioLab'
import { catalog, bosses, divine } from './Gear'
import { calculate, caps, levelOf, points, transact } from './Progression'
import { validate } from './HuntRecords'
import type { GameEngine } from './GameEngine'

// Only imported in development with ?lab=1. Storage is an isolated, per-page Map.
export function installLab(game: GameEngine) {
  audioLab(game)
  const r = game.hunt.records
  const ui = document.createElement('div')
  ui.style.cssText = 'position:fixed;z-index:45;bottom:0;left:0;padding:6px;background:#240f13;color:#ffc491'
  ui.innerHTML =
    '<details><summary>LAB　 /　 메모리 전용 · 새로고침 시 삭제</summary><select style="position:static;width:auto">' +
    Object.values(catalog)
      .filter((d) => d.slot < 8)
      .map((d) => '<option value="' + d.id + '">' + d.name + '</option>')
      .join('') +
    '</select><input type="number" min="1" max="50" value="50"><div></div><pre style="max-height:35vh;max-width:80vw;overflow:auto"></pre></details>'
  document.body.append(ui)
  const inspect = () => {
    const g = r.data.growth
    return {
      wallet: r.data.wallet,
      points: points(r.data),
      ...calculate(g, levelOf(r.data.wallet[3]).level),
      caps,
      timers: [...game.player.survival.gear.timers],
    }
  }
  const old = () => validate({ version: 2, first: ['guardian'], wallet: [5000, 5, 90, 19000] })
  const actions: Record<string, () => unknown> = {
    '레벨 / SP': () => {
      const l = Math.min(50, Math.max(1, Math.trunc(ui.querySelector('input')!.valueAsNumber) || 1))
      r.data.wallet[3] = (l - 1) * (300 + 50 * (l - 2))
      r.data = validate(r.data)
    },
    '자원 + EXP': () => {
      r.data.wallet = [5000000, 10000, 50000, 200000]
      r.data.first = [...bosses]
      r.data.unlocked = [...bosses]
      for (const b of bosses) r.data.materials[b] = 50
    },
    '선택 지급': () => {
      const id = ui.querySelector('select')!.value
      actions['자원 + EXP']()
      if (!catalog[id].starter) transact(r.data, catalog[id].boss === undefined ? 'buy' : 'craft', id)
    },
    '전체 장비': () => {
      actions['자원 + EXP']()
      for (const d of Object.values(catalog))
        if (!d.starter && d.slot < 8 && !r.data.growth.seen.includes(d.id))
          transact(r.data, d.boss === undefined ? 'buy' : 'craft', d.id)
    },
    세트: () => {
      actions['전체 장비']()
      transact(r.data, 'build', '5')
      return divine
    },
    강화: () => {
      const x = r.data.growth.items.find((x) => x.id === ui.querySelector('select')!.value)
      if (x && catalog[x.id].slot < 7)
        x.plus = Math.max(0, Math.min(10, Math.floor(+ui.querySelector('input')!.value)))
    },
    '초기화 SP': () => r.data.growth.ranks.fill(0),
    '이관 검사': () => old(),
    '상한 검사': () => {
      const g = structuredClone(r.data.growth)
      g.ranks.fill(3)
      return calculate(g, 50)
    },
    능력치: inspect,
  }
  for (const [name, action] of Object.entries(actions)) {
    const b = document.createElement('button')
    b.textContent = name
    b.style.cssText = 'display:inline-flex;width:auto;height:32px;margin:2px;font-size:12px'
    b.onclick = () => {
      const log = ui.querySelector('pre')!
      try {
        if (r.fighting && action !== inspect) throw Error('전투 중 변경 불가')
        const result = action()
        if (!r.fighting) {
          r.saveLab()
          game.mission.workshop.home()
        }
        log.textContent = JSON.stringify(result ?? inspect(), null, 2)
      } catch (e) {
        log.textContent = String(e)
      }
    }
    ui.querySelector('div')!.append(b)
  }
}
