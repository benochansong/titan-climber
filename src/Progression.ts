import {
  catalog,
  keys,
  skills,
  perRank,
  requirements,
  costs,
  templates,
  bosses,
  upgrades,
  milestones,
  supplies,
  divine,
  type Key,
  type Mods,
  type Cost,
  type Def,
} from './Gear'
import { weapons } from './CombatConfig'
import type { Save } from './HuntRecords'

export const growth = { limit: 50, first: 300, step: 100, hp: 1, grip: 0.6, energy: 0.6 }
export function levelOf(exp: number) {
  let level = 1,
    need = growth.first
  while (level < growth.limit && exp >= need) {
    exp -= need
    level++
    need += growth.step
  }
  return {
    level,
    exp,
    need,
    title: ['NOVICE HUNTER', 'ADVANCED HUNTER', 'ELITE HUNTER', 'TITAN MASTER', 'TITAN CONQUEROR'][
      Math.floor((level - 1) / 10)
    ],
  }
}
const zeros = (n: number) => Array<number>(n).fill(0)
export type Piece = { uid: string; id: string; plus: number; lock: boolean; fav: boolean }
const piece = (id: string, uid = id): Piece => ({ uid, id, plus: 0, lock: false, fav: false })
export type Outfit = { main: number; ids: string[]; pack: number[] }
// 0..4 weapon variants, then helmet, suit, gloves, boots, hook, core and modules
const initial = (): Outfit => ({
  main: 0,
  ids: [...weapons.map((w) => w.id), 'visor', 'hunter', 'basic', 'standard', 'titan', 'core', '', ''],
  pack: zeros(7),
})
export type Preset = { name: string; kit: Outfit; missing?: boolean }
export type Run = {
  level: number
  weapon: string
  time: number
  grade: string
  score: number
  preset: string
  equipment: string[]
  skills: number[]
  difficulty: string
}
export function starter() {
  const kit = initial()
  return {
    kit,
    items: kit.ids.filter(Boolean).map((id) => piece(id)),
    serial: 0,
    stock: zeros(7),
    ranks: zeros(20),
    resets: 0,
    presets: Array<Preset | null>(8).fill(null),
    seen: kit.ids.filter(Boolean),
    maxed: [] as string[],
    awards: [] as string[],
    log: {} as Record<string, number>,
    runs: {} as Record<string, { fast: Run; best: Run }>,
  }
}
export type Growth = ReturnType<typeof starter>
export function points(s: Save) {
  return levelOf(s.wallet[3]).level - 1 - s.growth.ranks.reduce((n, v) => n + v, 0)
}
export const preset = (g: Growth) =>
  g.presets.find((x) => x && JSON.stringify(x.kit) === JSON.stringify(g.kit))?.name ?? 'CUSTOM'
export const achievements = [
  'FIRST UPGRADE',
  'MASTER FORGER',
  'PERFECT WEAPON',
  'ELITE CLIMBER',
  'SKY MASTER',
  'TITAN VETERAN',
  'MAX LEVEL',
  'LEGENDARY COLLECTOR',
  'DIVINE FORGER',
  'DIVINE CONQUEROR',
  'NIGHTMARE MASTER',
]
export function award(s: Save) {
  const g = s.growth,
    l = levelOf(s.wallet[3]).level
  const test = [
    g.items.some((x) => x.plus > 0),
    g.seen.some((id) => catalog[id].rarity === 3),
    g.maxed.some((id) => !catalog[id].slot),
    g.ranks.slice(5, 10).includes(3),
    g.ranks.slice(10, 15).includes(3),
    l >= 30,
    l === 50,
    Object.values(catalog)
      .filter((d) => d.rarity === 3)
      .every((d) => g.seen.includes(d.id)),
    divine.some((id) => g.seen.includes(id)),
    divine.every((id) => g.seen.includes(id)),
    bosses.every((id) => s.records[id + '-NIGHTMARE']),
  ]
  const added = achievements.filter((a, i) => test[i] && !g.awards.includes(a))
  g.awards.push(...added)
  return added
}
export function equipped(g: Growth, slot: number) {
  return g.items.find((x) => x.uid === g.kit.ids[slot])
}
function fits(d: Def, i: number) {
  return i < 5 ? d.weapon === i : d.slot === Math.min(7, i - 4)
}
export function slotOf(d: Def, g: Growth) {
  return d.weapon ?? (d.slot === 7 && g.kit.ids[11] && !g.kit.ids[12] ? 12 : d.slot + 4)
}
function repair(g: Growth, k?: Outfit) {
  const out = initial()
  if (!k) return out
  if (Number.isInteger(k.main) && weapons[k.main]) out.main = k.main
  out.pack = out.pack.map((_, i) => (k.pack?.[i] === 1 ? 1 : 0))
  out.ids.forEach((_, i) => {
    const item = g.items.find((x) => x.uid === k.ids?.[i])
    if (
      item &&
      fits(catalog[item.id], i) &&
      !(i === 12 && item.id === g.items.find((x) => x.uid === out.ids[11])?.id)
    )
      out.ids[i] = item.uid
    else if (i >= 5 && k.ids?.[i] === '') out.ids[i] = ''
  })
  return out
}
const count = (n: number, max = 1e12) => (Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0)
export function restore(s: Save, v?: Growth) {
  const g = (s.growth = starter())
  if (v) {
    g.serial = count(v.serial)
    g.resets = count(v.resets)
    g.stock = g.stock.map((_, i) => count(v.stock?.[i]))
    for (const x of Array.isArray(v.items) ? v.items : []) {
      if (!x || typeof x.id !== 'string' || !Object.hasOwn(catalog, x.id) || catalog[x.id].slot === 8)
        continue
      let a = g.items.find((y) => y.uid === x.uid)
      if (a) {
        if (x.id !== a.id) continue
      } else {
        if (catalog[x.id].starter || !/^i[0-9]{1,12}$/.test(x.uid) || typeof x.uid !== 'string') continue
        g.serial = Math.max(g.serial, +x.uid.slice(1))
        g.items.push((a = piece(x.id, x.uid)))
      }
      a.plus = catalog[x.id].slot === 7 ? 0 : count(x.plus, 10)
      a.fav = x.fav === true
      a.lock = x.lock === true
    }
    g.kit = repair(g, v.kit)
    g.presets = g.presets.map((_, i) => {
      const p = v.presets?.[i]
      return p && typeof p.name === 'string'
        ? { name: p.name.slice(0, 24), kit: repair(g, p.kit), missing: p.missing === true }
        : null
    })
    const { level } = levelOf(s.wallet[3])
    for (let i = 0; i < 20; i++)
      if (level >= requirements[i % 5] && (!(i % 5) || g.ranks[i - 1]))
        g.ranks[i] = Math.min(points(s), count(v.ranks?.[i], 3))
    for (const k of ['seen', 'maxed', 'awards'] as const)
      g[k] = (k === 'awards' ? achievements : Object.keys(catalog)).filter(
        (a) => (Array.isArray(v[k]) && v[k].includes(a)) || (k === 'seen' && g.items.some((x) => x.id === a)),
      )
    for (const [id, n] of Object.entries(v.log ?? {})) if (/^[a-z]+\.[\w]+$/.test(id)) g.log[id] = count(n)
    for (const [id, r] of Object.entries(v.runs ?? {}))
      if (
        /^(STANDARD|OPEN)-[a-z]+-[A-Z]+$/.test(id) &&
        [r?.fast, r?.best].every(
          (x) =>
            x &&
            Number.isFinite(x.time) &&
            x.time > 0 &&
            Number.isFinite(x.score) &&
            x.score >= 0 &&
            x.score <= 100 &&
            Number.isInteger(x.level) &&
            x.level >= 1 &&
            x.level <= 50 &&
            [x.weapon, x.preset, x.grade, x.difficulty].every(
              (v) => typeof v === 'string' && v.length <= 50,
            ) &&
            Array.isArray(x.equipment) &&
            x.equipment.length <= 13 &&
            x.equipment.every((v) => typeof v === 'string' && v.length <= 120) &&
            Array.isArray(x.skills) &&
            x.skills.length <= 20 &&
            x.skills.every((v) => Number.isInteger(v) && v >= 0 && v <= 3),
        )
      )
        g.runs[id] = r
  }
  award(s)
}
export const caps: Mods = {
  armor: 60,
  impact: 60,
  fall: 75,
  heat: 65,
  cold: 65,
  electric: 65,
  hold: 60,
  power: 60,
  climb: 50,
  reel: 75,
  range: 45,
  shot: 60,
  combat: 60,
  boost: 60,
  gravity: 65,
  shake: 60,
  shock: 60,
  drain: 60,
  slip: 65,
  wind: 65,
  current: 65,
  critical: 25,
  ice: 60,
}
export function calculate(g: Growth, level: number, w = g.kit.main) {
  const base: Mods = { hp: 100, grip: 100, energy: 100, oxygen: 100, range: 40, length: 45, critDamage: 25 }
  const lvl: Mods = {
    hp: (level - 1) * growth.hp,
    grip: (level - 1) * growth.grip,
    energy: (level - 1) * growth.energy,
  }
  const kit: Mods = {},
    plus: Mods = {},
    learned: Mods = {},
    set: Mods = {}
  const add = (target: Mods, e: Mods, n = 1) => {
    for (const k of Object.keys(e) as Key[]) target[k] = (target[k] ?? 0) + e[k]! * n
  }
  const active: string[] = []
  let pieces = 0
  g.kit.ids.forEach((_, i) => {
    if (i < 5 && i !== w) return
    const x = equipped(g, i)
    if (!x) return
    const d = catalog[x.id]
    active.push(x.id)
    if (d.rarity === 4) pieces++
    add(kit, d.mods)
    if (x.plus) add(plus, upgrades[d.slot], x.plus)
    if (!d.slot)
      milestones[w].forEach((m, j) => {
        if (x.plus >= 3 * (j + 1)) add(plus, m)
      })
  })
  g.ranks.forEach((n, i) => add(learned, perRank[i], n))
  if (pieces >= 2) add(set, { hp: 10, grip: 10 })
  if (pieces >= 4) add(set, { hold: 10, shot: 10, shock: 10 })
  if (pieces >= 6) add(set, { drive: 12, air: 20, gravity: 20, rescue: 1 })
  const stats = {} as Record<Key, number>
  for (const k of keys) {
    let n = [lvl, kit, plus, learned, set].reduce((a, x) => a + (x[k] ?? 0), 0)
    if (caps[k]) n = Math.min(n, caps[k]!)
    stats[k] = Math.round(((base[k] ?? 0) + n) * 100) / 100
  }
  return { stats, active, pieces, base, lvl, kit, plus, learned, set }
}
export class Loadout {
  builds = weapons.map((_, w) => calculate(starter(), 1, w))
  index = 0
  get build() {
    return this.builds[this.index]
  }
  get stats() {
    return this.build.stats
  }
  has(id: string) {
    return this.build.active.includes(id)
  }
  timers = new Map<string, number>()
  trigger(id: string, seconds = Infinity) {
    if (this.timers.has(id)) return false
    this.timers.set(id, seconds)
    return true
  }
  tick(dt: number) {
    for (const [id, t] of this.timers)
      if (t <= dt) this.timers.delete(id)
      else if (isFinite(t)) this.timers.set(id, t - dt)
  }
  configure(g: Growth, level: number, w: number) {
    this.builds = weapons.map((_, i) => calculate(g, level, i))
    this.index = w
    this.timers.clear()
  }
  energyCost(n: number, kind: 'combat' | 'shot' | 'boost' | 'power' = 'power') {
    const a = this.stats
    return n * (1 - Math.min(60, a.power + (kind === 'power' ? 0 : a[kind])) / 100)
  }
}
export const sumCosts = (n: number) =>
  costs.slice(0, n).reduce((a, c) => a.map((v, i) => v + c[i]) as Cost, [0, 0, 0] as Cost)
export function returns(x: Piece) {
  const d = catalog[x.id],
    spent = sumCosts(x.plus).map((n, i) => n + d.cost[i])
  return [Math.floor(spent[0] * 0.35), Math.floor(spent[1] * 0.4), Math.floor(spent[2] * 0.5)]
}
export function shortage(s: Save, c: Cost) {
  return c
    .map((n, i) => (n > s.wallet[i] ? ['CR', 'CORE', 'FRAG'][i] + ' ' + (n - s.wallet[i]) : ''))
    .filter(Boolean)
    .join(' · ')
}
export function locked(s: Save, d: Def) {
  const b = d.boss ?? d.gate
  return b !== undefined && !s.first.includes(bosses[b])
    ? bosses[b].toUpperCase() + ' 처치 필요'
    : d.boss !== undefined && !s.materials[bosses[b!]]
      ? bosses[b!].toUpperCase() + ' 고유 재료 1 필요'
      : shortage(s, d.cost)
}
export function equip(g: Growth, x: Piece, slot = slotOf(catalog[x.id], g)) {
  if (!fits(catalog[x.id], slot) || slot < 0 || slot > 12) throw Error('슬롯 불일치')
  if (slot >= 11 && equipped(g, 23 - slot)?.id === x.id) throw Error('동일 모듈 중복 불가')
  g.kit.ids[slot] = x.uid
  if (slot < 5) g.kit.main = slot
}
export type Action =
  | 'buy'
  | 'craft'
  | 'upgrade'
  | 'sell'
  | 'salvage'
  | 'equip'
  | 'remove'
  | 'fav'
  | 'lock'
  | 'pack'
  | 'deploy'
  | 'learn'
  | 'reset'
  | 'save'
  | 'load'
  | 'build'
export function transact(s: Save, action: Action, id: string, arg = '') {
  const g = s.growth,
    i = Number(id),
    d = catalog[id],
    x = g.items.find((a) => a.uid === id)
  let msg = '적용 완료'
  function pay(cost: Cost) {
    const missing = shortage(s, cost)
    if (missing) throw Error('부족 · ' + missing)
    cost.forEach((n, i) => (s.wallet[i] -= n))
  }
  switch (action) {
    case 'buy':
    case 'craft': {
      if (!d || d.starter || (action === 'craft') !== (d.boss !== undefined)) throw Error('잘못된 거래')
      const reason = locked(s, d)
      if (reason) throw Error(reason)
      pay(d.cost)
      if (d.boss !== undefined) s.materials[bosses[d.boss]]--
      if (d.slot === 8) {
        const j = +id.slice(1)
        g.stock[j]++
        g.kit.pack[j] = 1
      } else {
        g.items.push(piece(id, 'i' + ++g.serial))
        if (!g.seen.includes(id)) g.seen.push(id)
      }
      msg = d.name + ' 획득'
      break
    }
    case 'pack':
      if (!supplies[i]) throw Error('품목 오류')
      g.kit.pack[i] = 1 - g.kit.pack[i]
      break
    case 'deploy':
      g.stock = g.stock.map(
        (n, j) => n - (n && g.kit.pack[j] && (j < 4 || ['magma', 'frost', 'abyss'][j - 4] === id) ? 1 : 0),
      )
      break
    case 'learn':
      if (
        !skills[i] ||
        g.ranks[i] >= 3 ||
        points(s) < 1 ||
        levelOf(s.wallet[3]).level < requirements[i % 5] ||
        (i % 5 && !g.ranks[i - 1])
      )
        throw Error('해금 조건 미달')
      g.ranks[i]++
      break
    case 'reset':
      if (!g.ranks.some(Boolean)) throw Error('반환할 포인트 없음')
      if (g.resets) pay([500, 0, 0])
      g.resets++
      g.ranks.fill(0)
      break
    case 'save':
    case 'load': {
      if (!Number.isInteger(i) || i < 0 || i >= 8) throw Error('프리셋 오류')
      if (action === 'save')
        g.presets[i] = { name: arg.trim().slice(0, 24) || 'KIT ' + (i + 1), kit: structuredClone(g.kit) }
      else {
        const p = g.presets[i]
        if (!p) throw Error('빈 슬롯')
        g.kit = repair(g, p.kit)
        if (p.missing) msg = '없어진 장비는 기본값으로 복구했습니다'
      }
      break
    }
    case 'build': {
      const t = templates[i]
      if (!t) throw Error('빌드 오류')
      g.kit = initial()
      for (const id of t.slice(2)) {
        const a = g.items.filter((x) => x.id === id).sort((a, b) => b.plus - a.plus)[0]
        if (!a) throw Error(catalog[id].name + ' 미보유')
        equip(g, a)
      }
      break
    }
    default: {
      if (!x) throw Error('장비 없음')
      const def = catalog[x.id],
        slot = g.kit.ids.indexOf(id)
      if (action === 'upgrade') {
        if (x.plus >= 10 || def.slot >= 7) throw Error('강화 불가')
        pay(costs[x.plus])
        x.plus++
        if (x.plus === 10 && !g.maxed.includes(x.id)) g.maxed.push(x.id)
        msg = def.name + ' +' + x.plus + ' 강화 성공'
      } else if (action === 'lock') x.lock = !x.lock
      else if (action === 'fav') x.fav = !x.fav
      else if (action === 'equip') equip(g, x, arg ? Number(arg) : undefined)
      else if (action === 'remove') {
        if (slot < 0) throw Error('미장착')
        g.kit.ids[slot] = slot < 5 ? weapons[slot].id : ''
      } else if (action === 'sell' || action === 'salvage') {
        if (slot >= 0 || def.starter || x.lock) throw Error('장착 중 · 기본 장비 · 잠금 확인')
        const [cr, core, frag] = returns(x)
        if (action === 'sell') s.wallet[0] += cr
        else {
          s.wallet[1] += core
          s.wallet[2] += frag
          if (def.boss !== undefined && x.plus >= 5) s.materials[bosses[def.boss]]++
        }
        g.items.splice(g.items.indexOf(x), 1)
        for (const p of g.presets)
          if (p?.kit.ids.includes(id)) {
            p.kit = repair(g, p.kit)
            p.missing = true
            msg = '프리셋의 해당 슬롯을 기본값으로 복구했습니다'
          }
      } else throw Error('알 수 없는 거래')
    }
  }
  if (
    ![...s.wallet, ...Object.values(s.materials), ...g.stock].every(
      (v) => Number.isSafeInteger(v) && v >= 0 && v < 1e12,
    )
  )
    throw Error('수량 범위 초과')
  if (['upgrade', 'buy', 'craft', 'sell', 'salvage'].includes(action)) {
    const key = action + '.' + (x?.id ?? id)
    g.log[key] = (g.log[key] ?? 0) + 1
  }
  const added = award(s)
  return [msg, ...added].join(' · ')
}
