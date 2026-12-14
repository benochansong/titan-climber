import { starter, restore, award, levelOf, transact, type Action, type Run, type Growth } from './Progression'
import type { Difficulty } from './SurvivalConfig'
import { roster, type BossDefinition } from './BossConfig'
import type { CombatSystem } from './CombatSystem'

export const levels: Difficulty[] = ['NOVICE', 'NORMAL', 'VETERAN', 'NIGHTMARE']
const multiplier = { NOVICE: 0.75, NORMAL: 1, VETERAN: 1.35, NIGHTMARE: 1.8 }
export const ranks = [
  { min: 95, id: 'SSS', title: 'LEGENDARY TITAN CONQUEROR', credit: 2 },
  { min: 90, id: 'SS', title: 'TITAN MASTER', credit: 1.75 },
  { min: 80, id: 'S', title: 'ELITE HUNTER', credit: 1.5 },
  { min: 70, id: 'A', title: 'TITAN SLAYER', credit: 1.25 },
  { min: 60, id: 'B', title: 'ADVANCED CLIMBER', credit: 1.1 },
  { min: 45, id: 'C', title: 'SURVIVOR', credit: 1 },
  { min: 0, id: 'D', title: 'BEGINNER HUNTER', credit: 0.8 },
]
export const rank = (score: number) => ranks.find((r) => score >= r.min) ?? ranks[6]
export const clock = (s: number) =>
  Math.floor(Math.round(s * 100) / 6000) +
  ':' +
  ((Math.round(s * 100) % 6000) / 100).toFixed(2).padStart(5, '0')
export class Tally {
  hooks = 0
  retries = 0
  mastery = 0
  damage = 0
  weak = 0
  momentum = 0
  combo = 0
  rescues = 0
  dodges = 0
  counters = 0
}
export function capture(c: CombatSystem, h: Tally, time: number) {
  const p = c.p,
    s = p.survival,
    parts = [...c.damage.zones.values()].filter((z) => z.level === 4)
  return {
    ...h,
    ...s.score,
    time,
    hp: p.health.value,
    level: s.difficulty,
    items: s.rules.stock[0] + s.extraMed - s.bag.stock[0],
    dealt: h.damage,
    special: c.damage.titan.creature?.hazards.summary,
    armor: parts.filter((z) => z.armor).length,
    joints: parts.filter((z) => z.joint).length,
    cores: parts.filter((z) => z.core).length,
    broken: parts.map((z) => z.id),
    exposed: c.damage.open('Final'),
    cause: p.health.last,
    grip: p.grip.value,
    energy: s.energy,
  }
}
export type Stats = ReturnType<typeof capture>
const unit = (v: number) => Math.min(1, Math.max(0, v))
export function evaluate(s: Stats, escaped: boolean) {
  const components = [
    25 * unit(0.6 * unit(s.combat / 1800) + 0.4 * unit((s.combo + s.momentum * 2 + s.dealt / 180) / 9)),
    20 * unit(0.75 * unit(s.destruction / 4800) + 0.25 * unit((s.weak + s.cores * 2 + s.joints) / 8)),
    15 * unit(0.62 * unit(s.peak / 28) + 0.38 * unit(s.distance / 24 + s.air / 550 + s.rescues * 0.3)),
    15 * unit(1 - s.damage / 140 - s.falls * 0.09 - s.items * 0.04),
    10 * unit((900 - s.time) / 480),
    10 * unit((s.perfect + s.counters + 0.5 * s.dodges + Math.min(2, s.mastery)) / 3),
    escaped ? 5 : 0,
  ]
  const score = Math.round(components.reduce((a, b) => a + b, 0) * 100) / 100
  return { score, components, rank: rank(score) }
}
type RecordEntry = { count: number; best: number; fastest: number; grade: string }
export const bossRush = roster.map((b) => b.id)
const blankCampaign = () => ({
  date: '',
  weapon: '',
  escape: false,
  played: 0,
  time: 0,
  score: 0,
  weak: 0,
  distance: 0,
  hooks: 0,
  falls: 0,
  retries: 0,
})
export type Save = {
  growth: Growth
  campaign: ReturnType<typeof blankCampaign>
  version: number
  records: Record<string, RecordEntry>
  materials: Record<string, number>
  totals: Record<string, { parts: number; peak: number; combo: number; rescues: number }>
  wallet: number[]
  unlocked: string[]
  first: string[]
  paid: string[]
  settings: Record<string, string>
}
export const saveKey = 'titan-climber.hunt'
const positive = (n: unknown) =>
  typeof n === 'number' && n >= 0 && Number.isFinite(n) && n < Number.MAX_SAFE_INTEGER ? n : 0
const ids = (v: unknown): string[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((i) => typeof i === 'string' && i.length <= 100 && i.length > 0))]
    : []
export function validate(raw: unknown): Save {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<Save>
  const save: Save = {
    version: 3,
    growth: starter(),
    campaign: blankCampaign(),
    materials: {},
    totals: {},
    records: {},
    wallet: [0, 1, 2, 3].map((i) => Math.floor(positive(data.wallet?.[i]))),
    unlocked: ['guardian'],
    first: [],
    paid: ids(data.paid),
    settings: {},
  }
  const c = data.campaign
  if (c) {
    for (const k of ['played', 'time', 'score', 'weak', 'distance', 'hooks', 'falls', 'retries'] as const)
      save.campaign[k] = positive(c[k])
    if (typeof c.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.date)) save.campaign.date = c.date
    if (typeof c.weapon === 'string' && /^(RIFLE|PISTOL|BLADE|SPEAR|HAMMER|BOMB)$/.test(c.weapon))
      save.campaign.weapon = c.weapon
    save.campaign.escape = c.escape === true
  }
  for (const b of roster) {
    if (ids(data.unlocked).includes(b.id) && b.index && !save.unlocked.includes(b.id))
      save.unlocked.push(b.id)
    if (ids(data.first).includes(b.id)) save.first.push(b.id)
    for (const level of levels) {
      const key = b.id + '-' + level,
        r = data.records?.[key]
      if (
        !r ||
        !positive(r.fastest) ||
        !Number.isSafeInteger(r.count) ||
        r.count < 1 ||
        positive(r.best) !== r.best ||
        r.best > 100
      )
        continue
      const t = data.totals?.[key]
      save.totals[key] = {
        parts: positive(t?.parts),
        peak: positive(t?.peak),
        combo: positive(t?.combo),
        rescues: positive(t?.rescues),
      }
      if (!save.first.includes(b.id)) save.first.push(b.id)
      const next = roster[b.index + 1]?.id
      if (next && !save.unlocked.includes(next)) save.unlocked.push(next)
      save.materials[b.id] = Math.floor(positive(data.materials?.[b.id]))
      save.records[key] = { count: r.count, best: r.best, grade: rank(r.best).id, fastest: r.fastest }
    }
  }
  for (const [k, v] of Object.entries(data.settings ?? {}))
    if (/^[a-z]+$/.test(k) && typeof v === 'string' && v.length < 30) save.settings[k] = v
  for (const b of roster) {
    const n = data.materials?.[b.id]
    if (n !== undefined || save.first.includes(b.id))
      save.materials[b.id] = n === undefined && data.version !== 3 ? 1 : Math.floor(positive(n))
    const next = roster[b.index + 1]?.id
    if (save.first.includes(b.id) && next && !save.unlocked.includes(next)) save.unlocked.push(next)
  }
  restore(save, data.growth)
  return save
}
type Backend = Pick<Storage, 'getItem' | 'setItem'>
const format = 'TITAN CLIMBER / 3'
const dictionary = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value)
function decode(raw: string | null) {
  if (raw === null) return validate(null)
  const value = JSON.parse(raw)
  if (
    !dictionary(value) ||
    !['version', 'records', 'wallet', 'first', 'unlocked', 'growth', 'settings'].some((k) =>
      Object.hasOwn(value, k),
    ) ||
    ('version' in value && (!Number.isInteger(value.version) || value.version < 0 || value.version > 3)) ||
    ['records', 'totals', 'materials', 'campaign', 'growth', 'settings'].some(
      (k) => k in value && !dictionary(value[k]),
    ) ||
    ['first', 'unlocked', 'paid', 'wallet'].some((k) => k in value && !Array.isArray(value[k])) ||
    value.wallet?.some((n: unknown) => !Number.isSafeInteger(n) || (n as number) < 0)
  )
    throw Error('Invalid save')
  return validate(value)
}
export function parseBackup(text: string) {
  if (text.length > 5_000_000) throw Error('Invalid size')
  const file = JSON.parse(text)
  if (file?.format !== format || file.data?.version !== 3) throw Error('Invalid format')
  const raw = JSON.stringify(file.data)
  const data = decode(raw)
  // Only accept a complete export that survives validation without any repairs.
  if (JSON.stringify(data) !== raw) throw Error('Invalid data')
  return data
}
export class HuntRecords {
  data = validate(null)
  local = false
  standard = false
  fighting = false
  snapshot?: Omit<Run, 'time' | 'score' | 'grade' | 'difficulty'>
  private source: string | null = null
  private storage?: Backend
  lab = false
  saveLab() {
    if (this.lab) this.write(validate(this.data))
  }
  constructor(storage?: Backend) {
    try {
      if (
        import.meta.env?.DEV &&
        typeof window !== 'undefined' &&
        !storage &&
        new URLSearchParams(window.location.search).get('lab') === '1'
      ) {
        const db = new Map<string, string>()
        storage = {
          getItem: (k) => db.get(k) ?? null,
          setItem: (k, v) => {
            db.set(k, v)
          },
        }
        this.lab = true
      }
      this.storage = storage ?? window.localStorage
      this.read()
    } catch {
      this.local = false
    }
  }
  private read() {
    try {
      const raw = this.storage?.getItem(saveKey) ?? null
      if (this.local && this.source === raw) return
      this.source = raw
      this.data = decode(raw)
      if (raw && JSON.parse(raw).version !== 3 && !this.storage?.getItem(saveKey + '.pre12'))
        this.storage?.setItem(saveKey + '.pre12', raw)
      this.local = !!this.storage
    } catch {
      this.local = false
    }
  }
  private write(next: Save) {
    this.data = next
    if (!this.local || !this.storage) return
    try {
      if (this.storage.getItem(saveKey) !== this.source) throw Error('Changed save')
      const raw = JSON.stringify(next)
      this.storage?.setItem(saveKey, raw)
      this.source = raw
      this.local = !!this.storage
    } catch {
      this.local = false
    }
  }
  backup() {
    return JSON.stringify({ format, data: validate(this.data) })
  }
  importBackup(text: string, approve: (data: Save) => boolean) {
    const db = this.storage
    if (!db || this.fighting || this.lab) throw Error('Unavailable')
    const next = parseBackup(text)
    if (!approve(next)) return false
    if (db.getItem(saveKey) !== this.source) throw Error('Changed save')
    if (this.source !== null) db.setItem(saveKey + '.before-import', this.source)
    const raw = JSON.stringify(next)
    db.setItem(saveKey, raw)
    this.source = raw
    this.data = next
    this.local = true
    return true
  }
  trade(action: Action, id: string, arg = '') {
    if (this.fighting) throw Error('전투 중에는 변경할 수 없습니다')
    if (!this.storage || !this.local) throw Error('저장소 사용 불가 · 거래 취소')
    if (this.storage.getItem(saveKey) !== this.source) {
      this.read()
      throw Error('다른 창에서 변경되었습니다. 다시 확인하세요')
    }
    const next = structuredClone(this.data)
    const message = transact(next, action, id, arg)
    const raw = JSON.stringify(next)
    try {
      this.storage.setItem(saveKey, raw)
    } catch {
      throw Error('저장 실패 · 거래 취소')
    }
    this.data = next
    this.source = raw
    return message
  }
  playtime(seconds: number) {
    if (!positive(seconds)) return
    if (this.local) this.read()
    const campaign = { ...this.data.campaign }
    campaign.played += seconds
    this.write({ ...this.data, campaign })
  }
  settings(settings: Save['settings']) {
    if (this.local) this.read()
    this.write({ ...this.data, settings })
  }
  clear() {
    this.write({ ...validate(null), settings: this.data.settings })
  }
  grant(id: string, boss: BossDefinition, s: Stats, score: number, weapon = '', escaped = false) {
    if (this.local) this.read()
    if (
      !id ||
      id.length > 100 ||
      !levels.includes(s.level) ||
      !this.data.unlocked.includes(boss.id) ||
      this.data.paid.includes(id) ||
      !s.broken.includes('Final') ||
      !s.exposed ||
      !positive(s.time) ||
      score < 0 ||
      score > 100 ||
      !Number.isFinite(score)
    )
      return
    const next = structuredClone(this.data),
      key = boss.id + '-' + s.level,
      prev = next.records[key],
      first = !next.first.includes(boss.id)
    const record = !prev || score > prev.best || s.time < prev.fastest
    const best = Math.max(prev?.best ?? 0, score)
    next.records[key] = {
      count: (prev?.count ?? 0) + 1,
      best,
      grade: rank(best).id,
      fastest: Math.min(prev?.fastest ?? Infinity, s.time),
    }
    const unlocked = !!boss.unlock && !next.unlocked.includes(boss.unlock)
    if (unlocked) next.unlocked.push(boss.unlock)
    if (first) next.first.push(boss.id)
    const reward = boss.reward.map((n, i) =>
      i === 1
        ? first
          ? n
          : ([0, 1, 1, 1, 2, 2, 3, 4][bossRush.indexOf(boss.id)] ?? boss.repeatCore)
        : Math.round(
            n * (first ? 1 : i === 0 ? 0.6 : 0.7) * multiplier[s.level] * (i === 0 ? rank(score).credit : 1),
          ),
    )
    next.materials[boss.id] = (next.materials[boss.id] ?? 0) + 1
    const t = next.totals[key]
    next.totals[key] = {
      parts: (t?.parts ?? 0) + s.broken.length,
      peak: Math.max(t?.peak ?? 0, s.peak),
      combo: Math.max(t?.combo ?? 0, s.combo),
      rescues: (t?.rescues ?? 0) + s.rescues,
    }
    const campaign = next.campaign
    campaign.time += s.time
    campaign.score += s.combat
    campaign.weak += s.weak
    campaign.distance += s.distance
    campaign.hooks += positive(s.hooks)
    campaign.falls += s.falls
    campaign.retries += positive(s.retries)
    const bonus = boss.id === 'god' && first && !campaign.date
    if (boss.id === 'god') {
      campaign.weapon = weapon
      campaign.escape = escaped
      if (bonus) {
        campaign.date = new Date().toISOString().slice(0, 10)
        reward[0] += 10000
      }
    }
    next.wallet = next.wallet.map((n, i) => n + reward[i])
    next.paid.push(id)
    const mode = this.standard ? 'STANDARD' : 'OPEN'
    const runKey = mode + '-' + key
    const old = next.growth.runs[runKey]
    if (this.snapshot) {
      const entry = { ...this.snapshot, time: s.time, score, grade: rank(score).id, difficulty: s.level }
      next.growth.runs[runKey] = {
        fast: !old || s.time < old.fast.time ? entry : old.fast,
        best: !old || score > old.best.score ? entry : old.best,
      }
    }
    const from = levelOf(this.data.wallet[3]).level,
      to = levelOf(next.wallet[3]).level
    const added = award(next)
    this.write(next)
    return { reward, record, first, unlocked, bonus, from, to, added, mode }
  }
}
