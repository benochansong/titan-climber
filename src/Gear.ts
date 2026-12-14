import { weapons } from './CombatConfig'

export const labels = {
  hp: '체력',
  grip: '악력',
  energy: '에너지',
  oxygen: '산소',
  range: '사거리 m',
  length: '로프 m',
  duration: '특수 지속 초',
  last: '마지막 악력',
  rescue: '긴급 구조',
  second: '생존 단계',
  attack: '기본 공격',
  charge: '충전 피해',
  haste: '충전 단축',
  critical: '약점 치명 확률',
  critDamage: '치명 피해',
  momentum: '관성',
  part: '부위 파괴',
  joint: '관절',
  shell: '장갑',
  weak: '약점',
  counter: '반격',
  speed: '공격 속도',
  combo: '콤보 피니시',
  dive: '낙하·돌진',
  accuracy: '조준 보정',
  climbHit: '등반 공격',
  gauge: '특수 충전',
  drive: '오버드라이브',
  core: '노출 핵',
  armor: '직접 방어',
  impact: '충격 방어',
  fall: '추락 방어',
  shock: '부착 충격 저항',
  shake: '몸부림 저항',
  climb: '등반 속도',
  move: '이동 속도',
  save: '재부착 여유',
  slip: '미끄럼 저항',
  hold: '악력 절약',
  regen: '악력 회복',
  balance: '안정 회복',
  heal: '아이템 회복',
  hand: '한 손 절약',
  slash: '등반 공격 절약',
  power: '장비 절전',
  combat: '공격 절전',
  recharge: '안전 충전',
  boost: '부스터 절전',
  air: '공중 조작',
  shot: '갈고리 절전',
  cool: '재사용 단축',
  reel: '회수 속도',
  tension: '장력',
  launch: '발사 속도',
  heat: '열 저항',
  cold: '냉기 저항',
  ice: '결빙 저항',
  electric: '전기 저항',
  wind: '강풍 저항',
  drain: '산소 절약',
  swim: '수영 속도',
  current: '해류 저항',
  gravity: '중력 안정',
  water: '수중 부착',
}
export type Key = keyof typeof labels
export type Mods = Partial<Record<Key, number>>
export const keys = Object.keys(labels) as Key[]
export const flat = keys.slice(0, 10)
export const rarities = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHIC']
export const slots = ['무기', '헬멧', '방어구', '장갑', '부츠', '갈고리', '에너지 코어', '모듈', '소비품']
export const bosses = ['guardian', 'iron', 'magma', 'storm', 'frost', 'desert', 'abyss', 'god']
export const trees = ['COMBAT', 'CLIMBING', 'GRAPPLING', 'SURVIVAL']
export const requirements = [1, 5, 10, 15, 20]
export const skills = [
  'POWER STRIKE',
  'CHARGE MASTER',
  'MOMENTUM MASTER',
  'CRITICAL HUNTER',
  'TITAN OVERDRIVE MASTER',
  'IRON GRIP',
  'RAPID CLIMBER',
  'GRIP EFFICIENCY',
  'UNBREAKABLE HOLD',
  'LAST GRIP',
  'LONG REACH',
  'REINFORCED ROPE',
  'FAST REEL',
  'AERIAL BOOSTER',
  'EMERGENCY RESCUE MASTER',
  'TITAN VITALITY',
  'IMPACT RESISTANCE',
  'RECOVERY MASTER',
  'ELEMENTAL RESISTANCE',
  'SECOND CHANCE',
]
export const perRank: Mods[] = [
  { attack: 3 },
  { haste: 5 },
  { momentum: 5 },
  { critical: 3 },
  { duration: 1, gauge: 4 },
  { grip: 8 },
  { climb: 4 },
  { hold: 5 },
  { shake: 6 },
  { last: 1, hand: 7, save: 8 },
  { range: 2, length: 2 },
  { tension: 6 },
  { reel: 5 },
  { boost: 5 },
  { rescue: 1 },
  { hp: 10 },
  { fall: 5, impact: 5 },
  { heal: 7 },
  { heat: 4, cold: 4, electric: 4 },
  { second: 1 },
]
export const specials: Record<number, string> = {
  9: '3단계에서 전투당 한 번 악력 고갈 시 악력 14 회복',
  14: '긴급 조준과 충격 완화 · 3단계 비상 배터리 1회',
  19: '전투당 치명타 한 번 생존 · 단계당 체력 4 유지',
}
export type Cost = [number, number, number]
export type Def = {
  id: string
  name: string
  slot: number
  rarity: number
  mods: Mods
  cost: Cost
  boss?: number
  weapon?: number
  trait: string
  starter: boolean
  gate?: number
}
export const catalog: Record<string, Def> = Object.create(null)
function gear(
  id: string,
  name: string,
  slot: number,
  mods: Mods = {},
  credit = 0,
  rarity = credit >= 1600 ? 2 : credit ? 1 : 0,
  gate?: number,
) {
  const d: Def = { id, name, slot, mods, cost: [credit, 0, 0], rarity, starter: !credit, trait: '', gate }
  catalog[id] = d
  return d
}
weapons.forEach((w, i) => (gear(w.id, w.name, 0).weapon = i))
gear('visor', 'HUNTER VISOR', 1)
gear('scope', 'RECON HELMET', 1, { weak: 6, accuracy: 12 }, 750)
gear('stormCap', 'INSULATED HELMET', 1, { electric: 18, wind: 12 }, 1100)
gear('hunter', 'HUNTER ARMOR', 2)
gear('scout', 'SCOUT ARMOR', 2, { move: 12, climb: 8, air: 10, armor: 3 }, 800)
gear('guard', 'GUARDIAN ARMOR', 2, { armor: 18, impact: 20, move: -7 }, 1200)
gear('elem', 'ELEMENTAL ARMOR', 2, { heat: 20, cold: 20, electric: 20 }, 1800)
gear('celestial', 'CELESTIAL ARMOR', 2, { shock: 22, gravity: 25, air: 12 }, 3100)
gear('basic', 'BASIC CLIMBING GLOVES', 3)
gear('grip', 'ADVANCED GRIP GLOVES', 3, { grip: 14, hold: 6 }, 700)
gear('magnet', 'MAGNETIC GRIP GLOVES', 3, { shock: 15, electric: 10 }, 1200)
gear('thermal', 'THERMAL GRIP GLOVES', 3, { heat: 22 }, 1000)
gear('ice', 'FROST RESISTANT GLOVES', 3, { cold: 20, ice: 12 }, 1150)
gear('sky', 'CELESTIAL CLIMBING GLOVES', 3, { save: 20, shake: 15, gravity: 18 }, 2200)
gear('standard', 'STANDARD POWER BOOTS', 4)
gear('speed', 'SPEED CLIMBER BOOTS', 4, { climb: 12, move: 15 }, 800)
gear('absorb', 'IMPACT ABSORBER BOOTS', 4, { fall: 25, impact: 15 }, 900)
gear('slip', 'ANTI-SLIP BOOTS', 4, { slip: 35, ice: 18 }, 1150)
gear('aqua', 'AQUATIC PROPULSION BOOTS', 4, { swim: 28, current: 14 }, 1800)
gear('gravity', 'GRAVITY STABILIZER BOOTS', 4, { gravity: 32, air: 14 }, 2500)
gear('titan', 'TITAN GRAPPLER', 5)
gear('jet', 'JET GRAPPLER', 5, { launch: 20, boost: 12 }, 1500)
gear('core', 'STANDARD CORE', 6)
gear('cap', 'HIGH CAPACITY CORE', 6, { energy: 25 }, 950)
gear('rapid', 'RAPID RECHARGE CORE', 6, { recharge: 25 }, 900)
gear('combat', 'COMBAT CORE', 6, { combat: 18, charge: 7 }, 1600)
gear('hook', 'GRAPPLE CORE', 6, { shot: 16, boost: 15 }, 1650)
const moduleEffects: Mods[] = [
  { fall: 15, impact: 15 },
  { grip: 15 },
  { power: 12 },
  { heat: 24 },
  { cold: 24 },
  { electric: 25 },
  { oxygen: 24 },
  { wind: 25 },
  { current: 30 },
  { gravity: 26 },
  { weak: 10, accuracy: 20 },
  {},
]
;[
  'IMPACT DAMPER',
  'GRIP AMPLIFIER',
  'ENERGY OPTIMIZER',
  'HEAT SHIELD',
  'FROST SHIELD',
  'ELECTRIC INSULATOR',
  'OXYGEN EXTENDER',
  'WIND STABILIZER',
  'CURRENT RESISTOR',
  'GRAVITY ANCHOR',
  'WEAKPOINT ANALYZER',
  'EMERGENCY BATTERY',
].forEach((name, i) => {
  const d = gear(
    'm' + i,
    name,
    7,
    moduleEffects[i],
    650 + i * 70,
    i < 6 ? 1 : 2,
    [, , , 1, 3, 0, 5, 2, 5, 6, 0, 2][i],
  )
  if (i === 11) d.trait = '긴급 구조 에너지 1회'
})
export const supplies = [
  'MED KIT',
  'GRIP BOOSTER',
  'STABILIZER',
  'ENERGY CELL',
  'THERMAL COOLANT',
  'THERMAL HEATER',
  'OXYGEN CAPSULE',
]
supplies.forEach((n, i) => gear('s' + i, n, 8, {}, [100, 80, 120, 100, 150, 150, 150][i], 0))
function recipe(
  id: string,
  name: string,
  slot: number,
  mods: Mods,
  boss: number,
  cost: Cost,
  trait: string,
  weapon?: number,
) {
  Object.assign(gear(id, name, slot, mods, cost[0], boss === 7 ? 4 : 3), { boss, cost, trait, weapon })
}
// Costs always use the same column order as the saved wallet.
recipe(
  'earth',
  'EARTHBREAKER HAMMER',
  0,
  { part: 15, joint: 20, charge: 12 },
  0,
  [1200, 1, 12],
  'EARTH SHATTER · 완전 충전 구조 충격 +35% / 6초',
  1,
)
recipe(
  'iron',
  'COLOSSUS ARMOR',
  2,
  { hp: 20, electric: 25, impact: 15, shock: 10 },
  1,
  [2000, 2, 20],
  'REACTIVE SHIELD · 큰 피해 30% 경감 / 18초',
)
recipe(
  'fire',
  'INFERNO BLADE',
  0,
  { charge: 20, shell: 15, heat: 15 },
  2,
  [3000, 2, 28],
  'MAGMA BURST · 완전 충전 4m 파동 / 6초',
  0,
)
recipe(
  'storm',
  'TEMPEST GRAPPLER',
  5,
  { range: 10, length: 10, reel: 15, wind: 20, air: 20 },
  3,
  [4200, 3, 36],
  'STORM BOOST · 고속 스윙 해제 추진 / 8초',
)
recipe(
  'frost',
  'ETERNAL FROST SUIT',
  2,
  { cold: 30, ice: 18, slip: 24, regen: 15 },
  4,
  [5000, 4, 45],
  'FROST GUARD · 냉기 85에서 25 제거 / 25초',
)
recipe(
  'reaper',
  'REAPER LANCE',
  0,
  { momentum: 12, joint: 20, combat: 15, speed: 12 },
  5,
  [6500, 5, 55],
  'REAPER IMPACT · 고속 관성 구조 피해 +20%',
  4,
)
recipe(
  'abyss',
  'ABYSS EXOSUIT',
  2,
  { oxygen: 30, drain: 25, swim: 20, current: 20, water: 20 },
  6,
  [8500, 6, 70],
  'EMERGENCY OXYGEN · 산소 15 미만에서 25 회복 1회',
)
export const divine = ['dBlade', 'dArmor', 'dGrip', 'dBoots', 'dHook', 'dCore']
const sacred: Mods[] = [
  { attack: 16, charge: 15, core: 12 },
  { hp: 25, heat: 14, cold: 14, electric: 14, shock: 15 },
  { grip: 20, shake: 15, hold: 10 },
  { fall: 22, air: 20, gravity: 20 },
  { range: 15, length: 15, tension: 18, rescue: 1 },
  { energy: 28, power: 12, rescue: 1 },
]
divine.forEach((id, i) =>
  recipe(
    id,
    'DIVINE ' + ['BLADE', 'ARMOR', 'GRIP GLOVES', 'POWER BOOTS', 'GRAPPLER', 'ENERGY CORE'][i],
    [0, 2, 3, 4, 5, 6][i],
    sacred[i],
    7,
    [7000 + i * 1000, 4 + Math.floor(i * 0.8), 60 + i * 8],
    'DIVINE CONQUEROR',
    i === 0 ? 0 : undefined,
  ),
)
export const costs: Cost[] = [
  [300, 0, 3],
  [500, 0, 5],
  [750, 0, 8],
  [1000, 0, 10],
  [1400, 1, 14],
  [1900, 1, 18],
  [2500, 1, 24],
  [3300, 2, 30],
  [4500, 2, 40],
  [6000, 3, 50],
]
export const upgrades: Mods[] = [
  { attack: 5 },
  { accuracy: 1, weak: 1 },
  { hp: 2, armor: 2, impact: 1, shock: 1, fall: 1, heat: 1, cold: 1, electric: 1 },
  { grip: 2, hold: 1, hand: 1, shake: 1, save: 1 },
  { move: 1, climb: 1, fall: 2, slip: 2, swim: 1, gravity: 1 },
  { range: 2, length: 2.5, reel: 5, tension: 5, shot: 2, cool: 2.5 },
  { energy: 2, power: 1, recharge: 1 },
]
export const milestones: Mods[][] = [
  [{ slash: 15 }, { charge: 12 }, { combo: 15 }],
  [{ part: 10 }, { shell: 10 }, { charge: 12, dive: 15 }],
  [{ combat: 12 }, { weak: 12 }, { charge: 15 }],
  [{ climbHit: 12 }, { combat: 15, accuracy: 20 }, { counter: 20, speed: 8 }],
  [{ momentum: 10 }, { joint: 12, shell: 10 }, { dive: 15, combat: 12 }],
]
export const templates = [
  ['TITAN DESTROYER', '전투 · 돌 / 강철 / 빙하', 'HAMMER', 'guard', 'm0'],
  ['SKY HUNTER', '갈고리 · 폭풍 / 사막 / 신성', 'SPEAR', 'jet', 'scout', 'hook', 'm7'],
  ['MASTER CLIMBER', '등반 · 모든 보스', 'BLADE', 'grip', 'speed', 'm1'],
  ['PRECISION SNIPER', '전투 · 강철 / 용암 / 심해', 'RIFLE', 'scope', 'combat', 'm10'],
  ['IMMORTAL GUARDIAN', '생존 · 장기전', 'HAMMER', 'guard', 'cap', 'm0', 'm1'],
  ['DIVINE CONQUEROR', '균형 · 신성 / 극한', ...divine],
]
export const suggest = [
  ['guard', 'm0'],
  ['magnet', 'm5'],
  ['elem', 'thermal', 'm3'],
  ['jet', 'm7'],
  ['slip', 'm4'],
  ['SPEAR', 'm1'],
  ['aqua', 'm6'],
  ['titan', 'm9'],
]
