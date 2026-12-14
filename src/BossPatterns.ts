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
  | 'beast'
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
export const beastPatterns = [
  ['THUNDER_BREATH', 'THUNDER BREATH', 'TITAN_ROAR', 'beast', 1.7, 14, '머리 전방에서 옆으로', 'cone'],
  ['WING_GUST', 'WING GUST', 'TITAN_ROAR', 'beast', 1.83, 15, '바람 반대로 부스트', 'gust'],
  ['SKY_DIVE', 'SKY DIVE', 'TITAN_ROAR', 'beast', 1.96, 16, '하강 궤도 이탈 · Ctrl', 'dive'],
  ['AERIAL_ROLL', 'AERIAL ROLL', 'TITAN_ROAR', 'beast', 2.09, 17, '안정 지점에서 Ctrl', 'roll'],
  ['TAIL_WHIP', 'TAIL WHIP', 'TITAN_ROAR', 'beast', 2.22, 18, '꼬리 궤적 밖으로', 'tail'],
  ['LIGHTNING_STRIKE', 'LIGHTNING STRIKE', 'TITAN_ROAR', 'beast', 1.9, 20, '점멸하는 원 밖으로', 'bolt'],
  ['STORM_WING', 'STORM WING', 'TITAN_ROAR', 'beast', 1.7, 20, '날개에서 등으로', 'wing'],
  ['THUNDER_SCALE', 'THUNDER SCALE', 'TITAN_ROAR', 'beast', 1.83, 21, '비늘에서 안전 발판으로', 'scales'],
  ['DRAGON_CLAW', 'DRAGON CLAW', 'TITAN_ROAR', 'beast', 1.96, 22, '발톱에서 거리 확보', 'claw'],
  ['CYCLONE_SPIN', 'CYCLONE SPIN', 'TITAN_ROAR', 'beast', 2.09, 23, '갈고리로 중심 이탈', 'vortex'],
  ['CLOUD_BURST', 'CLOUD BURST', 'TITAN_ROAR', 'beast', 2.22, 14, '구름 아래에서 이탈', 'cloud'],
  ['SKY_SHATTER', 'SKY SHATTER', 'TITAN_ROAR', 'beast', 2.35, 15, '지면 표식 밖으로', 'ground'],
  ['WING_SHAKE', 'WING SHAKE', 'TITAN_ROAR', 'beast', 1.7, 16, '날개에서 Ctrl 저항', 'wingShake'],
  ['TEMPEST_ROAR', 'TEMPEST ROAR', 'TITAN_ROAR', 'beast', 1.83, 17, '발판에서 Ctrl 방어', 'air'],
  ['STORM_DESCENT', 'STORM DESCENT', 'TITAN_ROAR', 'beast', 1.96, 18, '하강 궤도 이탈 · Ctrl', 'dive'],
  [
    'LAST_THUNDER_BREATH',
    'LAST THUNDER BREATH',
    'TITAN_ROAR',
    'beast',
    2.09,
    19,
    '머리 전방에서 옆으로',
    'cone',
  ],
  ['TEMPEST_OVERLOAD', 'TEMPEST OVERLOAD', 'TITAN_ROAR', 'beast', 2.22, 20, '핵 반경 밖으로', 'core'],
  ['DESPERATE_TAIL', 'DESPERATE TAIL', 'TITAN_ROAR', 'beast', 2.35, 21, '꼬리 궤적 밖으로', 'tail'],
  ['DRAGON_STORM_SHAKE', 'DRAGON STORM SHAKE', 'TITAN_ROAR', 'beast', 1.7, 22, '안정 지점에서 Ctrl', 'roll'],
  ['FINAL_LIGHTNING', 'FINAL LIGHTNING', 'TITAN_ROAR', 'beast', 1.9, 20, '점멸하는 원 밖으로', 'bolt'],
  ['GLACIAL_STOMP', 'GLACIAL STOMP', 'TITAN_ROAR', 'beast', 1.96, 14, '지면 파동 점프', 'stomp'],
  ['FROST_BREATH', 'FROST BREATH', 'TITAN_ROAR', 'beast', 2.09, 15, '머리 전방에서 옆으로', 'cone'],
  ['ICE_SHARD_BURST', 'ICE SHARD BURST', 'TITAN_ROAR', 'beast', 2.22, 16, '탄도 옆으로 이동', 'shots'],
  ['BLIZZARD_FIELD', 'BLIZZARD FIELD', 'TITAN_ROAR', 'beast', 2.35, 17, '온열 지점으로', 'weather'],
  ['FROZEN_ARMOR', 'FROZEN ARMOR', 'TITAN_ROAR', 'beast', 1.7, 18, '온열 발판으로', 'freeze'],
  ['HORN_SWEEP', 'HORN SWEEP', 'TITAN_ROAR', 'beast', 1.83, 19, '뿔의 궤도 이탈', 'horn'],
  ['ICE_AVALANCHE', 'ICE AVALANCHE', 'TITAN_ROAR', 'beast', 1.96, 20, '낙빙 구역 이탈', 'debris'],
  ['GLACIAL_CHARGE', 'GLACIAL CHARGE', 'TITAN_ROAR', 'beast', 2.09, 21, '돌진 방향 옆으로', 'charge'],
  ['FROST_SHAKE', 'FROST SHAKE', 'TITAN_ROAR', 'beast', 2.22, 22, '안정 지점에서 Ctrl', 'roll'],
  ['ICE_CRUSH', 'ICE CRUSH', 'TITAN_ROAR', 'beast', 2.35, 23, '절벽에서 이탈', 'cliff'],
  ['FROZEN_GROUND', 'FROZEN GROUND', 'TITAN_ROAR', 'beast', 1.7, 14, '빙판에서 점프', 'ice'],
  ['COLD_WAVE', 'COLD WAVE', 'TITAN_ROAR', 'beast', 1.83, 15, '파동 점프 또는 Ctrl', 'wave'],
  ['CRYSTAL_ERUPTION', 'CRYSTAL ERUPTION', 'TITAN_ROAR', 'beast', 1.96, 16, '결정 표식 밖으로', 'eruption'],
  ['BEHEMOTH_ROAR', 'BEHEMOTH ROAR', 'TITAN_ROAR', 'beast', 2.09, 17, '발판에서 Ctrl 방어', 'air'],
  ['ABSOLUTE_ZERO', 'ABSOLUTE ZERO', 'TITAN_ROAR', 'beast', 2.22, 18, '온열 지점으로', 'weather'],
  ['ETERNAL_BLIZZARD', 'ETERNAL BLIZZARD', 'TITAN_ROAR', 'beast', 2.35, 19, '온열 지점으로', 'weather'],
  ['FROST_OVERLOAD', 'FROST OVERLOAD', 'TITAN_ROAR', 'beast', 1.7, 20, '핵 반경 밖으로', 'core'],
  ['GLACIAL_COLLAPSE', 'GLACIAL COLLAPSE', 'TITAN_ROAR', 'beast', 1.83, 21, '낙빙 구역 이탈', 'debris'],
  ['FINAL_ICE_WAVE', 'FINAL ICE WAVE', 'TITAN_ROAR', 'beast', 1.96, 22, '파동 점프 또는 Ctrl', 'wave'],
  ['LAST_FROZEN_ROAR', 'LAST FROZEN ROAR', 'TITAN_ROAR', 'beast', 2.09, 23, '발판에서 Ctrl 방어', 'air'],
  ['STEEL_PINCER', 'STEEL PINCER', 'TITAN_ROAR', 'beast', 2.22, 14, '집게 안쪽 이탈', 'pinch'],
  ['DOUBLE_CRUSH', 'DOUBLE CRUSH', 'TITAN_ROAR', 'beast', 2.35, 15, '양쪽 집게에서 이탈', 'both'],
  ['TAIL_STRIKE', 'TAIL STRIKE', 'TITAN_ROAR', 'beast', 1.7, 16, '꼬리 궤적 밖으로', 'tail'],
  ['PLASMA_STINGER', 'PLASMA STINGER', 'TITAN_ROAR', 'beast', 1.83, 17, '탄도 옆으로 이동', 'shots'],
  ['SCORPION_SWEEP', 'SCORPION SWEEP', 'TITAN_ROAR', 'beast', 1.96, 18, '꼬리 궤적 밖으로', 'tail'],
  ['MULTI_LEG_STOMP', 'MULTI LEG STOMP', 'TITAN_ROAR', 'beast', 2.09, 19, '지면 파동 점프', 'stomp'],
  ['DESERT_CHARGE', 'DESERT CHARGE', 'TITAN_ROAR', 'beast', 2.22, 20, '돌진 방향 옆으로', 'charge'],
  ['SAND_BURROW', 'SAND BURROW', 'TITAN_ROAR', 'beast', 3, 21, '로프 해제 후 표식에서 이탈', 'burrow'],
  ['SAND_BLAST', 'SAND BLAST', 'TITAN_ROAR', 'beast', 1.7, 22, '바람 반대로 부스트', 'gust'],
  ['ROTATING_CARAPACE', 'ROTATING CARAPACE', 'TITAN_ROAR', 'beast', 1.83, 23, '안정 지점에서 Ctrl', 'roll'],
  ['HYDRAULIC_SHOCK', 'HYDRAULIC SHOCK', 'TITAN_ROAR', 'beast', 1.96, 14, '다리에서 몸통으로', 'leg'],
  ['TAIL_SHAKE', 'TAIL SHAKE', 'TITAN_ROAR', 'beast', 2.09, 15, '꼬리에서 Ctrl', 'tailShake'],
  [
    'ELECTROMAGNETIC_FIELD',
    'ELECTROMAGNETIC FIELD',
    'TITAN_ROAR',
    'beast',
    2.22,
    16,
    '중앙 전자기장 이탈',
    'field',
  ],
  ['DUNE_COLLAPSE', 'DUNE COLLAPSE', 'TITAN_ROAR', 'beast', 2.35, 17, '지면 표식 밖으로', 'ground'],
  ['REAPER_OVERLOAD', 'REAPER OVERLOAD', 'TITAN_ROAR', 'beast', 1.7, 18, '핵 반경 밖으로', 'core'],
  ['LAST_PINCER', 'LAST PINCER', 'TITAN_ROAR', 'beast', 1.83, 19, '집게 안쪽 이탈', 'pinch'],
  ['TERMINAL_STINGER', 'TERMINAL STINGER', 'TITAN_ROAR', 'beast', 1.96, 20, '탄도 옆으로 이동', 'shots'],
  ['EMERGENCY_ROTATION', 'EMERGENCY ROTATION', 'TITAN_ROAR', 'beast', 2.09, 21, '안정 지점에서 Ctrl', 'roll'],
  [
    'REACTOR_AFTERSHOCK',
    'REACTOR AFTERSHOCK',
    'TITAN_ROAR',
    'beast',
    2.22,
    22,
    '파동 점프 또는 Ctrl',
    'wave',
  ],
  [
    'FINAL_REAPER_FIELD',
    'FINAL REAPER FIELD',
    'TITAN_ROAR',
    'beast',
    2.35,
    23,
    '중앙 전자기장 이탈',
    'field',
  ],
] as const satisfies readonly [...Spec, string][]
export const lastPatterns = [
  ['TENTACLE_SLAM', 'TENTACLE SLAM', 'TITAN_ROAR', 'beast', 1.6, 15, '촉수 표식 이탈', 'ocean'],
  ['ABYSS_SWEEP', 'ABYSS SWEEP', 'TITAN_ROAR', 'beast', 1.72, 16, '잠수하거나 위로', 'ocean'],
  ['WHIRLPOOL', 'WHIRLPOOL', 'TITAN_ROAR', 'beast', 1.84, 17, '바깥쪽 Shift', 'ocean'],
  ['DEEP_CURRENT', 'DEEP CURRENT', 'TITAN_ROAR', 'beast', 1.96, 18, '역방향 수영', 'ocean'],
  ['TIDAL_WAVE', 'TIDAL WAVE', 'TITAN_ROAR', 'beast', 2.08, 19, '파도 아래로', 'ocean'],
  ['ABYSS_DIVE', 'ABYSS DIVE', 'TITAN_ROAR', 'beast', 2.2, 20, '공기 발판 확보', 'ocean'],
  ['LEVIATHAN_BREACH', 'LEVIATHAN BREACH', 'TITAN_ROAR', 'beast', 2.32, 15, '측면 수영', 'ocean'],
  ['TENTACLE_SHAKE', 'TENTACLE SHAKE', 'TITAN_ROAR', 'beast', 1.6, 16, '부착 후 Ctrl', 'ocean'],
  ['ABYSSAL_BEAM', 'ABYSSAL BEAM', 'TITAN_ROAR', 'beast', 1.72, 17, '광선 옆으로', 'ocean'],
  ['PRESSURE_WAVE', 'PRESSURE WAVE', 'TITAN_ROAR', 'beast', 1.84, 18, '충격 고리 벗어나기', 'ocean'],
  ['BLACK_WATER', 'BLACK WATER', 'TITAN_ROAR', 'beast', 1.96, 19, '먹구름 밖으로', 'ocean'],
  ['TAIL_CYCLONE', 'TAIL CYCLONE', 'TITAN_ROAR', 'beast', 2.08, 20, '꼬리 멀리', 'ocean'],
  ['TENTACLE_ENCLOSURE', 'TENTACLE ENCLOSURE', 'TITAN_ROAR', 'beast', 2.2, 15, '열린 쪽 F', 'ocean'],
  ['ABYSS_ROAR', 'ABYSS ROAR', 'TITAN_ROAR', 'beast', 2.32, 16, '파동에 Ctrl', 'ocean'],
  ['OCEAN_DEVASTATION', 'OCEAN DEVASTATION', 'TITAN_ROAR', 'beast', 1.6, 17, '촉수 사이 벗어나기', 'ocean'],
  [
    'FINAL_TENTACLE_RAMPAGE',
    'FINAL TENTACLE RAMPAGE',
    'TITAN_ROAR',
    'beast',
    1.72,
    18,
    '연속 타격 밖으로',
    'ocean',
  ],
  [
    'ABYSS_VORTEX_MAXIMUM',
    'ABYSS VORTEX MAXIMUM',
    'TITAN_ROAR',
    'beast',
    1.84,
    19,
    '수면 방향 부스터',
    'ocean',
  ],
  ['OCEAN_COLLAPSE', 'OCEAN COLLAPSE', 'TITAN_ROAR', 'beast', 1.96, 20, '해상 구조물 이탈', 'ocean'],
  ['LAST_ABYSS_BEAM', 'LAST ABYSS BEAM', 'TITAN_ROAR', 'beast', 2.08, 15, '집중 광선 옆으로', 'ocean'],
  ['LEVIATHAN_FINAL_ROAR', 'LEVIATHAN FINAL ROAR', 'TITAN_ROAR', 'beast', 2.2, 16, '수중에서 Ctrl', 'ocean'],
  ['DIVINE_STOMP', 'DIVINE STOMP', 'TITAN_ROAR', 'beast', 2.32, 17, '충격파 점프', 'divine'],
  ['GOD_FIST', 'GOD FIST', 'TITAN_ROAR', 'beast', 1.6, 18, '주먹 표식 이탈', 'divine'],
  ['CELESTIAL_SWEEP', 'CELESTIAL SWEEP', 'TITAN_ROAR', 'beast', 1.72, 19, '팔 아래로', 'divine'],
  ['DIVINE_SHAKE', 'DIVINE SHAKE', 'TITAN_ROAR', 'beast', 1.84, 20, '안정 지점 Ctrl', 'divine'],
  ['GRAVITY_CRUSH', 'GRAVITY CRUSH', 'TITAN_ROAR', 'beast', 1.96, 15, '지면에 부착', 'divine'],
  ['GRAVITY_REVERSE', 'GRAVITY REVERSE', 'TITAN_ROAR', 'beast', 2.08, 16, '위쪽 F', 'divine'],
  ['GRAVITY_PULL', 'GRAVITY PULL', 'TITAN_ROAR', 'beast', 2.2, 17, '중심에서 이탈', 'divine'],
  ['GRAVITY_REPULSE', 'GRAVITY REPULSE', 'TITAN_ROAR', 'beast', 2.32, 18, '측면 갈고리', 'divine'],
  ['CELESTIAL_BEAM', 'CELESTIAL BEAM', 'TITAN_ROAR', 'beast', 1.6, 19, '광선 옆으로', 'divine'],
  ['DIVINE_METEOR', 'DIVINE METEOR', 'TITAN_ROAR', 'beast', 1.72, 20, '낙석 표식 이탈', 'divine'],
  ['ARMOR_STORM', 'ARMOR STORM', 'TITAN_ROAR', 'beast', 1.84, 15, '회전판 안쪽으로', 'divine'],
  ['TITAN_JUDGEMENT', 'TITAN JUDGEMENT', 'TITAN_ROAR', 'beast', 1.96, 16, '빛기둥 이탈', 'divine'],
  ['CELESTIAL_LIGHTNING', 'CELESTIAL LIGHTNING', 'TITAN_ROAR', 'beast', 2.08, 17, '낙뢰 지점 이탈', 'divine'],
  ['INFERNO_FIELD', 'INFERNO FIELD', 'TITAN_ROAR', 'beast', 2.2, 18, '고온 표면 이탈', 'divine'],
  ['ETERNAL_FROST', 'ETERNAL FROST', 'TITAN_ROAR', 'beast', 2.32, 19, '결빙 시 Ctrl', 'divine'],
  ['MAGNETIC_OVERLOAD', 'MAGNETIC OVERLOAD', 'TITAN_ROAR', 'beast', 1.6, 20, '장력 낮추기', 'divine'],
  ['ABYSS_VORTEX', 'ABYSS VORTEX', 'TITAN_ROAR', 'beast', 1.72, 15, '소용돌이 측면 F', 'divine'],
  ['CELESTIAL_COLLAPSE', 'CELESTIAL COLLAPSE', 'TITAN_ROAR', 'beast', 1.84, 16, '불안정 발판 이탈', 'divine'],
  ['DIVINE_ROAR', 'DIVINE ROAR', 'TITAN_ROAR', 'beast', 1.96, 17, '파동에 Ctrl', 'divine'],
  ['GODS_WRATH', "GOD'S WRATH", 'TITAN_ROAR', 'beast', 2.08, 18, '핵에서 후퇴', 'divine'],
  [
    'ABSOLUTE_GRAVITY',
    'ABSOLUTE GRAVITY',
    'TITAN_ROAR',
    'beast',
    2.2,
    19,
    '역전 → 측면 → 무중력 · 부착',
    'divine',
  ],
  [
    'CELESTIAL_APOCALYPSE',
    'CELESTIAL APOCALYPSE',
    'TITAN_ROAR',
    'beast',
    2.32,
    20,
    '폭발 표식 이탈',
    'divine',
  ],
  ['GODS_HAND', "GOD'S HAND", 'TITAN_ROAR', 'beast', 1.6, 15, '손바닥 밖으로', 'divine'],
  ['DIMENSION_BREAK', 'DIMENSION BREAK', 'TITAN_ROAR', 'beast', 1.72, 16, '보라 발판으로', 'divine'],
  [
    'DIVINE_METEOR_STORM',
    'DIVINE METEOR STORM',
    'TITAN_ROAR',
    'beast',
    1.84,
    17,
    '연속 낙석 측면으로',
    'divine',
  ],
  [
    'TITAN_LEGACY_BURST',
    'TITAN LEGACY BURST',
    'TITAN_ROAR',
    'beast',
    1.96,
    18,
    '전기 → 열 → 얼음 · 이동',
    'divine',
  ],
  [
    'CORE_DEFENSE_MAXIMUM',
    'CORE DEFENSE MAXIMUM',
    'TITAN_ROAR',
    'beast',
    2.08,
    19,
    '핵에서 잠시 이탈',
    'divine',
  ],
  [
    'THE_END_OF_WORLD',
    'THE END OF WORLD',
    'TITAN_ROAR',
    'beast',
    3.6,
    20,
    '중력 역전 · 안정 지점 Ctrl',
    'divine',
  ],
] as const satisfies readonly [...Spec, string][]
export const patterns = [...ironPatterns, ...magmaPatterns, ...beastPatterns, ...lastPatterns]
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
