import type { PartDamage } from './PartDamage'
import type { AttackId } from './TitanAIConfig'

export const roster = [
  ['guardian', 'STONE GUARDIAN', '암석의 수호자', '고대 암석형', '30 m'],
  ['iron', 'IRON COLOSSUS', '강철의 거신', '기계형', '미정'],
  ['magma', 'MAGMA TITAN', '용암의 거인', '화산형', '미정'],
  ['storm', 'STORM DRAGON', '폭풍의 지배자', '비행형', '미정'],
  ['frost', 'FROST BEHEMOTH', '빙하의 괴수', '빙하형', '미정'],
  ['desert', 'DESERT REAPER', '사막의 사신', '절지형', '미정'],
  ['abyss', 'ABYSS LEVIATHAN', '심해의 지배자', '해양형', '미정'],
  ['god', 'GOD OF TITANS', '거인의 신', '신격형', '미정'],
].map(([id, name, subtitle, kind, size], index) => ({
  id,
  name,
  subtitle,
  kind,
  size,
  index,
  implemented: id === 'guardian',
}))

export type Phase = {
  name: string
  goal: string
  enter: (d: PartDamage) => boolean
  attacks: AttackId[]
  frequency: number
  shake: number
  damage: number
  defense: number
  warning: number
  move: number
  recovery: number
  bpm: number
  color: number
}
export type BossDefinition = {
  id: string
  name: string
  stage: string
  model: string
  phases: Phase[]
  intro: number
  collapse: number
  victory: number
  goals: string[]
  repeatCore: number
  reward: number[]
  unlock: string
  defeat: (d: PartDamage) => boolean
}
export const finale = [
  'DESPERATE_SHAKE',
  'CORE_SURGE',
  'LAST_GUARDIAN',
  'COLLAPSING_TITAN',
  'FINAL_ROAR',
] as const
const opening: AttackId[] = [
  'STONE_STOMP',
  'TITAN_FIST',
  'LEG_SHAKE',
  'BODY_SHAKE',
  'SWEEPING_HAND',
  'TITAN_ROAR',
]
const assault: AttackId[] = [
  ...opening,
  'TITAN_SPIN',
  'ARM_WHIP',
  'WALL_CRUSH',
  'BACK_SLAM',
  'GRAPPLE_BREAKER',
  'KNEEL_AND_RISE',
  'RAMPAGE_CHARGE',
  'EARTH_SHATTER',
  'HEAD_THRASH',
]
const breached = (d: PartDamage) => {
  let remaining = 0,
    max = 0
  for (const z of d.zones.values()) {
    if (!z.durability && ['Knee', 'Elbow', 'Joint', 'Arm', 'Secondary', 'Spine'].includes(z.type)) return true
    if (z.id.startsWith('Chest')) {
      remaining += z.durability
      max += z.max
    }
  }
  return remaining <= max * 0.5 || d.open('Primary')
}
const defeat = (d: PartDamage) => d.open('Primary') && d.open('Final') && d.get('Final').detached
export const stone: BossDefinition = {
  id: 'guardian',
  name: 'STONE GUARDIAN',
  stage: 'ANCIENT RUINS',
  model: 'stone',
  intro: 10,
  collapse: 10,
  victory: 6,
  goals: ['Chest Lower', 'Chest', 'Primary', 'Head', 'Final'],
  repeatCore: 0,
  reward: [1000, 1, 10, 500],
  unlock: 'iron',
  defeat,
  phases: [
    {
      name: 'AWAKENING',
      goal: '거인에 접근해 가슴 장갑 또는 관절을 공략하세요',
      enter: () => true,
      attacks: opening,
      frequency: 1,
      shake: 1,
      damage: 1,
      defense: 1,
      warning: 1,
      move: 1,
      recovery: 1,
      bpm: 74,
      color: 0xffbe55,
    },
    {
      name: 'STRUCTURAL BREAKDOWN',
      goal: '하부와 중앙 장갑을 제거하고 가슴 핵을 파괴하세요',
      enter: breached,
      attacks: assault,
      frequency: 1.1,
      shake: 1.1,
      damage: 1,
      defense: 1.3,
      warning: 1,
      move: 1.04,
      recovery: 1,
      bpm: 100,
      color: 0xff9135,
    },
    {
      name: 'CORE COLLAPSE',
      goal: '머리 보호막 해제 · 머리 장갑을 제거하세요',
      enter: (d) => d.open('Primary') && d.get('Primary').detached,
      attacks: assault.filter((id) => !['GRAPPLE_BREAKER', 'EARTH_SHATTER'].includes(id)),
      frequency: 1.15,
      shake: 1.2,
      damage: 1.1,
      defense: 1.5,
      warning: 0.95,
      move: 0.93,
      recovery: 0.96,
      bpm: 124,
      color: 0xff5e36,
    },
    {
      name: 'FINAL RESISTANCE',
      goal: '머리의 최종 핵을 파괴하세요',
      enter: (d) => d.open('Final'),
      attacks: [...finale, 'HEAD_THRASH', 'SWEEPING_HAND', 'TITAN_FIST', 'STONE_STOMP'],
      frequency: 1.3,
      shake: 1.35,
      damage: 1.15,
      defense: 1.8,
      warning: 0.9,
      move: 1.06,
      recovery: 0.91,
      bpm: 152,
      color: 0xff3e27,
    },
    {
      name: 'TITAN FALL',
      goal: '붕괴하는 거인에게서 탈출하세요',
      enter: defeat,
      attacks: [],
      frequency: 0,
      shake: 0,
      damage: 0,
      defense: 0,
      warning: 1,
      move: 0,
      recovery: 1,
      bpm: 0,
      color: 0x91ffe5,
    },
  ],
}
export const rageNames = ['CALM', 'AGITATED', 'ANGRY', 'ENRAGED', 'OVERLOAD']
export class Pressure {
  phase?: Phase
  rage = 0
  get tier() {
    return Math.min(this.phase?.attacks.includes('CORE_SURGE') ? 4 : 3, Math.floor(this.rage / 22))
  }
  get frequency() {
    return Math.min(1.47, (this.phase?.frequency ?? 1) + this.tier * 0.04)
  }
  get shock() {
    return Math.min(1.5, (this.phase?.shake ?? 1) + this.tier * 0.04)
  }
  get damage() {
    return Math.min(1.25, (this.phase?.damage ?? 1) + this.tier * 0.025)
  }
  get guard() {
    return Math.min(2, (this.phase?.defense ?? 1) + this.tier * 0.08)
  }
}
