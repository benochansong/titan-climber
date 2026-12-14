import { patterns, weights, type SpecialId, type Effect } from './BossPatterns'
import type { Difficulty } from './SurvivalConfig'
export const behavior = {
  NOVICE: {
    warning: 1.35,
    rest: 1.32,
    gap: 2.7,
    learn: 0.12,
    terrain: 0,
    chain: 0,
    reaction: 0.54,
    precision: 1.25,
  },
  NORMAL: { warning: 1, rest: 1, gap: 1.45, learn: 0.42, terrain: 1, chain: 2, reaction: 0.36, precision: 1 },
  VETERAN: {
    warning: 0.94,
    rest: 0.9,
    gap: 0.96,
    learn: 0.7,
    terrain: 1.2,
    chain: 3,
    reaction: 0.27,
    precision: 0.85,
  },
  NIGHTMARE: {
    warning: 0.86,
    rest: 0.82,
    gap: 0.68,
    learn: 1,
    terrain: 1.4,
    chain: 4,
    reaction: 0.18,
    precision: 0.67,
  },
} satisfies Record<Difficulty, object>
export type Zone = 'GROUND' | 'LOWER_BODY' | 'UPPER_BODY' | 'HEAD' | 'AIRBORNE' | 'GRAPPLING'
export type TitanState =
  | 'DORMANT'
  | 'IDLE'
  | 'PATROL'
  | 'SEARCHING'
  | 'ALERT'
  | 'TRACKING'
  | 'APPROACHING'
  | 'ATTACK_SELECT'
  | 'TELEGRAPH'
  | 'ATTACKING'
  | 'SHAKING'
  | 'DEFENDING'
  | 'GRAPPLE_COUNTER'
  | 'ENVIRONMENT_ATTACK'
  | 'RECOVERY'
  | 'STAGGERED'
  | 'EXHAUSTED'
  | 'ENRAGED'
  | 'DEFEATED'
type Category = 'contact' | 'quake' | 'shake' | 'counter' | 'terrain' | 'defense'
type Setup = {
  name: string
  targets: Partial<Record<Zone, number>>
  joint: string
  hint: string
  kind: Category
  // windup, active, impact within active, recovery, cooldown (seconds)
  time: [number, number, number, number, number]
  // hp, balance, grip, rope acceleration transfer
  effect: [number, number, number, number]
  // acquisition radius, min & max altitude, collision radius, min facing dot
  area: [number, number, number, number, number]
  cue: string
  speed?: number
  travel?: number
  chain?: boolean
}
export const guardian = {
  STONE_STOMP: {
    name: '대지 내려찍기',
    targets: { GROUND: 90, LOWER_BODY: 73, UPPER_BODY: 38 },
    joint: 'Ankle',
    kind: 'quake',
    time: [1.5, 1.15, 0.38, 2.6, 9],
    effect: [20, 25, 4, 0.1],
    area: [15, 0, 25, 12, -1],
    speed: 18,
    cue: 'dust',
    hint: '충격파를 점프로 넘기세요',
    chain: true,
  },
  TITAN_FIST: {
    name: '거인의 주먹',
    targets: { GROUND: 98 },
    joint: 'Hand',
    kind: 'contact',
    time: [1.65, 1, 0.71, 3.4, 11],
    effect: [35, 40, 6, 0.05],
    area: [16, 0, 3, 2.12, 0.48],
    cue: 'fist',
    hint: '표시된 지면에서 벗어나세요',
  },
  SWEEPING_HAND: {
    name: '손으로 쓸어내리기',
    targets: { UPPER_BODY: 99, HEAD: 73 },
    joint: 'Hand',
    kind: 'contact',
    time: [1.4, 1.12, 0.44, 2.9, 9],
    effect: [25, 45, 7, 0.1],
    area: [11, 13, 28, 1.93, 0.04],
    cue: 'trail',
    hint: '옆 경로로 도약하세요',
    chain: true,
  },
  BODY_SHAKE: {
    name: '전신 몸부림',
    targets: { LOWER_BODY: 61, UPPER_BODY: 76, HEAD: 58 },
    joint: 'Abdomen',
    kind: 'shake',
    time: [0.8, 1.3, 0.19, 1.85, 7],
    effect: [0, 30, 5, 0.22],
    area: [19, 0, 40, 0, -1],
    cue: 'grind',
    hint: 'CTRL  버티기',
  },
  LEG_SHAKE: {
    name: '다리 흔들기',
    targets: { LOWER_BODY: 100 },
    joint: 'Thigh',
    kind: 'shake',
    time: [1, 1.28, 0.28, 2.1, 8],
    effect: [0, 35, 6, 0.24],
    area: [12, 0, 15, 0, -1],
    cue: 'grind',
    hint: '반대쪽으로 이동하거나 CTRL',
  },
  ARM_WHIP: {
    name: '팔 휘두르기',
    targets: { AIRBORNE: 100, GRAPPLING: 87, UPPER_BODY: 52 },
    joint: 'Arm',
    kind: 'contact',
    time: [1.3, 1.25, 0.58, 2.8, 8],
    effect: [30, 40, 6, 0.24],
    area: [17, 8, 30, 1.85, -0.25],
    cue: 'trail',
    hint: '스윙 경로를 바꾸세요',
    chain: true,
  },
  HEAD_THRASH: {
    name: '머리 흔들기',
    targets: { HEAD: 100 },
    joint: 'Head',
    kind: 'shake',
    time: [1.1, 1.22, 0.22, 2.45, 8],
    effect: [0, 35, 6, 0.18],
    area: [10, 22, 35, 0, -1],
    cue: 'grind',
    hint: '목 아래로 이동하거나 CTRL',
  },
  TITAN_SPIN: {
    name: '전신 회전',
    targets: { UPPER_BODY: 69, HEAD: 79, GRAPPLING: 78, AIRBORNE: 58 },
    joint: 'Pelvis',
    kind: 'shake',
    time: [1.8, 1.8, 0.44, 3.9, 14],
    effect: [0, 40, 7, 0.42],
    area: [24, 0, 45, 0, -1],
    cue: 'vortex',
    hint: 'CTRL  버티기 · 휠 ↓ 로프 연장',
  },
  RAMPAGE_CHARGE: {
    name: '폭주 돌진',
    targets: { GROUND: 86, GRAPPLING: 58, LOWER_BODY: 48, UPPER_BODY: 45, AIRBORNE: 43 },
    joint: 'Knee',
    kind: 'contact',
    time: [2, 1.25, 1.02, 4, 14],
    effect: [25, 35, 6, 0.4],
    area: [26, 0, 31, 4.3, 0.5],
    travel: 14,
    cue: 'rush',
    hint: '옆으로 달려 경로를 피하세요',
    chain: true,
  },
  WALL_CRUSH: {
    name: '절벽 압착',
    targets: { UPPER_BODY: 84, LOWER_BODY: 69 },
    joint: 'Shoulder',
    kind: 'terrain',
    time: [2.5, 1.42, 1.08, 5.5, 18],
    effect: [45, 60, 9, 0.26],
    area: [12, 2, 25, 1.55, -1],
    travel: 19,
    cue: 'collapse',
    hint: '벽 반대편으로 도약하세요',
  },
  BACK_SLAM: {
    name: '후면 충돌',
    targets: { UPPER_BODY: 106 },
    joint: 'Chest',
    kind: 'terrain',
    time: [2.5, 1.5, 1.15, 5, 16],
    effect: [40, 55, 8, 0.3],
    area: [11, 11, 26, 1.55, -1],
    travel: 21,
    cue: 'collapse',
    hint: '등에서 어깨로 이동하세요',
  },
  KNEEL_AND_RISE: {
    name: '무릎 꿇기 후 급상승',
    targets: { LOWER_BODY: 78, UPPER_BODY: 53 },
    joint: 'Knee',
    kind: 'defense',
    time: [1.55, 1.25, 0.29, 2.8, 10],
    effect: [0, 30, 4, 0.26],
    area: [15, 0, 34, 0, -1],
    cue: 'rise',
    hint: '상승 직전 CTRL',
  },
  GRAPPLE_BREAKER: {
    name: '갈고리 방해',
    targets: { GRAPPLING: 104 },
    joint: 'Anchor',
    kind: 'counter',
    time: [1.45, 1.65, 0.43, 2.5, 10],
    effect: [0, 0, 0, 0.65],
    area: [48, 0, 60, 0, -1],
    cue: 'snap',
    hint: '휠 ↓ 연장 · F 해제',
    chain: true,
  },
  TITAN_ROAR: {
    name: '거인의 포효',
    targets: { GROUND: 56, LOWER_BODY: 44, UPPER_BODY: 56, HEAD: 62, AIRBORNE: 34, GRAPPLING: 36 },
    joint: 'Head',
    kind: 'defense',
    time: [1.15, 1.5, 0.32, 1.6, 12],
    effect: [0, 15, 2, 0.06],
    area: [30, 0, 42, 0, -1],
    cue: 'roar',
    hint: '후속 공격에 대비하세요',
    chain: true,
  },
  EARTH_SHATTER: {
    name: '대지 붕괴',
    targets: { GROUND: 80, LOWER_BODY: 56 },
    joint: 'Ankle',
    kind: 'quake',
    time: [2.5, 3.7, 0.54, 5, 19],
    effect: [40, 45, 7, 0.28],
    area: [25, 0, 19, 22, -1],
    speed: 24,
    cue: 'fracture',
    hint: '점프로 넘고 균열을 피하세요',
    chain: true,
  },
} satisfies Record<string, Setup>
export const finalPatterns = {
  DESPERATE_SHAKE: {
    name: '최후의 몸부림',
    targets: { LOWER_BODY: 99, UPPER_BODY: 116, HEAD: 238, GRAPPLING: 76 },
    joint: 'Torso',
    kind: 'shake',
    time: [1.65, 1.8, 0.62, 3.6, 12],
    effect: [0, 45, 9, 0.52],
    area: [32, 0, 42, 0, -1],
    cue: 'roar',
    hint: '공격을 멈추고 Ctrl 저항',
  },
  CORE_SURGE: {
    name: '최종 핵 폭주',
    targets: { HEAD: 142, AIRBORNE: 86, GRAPPLING: 96 },
    joint: 'Head',
    kind: 'defense',
    time: [2.1, 1.1, 0.42, 3.9, 14],
    effect: [25, 32, 4, 0.16],
    area: [22, 20, 40, 3.65, -1],
    cue: 'roar',
    hint: '핵에서 4m 이상 이탈하거나 회피',
  },
  LAST_GUARDIAN: {
    name: '최후의 수호',
    targets: { HEAD: 95, UPPER_BODY: 78 },
    joint: 'Hand',
    kind: 'contact',
    time: [1.58, 1.34, 0.53, 3.2, 10],
    effect: [28, 36, 6, 0.18],
    area: [18, 16, 38, 2.3, -1],
    cue: 'trail',
    hint: '손바닥 궤적을 벗어나 반격',
    chain: true,
  },
  COLLAPSING_TITAN: {
    name: '낙석 쇄도',
    targets: { GROUND: 91, LOWER_BODY: 82, UPPER_BODY: 79, HEAD: 103, GRAPPLING: 70 },
    joint: 'Chest',
    kind: 'defense',
    time: [1.9, 2.2, 0.31, 3.5, 13],
    effect: [19, 23, 3, 0.1],
    area: [30, 0, 40, 2.8, -1],
    cue: 'fracture',
    hint: '주황색 낙석 범위를 벗어나세요',
  },
  FINAL_ROAR: {
    name: '최후의 포효',
    targets: { GROUND: 96, HEAD: 88, LOWER_BODY: 76, UPPER_BODY: 80, GRAPPLING: 105, AIRBORNE: 50 },
    joint: 'Head',
    kind: 'quake',
    time: [1.95, 1.65, 0.37, 3.4, 13],
    effect: [21, 34, 7, 0.45],
    area: [28, 0, 42, 18, -1],
    speed: 18,
    cue: 'roar',
    hint: '충격파 점프 · 등반 중 Ctrl',
    chain: true,
  },
} satisfies Record<string, Setup>
type Original = keyof typeof guardian | keyof typeof finalPatterns
export type AttackId = Original | SpecialId
export const ids = Object.keys(guardian) as Original[]
function defineAttack(id: Original) {
  const a: Setup = { ...guardian, ...finalPatterns }[id]
  const [warning, duration, impact, recovery, cooldown] = a.time,
    [damage, shock, grip, tension] = a.effect,
    [range, min, max, radius, facing] = a.area
  return {
    ...a,
    id: id as AttackId,
    warning,
    duration,
    impact,
    recovery,
    cooldown,
    damage,
    shock,
    grip,
    tension,
    range,
    min,
    max,
    radius,
    facing,
    heavy: recovery >= 3.5,
    motion: id,
    effect: 'impact' as Effect,
    animation: id as AttackId,
    difficulty: behavior,
  }
}
export const attacks = ids.map(defineAttack)
const special = patterns.map(([id, name, motion, effect, warning, damage, hint], n) => {
  const a = defineAttack(motion)
  const physical = effect === 'impact'
  return {
    ...a,
    id,
    name,
    effect,
    warning,
    damage,
    hint,
    animation: id,
    targets: physical ? a.targets : weights(effect),
    kind: physical ? a.kind : ('defense' as const),
    min: 0,
    max: 65,
    range: physical ? a.range * 1.6 : 53,
    facing: physical ? a.facing : -1,
    radius: physical ? a.radius * 1.18 : 4,
    travel: physical || effect === 'trail' ? a.travel : undefined,
    shock: physical ? a.shock : effect === 'push' ? 25 : 0,
    grip: physical ? a.grip : 0,
    tension: physical ? a.tension : effect === 'jam' ? 0.48 : 0,
    duration: physical ? a.duration : 2.8,
    impact: physical ? a.impact : 0.26,
    cooldown: 10 + (n % 6),
    recovery: 2.65 + (n % 4) * 0.32,
    heavy: n % 4 === 3,
  }
})
export const missionAttacks = [
  ...attacks,
  ...(Object.keys(finalPatterns) as Original[]).map(defineAttack),
  ...special,
]
export type Attack = (typeof attacks)[number]
export const combos: AttackId[][] = [
  ['LAST_GUARDIAN', 'DESPERATE_SHAKE'],
  ['FINAL_ROAR', 'COLLAPSING_TITAN'],
  ['TITAN_ROAR', 'STONE_STOMP', 'BODY_SHAKE'],
  ['SWEEPING_HAND', 'ARM_WHIP'],
  ['RAMPAGE_CHARGE', 'BODY_SHAKE'],
  ['GRAPPLE_BREAKER', 'ARM_WHIP', 'TITAN_SPIN'],
  ['TITAN_ROAR', 'EARTH_SHATTER', 'KNEEL_AND_RISE'],
]
// Wall attacks include approach, twist, impact and stagger in their own timeline.
export type TitanEvent =
  | 'ON_PLAYER_DETECTED'
  | 'ON_PLAYER_LOST'
  | 'ON_TITAN_ALERT'
  | 'ON_ATTACK_SELECTED'
  | 'ON_ATTACK_TELEGRAPH'
  | 'ON_ATTACK_START'
  | 'ON_ATTACK_IMPACT'
  | 'ON_ATTACK_END'
  | 'ON_SHAKE_START'
  | 'ON_SHAKE_IMPULSE'
  | 'ON_SHAKE_END'
  | 'ON_SHOCKWAVE_CREATED'
  | 'ON_ENVIRONMENT_IMPACT'
  | 'ON_GRAPPLE_COUNTER'
  | 'ON_TITAN_RECOVERY'
  | 'ON_TITAN_STAGGER'
  | 'ON_TITAN_EXHAUSTED'
  | 'ON_ATTACK_CANCELLED'
