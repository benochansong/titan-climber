import { Vector3, MathUtils } from 'three'
import type { Creature } from './Creature'
import type { Controls } from './InputManager'
import type { ClimbAnchor } from './ClimbAnchor'
const v = new Vector3(),
  dir = new Vector3(),
  clamp = MathUtils.clamp
const windNames = ['CALM WIND', 'STRONG WIND', 'TURBULENCE', 'STORM FORCE']
const sandNames = ['CLEAR', 'DUSTY', 'SANDSTORM', 'EXTREME STORM']
export class CreatureHazards {
  wind = new Vector3()
  center = new Vector3()
  radius = 0
  weather = 0
  forced = -1
  frost = 0
  frozen = 0
  heater = 2
  cooldown = 0
  slip = 0
  friction = 1
  grip = 0
  notice = ''
  until = 0
  warning = ''
  side = 0
  impact = false
  shockwave = 0
  iceBreak = 0
  warm = false
  private last?: ClimbAnchor
  private hook?: ClimbAnchor
  private lastSerial = -1
  private struck = -1
  private avoided = -1
  private lastLeg = ''
  private total = 0

  private time = 0

  readonly shards = Array.from({ length: 10 }, () => ({ pos: new Vector3(), vel: new Vector3(), life: 0 }))
  shatter(origin: Vector3) {
    for (const [j, s] of this.shards.entries()) {
      s.pos.copy(origin)
      s.pos.y += 5
      s.life = 3.5
      s.vel.set(Math.sin(2.4 * j) * 9, 6 + (j % 4), Math.cos(2.4 * j) * 9)
    }
  }
  private zone = new Vector3()
  private target?: ClimbAnchor
  readonly shots = Array.from({ length: 5 }, () => ({ pos: new Vector3(), vel: new Vector3(), life: 0 }))
  stats = [0, 0, 0, 0, 0, 0]
  lessons = Array<boolean>(7).fill(false)
  constructor(readonly b: Creature) {}
  get lightning() {
    const x = this.b.ai.action
    if (!x || !this.b.dragon || !['bolt', 'cloud', 'scales'].includes(this.b.shape ?? '')) return 'INACTIVE'
    if (!x.started) return x.elapsed < 0.55 ? 'CHARGING' : 'WARNING'
    if (x.done || (x.progress > 0.68 && x.a.id !== 'FINAL_LIGHTNING')) return 'RECOVERING'
    if (x.a.id === 'FINAL_LIGHTNING' && x.progress % 0.32 > 0.23) return 'WARNING'
    return 'DISCHARGING'
  }
  get summary() {
    if (this.b.end) return this.b.end.summary
    const b = this.b
    const names = b.dragon
      ? ['비행 등반', '공중 갈고리', '강풍 생존 초', '번개 회피', '비행 기관', '착륙 생존']
      : b.ice
        ? ['평균 냉기', '결빙 회복', '빙벽 등반', '낙빙 회피', '결정 파괴', '온열 이용 초']
        : ['관절 파괴', '꼬리 등반', '집게 회피', '폭풍 생존 초', '잠복 회피', '동력 기관']
    return names.map((s, i) => s + ' ' + Math.round(this.stats[i])).join(' · ')
  }
  heat() {
    if (!this.b.ice || !this.frost || !this.heater || this.cooldown > 0) return
    this.frost = Math.max(0, this.frost - 35 * (1 + this.b.p.survival.stats.heal / 100))
    this.heater--
    this.cooldown = 12
    if (this.frozen) this.thaw()
    this.lessons[2] = true
  }
  private thaw() {
    this.frozen = 0
    this.frost = Math.min(60, this.frost)
    this.stats[1]++
    this.lessons[3] = true
  }
  private cold(dt: number, i: Controls, a?: ClimbAnchor) {
    const b = this.b,
      p = b.p,
      s = p.survival
    this.cooldown = Math.max(0, this.cooldown - dt)
    const geo = !a && p.height < 1 && Math.hypot(p.position.x, p.position.z - 34) < 6
    this.warm = geo || a?.terrain === 'WARM PLATFORM'
    const crystal = a?.terrain === 'FROZEN CRYSTAL' || a?.owner === 'Port' || a?.owner === 'Starboard'
    const rate = this.warm
      ? geo
        ? -15
        : -10
      : (0.46 + this.weather * 1.52 + (a ? (crystal ? 6 : a.traction < 0.8 ? 3.5 : 0.68) : 0)) *
        (b.dead('Primary') ? 0.55 : 1)
    if (this.warm) {
      this.stats[5] += dt
      if (this.frost > 0) this.lessons[2] = true
      if (!geo) this.lessons[4] = true
    }
    this.frost = clamp(this.frost + dt * rate * (rate > 0 ? 1 - s.stats.cold / 100 : 1), 0, 100)
    if (this.frost >= 85 && s.gear.has('frost') && s.gear.trigger('frost', 25)) this.frost -= 25
    this.total += this.frost * dt
    this.stats[0] = this.total / this.time
    if (this.frost >= 100 && !this.frozen) this.frozen = 2.7 * (1 - s.stats.ice / 100)
    if (this.frozen) {
      this.frozen -= dt * (this.warm ? 3 : 1) + (i.jump ? 0.55 : 0)
      i.fire = i.grab = i.jump = i.attack = i.boost = false
      s.gearDelay = 0.5
      if (this.frozen <= 0) this.thaw()
    }
    s.environmentSpeed = this.frozen ? 0 : this.frost > 50 ? 0.76 : 1
    if (this.frost > 25 && p.climb.resting && p.grip.value < 100) s.adjustGrip(-dt * 2)
    if (this.frost > 75 && !this.warm) {
      s.adjustGrip(-dt * 1.6)
      s.balance = Math.max(0, s.balance - dt * 3)
    }
    if (this.frost > 90 && !this.warm) s.damage(3, 'ENVIRONMENT_DAMAGE', true)
    const force = b.shape === 'freeze' && b.ai.action?.active
    this.grip = this.warm ? 1 : a ? clamp(a.traction * this.friction * (force ? 0.48 : 1), 0.21, 1.2) : 0.47
    const motion = a ? Math.min(8, a.acceleration.length() * 0.13 + a.velocity.length() * 0.2) : 0
    this.slip = clamp(
      this.slip + dt * ((1 - this.grip) * motion * (1 - s.stats.slip / 100) - (i.hold ? 3 : 0.16)),
      0,
      1,
    )
    if (!a || this.warm) this.slip = 0
    if (a && this.slip > 0.1) {
      if (i.hold) this.lessons[1] = true
      else {
        s.balance = Math.max(0, s.balance - this.slip * dt * 6)
        if (this.slip >= 0.99 && !p.climb.target && a.back && a.reachable(a.back)) {
          p.climb.target = a.back
          this.slip = 0.2
        }
      }
    }
    const lake = p.height < 0.3 && !a && Math.hypot(p.position.x - 24, p.position.z) < 13
    if (lake) {
      this.iceBreak += dt
      if (this.iceBreak > 2.5) {
        s.damage(8, 'ENVIRONMENT_DAMAGE', true)
        this.frost += dt * 5 * (1 - s.stats.cold / 100)
      }
    } else this.iceBreak = 0
    if (!a && p.height < 0.2 && !this.warm) {
      s.environmentSpeed *= 0.91
      p.velocity.multiplyScalar(1 + dt * (lake || b.shape === 'ice' ? 7 : 3))
    }
    if (this.frost > 100) this.frost = 100
    this.warning = this.frozen
      ? 'FROZEN · Space 연타'
      : this.iceBreak
        ? 'ICE COLLAPSING'
        : this.warm
          ? 'WARM PLATFORM AVAILABLE'
          : this.frost > 90
            ? 'CRITICAL FROST'
            : this.slip > 0.2
              ? 'FREEZING SURFACE · Ctrl'
              : 'FROST RISING'
  }
  private weatherStep(dt: number, i: Controls, a?: ClimbAnchor) {
    const b = this.b,
      p = b.p,
      s = p.survival,
      t = this.time,
      cycle = t % 24
    const storm =
      b.ai.action?.active && ['weather', 'gust', 'wing', 'cloud', 'vortex'].includes(b.shape ?? '')
    const shelter = a?.titanId === 'field' || (b.mech && Math.hypot(p.position.x + 32, p.position.z - 32) < 9)
    this.weather = shelter
      ? 0
      : this.forced >= 0
        ? this.forced
        : storm
          ? 3
          : cycle > 20
            ? 3
            : cycle > 15
              ? 2
              : cycle > 8
                ? 1
                : 0
    if (b.ice) {
      this.weather *= 1 - 0.17 * b.lost - (b.dead('Spine') ? 0.22 : 0)
      this.cold(dt, i, a)
      return
    }
    const force = [0.43, 3, 6, 10][this.weather]
    const up = b.dragon && Math.hypot(p.position.x - 4, p.position.z - 39) < 6 && p.height < 29
    this.wind
      .set(
        Math.cos(t * 0.32) * force,
        up ? 31 : b.dragon ? force * Math.sin(t * 1.6) : 0,
        Math.sin(t * 0.32) * force,
      )
      .multiplyScalar(1 - s.stats.wind / 100)
    if (!a && p.height > 0.05) {
      p.velocity.addScaledVector(this.wind, dt)
      if (b.mech) p.velocity.multiplyScalar(Math.exp(-this.weather * 0.1 * dt))
      if (up) p.velocity.y = Math.min(p.velocity.y, 16)
    } else if (a && !i.hold && this.weather > 1 && !a.rest)
      s.balance = Math.max(
        0,
        s.balance - dt * (1 - s.stats.wind / 100) * this.weather * (a.owner.startsWith('Wing') ? 2 : 1),
      )
    if (b.dragon) {
      for (const shot of b.h.c.shots)
        if (shot.remaining > 0) shot.direction.addScaledVector(this.wind, dt * 0.006).normalize()
      if (this.weather >= 1) {
        this.stats[2] += dt
        if (p.hook.connected && p.height > 1 && p.velocity.length() > 3) this.lessons[2] = true
      }
      this.warning =
        b.landing && !b.landed
          ? 'DRAGON FALLING · Ctrl'
          : this.shockwave
            ? 'EMERGENCY LANDING'
            : b.lost === 1
              ? 'FLIGHT UNSTABLE'
              : up
                ? '↑ 상승 기류 · Space'
                : cycle > 13 && cycle < 15
                  ? 'STRONG WIND 예고'
                  : ''
      if (this.impact) {
        this.impact = false
        this.shockwave = 1.2
        if (a?.titanId === 'storm' && !i.hold && !a.rest) {
          s.damage(18, 'TITAN_ATTACK_DAMAGE')
          s.balance = Math.max(0, s.balance - 37)
        }
        if (p.health.value) {
          this.lessons[6] = true
          this.stats[5] = 1
        }
      }
      this.shockwave = Math.max(0, this.shockwave - dt)
    } else {
      p.hook.aim.visibility = 1 - this.weather * 0.12
      if (this.weather >= 2) {
        this.stats[3] += dt
        if (p.velocity.length() > 2 || p.climb.travelled > 0) this.lessons[4] = true
        if (p.hook.connected) s.spendEnergy(0.6 * this.weather * dt)
        if (a && !a.rest) s.adjustGrip(-dt * this.weather * 0.4)
      }
      this.warning = this.weather >= 2 ? 'SANDSTORM ACTIVE' : cycle > 13 && cycle < 15 ? 'SANDSTORM 예고' : ''
    }
  }
  hit(i: Controls) {
    const b = this.b,
      x = b.ai.action,
      p = b.p,
      s = p.survival
    if (!x || x.hit) return
    x.hit = true
    const electric = b.dragon && ['bolt', 'cloud', 'scales'].includes(b.shape ?? '')
    const reduction = i.hold && p.climb.active ? 0.25 : p.climb.resting ? 0.62 : 1
    const amount = electric
      ? 20 * (1 - s.stats.electric / 100) * (1 - b.lost * 0.18)
      : x.a.damage * Math.min(b.divine ? 1.75 : 1.64, b.h.boss.attack * s.rules.damage * b.h.pressure.damage)
    s.damage(amount * reduction * b.ai.strength, 'TITAN_ATTACK_DAMAGE')
    if (b.ice && !this.warm) this.frost = Math.min(100, this.frost + 16 * (1 - s.stats.cold / 100))
    if (p.climb.active) {
      s.adjustGrip(-7 * reduction)
      s.balance = Math.max(0, s.balance - (electric ? 30 : 28 * b.h.pressure.shock) * reduction)
    } else p.velocity.addScaledVector(v.subVectors(p.position, this.center).normalize(), 7)
    b.ai.onEvent?.('ON_ATTACK_IMPACT', x.serial, x)
  }
  private attack(dt: number, i: Controls, a?: ClimbAnchor) {
    const b = this.b,
      x = b.ai.action,
      f = b.shape,
      p = b.p,
      point = p.position
    this.radius = 0
    if (!x || !f) {
      for (const s of this.shots) s.life = 0
      return
    }
    const id = x.a.id,
      u = x.progress
    if (x.serial !== this.lastSerial) {
      this.lastSerial = x.serial
      this.zone.copy(x.aim)
      this.side = x.choice.side > 0 ? 1 : 0
      if (
        b.dead(this.side ? 'R Pincer' : 'L Pincer') ||
        (b.dead(this.side ? 'Starboard' : 'Port') && b.dragon)
      )
        this.side = 1 - this.side
      if (['burrow', 'ground', 'eruption', 'ice'].includes(f)) this.zone.setY(0.2).clampLength(0, 105)
      this.target = ['bolt', 'cloud', 'debris'].includes(f) ? (a ?? p.climb.target) : undefined
    }
    this.center.copy(this.target?.world ?? this.zone)
    if (x.done) {
      if (!x.hit && this.avoided !== x.serial) {
        this.avoided = x.serial
        if (f === 'bolt' || f === 'cloud') {
          this.stats[3]++
          this.lessons[4] = true
        }
        if (f === 'debris') {
          this.stats[3]++
          this.lessons[5] = true
        }
        if (f === 'pinch' || f === 'both') {
          this.stats[2]++
          this.lessons[3] = true
        }
        if (f === 'burrow') {
          this.stats[4]++
          this.lessons[5] = true
        }
      }
      return
    }
    const active = x.active && x.activeTime >= 0.24
    const onBody = a?.titanId === b.d.boss.id
    const near = (r: number) => {
      this.radius = r
      return this.center.distanceToSquared(point) <= r * r
    }
    const around = (origin: Vector3, r: number) => {
      this.center.copy(origin)
      return near(r)
    }
    let danger = false
    switch (f) {
      case 'bolt':
      case 'cloud':
        this.warning = this.lightning === 'WARNING' ? 'LIGHTNING INCOMING' : this.lightning
        danger = near((f === 'cloud' ? 7 : 4) - b.lost * 0.45) && this.lightning === 'DISCHARGING'
        break
      case 'roll':
        danger = !!onBody && !i.hold
        break
      case 'gust':
      case 'vortex':
        danger = around(b.body.motion.position, 50) && p.height > 2 && !i.hold
        break
      case 'dive':
      case 'charge':
        danger = around(b.head.motion.position, f === 'charge' ? 12 : 15) || (!!onBody && !i.hold)
        break
      case 'tail':
      case 'tailShake':
        for (const part of b.tail)
          if (!b.dead(part.name) && around(part.motion.position, f === 'tail' ? 6 : 4)) {
            danger = !i.hold
            break
          }
        break
      case 'wing':
      case 'wingShake':
        for (const part of b.wings[this.side])
          if (around(part.motion.position, 12)) {
            danger = !i.hold
            break
          }
        break
      case 'claw':
      case 'leg':
      case 'stomp':
        for (const [j, l] of b.legs.entries())
          if (
            !b.dead(l.hip.name) &&
            around(f === 'leg' ? l.knee.motion.position : l.foot.motion.position, f === 'stomp' ? 10 : 6) &&
            (f !== 'stomp' || (p.height < 1.2 && Math.abs(u - 0.2 - j * 0.07) < 0.14))
          ) {
            danger = true
            break
          }
        break
      case 'horn':
        for (const name of ['L Horn', 'R Horn'])
          if (!b.dead(name) && around(b.nodes.get(name)!.motion.position, 8)) {
            danger = true
            break
          }
        break
      case 'pinch':
      case 'both':
        for (const [j, c] of b.claws.entries())
          if ((f === 'both' || j === this.side) && !b.dead(c.name)) {
            for (const k of [-1, 1]) {
              const jaw = b.nodes.get(c.name + ' Jaw' + k)!
              // Test the full moving jaw from its hinge to the inner tip.
              const hinge = jaw.motion.position
              dir
                .set(-k * 2, 0, -12)
                .applyMatrix4(jaw.matrixWorld)
                .sub(hinge)
              const ratio = clamp(v.subVectors(point, hinge).dot(dir) / dir.lengthSq(), 0, 1)
              if (around(v.copy(hinge).addScaledVector(dir, ratio), 5.45)) {
                danger = true
                break
              }
            }
            if (danger) break
          }
        break
      case 'cone': {
        this.center.copy(b.head.motion.position)
        dir.set(0, 0, -1).transformDirection(b.head.matrixWorld)
        const len = v.subVectors(point, this.center).length()
        danger = len < 48 && v.normalize().dot(dir) > 0.81
        this.radius = 7
        break
      }
      case 'shots':
        if (active && this.struck !== x.serial) {
          this.struck = x.serial
          for (const [j, s] of this.shots.entries()) {
            s.pos.copy((b.ice ? b.head : b.tail.at(-1)!).motion.position)
            s.vel.subVectors(this.zone, s.pos)
            s.vel.x += (j - 2) * 1.6
            s.vel.normalize().multiplyScalar(30)
            s.life = 2.4
          }
        }
        for (const s of this.shots)
          if (s.life > 0) {
            s.pos.addScaledVector(s.vel, dt)
            s.life -= dt
            if (s.pos.distanceTo(point) < 1.45) danger = true
          }
        break
      case 'burrow':
        this.warning = 'BURROW INCOMING'
        danger = near(11) && u > 0.76
        break
      case 'debris':
        danger = near(b.dead('Back') || b.dead('Spine') ? 3 : 6) && u > 0.38
        this.warning = 'ICE COLLAPSING'
        break
      case 'ground':
      case 'ice':
      case 'eruption':
        danger = near(f === 'ground' ? 8 : 5)
        break
      case 'cliff':
        danger = near(8) && point.length() > 35
        break
      case 'weather':
        danger = near(id === 'ABSOLUTE_ZERO' ? 24 : 14) && !this.warm
        break
      case 'freeze':
        danger = !!onBody && !this.warm
        break
      case 'wave':
      case 'air':
        danger = around(b.body.motion.position, 12 + 36 * u) && !(i.hold && onBody) && !(p.height > 1 && !a)
        break
      case 'scales':
      case 'core':
      case 'field':
        danger =
          around(
            f === 'core' ? b.d.get('Chest').part.motion.position : b.body.motion.position,
            f === 'core' ? 10 : 17,
          ) && !a?.rest
        break
    }
    if (active && danger && !x.hit && !(b.ice && this.warm)) this.hit(i)
  }
  step(dt: number, i: Controls) {
    const b = this.b,
      p = b.p,
      a = p.climb.current,
      hook = p.hook.anchor
    this.time += dt
    for (const s of this.shards)
      if (s.life > 0) {
        s.vel.y -= 22 * dt
        s.pos.addScaledVector(s.vel, dt)
        s.life -= dt
        if (s.pos.y < 0) s.life = 0
        if (s.vel.y < 0 && s.pos.distanceToSquared(p.position) < 2.6) {
          p.survival.damage(11, 'ENVIRONMENT_DAMAGE')
          s.life = 0
        }
      }
    if (a && !a.rest) p.survival.adjustGrip(-dt * 2 * (b.d.boss.strain - 1))
    if (a && a !== this.last && a.titanId === b.d.boss.id) {
      const moved = !!this.last
      if (b.dragon && !b.landed) {
        this.stats[0]++
        if (moved) this.lessons[1] = true
        if (moved && a.owner.startsWith('Wing')) this.lessons[3] = true
      }
      if (b.ice && a.traction < 1) {
        this.stats[2]++
        if (moved) this.lessons[0] = true
      }
      if (b.mech) {
        if (a.owner.startsWith('Leg')) {
          if (moved) this.lessons[0] = true
          this.lastLeg = a.owner.split(' ')[0]
        }
        if (a.owner.startsWith('Tail')) {
          this.stats[1]++
          if (moved) this.lessons[2] = true
        }
      }
    }
    if (hook && hook !== this.hook && hook.titanId === b.d.boss.id) {
      if (b.dragon && !b.landed) {
        this.stats[1]++
        this.lessons[0] = true
      }
      if (b.mech && this.lastLeg && hook.owner.startsWith('Leg') && hook.owner.split(' ')[0] !== this.lastLeg)
        this.lessons[1] = true
    }
    this.last = a
    this.hook = hook
    this.stats[b.mech ? 5 : 4] = b.lost
    if (b.mech) {
      this.stats[0] = b.legsLost + b.tail.filter((l) => b.dead(l.name)).length
      this.lessons[6] = b.legsLost > 0 && b.altitude < b.base - 0.4
    } else if (b.lost) this.lessons[b.ice ? 6 : 5] = true
    this.weatherStep(dt, i, a)
    this.attack(dt, i, a)
    b.h.tally.mastery = Math.min(
      2,
      b.ice
        ? this.stats[2] * 0.24 + this.stats[5] * 0.13
        : b.dragon
          ? this.stats[0] * 0.21 + this.stats[3]
          : this.stats[0] * 0.4 + this.stats[1] * 0.2 + this.stats[3] * 0.1,
    )
  }
  get hud() {
    if (this.b.end) return this.b.end.hud
    const b = this.b,
      p = b.p,
      a = p.climb.current
    const hp = (id: string) => Math.ceil(b.d.get(id).durability)
    const wind =
      (b.mech ? sandNames : windNames)[this.weather] +
      ' ' +
      ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][Math.round((this.time * 0.32 * 4) / Math.PI) % 8]
    const alert =
      this.warning ||
      (b.open('Final')
        ? b.dragon
          ? 'FINAL STORM CORE EXPOSED'
          : b.ice
            ? 'FINAL FROST CORE EXPOSED'
            : 'REAPER PROTOCOL ACTIVE'
        : b.open('Primary')
          ? 'REACTOR EXPOSED'
          : '')
    const status = b.dragon
      ? Math.round(b.body.position.y) +
        ' m · ' +
        b.speed.toFixed(1) +
        ' m/s · ' +
        wind +
        ' · 안정 ' +
        (b.landed ? 0 : 100 - b.lost * 44) +
        '%'
      : b.ice
        ? 'FROST ' +
          Math.ceil(this.frost) +
          ' <progress max="100" value="' +
          this.frost +
          '"></progress> 5 보온 ×' +
          this.heater +
          ' ' +
          (this.cooldown ? Math.ceil(this.cooldown) + 's' : '') +
          ' · 마찰 ' +
          this.grip.toFixed(2)
        : wind +
          ' · 이동 ' +
          Math.round(b.mobility * 100) +
          '% · 집게 ' +
          hp('L Pincer') +
          '/' +
          hp('R Pincer') +
          '<br>다리 ' +
          b.legs.map((l) => (b.dead(l.hip.name) ? '×' : '▮')).join('') +
          '　꼬리 ' +
          b.tail.map((l) => (b.dead(l.name) ? '×' : '▮')).join('')
    const ids = ['Port', 'Starboard']
      .map(
        (id, k) =>
          b.h.boss.labels[k] + ' ' + (b.dragon && !b.open(id) ? '장갑 ' + hp('WingArmor' + k) : hp(id)),
      )
      .join('　')
    return (
      '<b>' +
      ids +
      '</b><br>' +
      status +
      '<br>' +
      (a ? a.route + ' · ' + a.terrain + ' ' : '') +
      (this.until > this.time && this.notice ? this.notice : alert)
    )
  }
}
