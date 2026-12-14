import * as T from 'three'
import type { GameEngine } from './GameEngine'
import { ClimbAnchor } from './ClimbAnchor'
import type { Equipment } from './CombatConfig'
const up = new T.Vector3(0, 1, 0),
  smooth = T.MathUtils.smoothstep
const bursts: Record<Equipment, [number, number, number, number]> = {
  BLADE: [0xadfff2, 1, 0.07, -0.68],
  HAMMER: [0xffbf69, 0.95, 0.64, 0],
  RIFLE: [0x75bfff, 0.046, 1, 0.19],
  PISTOL: [0xffd287, 0.46, 0.46, 0],
  SPEAR: [0x98ecff, 0.09, 1, -0.56],
  BOMB: [0xff6222, 1, 1, 0],
}
export class HuntStage {
  private retreat = 0
  private burst = new T.Group()
  private ring = new T.Mesh(
    new T.RingGeometry(0.85, 1, 56),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  private fragments = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.58),
    new T.MeshStandardMaterial({ color: 0x67584b }),
    24,
  )
  private temp = new T.Object3D()
  private target = new T.Vector3()
  private focus = new T.Vector3()
  private ray = new T.Ray()
  private hidden = new Set<T.Object3D>()
  private reveal() {
    for (const m of this.hidden) m.visible = true
    this.hidden.clear()
  }
  private tableau(scale: number) {
    const { player, titan, view, ai, terrain } = this.g
    const cam = view.camera,
      mid = this.target.copy(titan.pelvis.motion.position).lerp(titan.head.motion.position, 0.5)
    const span = Math.max(18, mid.distanceTo(player.position))
    const stone = titan.variant === 'stone'
    if (stone) {
      // Keep both subjects in profile. The old pullback could cross the
      // perimeter and put the camera inside the mountain ring.
      const side = this.focus.subVectors(player.position, mid).cross(up)
      if (side.lengthSq() < 1) side.set(0, 0, 1).applyAxisAngle(up, ai.yaw)
      mid.lerp(player.position, 0.34)
      cam.position
        .copy(side)
        .setLength(Math.min(26, (span + 5) * scale))
        .add(mid)
      cam.position.y = 0
      cam.position.clampLength(0, 30)
      cam.position.y = mid.y + (span * 0.74 + 6) * scale
    } else {
      mid.lerp(player.position, 0.44)
      cam.position
        .set(0.74, 0.66, 0.88)
        .applyAxisAngle(up, ai.yaw)
        .multiplyScalar((span + 7) * scale)
        .add(mid)
    }
    cam.lookAt(mid)
    cam.fov = 56
    cam.updateProjectionMatrix()
    this.reveal()
    for (const p of [mid, player.position, titan.head.motion.position, titan.pelvis.motion.position]) {
      this.ray.set(cam.position, this.focus.subVectors(p, cam.position).normalize())
      if (stone)
        for (const site of this.g.visual.land?.structures ?? []) {
          if (
            site.root.visible &&
            this.ray.intersectBox(site.bounds, this.focus) &&
            cam.position.distanceToSquared(this.focus) < cam.position.distanceToSquared(p)
          ) {
            site.root.visible = false
            this.hidden.add(site.root)
          }
        }
      for (const o of terrain.objects) {
        if (
          this.ray.intersectBox(o.bounds, this.focus) &&
          cam.position.distanceToSquared(this.focus) < cam.position.distanceToSquared(p)
        ) {
          o.mesh.visible = false
          this.hidden.add(o.mesh)
        }
      }
    }
  }
  private origin = new T.Vector3()
  private lamps = new Set<T.MeshBasicMaterial | T.SpriteMaterial>()
  private beacon = new T.Group()
  private anchors = [-1, 1].map(
    (s) =>
      new ClimbAnchor(
        'EXIT' + s,
        this.beacon,
        new T.Vector3(s * 14, 9, 14),
        new T.Vector3(-s, 0, 0),
        'A',
        'REST',
        'stable',
        'ruins',
      ),
  )
  constructor(private g: GameEngine) {
    const { titan, world, hunt, view, sound, player } = g
    this.fragments.frustumCulled = false
    for (const a of this.anchors) {
      const marker = new T.Mesh(new T.OctahedronGeometry(0.7), new T.MeshBasicMaterial({ color: 0x71ffdc }))
      marker.position.copy(a.local)
      const pillar = new T.Mesh(
        new T.CylinderGeometry(0.4, 1.12, 8.5, 6),
        new T.MeshStandardMaterial({ color: 0x53483b }),
      )
      pillar.position.copy(a.local).setY(4.25)
      this.beacon.add(marker, pillar)
    }
    // Isolate the titan's additive materials from the player and scenery.
    const shared = new Map<T.Material, T.MeshBasicMaterial | T.SpriteMaterial>()
    titan.root.traverse((obj) => {
      if (!(obj instanceof T.Mesh || obj instanceof T.Sprite)) return
      const m = obj.material
      if (!(m instanceof T.SpriteMaterial || (m instanceof T.MeshBasicMaterial && m.vertexColors))) return
      if (!shared.has(m)) shared.set(m, m.clone())
      obj.material = shared.get(m)!
      this.lamps.add(obj.material)
    })
    this.burst.add(this.ring)
    for (let j = 1; j < 4; j++) {
      const echo = this.ring.clone()
      echo.position.z = -0.32 * j
      echo.scale.setScalar(1 - j * 0.18)
      this.burst.add(echo)
    }
    this.reset()
    world.scene.add(this.burst, this.fragments, this.beacon)
    hunt.subscribe(({ type, phase }) => {
      if (type === 'ON_BOSS_INTRO_END') {
        this.reveal()
        if (g.beast) g.beast.intro = 1
        titan.kneel = 0
        titan.update(0, undefined, g.ai)
        this.light(1)
        view.camera.fov = 62
        view.threat = 0
        view.reset(player)
        const entry = g.beast?.entry()
        if (entry) view.track(player, entry.world)
        g.input.reset()
      }
      if (type === 'ON_BOSS_PHASE_CHANGED' && phase < hunt.boss.phases.length) {
        view.shake = 0.22
        sound.event('ROAR')
        for (const b of titan.sides) world.burst(b.foot.motion.position)
      }
      if (type === 'ON_FINAL_STRIKE') {
        this.origin.copy(hunt.strike?.point ?? titan.head.motion.position)
        this.burst.position.copy(this.origin)
        this.burst.visible = this.fragments.visible = true
        view.shake = 0.26
        g.effects.update(g.ai)
        g.input.reset()
        g.combat.freeze = view.reduced ? 0 : 0.18
      }
      if (type === 'ON_ESCAPE_START') {
        this.retreat = 0
        if (g.beast?.divine && player.field) player.field.gravity.override = 'REDUCED'
        this.burst.visible = false
        this.beacon.visible = true
        this.beacon.position.copy(g.ai.position)
        if (g.beast?.ocean) this.beacon.position.y = 100
        if (g.beast?.end) {
          player.grip.value = 100
          player.survival.energy = 100
        }
        this.beacon.rotation.y = g.ai.yaw
        this.beacon.updateMatrixWorld(true)
        for (const a of this.anchors) {
          a.refresh()
          titan.anchors.push(a)
        }
      }
      if (type === 'ON_TITAN_COLLAPSE_END') {
        player.hook.reset()
        player.climb.detach()
        player.model.root.lookAt(this.target.copy(titan.chest.motion.position).setY(player.position.y))
        player.model.root.rotateY(Math.PI)
        this.removeAnchors()
      }
      if (type === 'ON_RESULT_CALCULATED') sound.fanfare(hunt.result?.rank.id === 'SSS')
    })
  }
  private light(power: number) {
    this.g.rig?.light(power, (n) => this.g.field?.brightness(n) ?? 0.5)
    for (const m of this.lamps) {
      if (m instanceof T.SpriteMaterial) m.opacity = Math.min(1, power)
      else m.color.setScalar(power)
    }
  }
  private removeAnchors() {
    this.beacon.visible = false
    const list = this.g.titan.anchors
    for (const a of this.anchors) {
      const i = list.indexOf(a)
      if (i >= 0) list.splice(i, 1)
    }
  }
  reset() {
    this.reveal()
    this.removeAnchors()
    this.burst.visible = this.fragments.visible = false
    this.light(1)
  }
  private dust(age: number, dt: number) {
    const { titan, world, view, sound } = this.g
    if (age < 0 || age >= dt) return
    for (const b of titan.sides) world.burst(b.foot.motion.position)
    for (const p of [titan.chest, titan.head, titan.pelvis]) world.burst(p.motion.position)
    view.shake = 0.33
    sound.event('ROAR')
  }
  private shatter(age: number) {
    const h = this.g.hunt.strike,
      fast = (h?.momentum ?? 1) >= 1.5
    const [color, x, y, tilt] = bursts[h?.weapon ?? 'BLADE']
    const radius = (0.46 + age * 7) * (fast ? 1.7 : h?.boost ? 1.38 : 1)
    this.ring.material.color.setHex(h?.boost ? 0xffe657 : color)
    this.ring.material.opacity = Math.max(0, 1 - age)
    this.burst.quaternion.copy(this.g.view.camera.quaternion)
    this.burst.rotateZ(tilt)
    this.burst.scale.set(x * radius, y * radius, fast ? radius : 1)
    for (const [i, o] of this.burst.children.entries())
      o.visible = !i || fast || !!h?.boost || h?.weapon === 'BOMB'
    this.fragments.count = this.g.view.reduced ? 6 : fast ? 24 : 15
    for (let j = 0; j < this.fragments.count; j++) {
      const t = this.temp,
        a = j * 2.4,
        r = age * (2 + (j % 6))
      t.position.copy(this.origin)
      t.position.x += r * Math.cos(a)
      t.position.z += r * Math.sin(a)
      t.position.y = Math.max(0.2, this.origin.y + age * (j % 7) - age * age * 10)
      t.rotation.set(age * (j % 4), a, age * 3)
      t.scale.setScalar(Math.max(0, (fast ? 1.38 : 0.87) * (1 - age / 3)))
      t.updateMatrix()
      this.fragments.setMatrixAt(j, t.matrix)
    }
    this.fragments.instanceMatrix.needsUpdate = true
  }
  battle() {
    const { hunt, view } = this.g
    const boost = hunt.state === 'PHASE_TRANSITION' ? 1 - hunt.age / 1.8 : 0
    this.light(1 + (view.reduced ? 0 : boost * 0.8 + hunt.pressure.tier * 0.07))
  }
  step(dt: number) {
    const { hunt: h, view, titan: t, ai, player: p, input: i, world, combat, combatFX, fractureFX } = this.g
    const cam = view.camera,
      u = h.age + dt
    let safe = false
    switch (h.state) {
      case 'BOSS_INTRO': {
        const b = this.g.beast
        if (b) {
          const k = u / h.boss.intro
          b.intro = smooth(k, 0.08, 0.63)
          t.update(0, undefined, ai)
          const angle = view.reduced ? 0.5 : 0.2 + 0.96 * (1 - smooth(k, 0.12, 0.97)),
            r = (b.dragon ? 91 : 73) - k * 11
          cam.position.set(Math.sin(angle) * r, (b.dragon ? 9 : 31) - k * 7, -Math.cos(angle) * r)
          if (b.ice) {
            cam.position.multiplyScalar(1.53)
            cam.position.y += 12
          }
          if (b.mech) {
            cam.position.y += 20
            cam.position.z -= 22
          }
          cam.lookAt(0, b.altitude * (0.65 + 0.35 * k) * t.root.scale.y, -4)
          if (b.ocean) {
            cam.position.set(61 - 50 * k, 103 + 30 * k, -101 + 12 * k)
            cam.lookAt(0, 98, -8)
          }
          if (b.divine) {
            const pull = view.reduced ? 1 : smooth(k, 0.07, 0.72)
            cam.position.set(17 - 75 * pull, 3 + 91 * pull, 51 + 213 * pull)
            cam.lookAt(0, 9 + 104 * pull, 0)
          }
          if (b.legs.length && Math.floor(u * 6) !== Math.floor((u - dt) * 6) && k < 0.7)
            world.burst(b.legs[Math.floor(u * 6) % b.legs.length].foot.motion.position)
          if (k > 0.55 && k - dt / h.boss.intro <= 0.55) this.g.sound.event('ROAR')
          break
        }
        if (t.variant !== 'stone' && !this.hidden.size) {
          for (const o of this.g.terrain.objects)
            if (o.pos.z > 10) {
              this.hidden.add(o.mesh)
              o.mesh.visible = false
            }
        }
        const time = u / h.boss.intro
        const zoom = view.reduced ? 1 : smooth(time, 0.06, 0.74)
        t.kneel = 1 - smooth(time, 0.22, 0.75)
        t.update(0, undefined, ai)
        this.light(smooth(time, 0.12, 0.47) + Math.sin(Math.PI * smooth(time, 0.55, 0.92)) * 0.8)
        this.dust(u - 2, dt)
        this.dust(u - 6.8, dt)
        const size = h.boss.height / 30
        cam.position.set(4 - 5 * zoom, (2.2 + 4 * zoom) * size, (29 + 6 * zoom) * size)
        if (!view.reduced && t.variant === 'iron') {
          cam.position.x -= 11 * (1 - zoom)
          cam.position.y += 25 * (1 - zoom)
        }
        if (t.variant === 'magma') {
          cam.position.x += 9 * (1 - zoom)
          t.root.position.y = -13 * (1 - smooth(time, 0.1, 0.52))
          t.root.updateMatrixWorld(true)
        }
        if (t.variant !== 'stone' && u > 1 && u < 6 && Math.floor(u * 8) !== Math.floor((u - dt) * 8)) {
          const part =
            t.variant === 'iron'
              ? t.sides[Math.floor(u * 8) % 2].shoulder
              : t.sides[Math.floor(u * 8) % 2].foot
          world.burst(part.motion.position, false)
        }
        if (!view.reduced)
          cam.position.y += Math.sin(u * 39) * view.shakeScale * 0.08 * Math.sin(Math.PI * time)
        cam.lookAt(1 - zoom, (6 + 9 * zoom) * size, 0)
        break
      }
      case 'FINAL_STRIKE':
      case 'BOSS_DEFEATED':
        this.shatter(h.state === 'FINAL_STRIKE' ? u : 1 + u)
        this.light(h.state === 'FINAL_STRIKE' ? 1 + (view.reduced ? 0 : 1.4 * (1 - smooth(u, 0.1, 0.85))) : 1)
        if (u < dt * 1.5) world.burst(this.origin)
        break
      case 'ESCAPE_SEQUENCE': {
        const time = u / h.boss.collapse
        t.kneel = smooth(time, 0, 0.38)
        t.fall = smooth(time, t.variant === 'iron' ? 0.44 : 0.34, t.variant === 'magma' ? 0.79 : 0.87)
        if (t.variant !== 'stone' && time < 0.8 && Math.floor(u * 10) !== Math.floor((u - dt) * 10))
          world.burst(
            this.g.beast?.body.motion.position ??
              (t.variant === 'iron' ? t.chest.motion.position : t.head.motion.position),
            false,
          )
        t.update(dt, undefined, ai)
        this.light(1 - smooth(time, 0.09, 0.79))
        this.dust(u - 3, dt)
        this.dust(u - h.boss.collapse * 0.85, dt)
        if (u < 2) this.shatter(u + 1)
        else this.fragments.visible = false
        p.health.invincible = true
        const field = p.field
        if (field) {
          if (this.g.beast?.ocean) field.water(dt, i, this.g.beast.end!.clock)
          else field.gravity.update(dt, p.position, u, 'REDUCED', () => true)
        }
        if (field && this.g.beast?.divine && !h.escaped) {
          const next = field.decks[23 + this.retreat]
          if (next && p.climb.current === next.anchor) this.retreat++
          const target = field.decks[23 + this.retreat]
          if (
            target &&
            p.climb.current &&
            p.position.distanceTo(target.anchor.world) < 40 &&
            !i.aim &&
            !p.hook.firing
          ) {
            view.track(p, target.anchor.world)
          }
          if (p.hook.connected && i.reaching)
            i.grab = !!p.hook.anchor && p.position.distanceTo(p.hook.anchor.world) < 3.7
        }
        p.update(dt, i, view.yaw)
        view.update(dt, p, i)
        const v = this.target.copy(p.position).sub(ai.position).applyAxisAngle(up, -ai.yaw)
        if (!this.g.beast && h.escaped && time > 0.5) this.tableau(0.92)
        safe =
          (!p.climb.active &&
            !p.hook.connected &&
            p.height < 0.08 &&
            (Math.abs(v.x) > 8 || v.z > 21 || v.z < -5)) ||
          !!field?.support?.permanent ||
          p.climb.current?.titanId === 'ruins' ||
          p.climb.current?.titanId === 'field'
        if (field && this.g.beast?.divine) {
          const d = field.support?.id ?? p.climb.current?.id
          if (d === 'Haven23' || d === 'Haven24') safe = false
          if (d === 'Haven25') safe = true
        }
        break
      }
      case 'VICTORY': {
        const pull = view.reduced ? 1 : smooth(u, 0, h.boss.victory)
        if (this.g.beast?.end) {
          const sea = this.g.beast.ocean
          if (!sea && u > 10 && u < 14) {
            const turn = view.reduced ? 0 : (u - 10) * 0.31
            cam.position
              .copy(p.position)
              .add(this.target.set(4 * Math.cos(turn), 1.25 + 0.16 * turn, 4 * Math.sin(turn) + 1.6))
            cam.lookAt(p.position)
          } else {
            cam.position.set(
              Math.sin(view.reduced ? 0.5 : u * 0.15) * 80,
              sea ? 116 : 57 + pull * 52,
              sea ? 107 : 211 + pull * 41,
            )
            cam.lookAt(0, sea ? 94 : 37 + 42 * smooth(u, 14, 27), 0)
          }
        } else if (this.g.beast) {
          cam.position.copy(ai.position).add(this.target.set(38 + 20 * pull, 24, 39 + 18 * pull))
          cam.lookAt(this.g.beast.body.motion.position)
        } else this.tableau(0.92 + 0.45 * pull)
        break
      }
    }
    if (h.phase === h.boss.phases.length) {
      combat.destruction.debris.step(dt)
      combat.destruction.slow = 0
      combatFX.update(dt)
      fractureFX.update(dt)
    }
    world.update(dt)
    h.cinema(
      dt,
      ((document.getElementById('autoskip') as HTMLInputElement)?.checked &&
        ['BOSS_INTRO', 'VICTORY'].includes(h.state)) ||
        (i.jump && (!p.field || h.state !== 'ESCAPE_SEQUENCE' || i.hold)),
      safe,
    )
    i.consume()
  }
}
