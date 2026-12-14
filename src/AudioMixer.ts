import { Vector3, type Camera } from 'three'

export const levels = {
  MASTER: 80,
  MUSIC: 65,
  AMBIENCE: 55,
  TITAN: 85,
  COMBAT: 80,
  GRAPPLE: 75,
  PLAYER: 65,
  UI: 55,
  VOICE: 80,
  CINEMATIC: 80,
  WARNING: 90,
}
export type Channel = keyof typeof levels
type Bus = Exclude<Channel, 'MASTER'>
export type Tone = 'noise' | 'string' | 'horn' | 'vowel' | OscillatorType
export type Patch = [
  hz: number,
  duration: number,
  gain: number,
  tone?: Tone,
  delay?: number,
  endRatio?: number,
  attack?: number,
]
export const asset = (id: string, bus: Bus, priority: number, spatial: boolean, loop = false, gain = 1) => ({
  id,
  bus,
  priority,
  spatial,
  loop,
  gain,
  path: 'synth://' + id,
  type: 'Web Audio',
  source: 'TITAN CLIMBER',
  license: 'Project original',
  method: 'procedural',
})
export type Asset = ReturnType<typeof asset>
type Voice = { src: AudioScheduledSourceNode; priority: number; nodes: AudioNode[]; bus: Bus; id: string }
const forward = new Vector3(),
  up = new Vector3()
function target(param: AudioParam, value: number, time: number, speed = 0.025) {
  param.cancelScheduledValues(time)
  param.setTargetAtTime(value, time, speed)
}
export class AudioMixer {
  readonly ctx = new AudioContext()
  readonly voices = new Set<Voice>()
  private waves = new Map<string, PeriodicWave>()
  private noise: AudioBuffer
  private filter = this.ctx.createBiquadFilter()
  private compressor = this.ctx.createDynamicsCompressor()
  private buses = {} as Record<Channel, GainNode>
  private ducks: GainNode[] = []
  private ear = new Vector3()
  underwater = false
  peak = 0
  stolen = 0
  duckUntil = 0
  readonly output = this.ctx.createGain()
  constructor() {
    const c = this.ctx
    for (const k of Object.keys(levels) as Channel[]) this.buses[k] = c.createGain()
    const master = this.buses.MASTER
    this.filter.frequency.value = 21000
    this.filter.Q.value = 0.05
    this.filter.connect(master)
    this.compressor.threshold.value = -12
    this.compressor.knee.value = 10
    this.compressor.ratio.value = 12
    this.compressor.attack.value = 0.003
    this.compressor.release.value = 0.23
    this.output.gain.value = 0.68
    master.connect(this.compressor).connect(this.output).connect(c.destination)
    for (const [key, bus] of Object.entries(this.buses)) {
      if (key === 'MASTER') continue
      let out = bus
      if (key === 'MUSIC' || key === 'AMBIENCE') {
        out = c.createGain()
        bus.connect(out)
        this.ducks.push(out)
      }
      out.connect(['WARNING', 'VOICE', 'UI', 'CINEMATIC'].includes(key) ? master : this.filter)
    }
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    for (const [id, partials] of Object.entries({
      string: [0, 1, 0.41, 0.17, 0.16, 0.09, 0.04, 0.08, 0.02, 0.035],
      horn: [0, 0.85, 1, 0.64, 0.34, 0.19, 0.15, 0.085, 0.073, 0.04, 0.025],
      vowel: [0, 1, 0.36, 0.22, 0.52, 0.66, 0.17, 0.05, 0.12, 0.21, 0.13, 0.04],
    })) {
      this.waves.set(id, c.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials)))
    }
  }
  get now() {
    return this.ctx.currentTime
  }
  get nodes() {
    return (
      4 +
      this.ducks.length +
      Object.keys(this.buses).length +
      [...this.voices].reduce((n, v) => n + v.nodes.length, 0)
    )
  }
  connect(bus: Bus) {
    return this.buses[bus]
  }
  volume(key: Channel, n: number) {
    target(this.buses[key].gain, ((key === 'MASTER' ? 0.65 : 1) * n) / 100, this.now)
  }
  water(on: boolean) {
    if (on === this.underwater) return
    this.underwater = on
    target(this.filter.frequency, on ? 720 : 21000, this.now, 0.115)
  }
  listen(cam: Camera) {
    const l = this.ctx.listener,
      t = this.now
    cam.getWorldPosition(this.ear)
    cam.getWorldDirection(forward)
    up.copy(cam.up).applyQuaternion(cam.quaternion)
    if (!l.positionX) {
      l.setPosition(this.ear.x, this.ear.y, this.ear.z)
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z)
      return
    }
    const write = (x: AudioParam, y: AudioParam, z: AudioParam, v: Vector3) => {
      x.setValueAtTime(v.x, t)
      y.setValueAtTime(v.y, t)
      z.setValueAtTime(v.z, t)
    }
    write(l.positionX, l.positionY, l.positionZ, this.ear)
    write(l.forwardX, l.forwardY, l.forwardZ, forward)
    write(l.upX, l.upY, l.upZ, up)
  }
  duck() {
    const t = this.now
    this.duckUntil = t + 0.64
    for (const n of this.ducks) {
      target(n.gain, 0.24, t, 0.035)
      n.gain.setTargetAtTime(1, this.duckUntil, 0.26)
    }
  }
  private dispose(v: Voice) {
    if (!this.voices.delete(v)) return
    v.src.onended = null
    v.src.stop()
    for (const n of v.nodes) n.disconnect()
  }
  clear(bus?: Bus) {
    for (const v of this.voices) if (!bus || v.bus === bus) this.dispose(v)
    if (!bus) {
      this.water(false)
      this.duckUntil = 0
      for (const n of this.ducks) target(n.gain, 1, this.now)
    }
  }
  note(
    a: Asset,
    [hz, d, g, w = 'sine', delay = 0, end = 1, attack = 0.008]: Patch,
    pos?: Vector3,
    dest?: AudioNode,
  ) {
    const c = this.ctx,
      t = c.currentTime + delay
    if (pos && a.spatial && pos.distanceToSquared(this.ear) > 340 ** 2) return
    if (this.voices.size >= 64) {
      let victim: Voice | undefined
      for (const v of this.voices)
        if (!v.id.startsWith('bed:') && v.priority >= a.priority && (!victim || victim.priority < v.priority))
          victim = v
      if (!victim) return
      this.dispose(victim)
      this.stolen++
    }
    const gain = c.createGain(),
      nodes: AudioNode[] = [gain]
    let src: AudioScheduledSourceNode
    if (w === 'noise') {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter()
      s.buffer = this.noise
      s.loop = a.loop
      f.type = 'bandpass'
      f.Q.value = a.id.startsWith('roar:') ? 0.53 : 0.84
      f.frequency.setValueAtTime(hz, t)
      if (!a.loop) f.frequency.exponentialRampToValueAtTime(hz * end, t + d)
      s.connect(f).connect(gain)
      nodes.push(f)
      src = s
    } else {
      const s = c.createOscillator(),
        wave = this.waves.get(w)
      if (wave) s.setPeriodicWave(wave)
      else s.type = w as OscillatorType
      s.frequency.setValueAtTime(hz, t)
      // An irregular throat pulse under the pitched partials, fixed for each voice.
      if (a.id.startsWith('roar:')) {
        const organic = !a.id.endsWith('iron'),
          rate = organic ? 32 : 17
        for (let j = 0; j < d * rate; j++) {
          const k = j / rate
          s.detune.linearRampToValueAtTime(
            organic
              ? 95 * Math.sin(k * 4.7) +
                  43 * Math.sin(k * 32 + hz) +
                  35 * Math.sin(k * 68) +
                  28 * Math.sin(k * 8.1)
              : j % 4 === 1
                ? -63
                : 0,
            t + k,
          )
        }
      }
      if (end !== 1) s.frequency.exponentialRampToValueAtTime(hz * end, t + d)
      s.connect(gain)
      src = s
    }
    nodes.push(src)
    const vol = g * a.gain
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(d * 0.45, attack))
    if (!a.loop) {
      if (attack > 0.07) gain.gain.linearRampToValueAtTime(vol * 0.7, t + d * 0.55)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + d)
    }
    let out: AudioNode = gain
    if (pos && a.spatial) {
      const pan = c.createPanner()
      pan.panningModel = 'equalpower'
      pan.refDistance = a.bus === 'TITAN' ? 28 : 10
      pan.rolloffFactor = 0.86
      pan.setPosition(pos.x, pos.y, pos.z)
      out = gain.connect(pan)
      nodes.push(pan)
    }
    out.connect(dest ?? this.buses[a.bus])
    const v = { src, nodes, priority: a.priority, id: a.id, bus: a.bus }
    this.voices.add(v)
    this.peak = Math.max(this.peak, this.voices.size)
    src.onended = () => this.dispose(v)
    src.start(t)
    if (!a.loop) src.stop(t + d)
    return gain
  }
}
