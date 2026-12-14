import type { SurvivalEvent } from './SurvivalEvents'
import type { PlayerController } from './PlayerController'
export class Soundscape {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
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
      p.height * 0.002 + Math.max(0, -p.velocity.y) * 0.016,
      this.ctx.currentTime,
      0.12,
    )
    this.pulse -= dt
    this.breath -= dt
    if (this.pulse <= 0 && (p.grip.low || s.crisis)) {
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
