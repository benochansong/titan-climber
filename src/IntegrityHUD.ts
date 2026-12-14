import { keyName, type Bindings } from './Bindings'
import { Vector3 } from 'three'
import { el, setCaption } from './HUDManager'
import type { CombatSystem } from './CombatSystem'
import type { CameraController } from './CameraController'
import { gates } from './Structure'

const colors = ['#acb9bb', '#ffdf5c', '#ff9e48', '#ff5849', '#394550']
const glyph = ['', '╱', '∕', '!', '×']
const segments: [string, number, number, number, number][] = [
  ['Head', 28, 0, 16, 15],
  ['Chest', 20, 17, 32, 18],
  ['Abdomen', 24, 37, 24, 12],
  ['Pelvis', 21, 51, 30, 9],
  ['Spine', 33, 24, 6, 21],
]
for (const s of [-1, 1]) {
  const prefix = s < 0 ? 'L ' : 'R '
  for (const [k, x, y, w, h] of [
    ['Shoulder', 25, 15, 14, 14],
    ['Arm', 26, 31, 11, 14],
    ['Elbow', 28, 46, 12, 9],
    ['Forearm', 29, 56, 11, 18],
    ['Thigh', 9, 62, 15, 18],
    ['Knee', 10, 82, 13, 11],
    ['Calf', 10, 95, 12, 17],
    ['Ankle', 11, 114, 15, 8],
  ] as const)
    segments.push([prefix + k, 36 + x * s - w / 2, y, w, h])
}
const effects: Record<string, string> = {
  Chest: '하부와 함께 제거 → 가슴 핵',
  'Chest Lower': '중앙과 함께 제거 → 가슴 핵',
  Head: '가슴 핵 파괴 후 최종 핵 해제',
  Knee: '무릎 꿇기 · 발 구르기 제한',
  Shoulder: '내부 발판 · 관절 노출',
  Elbow: '팔 공격 봉쇄',
  Ankle: '보행 · 돌진 약화',
  Back: '척추 · 보조 핵 노출',
  Secondary: '회전 · 몸부림 약화',
  Primary: '머리 보호막 해제',
  Final: '최종 공략 완료',
}
const v = new Vector3()
const percent = (n: number) => Math.round(n * 100) + '%'
export class IntegrityHUD {
  bindings?: Bindings
  private key(code: string) {
    return keyName(this.bindings?.get(code) ?? code)
  }
  private canvas = el('scan') as HTMLCanvasElement
  private ctx = this.canvas.getContext('2d')!
  private drawn = ''
  private overlayDirty = false
  private panel = el('integrity')
  private body = document.createElement('canvas')
  private info = document.createElement('div')
  private detail = document.createElement('div')
  private line = document.createElement('small')
  constructor(
    private c: CombatSystem,
    private view: CameraController,
  ) {
    this.body.width = 144
    this.body.height = 248
    this.panel.append(this.body, this.info, this.detail)
    el('boss').parentElement!.append(this.line)
  }
  update() {
    const { c, ctx, canvas } = this,
      d = c.damage,
      s = c.destruction,
      p = c.p,
      shot = s.snapshot(false),
      scan = s.scanTime > 0
    const bar = el('boss') as HTMLProgressElement
    if (bar.value !== 100 * shot.integrity) bar.value = 100 * shot.integrity
    setCaption(
      this.line,
      'TITAN ' +
        percent(shot.integrity) +
        '　 ARMOR ' +
        percent(shot.armor) +
        '　 WEAKPOINT ' +
        percent(shot.progress),
    )
    const beast = d.titan.creature
    if (this.body.hidden !== !!beast) this.body.hidden = !!beast
    const signature = beast
      ? ''
      : d.boss.id +
        ':' +
        Array.from(d.zones.values(), (z) => z.level + (z.detached ? '!' : '')).join('') +
        ':' +
        shot.primary +
        shot.final +
        shot.secondary
    if (signature !== this.drawn) {
      this.drawn = signature
      const g = this.body.getContext('2d')!
      g.setTransform(2, 0, 0, 2, 0, 0)
      g.clearRect(0, 0, 72, 124)
      g.font = 'bold 11px sans-serif'
      g.textAlign = 'center'
      if (!beast)
        for (const [id, x, y, w, h] of segments) {
          let z = d.get(id)
          if (id === 'Chest')
            for (const key of ['Chest Lower', 'Chest Upper', 'Chest L', 'Chest R'])
              if (d.get(key).level > z.level) z = d.get(key)
          const core =
            id === 'Head' ? 'Final' : id === 'Chest' ? 'Primary' : id === 'Spine' ? 'Secondary' : ''
          const open = core && d.open(core) && !d.get(core).detached
          g.fillStyle = open ? '#68ffe2' : colors[z.level]
          g.fillRect(x, y, w, h)
          g.fillStyle = z.detached ? 'white' : '#131f22'
          g.fillText(open ? '◆' : glyph[z.level], x + w / 2, y + h / 2 + 4)
        }
    }
    setCaption(
      this.info,
      'T　' +
        (scan ? 'SCAN  ' + s.scanTime.toFixed(1) : s.cooldown ? Math.ceil(s.cooldown) + ' s' : 'SCANNER') +
        '\n' +
        (shot.shield ? 'PRIMARY' : 'FINAL') +
        '  ◆\n' +
        (shot.shield ? shot.primary : shot.final) +
        '\n' +
        s.score +
        ' PT',
    )
    const support = p.hook.anchor ?? p.climb.current ?? p.climb.target
    const id =
      c.last && c.hitTime > 0 ? c.last.partId : scan || p.hook.precision ? c.target || support?.owner : ''
    const z = id && d.zones.get(id)
    let detail = ''
    if (z && (!scan || s.inRange(z))) {
      const variant = d.boss.model !== 'stone'
      const inner =
        d.titan.creature || (variant && z.id === 'Chest Lower')
          ? undefined
          : Object.keys(gates).find((k) => gates[k].includes(z.id))
      const specific: Record<string, string> = variant
        ? {
            Shoulder: d.boss.model === 'iron' ? '발생기 · 동측 전력 차단' : '열 조절 기관 · 냉각 후 공격',
            Forearm: d.boss.model === 'iron' ? '원거리 공격 차단' : '분출구 공급 차단',
            Chest: '어깨 양쪽 파괴 → 가슴 개방',
            'Chest Lower': '하단 외피',
            Back: '후면 통로 개방',
          }
        : {}
      const eff = c.last?.partId === z.id ? c.last.weak : 1
      detail =
        z.id.toUpperCase() +
        '  ' +
        Math.ceil(z.durability) +
        ' / ' +
        z.max +
        '\n' +
        z.stage +
        ' · ' +
        z.layer +
        '\nDEF ' +
        percent(z.defense) +
        '　×' +
        (eff * c.w.breakScale).toFixed(2) +
        (z.plate ? '　' + z.dimensions.z.toFixed(2) + ' m' : '')
      if (inner) detail += '\n' + inner + '  ' + Math.ceil(d.get(inner).durability) + '  ' + s.status(inner)
      detail +=
        '\n' +
        (beast ? 'W / S 경로 · 금색 고리에서 공격' : (specific[z.type] ?? effects[z.type] ?? '구조 약화'))
    }
    setCaption(this.detail, detail)
    const danger = [p.climb.current, p.climb.target, p.hook.anchor]
      .map((a) => a?.owner && d.zones.get(a.owner))
      .find((k) => k && !k.customHP && k.level >= 3)
    setCaption(
      el('breakInfo'),
      danger
        ? '⚠ ARMOR COLLAPSING　' + (danger.delay ? danger.delay.toFixed(1) + ' s  ·  이탈' : '균열 위험')
        : s.ready
          ? 'TITAN CONQUEROR　◆　공략 완료'
          : s.noticeTime > 0
            ? s.notice
            : '',
    )
    if (this.overlayDirty) ctx.clearRect(0, 0, canvas.width, canvas.height)
    this.overlayDirty = !!beast || scan || c.ai.level === 'NOVICE' || s.noticeTime > 0
    if (!this.overlayDirty) return
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    this.view.camera.updateMatrixWorld()
    const marker = (pos: Vector3, txt: string, color: string, label = false) => {
      v.copy(pos).project(this.view.camera)
      if (v.y > 0.72 && Math.abs(v.x) < 0.4) return
      if (v.z > 1 || v.z < 0 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.94) return
      const x = Math.round(((v.x + 1) * canvas.width) / 2),
        y = Math.round(((1 - v.y) * canvas.height) / 2) + (label ? 32 : 0)
      ctx.font = label ? 'bold 13px "Barlow Condensed",sans-serif' : 'bold 15px sans-serif'
      ctx.textAlign = 'center'
      if (label) {
        const w = ctx.measureText(txt).width + 14
        ctx.fillStyle = '#071521de'
        ctx.fillRect(x - w / 2, y - 14, w, 21)
      }
      ctx.fillStyle = color
      ctx.fillText(txt, x, y)
    }
    if (beast) {
      const a = p.climb.current
      if (a?.forward && a.reachable(a.forward))
        marker(a.forward.world, this.key('KeyW') + '  ›  ' + a.forward.owner, '#79ffe3', true)
      if (a?.back && a.reachable(a.back)) marker(a.back.world, this.key('KeyS') + ' ‹', '#ffc869', true)
      if (!p.climb.active && !p.hook.connected && !p.hook.firing) {
        const entry = p.hook.aim.selected
        if (entry && !p.hook.blocked && entry.world.distanceTo(p.position) <= p.hook.aim.range)
          marker(entry.world, this.key('KeyF') + '   ' + entry.route + ' · ' + entry.owner, '#8affea', true)
      }
    }
    for (const a of p.climb.anchors) {
      if (!a.active || a.world.distanceToSquared(p.position) > 35 ** 2) continue
      if (a.id.startsWith('I-')) marker(a.world, '✦', '#7effed')
      else if (scan && a.owner && a.world.distanceToSquared(p.position) < 120)
        marker(a.world, a.risk ? '!' : '◦', a.risk ? '#ff6642' : '#ffdb84')
    }
    if (scan)
      for (const k of d.zones.values()) {
        if (!s.inRange(k) || k.detached) continue
        if (k.level) marker(v.copy(k.lastPoint).applyMatrix4(k.part.matrixWorld), '✕', colors[k.level])
        if (k.core || k.id === 'Chest Lower') {
          if (k.id === 'Secondary' && p.position.z > c.ai.position.z) continue
          const open = d.open(k.id)
          marker(
            v.copy(k.center).applyMatrix4(k.part.matrixWorld),
            (open ? '◆ ' : '◇ ') +
              k.id.toUpperCase() +
              '  ' +
              (open ? Math.ceil(k.durability) : s.status(k.id)),
            open ? '#62ffe8' : '#ffcd7a',
            true,
          )
        }
      }
  }
}
