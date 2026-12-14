import type { Zone } from './TitanAIConfig'
type Move =
  | 'STONE_STOMP'
  | 'TITAN_FIST'
  | 'ARM_WHIP'
  | 'BODY_SHAKE'
  | 'TITAN_ROAR'
  | 'SWEEPING_HAND'
  | 'TITAN_SPIN'
  | 'RAMPAGE_CHARGE'
  | 'HEAD_THRASH'
  | 'LAST_GUARDIAN'
  | 'DESPERATE_SHAKE'
  | 'CORE_SURGE'
type Effect =
  | 'impact'
  | 'spark'
  | 'cascade'
  | 'pulse'
  | 'beam'
  | 'salvo'
  | 'push'
  | 'pull'
  | 'vent'
  | 'jam'
  | 'blast'
  | 'shock'
  | 'shield'
  | 'hot'
  | 'eruption'
  | 'fireball'
  | 'breath'
  | 'rain'
  | 'heat'
  | 'trail'
  | 'flare'
  | 'ash'
  | 'inferno'
  | 'overflow'
  | 'cataclysm'
  | 'last'
type Spec = [string, string, Move, Effect, number, number, string]
export const ironPatterns = [
  ['HYDRAULIC_STOMP', '유압 충격', 'STONE_STOMP', 'impact', 1.55, 22, '지면 파동을 점프로 넘기세요'],
  ['STEEL_CRUSH', '강철 압쇄', 'TITAN_FIST', 'impact', 1.65, 30, '주먹 경로에서 옆으로 이동'],
  ['ROTARY_ARM', '회전 관절', 'ARM_WHIP', 'impact', 1.8, 21, '회전하는 팔을 벗어나세요'],
  ['ELECTRIC_DISCHARGE', '국소 방전', 'BODY_SHAKE', 'spark', 1.9, 0, '점멸하는 구역을 벗어나세요'],
  ['FULL_BODY_ELECTRIFY', '순차 통전', 'TITAN_ROAR', 'cascade', 2.4, 0, '환기 발판으로 이동'],
  ['PLASMA_BURST', '플라스마 연사', 'SWEEPING_HAND', 'pulse', 1.65, 17, '발광탄을 옆으로 회피'],
  ['ENERGY_BEAM', '광선 조준', 'HEAD_THRASH', 'beam', 2.3, 23, '광선 예고선에서 이탈'],
  ['MISSILE_BARRAGE', '유도 에너지탄', 'TITAN_ROAR', 'salvo', 2.35, 20, '표적이 고정되면 방향 전환'],
  ['MAGNETIC_REPULSE', '자기 반발', 'BODY_SHAKE', 'push', 1.7, 0, 'Ctrl 저항 또는 거리 확보'],
  ['MAGNETIC_PULL', '자기 인력', 'TITAN_SPIN', 'pull', 1.9, 0, '반대 방향으로 공중 부스트'],
  ['OVERHEAT_VENT', '냉각 증기', 'TITAN_ROAR', 'vent', 1.84, 16, '등 냉각 팬에서 이탈'],
  ['MECHANICAL_SPIN', '동력 회전', 'TITAN_SPIN', 'impact', 1.76, 0, 'Ctrl로 회전 충격 저항'],
  ['STEEL_RAMPAGE', '기계 돌진', 'RAMPAGE_CHARGE', 'impact', 2.2, 30, '돌진 경로 밖으로 이동'],
  ['GRAPPLE_JAMMER', '갈고리 교란', 'HEAD_THRASH', 'jam', 1.85, 0, '발광 구역을 피하고 로프를 풀어주세요'],
  ['REACTOR_OVERLOAD', '반응로 과부하', 'TITAN_ROAR', 'blast', 2.55, 24, '반응로에서 7m 이상 이탈'],
  ['EMERGENCY_POWER_SURGE', '비상 방전', 'BODY_SHAKE', 'shock', 2, 0, '비상 전력 구역 이탈'],
  ['LAST_MACHINE_STRIKE', '최후의 강철 주먹', 'LAST_GUARDIAN', 'impact', 1.72, 25, '기계 손 궤적을 피하세요'],
  ['CONTROL_CORE_DEFENSE', '제어 코어 방어', 'CORE_SURGE', 'shield', 2.3, 20, '제어 코어의 구체 밖으로 이탈'],
  ['UNSTABLE_ROTATION', '불안정 회전', 'TITAN_SPIN', 'impact', 1.93, 0, 'Ctrl로 비틀림 저항'],
  ['TERMINAL_OVERLOAD', '최후 과부하', 'TITAN_ROAR', 'last', 2.65, 22, '표시된 방전 위치에서 벗어나세요'],
] as const satisfies readonly Spec[]
export const magmaPatterns = [
  ['MAGMA_STOMP', '용암 지진', 'STONE_STOMP', 'impact', 1.76, 21, '열 충격파를 점프로 회피'],
  ['VOLCANIC_FIST', '화산 강타', 'TITAN_FIST', 'impact', 1.85, 28, '열기가 모인 주먹을 회피'],
  ['LAVA_SWEEP', '용암 쓸기', 'SWEEPING_HAND', 'impact', 1.7, 21, '팔과 열기 궤적에서 이탈'],
  ['MOLTEN_BODY', '신체 가열', 'BODY_SHAKE', 'hot', 2, 0, '점멸하는 고온 표면 이탈'],
  ['LAVA_ERUPTION', '용암 분출', 'TITAN_ROAR', 'eruption', 2.2, 16, '분출구와 거리를 유지하세요'],
  ['FIREBALL_BURST', '화염구 연사', 'HEAD_THRASH', 'fireball', 1.85, 18, '화염구를 옆으로 회피'],
  ['VOLCANIC_BREATH', '화산 숨결', 'TITAN_ROAR', 'breath', 2.45, 21, '부채꼴 전방을 피하세요'],
  ['MAGMA_RAIN', '화산암 낙하', 'TITAN_ROAR', 'rain', 2.21, 19, '낙하 지점에서 이탈'],
  ['HEAT_WAVE', '열기 파동', 'BODY_SHAKE', 'heat', 2.4, 0, '냉각 발판에서 열을 낮추세요'],
  ['CRUST_SHAKE', '지각 진동', 'BODY_SHAKE', 'impact', 1.5, 0, 'Ctrl로 지각 흔들림 저항'],
  ['LAVA_TRAIL', '용암 흔적', 'RAMPAGE_CHARGE', 'trail', 2.15, 0, '발밑의 용암 경로 이탈'],
  ['VOLCANIC_CHARGE', '화산 돌진', 'RAMPAGE_CHARGE', 'impact', 2.36, 28, '돌진 축에서 벗어나세요'],
  ['CORE_FLARE', '열핵 섬광', 'TITAN_ROAR', 'flare', 2.52, 22, '가슴에서 7m 이상 이탈'],
  ['ASH_STORM', '화산재 폭풍', 'TITAN_SPIN', 'ash', 1.9, 0, '화산재 밖으로 이동'],
  ['INFERNO_ERUPTION', '대분화', 'TITAN_ROAR', 'inferno', 2.85, 22, '분출 지점 사이로 이동'],
  ['INFERNO_SHAKE', '불지옥 진동', 'DESPERATE_SHAKE', 'impact', 1.82, 0, 'Ctrl 저항 후 냉각'],
  ['MAGMA_OVERFLOW', '균열 범람', 'BODY_SHAKE', 'overflow', 2.15, 0, '냉각된 현무암으로 이동'],
  ['VOLCANIC_CATACLYSM', '연속 대분화', 'TITAN_SPIN', 'cataclysm', 2.84, 23, '연속 분출 방향을 피하세요'],
  ['LAST_HEAT_SURGE', '최종 열 파동', 'CORE_SURGE', 'shield', 2.12, 18, '머리 열핵에서 이탈'],
  ['FINAL_INFERNO', '최후의 화염', 'TITAN_ROAR', 'last', 2.92, 24, '발광하는 폭발 지점 이탈'],
] as const satisfies readonly Spec[]
export const patterns = [...ironPatterns, ...magmaPatterns]
export type SpecialId = (typeof patterns)[number][0]
export type { Effect }
export function weights(effect: Effect): Partial<Record<Zone, number>> {
  switch (effect) {
    case 'salvo':
    case 'beam':
    case 'pulse':
    case 'fireball':
    case 'rain':
    case 'breath':
      return { GROUND: 100, AIRBORNE: 110, GRAPPLING: 78, UPPER_BODY: 60, HEAD: 54 }
    case 'jam':
    case 'pull':
      return { GRAPPLING: 129, AIRBORNE: 107 }
    case 'shield':
      return { HEAD: 125, GRAPPLING: 55 }
    case 'trail':
      return { GROUND: 90 }
    case 'vent':
    case 'blast':
    case 'flare':
    case 'eruption':
      return { UPPER_BODY: 103, GRAPPLING: 80 }
    default:
      return { GROUND: 56, LOWER_BODY: 83, UPPER_BODY: 82, HEAD: 89, GRAPPLING: 64, AIRBORNE: 41 }
  }
}
