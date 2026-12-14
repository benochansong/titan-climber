import type { GameEngine } from './GameEngine'
import type { Vector3 } from 'three'
import type { SurvivalEvent } from './SurvivalEvents'
import type { Hit } from './PartDamage'
import { asset, AudioMixer, levels, type Channel, type Patch, type Asset } from './AudioMixer'
import { scores, DynamicMusic } from './DynamicMusic'

const roars: Record<string, Patch[]> = {
  stone: [
    [105, 2, 0.79, 'horn', 0, 0.41, 0.19],
    [290, 2.45, 1.4, 'noise', 0.04, 0.55, 0.25],
    [51, 1.5, 0.7, 'triangle', 0.39, 0.79, 0.21],
  ],
  iron: [
    [156, 1.5, 0.68, 'sawtooth', 0, 0.73, 0.22],
    [225, 1.1, 0.48, 'square', 0.32, 0.73, 0.12],
    [3100, 0.69, 0.6, 'noise', 0.1],
  ],
  magma: [
    [58, 2.65, 0.9, 'horn', 0, 0.7, 0.45],
    [460, 2.6, 1.8, 'noise', 0, 3, 0.46],
    [130, 1.35, 0.5, 'string', 0.72, 0.4],
  ],
  storm: [
    [280, 1.65, 0.52, 'horn', 0, 2.6, 0.34],
    [2280, 1.85, 1, 'noise', 0.12, 0.3, 0.19],
    [472, 1.3, 0.32, 'string', 0.57, 0.32, 0.13],
  ],
  frost: [
    [118, 2, 0.72, 'vowel', 0, 0.33, 0.24],
    [1560, 2.6, 0.7, 'noise', 0.31, 2, 0.22],
    [1110, 1.12, 0.21, 'sine', 0.68, 1.034],
  ],
  desert: [
    [81, 0.58, 0.9, 'square', 0, 0.5],
    [1800, 0.46, 1.2, 'noise', 0.24],
    [183, 0.61, 0.56, 'sawtooth', 0.43, 0.58],
    [79, 1.45, 0.76, 'horn', 0.8, 0.44],
  ],
  abyss: [
    [49, 2.8, 0.96, 'triangle', 0, 1.47, 0.65],
    [148, 2.66, 0.7, 'vowel', 0.18, 0.58, 0.57],
    [311, 1.75, 0.42, 'sine', 0.98, 0.53, 0.42],
  ],
  god: [73, 110, 147, 220, 277].map((f, i) => [f, 2.9, 0.48, 'vowel', i * 0.12, 1.49, 0.42]),
}
const arms: Patch[][] = [
  [
    [2450, 0.24, 0.55, 'noise', 0, 0.24],
    [711, 0.29, 0.24, 'string', 0, 0.47],
  ],
  [
    [190, 0.45, 0.62, 'noise', 0, 3],
    [107, 0.42, 0.47, 'triangle', 0, 0.38],
  ],
  [
    [1150, 0.36, 0.29, 'sawtooth', 0, 0.09],
    [3300, 0.22, 0.62, 'noise'],
  ],
  [
    [1720, 0.21, 0.33, 'triangle', 0, 0.34],
    [2040, 0.17, 0.26, 'sine', 0.042, 0.28],
  ],
  [
    [288, 0.56, 0.39, 'horn', 0, 3],
    [2100, 0.39, 0.64, 'noise', 0.08, 0.25],
  ],
]
const breaks: Record<string, Patch[]> = {
  ON_PART_CRACKED: [
    [1980, 0.18, 1, 'noise'],
    [490, 0.22, 0.26, 'triangle'],
  ],
  ON_PART_CRITICAL: [
    [321, 0.41, 0.9, 'noise'],
    [214, 0.45, 0.35],
  ],
  ON_JOINT_DISABLED: [
    [94, 0.76, 0.83, 'horn', 0, 0.36],
    [685, 0.34, 1, 'noise'],
  ],
  ON_ARMOR_DETACHED: [
    [82, 0.95, 0.8, 'triangle', 0, 0.43],
    [457, 0.82, 1.4, 'noise'],
    [1780, 0.33, 0.89, 'noise', 0.18],
  ],
  ON_CORE_DESTROYED: [
    [115, 0.94, 0.97, 'sine', 0, 0.38],
    [832, 1.2, 1.4, 'noise'],
    [64, 1.23, 0.85, 'horn', 0.16, 0.56],
  ],
  ON_WEAKPOINT_EXPOSED: [
    [660, 0.61, 0.37],
    [990, 0.84, 0.32, 'sine', 0.14],
  ],
  ON_DESTRUCTION_CHAIN: [
    [620, 0.43, 0.42],
    [950, 0.53, 0.48, 'sine', 0.12],
  ],
  LAND: [
    [51, 0.73, 0.68],
    [335, 0.48, 1, 'noise'],
  ],
}
const hooks: Partial<Record<SurvivalEvent, Patch[]>> = {
  ON_GRAPPLE_FIRE: [
    [1750, 0.22, 0.7, 'noise'],
    [350, 0.17, 0.32, 'triangle', 0, 0.4],
    [1200, 0.42, 0.27, 'noise', 0.04, 2.3],
  ],
  ON_GRAPPLE_HIT: [
    [990, 0.28, 0.38],
    [120, 0.34, 0.51],
  ],
  ON_GRAPPLE_MISS: [[600, 0.26, 0.28, 'noise', 0, 0.4]],
  ON_GRAPPLE_RELEASE: [[1220, 0.2, 0.29, 'noise']],
  ROPE_TAUT: [[265, 0.32, 0.49, 'triangle', 0, 1.68]],
  ON_ROPE_OVERLOAD: [
    [560, 0.21, 0.45, 'string'],
    [620, 0.23, 0.4, 'string', 0.19],
  ],
  ON_ROPE_BREAK: [
    [2390, 0.24, 0.94, 'noise'],
    [445, 0.38, 0.47, 'triangle', 0, 0.25],
  ],
  ON_RESCUE_SUCCESS: [
    [600, 0.39, 0.37],
    [1050, 0.44, 0.37, 'sine', 0.1],
  ],
  ON_AIR_BOOST: [
    [1400, 0.59, 1, 'noise', 0, 0.32],
    [130, 0.43, 0.31, 'triangle', 0, 2.9],
  ],
}
export class Soundscape {
  theme = 'stone'
  mix?: AudioMixer
  music?: DynamicMusic
  registry = new Map<string, Asset>()
  private until = new Map<string, number>()
  private bed?: GainNode
  private wind?: GainNode
  private lastState = ''
  private grip = false
  private gravity = 'NORMAL'
  private accent = 0
  private enabled = true
  private unavailable = false
  private paused = false
  private scene = ''
  initMs = 0
  constructor(private g: GameEngine) {
    const activate = () => this.play()
    document.addEventListener('pointerdown', activate, { capture: true })
    document.addEventListener('keydown', activate, { capture: true })
    document.addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest('button,summary') && !this.paused)
          this.fx('UI', 'click', [
            [680, 0.09, 0.18, 'triangle'],
            [1450, 0.072, 0.19, 'noise'],
          ])
      },
      true,
    )
  }
  apply() {
    this.enabled = (document.getElementById('audio') as HTMLInputElement).checked
    for (const k of Object.keys(levels) as Channel[]) {
      const v = (document.getElementById('vol' + k.toLowerCase()) as HTMLInputElement)?.value
      this.mix?.volume(k, !this.enabled && k === 'MASTER' ? 0 : v ? Number(v) : levels[k])
    }
  }
  play() {
    if (this.unavailable || this.g.mode === 'pause' || this.g.combat.menu) return
    try {
      if (!this.mix) {
        const t = performance.now()
        this.mix = new AudioMixer()
        this.music = new DynamicMusic(this.mix)
        this.apply()
        this.initMs = performance.now() - t
      }
      this.paused = false
      if (this.mix.ctx.state !== 'running') this.mix.ctx.resume().catch(() => {})
      if (!this.music?.key) {
        const menu = this.g.mode === 'title'
        this.music?.start(menu ? 'menu' : this.theme)
        if (!menu && this.g.mode === 'play') {
          this.mix.listen(this.g.view.camera)
          this.bed = this.bedLoop('field', scores[this.theme].wind)
          this.wind = this.bedLoop('gust', 980)
        }
      }
    } catch {
      this.unavailable = true
      this.mix?.ctx.close().catch(() => {})
      this.mix = undefined
      this.music = undefined
    }
  }
  private bedLoop(id: string, hz: number) {
    const a = asset('bed:' + this.theme + id, 'AMBIENCE', 4, false, true)
    this.registry.set(a.id, a)
    return this.mix?.note(a, [hz, 1, 0.001, 'noise', 0, 1, 0.25])
  }
  pause() {
    this.paused = true
    this.mix?.ctx.suspend().catch(() => {})
  }
  reset() {
    this.music?.stop()
    this.mix?.clear()
    this.bed = this.wind = undefined
    this.scene = this.lastState = ''
    this.accent = 0
    this.grip = false
    this.gravity = 'NORMAL'
    this.until.clear()
  }
  result(won: boolean) {
    this.reset()
    if (!this.mix) return
    this.music?.start('menu', won)
    if (!won) {
      this.music?.arrange(1, 65, 0, 0, false, false, 'silent')
      this.fx('CINEMATIC', 'defeat', [
        [147, 2.8, 0.54, 'string', 0, 0.52, 0.19],
        [220, 2, 0.41, 'vowel', 0.33, 0.5, 0.13],
      ])
    } else this.fanfare(this.theme === 'god')
  }
  private ready(id: string, sec: number) {
    const t = this.mix?.now ?? 0
    if ((this.until.get(id) ?? -1) > t) return false
    this.until.set(id, t + sec)
    return true
  }
  fx(bus: Exclude<Channel, 'MASTER'>, id: string, patch: Patch[], pos?: Vector3, cd = 0.056) {
    const m = this.mix
    if (!m || !this.enabled || this.paused || !this.ready(bus + id, cd)) return
    const priority = bus === 'WARNING' ? (id === 'attack' ? 2 : 1) : bus === 'AMBIENCE' ? 4 : 3
    if (priority <= 2) m.duck()
    const a = asset(id, bus, priority, !!pos)
    this.registry.set(bus + id, a)
    for (const p of patch) m.note(a, p, pos)
  }
  alarm(id = 'hazard') {
    const hz = id === 'oxygen' ? 1240 : id === 'grip' ? 840 : id === 'attack' ? 510 : 695
    this.fx(
      'WARNING',
      id,
      [
        [hz, 0.3, 0.41, 'triangle'],
        [hz * 1.34, 0.36, 0.37, 'sine', 0.14],
      ],
      undefined,
      id === 'attack' ? 0.45 : 1.45,
    )
  }
  fanfare(legend: boolean) {
    this.fx(
      'UI',
      legend ? 'legend' : 'reward',
      (legend ? [220, 330, 440, 554, 660, 880, 1108] : [196, 294, 392, 494, 588]).map((hz, i) => [
        hz,
        1.22,
        0.34,
        'triangle',
        i * 0.165,
      ]),
      undefined,
      0.7,
    )
  }
  trade(id: string, max: boolean) {
    const f = id === 'buy' ? 520 : id === 'learn' ? 784 : id === 'equip' ? 390 : id === 'upgrade' ? 660 : 445
    this.fx('UI', id, [
      [f, 0.26, 0.34, 'triangle'],
      [1.5 * f, 0.45, 0.23, 'sine', 0.09],
    ])
    if (id === 'craft' || max) this.fanfare(max)
  }
  fracture(type: string, point: Vector3) {
    if (!breaks[type]) return
    this.fx('COMBAT', type, breaks[type], point)
    if (type === 'ON_ARMOR_DETACHED' || type === 'ON_WEAKPOINT_EXPOSED')
      this.accent = (this.mix?.now ?? 0) + 3
  }
  combat(e: import('./CombatConfig').CombatEvent, i: number, h?: Hit) {
    if (h && h.weapon !== 'BOMB') i = ['BLADE', 'HAMMER', 'RIFLE', 'PISTOL', 'SPEAR'].indexOf(h.weapon)
    const pitch = h?.weapon === 'BOMB' ? 167 : [720, 122, 510, 970, 310][i]
    const play = (...patch: Patch[]) => this.fx('COMBAT', e, patch, h?.point)
    switch (e) {
      case 'ON_EQUIP':
        play([740, 0.19, 0.24])
        break
      case 'ON_CHARGING':
        play([pitch * 0.45, 0.73, 0.23, 'triangle', 0, 2.5, 0.23])
        break
      case 'ON_WEAPON_ATTACK':
        play(...arms[i])
        break
      case 'ON_ATTACK_HIT':
        if (h)
          play(
            [h.charged ? 84 : pitch * 0.43, h.charged ? 0.56 : 0.28, 0.51, 'triangle', 0, 0.44],
            [h.weak < 1 ? 1700 : 720, 0.22, 0.89, 'noise'],
          )
        break
      case 'ON_CRITICAL_HIT':
        play([1740, 0.36, 0.42])
        break
      case 'ON_WEAKPOINT_HIT':
        play([1120, 0.27, 0.34])
        break
      case 'ON_COUNTER_ATTACK':
        play([880, 0.46, 0.33], [1320, 0.57, 0.41, 'triangle', 0.09])
        break
      case 'ON_MOMENTUM_STRIKE':
        play([68, 0.53, 0.64])
        break
      case 'ON_BOMB_ATTACHED':
        play([550, 0.22, 0.3])
        break
      case 'ON_BOMB_EXPLODED':
        play([87, 1.16, 0.9, 'sine', 0, 0.33], [381, 0.92, 1.3, 'noise'])
        break
      case 'ON_COUNTER_READY':
        play([1030, 0.24, 0.3])
        break
      case 'ON_OVERDRIVE_START':
        play([128, 0.87, 0.75, 'horn', 0, 2], [820, 0.59, 0.39, 'sine', 0.17])
        break
    }
  }
  step(pos: Vector3, speed = 1) {
    const k = this.theme,
      f = scores[k].wind
    this.fx(
      'TITAN',
      'step:' + k,
      [
        [k === 'god' ? 52 : 76, 0.85, 0.73 + Math.min(0.32, speed * 0.085), 'sine', 0, 0.39],
        [225, 0.68, 1.34, 'noise', 0, 0.5],
        [f, 0.41, 0.71, 'noise', 0.07],
        [k === 'iron' ? 291 : 94, 0.6, 0.37, k === 'iron' ? 'string' : 'triangle', 0.135, 0.68],
      ],
      pos,
      0.135,
    )
  }
  titan(e: import('./TitanAIConfig').TitanEvent, cue: string, pos: Vector3) {
    if (e === 'ON_ATTACK_TELEGRAPH') {
      this.alarm('attack')
      this.fx(
        'TITAN',
        'prepare:' + cue,
        [
          [scores[this.theme].wind, 0.91, 0.94, 'noise', 0, 2, 0.16],
          [121, 0.77, 0.48, 'horn', 0, 1.47],
        ],
        pos,
      )
    } else if (e === 'ON_TITAN_ALERT' || (e === 'ON_ATTACK_START' && cue === 'roar')) this.event('ROAR')
    else if (e === 'ON_ATTACK_START') this.fx('TITAN', cue, [[890, 0.85, 1.17, 'noise', 0, 0.23, 0.18]], pos)
    else if (e === 'ON_ENVIRONMENT_IMPACT' || e === 'ON_ATTACK_IMPACT')
      this.fx(
        'TITAN',
        'impact:' + cue,
        [
          [cue === 'fist' ? 92 : 63, 1.28, 0.96, 'triangle', 0, 0.48],
          [cue === 'trail' ? 2400 : 480, 0.84, 1.56, 'noise'],
        ],
        pos,
      )
  }
  event = (e: SurvivalEvent) => {
    const g = this.g,
      p = g.player,
      hook = hooks[e]
    if (hook) this.fx('GRAPPLE', e, hook, e === 'ON_GRAPPLE_HIT' ? p.hook.head : undefined)
    if (e === 'ROAR')
      this.fx(
        'TITAN',
        'roar:' + this.theme,
        [
          ...roars[this.theme],
          [182, 2.35, 1.56, 'noise', 0.04, 0.55, 0.13],
          [927, 1.65, 0.49, 'noise', 0.29, 0.35, 0.14],
          [55, 1.34, 0.28, 'triangle', 0.19, 0.72, 0.09],
        ],
        (g.beast?.head ?? g.titan.head).motion.position,
        0.96,
      )
    if (e === 'HIT' || e === 'ON_SLIP' || e === 'ON_GROUND_IMPACT')
      this.fx('PLAYER', e, [
        [720, 0.42, 0.89, 'noise'],
        [100, 0.41, 0.57],
      ])
    if (e === 'HOLD' || e === 'USE' || e === 'ON_EMERGENCY_RECOVERY')
      this.fx('PLAYER', e, [[610, 0.21, 0.25]])
  }

  tick() {
    const m = this.mix,
      music = this.music,
      g = this.g
    if (!m || !music || !music.key || this.paused) return
    const { player: p, hunt: h, field: f, beast: b } = g,
      s = p.survival,
      t = m.now,
      k = this.theme,
      z = b?.hazards
    m.listen(g.view.camera)
    const wet = h.state !== 'VICTORY' && !!p.field?.submerged,
      gravity = p.field?.gravity.mode ?? 'NORMAL'
    if (wet !== m.underwater) {
      m.water(wet)
      this.fx('AMBIENCE', 'splash', [[1170, 0.84, 1, 'noise', 0, wet ? 0.2 : 3]])
    }
    if (gravity !== this.gravity) {
      this.gravity = gravity
      this.alarm('gravity')
      this.fx('CINEMATIC', 'gravity', [[90, 1.8, 0.48, 'vowel', 0, 4, 0.21]])
    }
    const phase = h.phase || 1,
      speed = p.velocity.length(),
      danger = !!(
        s.crisis ||
        p.grip.low ||
        p.velocity.y < -11 ||
        s.wave.warning ||
        g.ai.state === 'TELEGRAPH' ||
        b?.shape === 'burrow' ||
        !!z?.frozen ||
        !!f?.jam ||
        (f?.heat ?? 0) > 70 ||
        (z?.frost ?? 0) > 70 ||
        (p.field?.oxygen ?? 100) < 25
      )
    const scene = !h.active || h.fighting ? 'fight' : h.state
    if (scene !== this.scene) {
      this.scene = scene
      if (scene === 'VICTORY') {
        music.start('menu', true)
        m.water(false)
        m.clear('AMBIENCE')
        this.bed = this.wind = undefined
      }
      if (scene === 'FINAL_STRIKE')
        this.fx(
          'CINEMATIC',
          'strike',
          [
            [103, 1.24, 0.9, 'horn', 0, 0.31],
            [1490, 1.1, 1.4, 'noise'],
          ],
          h.strike?.point,
        )
    }
    const mode =
      scene === 'VICTORY'
        ? 'victory'
        : scene === 'BOSS_INTRO'
          ? 'intro'
          : scene === 'FINAL_STRIKE' || scene === 'BOSS_DEFEATED'
            ? 'silent'
            : 'fight'
    if (p.climb.current && !this.grip) {
      this.grip = true
      this.accent = t + 3
    }
    music.arrange(
      phase,
      h.config?.bpm ?? 0,
      +danger,
      +(speed > 16 || this.accent > t || (!!b?.dragon && !b.landed) || (!!b?.mech && b.legsLost > 2)),
      h.pressure.rage >= 60,
      phase >= h.boss.phases.length - 1,
      mode,
    )
    if (!this.enabled || scene === 'VICTORY') return
    const bed = this.bed?.gain,
      wind = this.wind?.gain
    if (this.ready('environment', 0.126)) {
      bed?.setTargetAtTime(mode === 'silent' ? 0.01 : 0.16 + 0.042 * phase + (danger ? 0.12 : 0), t, 0.24)
      wind?.setTargetAtTime(
        Math.min(0.76, p.height * 0.001 + speed * 0.009 + Math.max(0, -p.velocity.y) * 0.014),
        t,
        0.1,
      )
    }
    const pos = (b?.body ?? g.titan.chest).motion.position
    const a = scores[k].wind
    this.fx(
      'AMBIENCE',
      'arena:' + k,
      [
        [a * 1.36, 2.2, 0.79, 'noise', 0, 0.4, 0.42],
        [
          k === 'frost' ? 1560 : k === 'iron' ? 440 : a * 0.33,
          1.86,
          0.16,
          k === 'god' ? 'vowel' : 'triangle',
          0.31,
          k === 'abyss' ? 2 : 0.87,
          0.26,
        ],
      ],
      pos,
      Math.max(1.8, 5 - phase * 0.39),
    )
    if (scene !== 'fight' && scene !== 'ESCAPE_SEQUENCE') return
    if (b?.dragon && !b.landed)
      this.fx(
        'TITAN',
        'wings',
        [
          [535, 0.99, 1.45, 'noise', 0, 0.21, 0.25],
          [65, 0.48, 0.38, 'triangle', 0.18, 0.45],
        ],
        pos,
        1.33,
      )
    if (b?.shape === 'burrow')
      this.fx(
        'TITAN',
        'burrow',
        [
          [127, 0.72, 1.2, 'noise', 0, 1.7, 0.12],
          [66, 0.41, 0.38],
        ],
        pos,
        0.48,
      )
    if (b?.dragon && z?.lightning === 'DISCHARGING')
      this.fx(
        'TITAN',
        'bolt',
        [
          [3800, 0.17, 0.96, 'noise'],
          [99, 1.5, 0.88, 'triangle', 0.09, 0.42],
          [384, 1.59, 1.5, 'noise', 0.13, 0.4, 0.09],
        ],
        z.center,
        1.3,
      )
    if (k === 'iron' && f?.warning)
      this.fx(
        'TITAN',
        'voltage',
        [
          [123, 0.29, 0.29, 'sawtooth'],
          [3315, 0.2, 0.6, 'noise', 0.06],
        ],
        pos,
        0.7,
      )
    if (k === 'magma' && (f?.heat ?? 0) > 40)
      this.fx(
        'AMBIENCE',
        'embers',
        [
          [1820, 0.36, 0.63, 'noise', 0, 0.27],
          [3700, 0.11, 0.36, 'noise', 0.19],
        ],
        undefined,
        0.63,
      )
    if (z?.frozen)
      this.fx(
        'PLAYER',
        'ice',
        [
          [2155, 0.56, 0.63, 'noise'],
          [1562, 1, 0.29, 'sine', 0.26],
        ],
        undefined,
        2,
      )
    if (wet)
      this.fx(
        'AMBIENCE',
        'bubbles',
        [
          [226, 0.29, 0.34, 'sine', 0, 2],
          [337, 0.31, 0.27, 'sine', 0.18, 2.5],
        ],
        undefined,
        1.8,
      )
    if (b?.divine && g.ai.action?.active)
      this.fx(
        'TITAN',
        'resonance',
        [
          [98, 1.2, 0.43, 'vowel', 0, 1.5, 0.24],
          [148, 1.2, 0.28, 'vowel', 0.07, 1.5, 0.24],
        ],
        b.hazards.center,
        1.35,
      )
    if (p.hook.connected) {
      const r = p.hook.rope
      if (Math.abs(r.rate) > 1)
        this.fx(
          'GRAPPLE',
          r.rate < 0 ? 'reel' : 'extend',
          [[r.rate < 0 ? 302 : 187, 0.15, 0.17, 'triangle', 0, 1 + r.rate * 0.006]],
          undefined,
          0.09,
        )
      if (r.load > 0.42)
        this.fx(
          'GRAPPLE',
          'tension',
          [[103 + 173 * r.load, 0.24, 0.28 * r.load, 'string', 0, 1.05]],
          undefined,
          0.153,
        )
      if (speed > 10) this.fx('GRAPPLE', 'swing', [[455 + 22 * speed, 0.56, 0.42, 'noise']], undefined, 0.33)
    }
    if (this.lastState !== p.state) {
      this.lastState = p.state
      if (['JUMPING', 'CLIMB_JUMP', 'LANDING', 'ATTACHING', 'CLIMB_REATTACHING'].includes(p.state))
        this.fx('PLAYER', p.state, [
          [p.state === 'LANDING' ? 143 : 626, 0.28, 0.83, 'noise'],
          [145, 0.2, 0.27, 'triangle', 0, 0.56],
        ])
    }
    if (wet && speed > 1)
      this.fx('PLAYER', 'swim', [[820, 0.66, 0.74, 'noise', 0, 0.34, 0.12]], undefined, 0.65)
    else if (['WALKING', 'RUNNING', 'APPROACHING'].includes(p.state) && speed > 0.4)
      this.contact(p.position, p.state === 'RUNNING' ? 0.245 : 0.39)
    if (p.health.value < s.stats.hp * 0.28 || s.crisis || p.hook.rescue)
      this.fx(
        'WARNING',
        'pulse',
        [
          [78, 0.22, 0.61],
          [71, 0.2, 0.44, 'sine', 0.18],
        ],
        undefined,
        s.crisis ? 0.53 : 0.83,
      )
    if (p.grip.level || s.fatigue > 50 || wet)
      this.fx(
        'PLAYER',
        'breath',
        [[880, 0.86, 0.27 + 0.09 * p.grip.level, 'noise', 0, 0.61, 0.19]],
        undefined,
        2.7 - 0.32 * p.grip.level,
      )
    const risk =
      (p.field?.oxygen ?? 100) < 25
        ? 'oxygen'
        : s.crisis || p.grip.low
          ? 'grip'
          : s.wave.warning
            ? 'shake'
            : s.balance < 25
              ? 'balance'
              : p.energy < 10
                ? 'energy'
                : (f?.heat ?? 0) > 74
                  ? 'heat'
                  : (z?.frost ?? 0) > 74
                    ? 'frost'
                    : ''
    if (risk) this.alarm(risk)
  }
  contact(pos: Vector3, cd = 0.12) {
    const a = this.g.player.climb.current
    this.fx(
      'PLAYER',
      'contact:' + (a?.surface ?? this.theme),
      [
        [a ? 1480 : scores[this.theme].wind + 265, 0.22, 0.54, 'noise'],
        [a ? 338 : 134, 0.17, 0.23, 'triangle', 0, 0.51],
      ],
      pos,
      cd,
    )
  }
}
