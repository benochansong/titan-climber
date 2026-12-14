import type { Difficulty } from './SurvivalConfig'
export const weapons = [
  {
    id: 'BLADE',
    key: 'Z',
    name: 'ENERGY BLADE',
    color: 0x41ffef,
    base: 24,
    range: 2.4,
    interval: 0.45,
    wind: 0.09,
    active: 0.17,
    energy: 0,
    grip: 4,
    charge: 1.2,
    charged: 65,
    cost: 12,
    combo: [1, 1.15, 1.5],
    speed: 0,
    momentum: 0.48,
    breakScale: 1,
    hands: 1,
    condition: '한 손 · 3연속 베기',
  },
  {
    id: 'HAMMER',
    key: 'X',
    name: 'TITAN HAMMER',
    color: 0xffae49,
    base: 55,
    range: 2.8,
    interval: 1.2,
    wind: 0.38,
    active: 0.22,
    energy: 5,
    grip: 7,
    charge: 1.8,
    charged: 110,
    cost: 20,
    combo: [1, 1.35],
    speed: 0,
    momentum: 0.88,
    breakScale: 1.8,
    hands: 2,
    condition: '양발 지지 · 낙하 타격',
  },
  {
    id: 'RIFLE',
    key: 'C',
    name: 'PLASMA RIFLE',
    color: 0x98b6ff,
    base: 18,
    range: 65,
    interval: 0.25,
    wind: 0.04,
    active: 0.06,
    energy: 3,
    grip: 1.5,
    charge: 1.1,
    charged: 56,
    cost: 11,
    combo: [1],
    speed: 120,
    momentum: 0,
    breakScale: 0.7,
    hands: 2,
    condition: '정밀 조준 · 양발 지지',
  },
  {
    id: 'PISTOL',
    key: 'V',
    name: 'PULSE PISTOL',
    color: 0xfdd486,
    base: 11,
    range: 35,
    interval: 0.2,
    wind: 0.025,
    active: 0.05,
    energy: 1.5,
    grip: 0.7,
    charge: 0,
    charged: 11,
    cost: 1.5,
    combo: [1],
    speed: 95,
    momentum: 0,
    breakScale: 0.45,
    hands: 1,
    condition: '한 손 · 길게 눌러 연사',
  },
  {
    id: 'SPEAR',
    key: 'B',
    name: 'THUNDER SPEAR',
    color: 0xba8bff,
    base: 40,
    range: 3.5,
    interval: 2.2,
    wind: 0.11,
    active: 0.5,
    energy: 10,
    grip: 5,
    charge: 1,
    charged: 78,
    cost: 20,
    combo: [1, 1.2, 1.45],
    speed: 0,
    momentum: 1,
    breakScale: 1.4,
    hands: 2,
    condition: '공중 돌진 · 관성 최대 ×3',
  },
] as const
export type Weapon = (typeof weapons)[number]
export type Equipment = Weapon['id'] | 'BOMB'
export const bomb = {
  stock: 3,
  delay: 3,
  install: 0.8,
  range: 1.8,
  radius: 4,
  base: 100,
  breakScale: 2,
} as const
export const combatRules = {
  NOVICE: { angle: 0.34, link: 0.85, energy: 0.76, grip: 0.72, counter: 2.7, damage: 1.12, balance: 30 },
  NORMAL: { angle: 0.23, link: 0.6, energy: 1, grip: 1, counter: 2, damage: 1, balance: 40 },
  VETERAN: { angle: 0.15, link: 0.45, energy: 1.12, grip: 1.14, counter: 1.65, damage: 0.92, balance: 46 },
  NIGHTMARE: { angle: 0.08, link: 0.34, energy: 1.22, grip: 1.3, counter: 1.35, damage: 0.83, balance: 55 },
} satisfies Record<Difficulty, object>
export type CombatEvent =
  | 'ON_WEAPON_ATTACK'
  | 'ON_ATTACK_HIT'
  | 'ON_ATTACK_MISS'
  | 'ON_PROJECTILE_HIT'
  | 'ON_TITAN_PART_HIT'
  | 'ON_ARMOR_HIT'
  | 'ON_WEAKPOINT_HIT'
  | 'ON_CRITICAL_HIT'
  | 'ON_MOMENTUM_STRIKE'
  | 'ON_COUNTER_ATTACK'
  | 'ON_BOMB_ATTACHED'
  | 'ON_BOMB_EXPLODED'
  | 'ON_OVERDRIVE_START'
  | 'ON_OVERDRIVE_END'
  | 'ON_PART_DURABILITY_CHANGED'
  | 'ON_PART_DAMAGE_THRESHOLD'
  | 'ON_EQUIP'
  | 'ON_CHARGING'
  | 'ON_COUNTER_READY'
export type Technique =
  | 'GROUND'
  | 'CLIMB_ATTACK'
  | 'SWING_ATTACK'
  | 'AIR_SLASH'
  | 'AERIAL_SHOT'
  | 'THUNDER_DIVE'
  | 'METEOR_HAMMER'
  | 'CORE_BOMB'
export type Strike = {
  build?: ReturnType<typeof import('./Progression').calculate>
  burst?: boolean
  crit?: boolean
  serial: number
  weapon: Equipment
  technique: Technique
  stage: number
  charged: boolean
  aim: boolean
  boost: boolean
  counter: number
  base: number
  combo: number
  penetration: number
  scale: number
}
