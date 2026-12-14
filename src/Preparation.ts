import { catalog, skills, suggest, keys, labels, flat } from './Gear'
import { calculate, levelOf, starter, preset, equipped, type Growth } from './Progression'
import type { GameEngine } from './GameEngine'
import { registry } from './BossConfig'
import { weapons } from './CombatConfig'
export function safe(text: unknown) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
function kit(game: GameEngine) {
  const r = game.hunt.records
  const basic = r.standard || game.mission.lesson
  const g = basic ? starter() : r.data.growth
  return { g, level: basic ? 1 : levelOf(r.data.wallet[3]).level, w: game.mission.weapon }
}
export function list(g: Growth) {
  return g.kit.ids.map((_, i) => equipped(g, i)).map((x) => (x ? catalog[x.id].name + ' +' + x.plus : '—'))
}
export function briefing(game: GameEngine) {
  const { g, w, level } = kit(game),
    s = calculate(g, level, w).stats
  const names = list(g)
  const effects = keys
    .filter(
      (k) =>
        s[k] &&
        [
          'hp',
          'energy',
          'grip',
          'range',
          'cold',
          'heat',
          'electric',
          'gravity',
          'wind',
          'current',
          'oxygen',
          'armor',
          'attack',
        ].includes(k),
    )
    .map((k) => labels[k] + ' ' + s[k] + (flat.includes(k) ? '' : '%'))
  return (
    '<div class="brief"><small>LV ' +
    level +
    '　 /　 ' +
    safe(preset(g)) +
    '　 ·　 ' +
    names[w] +
    '</small><p>' +
    names.slice(5).join(' · ') +
    '</p><p>' +
    effects.join('　') +
    '</p><p>스킬　' +
    (skills.flatMap((name, i) => (g.ranks[i] ? [name + ' ' + g.ranks[i]] : [])).join(' · ') || '없음') +
    '　 /　 추가 보급 선택 · 보유 수량　' +
    g.stock.map((n, i) => catalog['s' + i].name + ' ' + (g.kit.pack[i] ? '◆' + n : n)).join(' / ') +
    '</p><p>추천 장비　 ·　기본 장비로 출격 가능　 /　' +
    suggest[registry.indexOf(game.mission.selected)].map((id) => catalog[id].name).join(' · ') +
    '</p></div>'
  )
}
export function prepare(game: GameEngine) {
  const { g, level, w } = kit(game),
    r = game.hunt.records,
    p = game.player,
    s = p.survival
  s.deploy(g, level, w)
  p.hook.aim.range = s.stats.range
  p.hook.rope.maximum = s.stats.length
  const names = list(g)
  r.snapshot = { level, weapon: weapons[w].id, preset: preset(g), equipment: names, skills: [...g.ranks] }
  const f = game.beast?.end?.field
  if (f) f.oxygen = s.stats.oxygen
  if (g.stock.some((n, i) => n && g.kit.pack[i]) && r.data.unlocked.includes(game.mission.selected.id)) {
    try {
      r.trade('deploy', game.mission.selected.id)
      const extra = g.stock.map((n, i) => n - r.data.growth.stock[i])
      s.extraMed = extra[0]
      for (let j = 0; j < 4; j++) s.bag.stock[j] += extra[j]
      if (game.field) game.field.coolant += extra[4]
      if (game.beast) game.beast.hazards.heater += extra[5]
      if (f) f.capsules += extra[6]
    } catch {
      game.player.hook.message = '저장 실패 · 기본 보급만 적용'
      game.player.hook.messageTime = 5
    }
  }
  r.fighting = true
}
