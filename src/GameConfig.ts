export const config = {
  player: { height: 1.8, radius: .37, walk: 4.9, run: 9.5, response: 13, jump: 8.1, gravity: 22, energy: 100 },
  health: { max: 100, safeSpeed: 13, damagePerSpeed: 5.5 },
  grip: { max: 100, hang: 2, move: 4.2, rush: 8.5, recover: 23, rest: 12, warning: .25, regrab: 5 },
  climb: { reach: 2.55, stepLimit: 3.95, leap: 5.7, grabRadius: 1.12, jumpCost: 7, speed: 3.15, rush: 5.1, attach: 6, offset: .53 },
  camera: { near: .08, far: 320, sensitivity: .0024, ground: 6, climbing: 4.6 },
  guardian: { health: 100, strideSeconds: 8 },
  arenaRadius: 36
} as const
