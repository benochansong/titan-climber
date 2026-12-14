import type { SurvivalEvent } from './SurvivalEvents'
import type { PlayerController } from './PlayerController'
export class Soundscape {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private motor = 0
  private pulse = 0
  private breath = 0
  private wind?: GainNode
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
  reset() {
    this.pulse = this.breath = 0
    if (this.ctx && this.wind) this.wind.gain.setValueAtTime(0, this.ctx.currentTime)
  }
  pause() {
    this.ctx?.suspend().catch(() => {})
  }
  private sound(freq: number, duration: number, volume: number, noise = false, delay = 0) {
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
    src.connect(filter).connect(amp).connect(this.master)
    src.start(time)
    src.stop(time + duration)
    src.onended = () => {
      src.disconnect()
      filter.disconnect()
      amp.disconnect()
    }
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
