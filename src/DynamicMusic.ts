import { asset, AudioMixer, type Tone } from './AudioMixer'
type Score = {
  title: string
  bpm: number
  key: number
  roots: number[]
  motif: number[]
  beat: string
  lead: Tone
  wind: number
}
const score = (
  title: string,
  bpm: number,
  key: number,
  roots: number[],
  motif: number[],
  beat: string,
  lead: Tone,
  wind: number,
): Score => ({ title, bpm, key, roots, motif, beat, lead, wind })
export const scores: Record<string, Score> = {
  menu: score(
    'TITAN CONQUEROR',
    78,
    38,
    [0, -4, 3, -2, 0, 5, -4, -2],
    [0, 7, 12, 14, 15, 14, 10, 7, 5, 7, 10, 12, 7, 5, 3, 2],
    'X...x...X..x..x.',
    'horn',
    480,
  ),
  stone: score(
    'AWAKENING OF STONE',
    68,
    33,
    [0, 0, -2, -5],
    [0, 7, 3, 2, 0, 7, 10, 5],
    'X.....x.X...X.x.',
    'string',
    230,
  ),
  iron: score(
    'IRON DOMINION',
    108,
    35,
    [0, 1, 0, -2],
    [0, 1, 7, 0, 6, 1, 0, 7],
    'X..X.xX..X.X.xX.',
    'square',
    960,
  ),
  magma: score(
    'INFERNO RISING',
    115,
    36,
    [0, 3, 5, 1],
    [0, 3, 5, 6, 7, 10, 8, 7],
    'X.xxX.x.X.xxX.Xx',
    'horn',
    145,
  ),
  storm: score(
    'RIDE THE TEMPEST',
    141,
    40,
    [0, -4, 3, 5],
    [7, 12, 14, 15, 19, 17, 14, 10],
    'X.xX.xX.X.xX.Xxx',
    'horn',
    1500,
  ),
  frost: score(
    'ETERNAL WINTER',
    72,
    37,
    [0, 5, -2, 3],
    [19, 14, 15, 12, 22, 19, 14, 10],
    'X.......x....x..',
    'sine',
    2200,
  ),
  desert: score(
    'DEATH IN THE DUNES',
    123,
    34,
    [0, 1, -5, 0],
    [0, 1, 4, 5, 8, 7, 5, 1],
    'X.xX.xX.X.xX.x',
    'triangle',
    740,
  ),
  abyss: score(
    'BEYOND THE ABYSS',
    65,
    32,
    [0, -1, -5, 2],
    [7, 3, 0, -1, 7, 10, 3, 2],
    'X.....x...x.',
    'vowel',
    96,
  ),
  god: score(
    'FALL OF THE DIVINE',
    94,
    38,
    [0, 3, -4, -2],
    [12, 7, 15, 14, 19, 15, 10, 12],
    'X..xX.x.X..xX.X.',
    'vowel',
    390,
  ),
}
const layers = ['BASE', 'RHYTHM', 'TENSION', 'ACTION', 'RAGE', 'FINAL', 'VICTORY']
export const themes = Object.fromEntries(
  Object.entries(scores).map(([k, s]) => [k, asset(s.title, 'MUSIC', 5, false, false, 0.55)]),
)
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
export class DynamicMusic {
  private buses: GainNode[]
  private next = 0
  private step = 0
  private bar = 0
  private bpm = 80
  private tempo = 80
  private hold = [0, 0, 0, 0, 0, 0, 0]
  levels = layers.map(() => 0)
  phase = 1
  key = ''
  ending = false
  private timer = 0
  constructor(private mix: AudioMixer) {
    this.buses = layers.map(() => {
      const n = mix.ctx.createGain()
      n.gain.value = 0
      n.connect(mix.connect('MUSIC'))
      return n
    })
  }
  stop() {
    clearInterval(this.timer)
    this.timer = 0
    this.key = ''
    this.mix.clear('MUSIC')
    this.hold.fill(0)
    this.buses.forEach((n, i) => {
      n.gain.cancelScheduledValues(this.mix.now)
      n.gain.value = this.levels[i] = 0
    })
  }
  start(key: string, ending = false) {
    if (this.key === key && this.ending === ending) return
    this.stop()
    this.key = key
    this.ending = ending
    this.phase = 1
    this.bpm = this.tempo = scores[key].bpm
    this.bar = this.step = 0
    this.next = this.mix.now + 0.045
    this.arrange(1, 0, 0, 0, false, false, ending ? 'victory' : 'intro')
    this.schedule()
    this.timer = window.setInterval(() => this.schedule(), 65)
  }
  arrange(
    phase: number,
    bpm: number,
    danger: number,
    speed: number,
    rage: boolean,
    final: boolean,
    mode: string,
  ) {
    const now = this.mix.now,
      divine = this.key === 'god',
      menu = this.key === 'menu',
      end = mode === 'victory',
      intro = mode === 'intro',
      silent = mode === 'silent'
    this.phase = phase
    this.tempo = scores[this.key].bpm * 0.73 + (bpm || scores[this.key].bpm) * 0.27
    const levels = [1, intro ? 0.23 : 1, danger, speed, +rage, +final, +end]
    if (menu) levels[1] = 0.47
    else if (!intro) {
      levels[1] = 0.78 + 0.12 * phase
      if (this.key === 'iron' && phase >= 3) levels[3] = 0.74
      if (this.key === 'magma' && phase >= 3) levels[2] = 1
      if (this.key === 'storm' && phase >= 3) levels[1] = 1.44
      if (this.key === 'abyss' && phase >= 3) levels[2] = 0.87
      if (this.key === 'frost' && phase >= 2) levels[5] = final ? 1 : 0.36
    }
    if (divine && !end) {
      if (phase === 1) levels[1] = 0.12
      if (phase === 2) levels[1] = 1.35
      if (phase === 3) levels[2] = 1
      if (phase === 5) levels[3] = 0.95
      if (phase === 6) levels[5] = levels[4] = 1
      if (phase === 7 && !silent) levels[1] = levels[4] = 0
    }
    this.buses.forEach((node, i) => {
      let v = levels[i]
      if (i >= 2 && i <= 4) {
        if (v >= 0.6) this.hold[i] = now + 1.75
        else if (now < this.hold[i]) v = this.levels[i]
      }
      if (silent || (end && i !== 6)) v = 0
      if (v === this.levels[i]) return
      this.levels[i] = v
      node.gain.setTargetAtTime(v, now, silent ? 0.075 : 0.29)
    })
  }
  private schedule() {
    const t = this.mix.now
    if (this.mix.ctx.state !== 'running') return
    this.next = Math.max(t, this.next)
    while (this.next < t + 0.24) {
      this.bpm += (this.tempo - this.bpm) * 0.09
      const span = 15 / this.bpm
      const divine = this.key === 'god',
        phase = this.phase,
        bar = this.bar,
        i = this.step
      const quote = divine && phase === 4,
        reverse = divine && phase === 3
      const k = quote ? Object.keys(scores)[1 + (bar % 7)] : this.key
      const s = scores[k],
        root = s.key + s.roots[bar % s.roots.length] + (divine && phase === 5 ? (bar % 4) * 2 : 0)
      const note = (
        lane: number,
        f: number,
        len: number,
        v: number,
        w: Tone = 'sine',
        ratio = 1,
        attack = 0.009,
        offset = 0,
      ) => {
        if (!this.levels[lane] && this.buses[lane].gain.value < 0.015) return
        this.mix.note(
          themes[k],
          [f, len, v, w, this.next - t + offset, ratio, attack],
          undefined,
          this.buses[lane],
        )
      }
      if (i === 0) {
        const len = span * s.beat.length * 1.19
        note(0, hz(root), len, 0.37, 'triangle', 1, 0.19)
        for (const n of [12, 19, 24])
          note(0, hz(root + n), len, 0.12, divine ? 'vowel' : 'string', 1.003, 0.38)
        if (divine && !quote) note(0, hz(root + 31), len, 0.1, 'vowel', 0.997, 0.48)
        for (const n of [0, 7, 12, 16, 19]) note(6, hz(root + n), len, 0.19, 'string', 1, 0.21)
      }
      const ix = Math.floor(i / 2 + bar * 3) % s.motif.length,
        m = s.motif[reverse ? s.motif.length - 1 - ix : ix]
      if (i % 2 === 0) {
        if (i % 4 === 0 || ['storm', 'desert', 'iron'].includes(k) || quote) {
          const bell = k === 'frost' || k === 'iron'
          note(0, hz(s.key + 12 + m), bell ? 1.34 : span * 5, 0.18, s.lead, 1, bell ? 0.004 : 0.085)
          if (bell) note(0, hz(s.key + 12 + m) * 2.72, 0.67, 0.055)
        }
        note(3, hz(root + 24 + [0, 7, 12, 14][ix % 4]), span * 2.7, 0.18, 'string')
        note(2, hz(root + 13 + (ix % 2) * 6), span * 3, 0.14, 'triangle')
        if (i % 4 === 0) {
          note(5, hz(root + 12 + m), span * 6, 0.22, 'horn', 1, 0.11)
          note(
            6,
            hz(scores.menu.key + 12 + scores.menu.motif[(bar * 4 + i / 4) % 16]),
            span * 7,
            0.26,
            'horn',
            1,
            0.09,
          )
        }
      }
      const beat = s.beat[i % s.beat.length]
      if (beat === 'X' || beat === 'x') {
        note(1, beat === 'X' ? 104 : 165, 0.54, beat === 'X' ? 0.49 : 0.24, 'sine', 0.31)
        note(1, k === 'iron' ? 3300 : k === 'desert' ? 2100 : 450, 0.27, 0.38, 'noise', 0.42)
        if (beat === 'X') note(4, hz(root - 5), 0.49, 0.37, 'horn', 0.92)
      }
      if (i % 4 === 3) note(4, 1350, 0.18, 0.43, 'noise')
      if (++this.step >= (reverse ? 13 : s.beat.length)) {
        this.step = 0
        this.bar++
      }
      this.next += span
    }
  }
}
