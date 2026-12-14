import { ids, type AttackId } from './TitanAIConfig'
import type { TitanAIController } from './TitanAIController'
import * as T from 'three'
import { PlayerController } from './PlayerController'
import type { CameraController } from './CameraController'
import { difficulties, type Difficulty } from './SurvivalConfig'
import { el } from './HUDManager'
import type { Controls } from './InputManager'
export class DebugManager {
  infiniteEnergy = false
  private trail = Array.from({ length: 70 }, () => new T.Vector3())
  private history = 0
  private disabled = new Set<import('./ClimbAnchor').ClimbAnchor>()
  infinite = false
  speed = 1
  private index = 0
  private group = new T.Group()
  private buffer: T.BufferAttribute
  private colors: T.BufferAttribute
  private shapes = new T.Group()
  private panel = document.createElement('div')
  private temp = new T.Vector3()
  private anchor = document.createElement('select')
  get visible() {
    return this.group.visible
  }
  constructor(
    scene: T.Scene,
    private p: PlayerController,
    private view: CameraController,
    private input: Controls,
    private ai: TitanAIController,
    private combat: import('./CombatSystem').CombatSystem,
  ) {
    scene.add(this.group)
    this.group.visible = false
    const geo = new T.BufferGeometry()
    this.buffer = new T.BufferAttribute(new Float32Array(p.climb.anchors.length * 96), 3)
    this.colors = new T.BufferAttribute(new Float32Array(this.buffer.array.length), 3)
    geo.setAttribute('position', this.buffer)
    geo.setAttribute('color', this.colors)
    const lines = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }),
    )
    lines.frustumCulled = false
    this.group.add(lines, this.shapes)
    const wire = new T.SphereGeometry(1, 9, 7)
    const mat = new T.MeshBasicMaterial({
      color: 0xff9955,
      wireframe: true,
      depthTest: false,
      transparent: true,
    })
    for (let j = 0; j < ai.hitboxes.spheres.length + 1; j++) this.shapes.add(new T.Mesh(wire, mat))
    this.shapes.visible = false
    for (const mesh of p.collision.meshes)
      if (p.collision.feet.includes(mesh) || mesh.userData.zone) {
        const helper = new T.BoxHelper(mesh)
        helper.userData.target = mesh
        this.group.add(helper)
      }
    const panel = this.panel,
      s = p.survival
    panel.id = 'tools'
    panel.hidden = true
    document.body.append(panel)
    const btn = (name: string, action: () => void) => {
      const b = document.createElement('button')
      b.textContent = name
      b.onclick = () => {
        action()
        b.blur()
      }
      panel.append(b)
    }
    for (const [label, change] of Object.entries({
      AI_SPEED: (v: number) => (ai.speed = 0.25 + v * 0.015),
      AI_POWER: (v: number) => (ai.strength = v / 50),
      WARNING: (v: number) => (ai.warningScale = 0.5 + v / 100),
      HP: (v: number) => (s.health.value = v),
      GRIP: (v: number) => s.adjustGrip(v - s.grip.value),
      ENERGY: (v: number) => (s.energy = v),
      BALANCE: (v: number) => (s.balance = v),
      RANGE: (v: number) => (p.hook.aim.range = Math.max(4, v)),
      ROPE: (v: number) => (p.hook.rope.goal = 2.5 + v * 0.425),
      LIMIT: (v: number) => (p.hook.rope.forceScale = 0.05 + v * 0.02),
      GRAVITY: (v: number) => (p.hook.rope.gravity = 0.44 * v),
      FATIGUE: (v: number) => (s.fatigue = v),
    })) {
      const range = document.createElement('input'),
        row = document.createElement('label')
      range.type = 'range'
      range.value =
        label === 'FATIGUE' ? '0' : ['WARNING', 'AI_SPEED', 'AI_POWER'].includes(label) ? '50' : '100'
      range.oninput = () => change(Number(range.value))
      row.append(label, range)
      panel.append(row)
    }
    for (const a of p.climb.anchors) this.anchor.add(new Option(a.id + ' ' + a.part.name))
    this.anchor.onchange = () => this.goto(this.anchor.selectedIndex)
    panel.append(this.anchor)
    const mode = document.createElement('select')
    for (const level of Object.keys(difficulties)) mode.add(new Option(level))
    mode.onchange = () => (s.difficulty = mode.value as Difficulty)
    mode.value = s.difficulty
    panel.append(mode)
    const attack = document.createElement('select')
    for (const id of ids) attack.add(new Option(id))
    panel.append(attack)
    const force = (id: AttackId) => {
      if (ai.state === 'DORMANT') return
      if (ai.action) ai.stagger(0)
      if (!ai.force(id)) attack.title = '경로 없음'
    }
    btn('공격 실행', () => force(attack.value as AttackId))
    btn('AI 자동 전환', () => (ai.automatic = !ai.automatic))
    btn('충돌 영역', () => (this.shapes.visible = !this.shapes.visible))
    btn('절벽 충돌', () => force('BACK_SLAM'))
    btn('갈고리 방해', () => force('GRAPPLE_BREAKER'))
    btn('균형 상실', () => ai.stagger())
    for (let i = 0; i < 4; i++)
      btn('패턴 ' + 'ABCD'[i], () =>
        ai.state === 'DORMANT'
          ? s.wave.trigger(i)
          : force((['BODY_SHAKE', 'TITAN_SPIN', 'ARM_WHIP', 'STONE_STOMP'] as const)[i]),
      )
    const tools = document.createElement('select')
    for (const name of ['BLADE', 'HAMMER', 'RIFLE', 'PISTOL', 'SPEAR']) tools.add(new Option(name))
    tools.onchange = () => combat.equip(tools.selectedIndex)
    panel.append(tools)
    btn('폭탄 보급', () => (combat.stock = 3))
    btn('특수 충전', () => {
      if (!combat.drive) combat.gauge = 100
    })
    btn('공중 돌진', () => {
      p.hook.reset()
      p.climb.detach()
      s.release()
      p.position.set(1.5, 21, 14)
      p.velocity.set(0, 0, -14)
      p.hook.released = true
      p.fsm.enter('FALLING')
      combat.equip(4)
      view.reset(p)
      view.focus(p, 21)
    })
    btn('타격 기록', () =>
      console.table(
        [...combat.damage.zones.values()].map((z) => ({
          id: z.id,
          defense: z.defense,
          damage: z.damage,
          durability: z.durability,
        })),
      ),
    )
    const ds = combat.destruction,
      part = document.createElement('select')
    for (const id of combat.damage.zones.keys()) part.add(new Option(id))
    part.value = 'Chest'
    const pct = document.createElement('input')
    pct.type = 'range'
    pct.title = '남길 내구도 %'
    pct.onchange = () => ds.reduce(part.value, Number(pct.value) / 100)
    panel.append(part, pct)
    const breakParts = (...ids: string[]) => {
      for (const id of ids) ds.reduce(id)
    }
    btn('부위 파괴', () => breakParts(part.value))
    btn('무릎', () => breakParts('R Knee'))
    btn('양 무릎', () => breakParts('R Knee', 'L Knee'))
    btn('팔 무력화', () => breakParts('R Elbow', 'L Elbow'))
    btn('등 개방', () => breakParts('Back'))
    btn('척추', () => breakParts('Spine', 'Secondary'))
    btn('핵 노출', () => breakParts('Chest', 'Chest Lower'))
    btn('보호막 해제', () => breakParts('Primary'))
    btn('현재 지점 붕괴', () => breakParts((p.hook.anchor ?? p.climb.current)?.owner || ''))
    btn('파편 전환', () => {
      ds.debris.enabled = !ds.debris.enabled
      ds.debris.reset()
    })
    btn('전신 복구', () => {
      p.hook.reset()
      p.climb.detach()
      s.release()
      combat.reset()
    })
    btn('파괴 상태', () => {
      console.table(
        [...combat.damage.zones.values()].map((z) => ({
          id: z.id,
          stage: z.stage,
          hp: z.durability,
          max: z.max,
          layer: z.layer,
          defense: z.defense,
          modifier: z.modifiers[combat.w.id] ?? 1,
          open: ds.status(z.id),
          plate: z.plate?.visible,
        })),
      )
      console.table(
        p.climb.anchors.map((a) => ({ id: a.id, active: a.active, hook: a.connectable, owner: a.owner })),
      )
      console.log(
        ds.snapshot(),
        ai.selector.library
          .map((a) => a.id)
          .filter((id) => !ai.body.allowed(id, 1) || !ai.body.allowed(id, -1)),
        [...ds.debris.pool.values()].filter((f) => f.active).length,
      )
      console.table(ds.log)
    })
    btn('에너지 ∞', () => (this.infiniteEnergy = !this.infiniteEnergy))
    btn('로프 파손', () => p.hook.release(false, true))
    btn('지점 중단', () => {
      const a = p.hook.anchor ?? p.hook.aim.selected
      if (a) {
        a.connectable = false
        this.disabled.add(a)
      }
    })
    btn('고공 추락', () => {
      p.hook.reset()
      p.climb.detach()
      s.release()
      p.position.set(2, 24, 11)
      p.velocity.set(0, -6, 0)
      p.fsm.enter('FALLING')
      this.view.reset(p)
    })
    btn('피해 20', () => s.damage(20, 'IMPACT_DAMAGE'))
    btn('미끄러짐', () => s.setRisk('SLIPPING'))
    btn('한 손', () => s.setRisk('ONE_HAND_HANG'))
    btn('복구', () => (this.input.grab = true))
    btn('추락', () => {
      s.release()
      p.climb.detach()
      p.fsm.enter('FALLING')
    })
    btn('보급', () => s.bag.stock.fill(9))
    btn('무적', () => (s.health.invincible = !s.health.invincible))
    btn('악력 ∞', () => (this.infinite = !this.infinite))
    btn('거인 정지', () => this.key('KeyT'))
    btn('거인 속도', () => this.key('KeyY'))
    btn('관절 회전', () => (ai.state === 'DORMANT' ? s.wave.trigger(1) : force('KNEEL_AND_RISE')))
    btn('카메라 검사', () => (this.view.yaw += Math.PI * 0.5))
  }
  private goto(idx: number) {
    this.p.hook.reset()
    const c = this.p.climb
    this.index = (idx + c.anchors.length) % c.anchors.length
    this.anchor.selectedIndex = this.index
    const a = c.anchors[this.index]
    if (!a.active) return
    this.p.position.copy(a.world).addScaledVector(a.normal, 0.53)
    this.p.velocity.setScalar(0)
    c.attach(a, this.p.position)
  }
  close() {
    this.panel.hidden = el('debug').hidden = true
    this.group.visible = this.infinite = this.p.health.invincible = false
    this.speed = 1
    this.infiniteEnergy = false
    this.ai.automatic = true
    this.ai.strength = this.ai.speed = this.ai.warningScale = 1
    this.shapes.visible = false
    this.combat.destruction.debris.enabled = true
    this.history = 0
    for (const a of this.disabled) a.connectable = a.active && a.canJump
    this.disabled.clear()
    this.p.hook.aim.range = 40
    this.p.hook.rope.forceScale = 1
    this.p.hook.rope.gravity = 22
  }
  key(code: string) {
    if (this.visible) {
      if (code === 'KeyT') this.speed = this.speed ? 0 : 1
      if (code === 'KeyY') this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 0.5 : 1
      if (code === 'BracketRight' || code === 'BracketLeft')
        this.goto(this.index + (code === 'BracketRight' ? 1 : -1))
    }
    if (code === 'F3') {
      if (this.visible) {
        this.close()
        return
      }
      this.group.visible = true
      this.panel.hidden = el('debug').hidden = false
      document.exitPointerLock?.()
    }
  }
  update(ms: number) {
    if (!this.visible) return
    const p = this.p,
      c = p.climb,
      s = p.survival
    let i = 0
    const point = (v: T.Vector3, color: number) => {
      this.colors.setXYZ(i, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255)
      this.buffer.setXYZ(i++, v.x, v.y, v.z)
    }
    const line = (a: T.Vector3, b: T.Vector3, color: number) => {
      point(a, color)
      point(b, color)
    }
    const combat = this.combat,
      last = combat.last
    if (combat.action)
      line(
        combat.origin,
        this.temp.copy(combat.origin).addScaledVector(combat.action.dir, combat.w.range),
        0xffaa66,
      )
    const h = p.hook
    line(h.aim.origin, this.temp.copy(h.aim.origin).addScaledVector(h.aim.direction, h.aim.range), 0xff55ff)
    line(p.position, this.temp.copy(p.position).addScaledVector(p.velocity, 0.28), 0x33ffff)
    line(p.position, this.temp.copy(p.position).setY(p.position.y - h.rope.gravity * 0.17), 0xff4422)
    if (h.anchor)
      line(h.anchor.world, this.temp.copy(h.anchor.world).addScaledVector(h.anchor.velocity, 0.45), 0x66ff55)
    if (h.connected || h.firing) line(p.position, h.head, 0x00ffff)
    if (h.aim.selected) line(p.position, h.aim.selected.world, 0x44ffaa)
    this.trail[this.history++ % 70].copy(p.position)
    for (let j = 1; j < Math.min(70, this.history); j++)
      line(this.trail[(this.history - j) % 70], this.trail[(this.history - j - 1) % 70], 0xffaa00)
    for (const l of c.limbs.contacts) {
      line(l.point, l.goal, 0xffffff)
      line(l.point, this.temp.copy(l.point).setY(l.point.y + 0.15), l.planted ? 0x22ff33 : 0xff2244)
    }
    line(p.position, this.view.camera.position, 0xffdd11)
    for (const a of c.anchors) {
      line(a.world, this.temp.copy(a.world).add(a.tangent), 0x2288ff)
      line(a.world, this.temp.copy(a.world).add(a.normal), 0xffff00)
      for (const b of a.neighbors)
        line(
          a.world,
          b.world,
          !a.reachable(b) ? 0xff0011 : a === c.current || b === c.current ? 0x00ff00 : 0x557788,
        )
    }
    ;(this.group.children[0] as T.LineSegments).geometry.setDrawRange(0, i)
    this.colors.needsUpdate = this.buffer.needsUpdate = true
    for (const obj of this.group.children)
      if (obj instanceof T.BoxHelper) {
        obj.visible = obj.userData.target.visible && obj.userData.target.layers.mask !== 0
        if (obj.visible) obj.update()
      }
    const ai = this.ai,
      x = ai.action,
      hb = ai.hitboxes
    if (this.shapes.visible)
      this.shapes.children.forEach((shape, j) => {
        shape.visible = j < hb.count || (j === hb.spheres.length && hb.radius > 0)
        if (!shape.visible) return
        const box = hb.spheres[j]
        if (box) {
          shape.position.copy(box.point)
          shape.scale.setScalar(box.radius)
        } else {
          shape.position.copy(hb.ground)
          shape.scale.set(hb.radius, 0.15, hb.radius)
        }
      })
    el('debug').textContent = [
      combat.w.name +
        ' ' +
        combat.w.base +
        ' · ' +
        combat.state +
        ' ' +
        (combat.action?.elapsed.toFixed(2) ?? '') +
        ' / ' +
        combat.w.active,
      combat.target +
        ' · combo ' +
        combat.chain +
        ' CD ' +
        combat.cooldown[combat.weapon].toFixed(2) +
        ' · counter ' +
        combat.counter.toFixed(1),
      'OD ' + combat.gauge.toFixed(1) + ' E ' + combat.spent.toFixed(1) + ' G ' + combat.gripSpent.toFixed(1),
      last &&
        last.partId +
          ' ' +
          last.surface +
          ' dmg ' +
          last.damage +
          ' · ' +
          last.relative.toFixed(1) +
          'm/s ×' +
          last.momentum.toFixed(2),
      s.difficulty + ' · ' + ai.state + ' · AUTO ' + ai.automatic,
      (ai.sense.current?.zone ?? 'SEARCH') +
        ' ' +
        (ai.sense.current?.range.toFixed(1) ?? '?') +
        'm · fatigue ' +
        ai.fatigue.toFixed(1),
      x?.a.id + ' · ' + (x?.choice.plan?.wall.id ?? x?.choice.joint ?? '—'),
      x?.choice.reason,
      x &&
        'reach ' +
          x.a.range +
          'm · radius ' +
          x.a.radius +
          ' · active ' +
          x.activeTime.toFixed(2) +
          '/' +
          x.a.duration +
          ' · CD ' +
          ((ai.selector.cooldown.get(x.a.id) ?? 0) - ai.time).toFixed(1),
      ai.selector.scores
        .slice(0, 3)
        .map((c) => c.a.id + ' ' + Math.round(c.score))
        .join(' / '),
      ...ai.titan.parts
        .map(
          (j) =>
            j.name +
            ' ' +
            j.motion.acceleration.length().toFixed(0) +
            ' m/s² · ' +
            j.motion.impact.toFixed(2),
        )
        .reduce<string[]>((lines, s, i) => {
          if (i % 2) lines[lines.length - 1] += ' | ' + s
          else lines.push(s)
          return lines
        }, []),
      h.equipment + ' / ' + (h.anchor?.id ?? h.aim.status),
      'Rope ' +
        h.rope.length.toFixed(2) +
        ' / ' +
        (h.anchor?.world.distanceTo(p.position).toFixed(2) ?? '-') +
        'm',
      'Load ' +
        h.rope.load.toFixed(2) +
        ' | ' +
        p.velocity.length().toFixed(1) +
        'm/s | ' +
        p.energy.toFixed(1) +
        ' E',
      p.state + ' / ' + s.risk,
      c.current?.id + ' → ' + c.target?.id,
      c.current?.part.name,
      c.current?.local.toArray().map((n) => n.toFixed(2)),
      c.current && c.target ? c.current.world.distanceTo(c.target.world).toFixed(2) + ' m' : '',
      ms.toFixed(1) + ' ms / ' + Math.round(1000 / ms) + ' FPS',
      c.limbs.count + ' contacts  ' + p.height.toFixed(2) + ' m',
      'Grip/s ' + p.grip.rate.toFixed(2) + ' × ' + p.grip.multiplier.toFixed(2),
      'Balance/s ' + s.deltaBalance.toFixed(2),
      'Speed ' + s.lastImpact.toFixed(1) + ' ' + (p.health.last ?? ''),
      'Shock ' + s.shock.toFixed(1) + ' ' + s.resistance.result,
      'Titan ×' + this.speed + ' ' + (this.infinite ? '∞' : '') + (p.health.invincible ? ' INV' : ''),
    ].join('\n')
  }
}
