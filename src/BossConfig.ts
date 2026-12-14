import { ironPatterns, magmaPatterns } from './BossPatterns'
import type { PartDamage } from './PartDamage'
import type { AttackId } from './TitanAIConfig'

export const roster = [
  ['guardian', 'STONE GUARDIAN', '암석의 수호자', '고대 암석형', '30 m'],
  ['iron', 'IRON COLOSSUS', '강철의 거신', '기계형', '45 m'],
  ['magma', 'MAGMA TITAN', '용암의 거인', '화산형', '50 m'],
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
  implemented: index < 3,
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
  model: 'stone' | 'iron' | 'magma'
  height: number
  material: string
  hp: Record<string, number>
  labels: string[]
  attack: number
  strain: number
  efficiency: Record<'RIFLE' | 'PISTOL' | 'BOMB' | 'HAMMER' | 'SPEAR' | 'BLADE', number>
  briefing: string
  plan: string
  lessons: string[]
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
  height: 30,
  material: 'ANCIENT STONE CORE',
  hp: {},
  attack: 1,
  strain: 1,
  efficiency: { RIFLE: 1, PISTOL: 1, BOMB: 1, HAMMER: 1, SPEAR: 1, BLADE: 1 },
  labels: ['하부 장갑', '중앙 장갑', '가슴 핵', '머리 장갑', '최종 핵'],
  briefing:
    '발 구르기와 팔 공격을 피하고 전신 몸부림에 대비하세요.<br>장갑이 무너질 때는 균열을 벗어나세요. 최종 핵 폭주에 주의하세요.',
  plan: '무릎을 부수면 상체가 낮아지고 팔 관절을 부수면 직접 공격이 줄어듭니다.<br>가슴 하부와 중앙 장갑을 벗겨 동력 핵을 파괴하세요. 머리 장갑 안쪽의 최종 핵이 목표입니다.',
  lessons: [],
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
    return Math.min(
      this.phase?.attacks.some((a) => ['CORE_SURGE', 'TERMINAL_OVERLOAD', 'FINAL_INFERNO'].includes(a))
        ? 4
        : 3,
      Math.floor(this.rage / 22),
    )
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
export const devices = ['L Shoulder', 'R Shoulder']
function variant(metal: boolean): BossDefinition {
  const profile = roster[metal ? 1 : 2],
    all = (metal ? ironPatterns : magmaPatterns).map((row) => row[0])
  const names = metal
    ? [
        'WAR MACHINE ACTIVATION',
        'SHIELD BREAKDOWN',
        'REACTOR EXPOSURE',
        'EMERGENCY COMBAT MODE',
        'SYSTEM TERMINATED',
      ]
    : ['VOLCANIC AWAKENING', 'THERMAL INSTABILITY', 'MAGMA CORE EXPOSED', 'INFERNO RAGE', 'VOLCANIC COLLAPSE']
  const goals = metal
    ? [
        '양쪽 어깨의 방어막 발생기를 공격하세요',
        '남은 방어막 발생기를 파괴하세요',
        '가슴 장갑을 벗겨 주 반응로를 파괴하세요',
        '비상 전력 가동 · 머리 제어 코어를 파괴하세요',
        '기계 붕괴 · 탈출하세요',
      ]
    : [
        '냉각 틈에 어깨 열 조절 기관을 공격하세요',
        '남은 열 조절 기관을 파괴하세요',
        '화산암 껍질과 주요 열핵을 파괴하세요',
        '머리 장갑과 최종 열핵을 파괴하세요',
        '분화구로부터 이탈하세요',
      ]
  const conditions: Phase['enter'][] = [
    () => true,
    (d) => devices.some((id) => d.get(id).detached),
    (d) => d.open('Chest'),
    (d) => d.get('Primary').detached,
    defeat,
  ]
  return {
    ...stone,
    id: profile.id,
    name: profile.name,
    model: metal ? 'iron' : 'magma',
    height: metal ? 45 : 50,
    stage: metal ? 'FALLEN METROPOLIS' : 'VOLCANIC INFERNO',
    goals: [...devices, 'Chest', 'Primary', 'Head', 'Final'],
    labels: metal
      ? ['좌 발생기', '우 발생기', '가슴', '반응로', '헬멧', '제어핵']
      : ['좌 조절기', '우 조절기', '외피', '열핵', '머리', '최종핵'],
    material: metal ? 'MECHANICAL REACTOR' : 'INFERNO CRYSTAL',
    reward: metal ? [1600, 2, 15, 800] : [2300, 3, 20, 1200],
    unlock: metal ? 'magma' : 'storm',
    hp: metal
      ? {
          Ankle: 260,
          Knee: 350,
          Elbow: 380,
          Joint: 380,
          Forearm: 320,
          Shoulder: 450,
          Back: 300,
          Chest: 750,
          Primary: 700,
          Head: 500,
          Final: 850,
        }
      : {
          Ankle: 320,
          Knee: 420,
          Joint: 450,
          Elbow: 450,
          Forearm: 400,
          Vent: 400,
          Shoulder: 500,
          Back: 420,
          Chest: 850,
          Primary: 850,
          Head: 650,
          Final: 1000,
        },
    efficiency: {
      RIFLE: metal ? 1.7 : 1.45,
      PISTOL: 1.85,
      BOMB: metal ? 1.8 : 2.1,
      HAMMER: 1.7,
      SPEAR: 1.9,
      BLADE: 1.55,
    },
    attack: metal ? 1.15 : 1.25,
    strain: metal ? 1.1 : 1.2,
    briefing: metal
      ? '방어막이 켜진 동안 가슴은 피해를 받지 않습니다. 발광하는 전기 패널을 피하세요.<br>회전 관절 옆의 프레임과 환기 발판을 이용하세요.'
      : '과열된 균열에서 벗어나 청록색 발판을 찾으세요. 5 키로 냉각제를 사용합니다.<br>어깨가 뜨거울 때는 조절기가 보호됩니다. 냉각 시점을 기다리세요.',
    plan: metal
      ? '양쪽 어깨의 원형 발생기 → 가슴 장갑과 반응로 → 헬멧과 제어 코어<br>팔 장치는 원거리 공격을, 등 냉각 팬은 기계 냉각을 담당합니다.'
      : '어깨 양쪽 열 조절 기관 → 화산암 껍질과 열핵 → 머리 장갑과 최종 열핵<br>등 분출구를 부수면 분화 범위가 줄어듭니다.',
    lessons: metal
      ? [
          '회전 무릎에서 W로 다음 지점 이동',
          '방전이 끝나면 W로 통과',
          '어깨 발생기를 공격해 손상시키세요',
          '광선이 고정되면 옆으로 달리세요',
          'F로 기계 프레임에 연결',
          '반응로와 제어 코어를 파괴하세요',
        ]
      : [
          '고온 부위에서 W로 이동',
          '5 키로 열을 낮추세요',
          'W로 냉각 발판에 도착하세요',
          '분출 예고 원에서 벗어나세요',
          '냉각 시점에 조절기를 공격하세요',
          'F로 고온 부위에서 탈출하세요',
        ],
    phases: stone.phases.map((p, i) => ({
      ...p,
      name: names[i],
      goal: goals[i],
      enter: conditions[i],
      attacks: i === 4 ? [] : i === 3 ? all.slice(15) : all.slice(0, [8, 14, 15][i]),
      move: p.move * (metal ? 1.22 : 0.89),
      bpm: p.bpm + (metal ? 14 : -6),
      color: metal ? 0x55e4ff : 0xff5c12,
    })),
  }
}
export const iron = variant(true),
  magma = variant(false)
export const registry = [stone, iron, magma]
