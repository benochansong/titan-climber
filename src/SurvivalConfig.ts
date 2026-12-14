export const difficulties = {
  NOVICE: { drain: 0.65, recovery: 1.4, damage: 0.6, shock: 0.58, window: 1.45, stock: [2, 2, 1, 1] },
  NORMAL: { drain: 1, recovery: 1, damage: 1, shock: 1, window: 1, stock: [2, 2, 1, 1] },
  VETERAN: { drain: 1.25, recovery: 0.85, damage: 1.2, shock: 1.18, window: 0.84, stock: [2, 2, 1, 1] },
  NIGHTMARE: { drain: 1.5, recovery: 0.7, damage: 1.5, shock: 1.39, window: 0.65, stock: [1, 1, 1, 0] },
}
export type Difficulty = keyof typeof difficulties
export const items = [
  { name: 'MED KIT', amount: 35, time: 1.5, cooldown: 7 },
  { name: 'GRIP BOOSTER', amount: 30, time: 0.8, cooldown: 5 },
  { name: 'STABILIZER', amount: 40, time: 0.34, cooldown: 8 },
  { name: 'ENERGY CELL', amount: 40, time: 0.56, cooldown: 4 },
]
export const survival = {
  balance: 100,
  fatigue: 100,
  energyRegen: 4,
  timing: { perfect: 0.25, late: 0.21, lockout: 0.56, interval: 8, warning: 1.5 },
  crisis: {
    unstable: 36,
    slip: 14,
    slideTime: 0.54,
    oneHandTime: 1.12,
    criticalTime: 1.24,
    recoveryDistance: 1.07,
    recoverySpeed: 6,
    recoveryLockout: 2,
    airTime: 0.62,
    airReach: 1.4,
  },
  protection: 0.48,
  continuousInterval: 1,
  stabilizerTime: 5,
  landingStun: 0.38,
  fallCurve: [
    [3, 0],
    [3.1, 5],
    [6, 15],
    [12, 35],
    [20, 70],
    [26, 105],
    [50, 220],
  ],
  fatigueRates: { normal: 0.21, fast: 0.63, hold: 0.81, crisis: 1.37, ground: -5, rest: -3.2 },
} as const
export const patterns = [
  { name: 'TREMOR', force: 19 },
  { name: 'TORSO SWING', force: 55 },
  { name: 'ARM SWEEP', force: 66 },
  { name: 'STOMP', force: 72 },
] as const
