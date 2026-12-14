import type { SurvivalEvent } from './SurvivalEvents'
import type { PlayerController } from './PlayerController'
export class Soundscape {
  private voices = new Set<AudioScheduledSourceNode>()
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private motor = 0
  private pulse = 0
  private breath = 0
  private wind?: GainNode
  theme = 'stone'
  private warn = 0
  alarm() {
    if (this.ctx && this.warn < this.ctx.currentTime) {
      this.sound(this.theme === 'iron' ? 1080 : 360, 0.22, 0.62)
      this.warn = this.ctx.currentTime + 0.45
    }
  }
  enabled = true
  play() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0.22
      this.master.connect(ctx.destination)
      const buffer = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate))
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        wind = (this.wind = ctx.createGain())
      source.buffer = buffer
      source.loop = true
      filter.frequency.value = 782
      wind.gain.value = 0
      source.connect(filter).connect(wind).connect(this.master)
      source.start()
    }
    this.ctx.resume().catch(() => {})
  }
  private beat = 0
  private bar = 0
  private tempo = 0
  music(dt: number, bpm: number, warning: boolean) {
    this.tempo += (bpm - this.tempo) * (1 - Math.exp(-dt * 3))
    this.beat -= dt
    if (!bpm || this.beat > 0 || !this.enabled) return
    this.beat = 60 / Math.max(65, this.tempo)
    const n = this.bar++ % 8,
      g = warning ? 0.13 : 0.48
    if (this.theme === 'abyss') {
      this.sound(48, 1.6, g)
      this.sound(n % 2 ? 247 : 370, 1.8, g * 0.34, false, 0.19)
      this.sound(205, 0.98, g * 0.51, true)
    } else if (this.theme === 'god') {
      for (const hz of [73, 147, 220, 294, 370]) this.sound(hz * (n > 4 ? 1.125 : 1), 1.64, g * 0.35)
      this.sound(n % 2 ? 94 : 55, 0.68, g)
    } else if (this.theme === 'storm') {
      this.sound(n % 2 ? 294 : 73, 1.12, g * 0.75)
      this.sound(550, 0.88, g * 0.41, true)
    } else if (this.theme === 'frost') this.sound([659, 784, 988, 1175][n % 4], 1.8, g * 0.41)
    else if (this.theme === 'desert') {
      this.sound(96, 0.25, g * 1.3)
      this.sound(1650, 0.14, g * 0.66, true, this.beat / 2)
    } else if (this.theme === 'iron') {
      this.sound(n % 2 ? 440 : 220, 0.23, g * 0.55)
      this.sound(1550, 0.19, g * 0.46, true, this.beat * 0.25)
    } else if (this.theme === 'magma') {
      this.sound(54, 0.84, g * 1.3)
      this.sound(320, 0.59, g * 0.6, true)
    }
    this.sound(n % 2 ? 105 : 72, 0.43, g)
    this.sound(260, 0.22, g * 0.5, true)
    this.sound([110, 165, 147, 130, 110, 165, 196, 147][n], 1.22, g * 0.34)
    if (bpm > 90) this.sound(560, 0.22, g * 0.28, true, this.beat / 2)
    if (bpm > 120) this.sound(220 + (n % 3) * 55, 0.52, g * 0.34, false, this.beat * 0.75)
    if (bpm > 145) this.sound(96, 0.3, g * 0.74, false, this.beat * 0.5)
  }
  fanfare(legend: boolean) {
    const notes = legend ? [220, 330, 440, 554, 660, 880, 1108] : [196, 294, 392, 494, 588]
    notes.forEach((hz, i) => this.sound(hz, 1.22, 0.48, false, i * 0.165))
  }
  reset() {
    this.motor = this.warn = this.beat = this.bar = this.tempo = 0
    for (const src of this.voices) src.stop()
    this.voices.clear()
    this.pulse = this.breath = 0
    if (this.ctx && this.wind) this.wind.gain.setValueAtTime(0, this.ctx.currentTime)
  }
  pause() {
    this.ctx?.suspend().catch(() => {})
  }
  private sound(freq: number, duration: number, volume: number, noise = false, delay = 0, pan = 0) {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.master) return
    const time = ctx.currentTime + delay,
      amp = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    const src = noise ? ctx.createBufferSource() : ctx.createOscillator()
    if ('buffer' in src) src.buffer = this.noise!
    else {
      src.frequency.setValueAtTime(freq, time)
      src.frequency.exponentialRampToValueAtTime(freq * 0.6, time + duration)
    }
    filter.frequency.value = noise ? freq : freq * 2
    amp.gain.setValueAtTime(0, time)
    amp.gain.linearRampToValueAtTime(volume, time + duration * (noise ? 0.35 : 0.07))
    amp.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    src.connect(filter).connect(amp)
    const stereo = pan ? ctx.createStereoPanner() : undefined
    if (stereo) {
      stereo.pan.value = pan
      amp.connect(stereo).connect(this.master)
    } else amp.connect(this.master)
    this.voices.add(src)
    src.start(time)
    src.stop(time + duration)
    src.onended = () => {
      this.voices.delete(src)
      src.disconnect()
      filter.disconnect()
      stereo?.disconnect()
      amp.disconnect()
    }
  }
  fracture(type: string, point: import('three').Vector3, ear: import('three').Vector3) {
    const range = point.distanceTo(ear)
    const vol = 1 / (1 + 0.054 * range),
      pan = (point.x - ear.x) / Math.max(2, range)
    const play = (hz: number, d: number, g: number, n = false, delay = 0) =>
      this.sound(hz, d, g * vol, n, delay, pan)
    switch (type) {
      case 'ON_PART_CRACKED':
        play(1480, 0.18, 0.75, true)
        break
      case 'ON_PART_CRITICAL':
        play(321, 0.4, 0.65, true)
        play(214, 0.45, 0.32)
        break
      case 'ON_JOINT_DISABLED':
        play(94, 0.76, 1)
        play(685, 0.34, 0.67, true)
        break
      case 'ON_ARMOR_DETACHED':
        play(62, 0.95, 1)
        play(457, 0.82, 1.1, true)
        break
      case 'ON_CORE_DESTROYED':
        play(115, 0.94, 1.12)
        play(832, 1.2, 1, true)
        play(64, 1.23, 1.1, false, 0.16)
        break
      case 'ON_WEAKPOINT_EXPOSED':
        play(1100, 0.61, 0.44)
        break
      case 'ON_DESTRUCTION_CHAIN':
        play(620, 0.43, 0.42)
        play(950, 0.53, 0.48, false, 0.12)
        break
      case 'LAND':
        play(51, 0.73, 0.98)
        play(335, 0.48, 0.95, true)
        break
    }
  }
  combat(e: import('./CombatConfig').CombatEvent, index: number) {
    const pitch = [720, 122, 510, 970, 310][index]
    switch (e) {
      case 'ON_EQUIP':
        this.sound(740, 0.19, 0.24)
        break
      case 'ON_CHARGING':
        this.sound(pitch * 0.71, 0.73, 0.24)
        break
      case 'ON_WEAPON_ATTACK':
        this.sound(pitch, index === 1 ? 0.41 : 0.19, 0.35, index < 2)
        this.sound(pitch * 0.65, 0.16, 0.25)
        break
      case 'ON_ATTACK_HIT':
        this.sound(pitch * 0.39, 0.29, 0.53)
        this.sound(770, 0.21, 0.56, true)
        break
      case 'ON_CRITICAL_HIT':
        this.sound(1740, 0.36, 0.52)
        break
      case 'ON_WEAKPOINT_HIT':
        this.sound(1120, 0.27, 0.34)
        break
      case 'ON_MOMENTUM_STRIKE':
        this.sound(68, 0.53, 0.64)
        break
      case 'ON_BOMB_ATTACHED':
        this.sound(550, 0.22, 0.3)
        break
      case 'ON_BOMB_EXPLODED':
        this.sound(64, 1.16, 0.9)
        this.sound(381, 0.92, 1.3, true)
        break
      case 'ON_COUNTER_READY':
        this.sound(1030, 0.24, 0.3)
        break
      case 'ON_OVERDRIVE_START':
        this.sound(128, 0.87, 0.75)
        this.sound(820, 0.59, 0.39, false, 0.17)
        break
    }
  }
  step(distance: number) {
    const gain = 1 / (1 + distance * 0.055)
    if (this.theme === 'iron') {
      this.sound(1220, 0.37, 0.54 * gain, true)
      this.sound(184, 0.18, 0.74 * gain, false, 0.12)
    }
    if (this.theme === 'magma') {
      this.sound(48, 1.15, gain)
      this.sound(550, 0.78, 0.4 * gain, true, 0.1)
    }
    this.sound(67, 0.55, 0.7 / (1 + distance * 0.055))
    this.sound(240, 0.38, 0.72 / (1 + distance * 0.055), true)
  }
  titan(e: import('./TitanAIConfig').TitanEvent, cue: string, distance: number) {
    const vol = 1 / (1 + distance * 0.036)
    if (e === 'ON_ATTACK_TELEGRAPH') {
      if (this.theme === 'storm') {
        this.sound(1040, 0.74, vol * 0.7, true)
        this.sound(94, 1.5, vol * 0.56, false, 0.38)
      } else if (this.theme === 'frost') {
        for (let k = 0; k < 3; k++) this.sound(1100 + k * 420, 0.16, vol * 0.55, false, 0.11 * k)
      } else if (this.theme === 'desert') {
        this.sound(120, 0.39, vol * 0.75)
        this.sound(2190, 0.3, vol * 0.65, true, 0.32)
      }
      if (this.theme === 'god' || this.theme === 'abyss')
        this.sound(this.theme === 'god' ? 146 : 53, 1.7, 0.35)
      if (this.theme === 'iron') this.sound(970, 0.22, vol * 0.46, false, 0.12)
      if (this.theme === 'magma') this.sound(72, 0.97, vol * 0.6)
      this.sound(380, 0.34, vol * 0.39)
      this.sound(210, 1.2, vol, true)
    } else if (e === 'ON_ATTACK_START') {
      if (cue === 'trail' || cue === 'rush' || cue === 'vortex') this.sound(970, 0.86, vol * 1.4, true)
      else if (cue === 'roar' || cue === 'grind') {
        this.sound(cue === 'roar' ? 116 : 83, 1.44, vol)
        this.sound(318, 1.48, vol * 1.6, true)
      }
    } else if (e === 'ON_ATTACK_IMPACT' && cue !== 'collapse') {
      this.sound(cue === 'fist' ? 92 : 63, 0.84, vol * 0.95)
      if (['fracture', 'dust', 'fist'].includes(cue)) this.sound(480, 0.45, vol * 1.5, true)
    } else if (e === 'ON_ENVIRONMENT_IMPACT') {
      this.sound(58, 1.45, vol)
      this.sound(571, 1.8, vol * 1.6, true)
    } else if (e === 'ON_TITAN_RECOVERY') this.sound(362, 1.18, vol * 0.68, true)
    else if (e === 'ON_TITAN_ALERT') this.event('ROAR')
  }
  event = (e: SurvivalEvent) => {
    switch (e) {
      case 'ON_GRAPPLE_FIRE':
        this.sound(1750, 0.22, 0.51, true)
        this.sound(350, 0.17, 0.3)
        break
      case 'ON_GRAPPLE_HIT':
        this.sound(990, 0.21, 0.24)
        this.sound(120, 0.34, 0.47)
        break
      case 'ROPE_TAUT':
      case 'ON_ROPE_BREAK':
        this.sound(265, 0.3, 0.4, true)
        break
      case 'ON_RESCUE_SUCCESS':
        this.sound(600, 0.39, 0.37)
        this.sound(1050, 0.44, 0.29, false, 0.1)
        break
      case 'ON_AIR_BOOST':
        this.sound(1400, 0.59, 0.85, true)
        break
      case 'ROAR':
        this.sound(96, 1.45, 0.55)
        this.sound(320, 1.58, 1, true)
        break
      case 'HIT':
      case 'ON_SLIP':
        this.sound(720, 0.42, 0.8, true)
        this.sound(100, 0.41, 0.57)
        break
      case 'HOLD':
      case 'USE':
      case 'ON_EMERGENCY_RECOVERY':
        this.sound(610, 0.21, 0.19)
        break
    }
  }
  tick(dt: number, p: PlayerController) {
    if (!this.ctx || !this.master) return
    this.master.gain.value = this.enabled ? 0.22 : 0
    const s = p.survival
    this.wind!.gain.setTargetAtTime(
      p.height * 0.002 + p.velocity.length() * 0.009 + Math.max(0, -p.velocity.y) * 0.016,
      this.ctx.currentTime,
      0.12,
    )
    this.motor -= dt
    if (p.hook.connected && this.motor < 0) {
      if (Math.abs(p.hook.rope.rate) > 1) this.sound(240, 0.148, 0.131)
      if (p.hook.rope.load > 0.46) this.sound(128, 0.15, 0.2)
      this.motor = 0.097
    }
    this.pulse -= dt
    this.breath -= dt
    if (this.pulse <= 0 && (p.grip.low || s.crisis || p.hook.rescue)) {
      this.sound(78, 0.22, 0.61)
      this.sound(71, 0.2, 0.44, false, 0.18)
      this.pulse = s.crisis ? 0.53 : 0.83
    }
    if (this.breath <= 0 && (p.grip.level || s.fatigue > 50)) {
      this.sound(880, 0.76, 0.15 + 0.065 * p.grip.level, true)
      this.breath = 2.7 - 0.32 * p.grip.level
    }
  }
}
