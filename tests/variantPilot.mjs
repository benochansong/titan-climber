// Deterministic controller input at 120 Hz. No player transforms, part edits or AI overrides.
export function variantPilot(g) {
  const { input: i, player: p, titan: t, combat: c, hunt: h, ai } = g
  const trace = []
  const loc = () => p.climb.current?.id
  const out = (msg = '') =>
    trace.push(
      [
        h.time.toFixed(2),
        h.phase,
        loc(),
        p.hook.anchor?.id,
        Math.ceil(p.health.value),
        Math.ceil(p.grip.value),
        ai.action?.a.id,
        msg,
      ].join(' '),
    )
  function tick(n) {
    for (let j = 0; j < Math.round(n * 120); j++) {
      const x = ai.action
      i.hold = !!x && x.remaining < 0.09 && x.remaining > -0.09 && p.climb.active
      g.advance(1 / 120)
    }
  }
  function walk(y = 1, n = 1, x = 0) {
    for (let j = 0; j < n; j++) {
      i.x = x
      i.y = y
      tick(0.04)
      i.x = i.y = 0
      tick(1.1)
      out()
    }
  }
  function cut(id) {
    for (let j = 0; j < 32 && c.damage.get(id).durability > 0; j++) {
      i.special = c.gauge >= 100
      i.attack = true
      tick(0.485)
      if (!p.climb.active) break
    }
    out(id + ' ' + c.damage.get(id).durability)
  }
  function approach() {
    i.y = 1
    i.run = true
    for (let j = 0; j < 720; j++) {
      if (p.climb.nearest(p.position)) i.grab = true
      tick(1 / 120)
      if (p.climb.active) break
    }
    i.run = false
    i.y = 0
    tick(0.65)
    out()
    walk(1, 3)
  }
  function rifle(id, n = 34, flank = false) {
    i.equip = 2
    tick(0.24)
    for (let j = 0; j < n && c.damage.get(id).durability > 0 && p.climb.active; j++) {
      const z = c.damage.get(id)
      const ray = p.hook.aim
      ray.direction.subVectors(z.center.clone().applyMatrix4(z.part.matrixWorld), ray.origin).normalize()
      // Sweep the visible edge of a moving shoulder when the chest blocks the centre.
      if (flank && id.endsWith('Shoulder')) {
        const origin = p.position.clone()
        origin.y += 0.2
        let clear = false
        for (const y of [0, 1.5, -1.5, 2]) {
          for (const dz of [0, 0.4, -0.6, 1, -1.6, -2.5]) {
            const point = z.center.clone()
            point.y += y
            point.z += dz
            const dir = point.applyMatrix4(z.part.matrixWorld).sub(origin).normalize()
            const hit = c.damage.cast(origin, dir, 25)
            if (hit && c.damage.zone(hit).id === id) {
              ray.direction.subVectors(hit.point, ray.origin).normalize()
              clear = true
              break
            }
          }
          if (clear) break
        }
        if (!clear) {
          tick(0.2)
          continue
        }
      }
      i.aim = true
      i.special = c.gauge >= 100
      i.attack = true
      tick(0.27)
    }
    i.aim = false
    out(id + ' ' + c.damage.get(id).durability + ' ' + c.last?.partId + ' energy ' + Math.round(p.energy))
  }

  function breach() {
    i.y = 1
    for (let j = 0; j < 1800 && loc() !== 'AR-9'; j++) {
      tick(1 / 120)
      if (j % 120 === 0) out()
    }
    i.y = 0
    tick(0.5)
    out()
    walk(1, 2)
    tick(0.6)
    out()
    rifle('R Shoulder')
    rifle('L Shoulder')
  }
  function finish() {
    i.item = 0
    i.use = true
    tick(2)
    i.item = 3
    i.use = true
    tick(1.2)
    i.equip = 1
    tick(0.32)
    i.y = -1
    tick(0.34)
    i.y = 0
    tick(1.25)
    out()
    function bash(id) {
      for (let n = 0; n < 7 && c.damage.get(id).durability; n++) {
        i.special = c.gauge >= 100
        i.attack = true
        tick(1.24)
        out(id + ' ' + c.damage.get(id).durability + ' ' + c.last?.partId + ' ' + Math.round(p.energy))
      }
    }
    bash('Chest')
    tick(1.6)
    out()
    i.equip = 0
    tick(0.2)
    cut('Primary')
    if (h.boss.model === 'iron') {
      i.item = 0
      i.use = true
      tick(1.6)
      out()
    }
    i.item = 1
    i.use = true
    tick(1.1)
    i.y = 1
    for (let n = 0; n < 750 && loc() !== 'AR-13'; n++) tick(1 / 120)
    i.y = 0
    tick(1.3)
    i.item = 0
    i.use = true
    tick(2.2)
    out()
    i.equip = 1
    tick(0.25)
    bash('Head')
    tick(1.8)
    out()
    i.equip = 0
    tick(0.23)
    if (h.boss.model === 'iron') {
      i.item = 1
      i.use = true
      tick(1.1)
      out()
    } else walk()
    cut('Final')
  }
  function highRoute() {
    const starter = h.records.snapshot.level === 1 && ai.level === 'NIGHTMARE'
    const moveTo = (goal) => {
      for (let n = 0; n < 2700 && p.climb.active && h.fighting && loc() !== goal; n++) {
        i.y = Number(loc()?.split('-')[1]) > Number(goal.split('-')[1]) ? -1 : 1
        if (p.climb.target) i.y = 0
        i.run = true
        tick(1 / 120)
      }
      i.run = false
      i.y = 0
      tick(0.6)
      out(goal)
    }
    const fireAt = (id) => {
      for (let k = 0; k < 10 && c.damage.get(id).durability > 0 && h.fighting && p.climb.active; k++) {
        if (p.health.value < 58 && p.survival.bag.stock[0] && !p.survival.bag.cooldown[0]) {
          i.item = 0
          i.use = true
          tick(2)
        }
        if (p.energy < 24 && p.survival.bag.stock[3]) {
          i.item = 3
          i.use = true
          tick(1.2)
        }
        if (p.energy < 24) tick(10)
        const lastStand = id === 'Final' && h.boss.model === 'iron' && starter
        rifle(id, lastStand ? 32 : Math.min(30, Math.max(1, Math.floor((p.energy - 4) / 3.65))), true)
      }
    }
    if (h.boss.model === 'magma' || starter) approach()
    else {
      const a = t.anchors.find((a) => a.id === 'AR-7')
      tick(0.02)
      p.hook.aim.direction.subVectors(a.world, p.hook.aim.origin).normalize()
      i.fire = true
      for (let j = 0; j < 540 && !p.climb.current; j++) {
        if (p.hook.connected) {
          i.wheel = -9
          i.grab = true
        }
        tick(1 / 120)
      }
      out('arrival ' + p.hook.message)
      if (!p.climb.current) return
      tick(0.65)
    }
    // Basic gear needs a higher platform for a clear angle on both shoulders.
    moveTo(starter ? 'AR-13' : 'AR-11')
    fireAt('L Shoulder')
    fireAt('R Shoulder')
    if (starter) moveTo('AR-11')
    tick(1.6)
    if (h.phase < 3) return
    const batter = (key, safe) => {
      for (let j = 0; j < 3 && h.fighting && p.climb.current && c.damage.get(key).durability > 0; j++) {
        if (loc() !== safe) moveTo(safe)
        if (p.health.value < 70 && p.survival.bag.stock[0] && !p.survival.bag.cooldown[0]) {
          i.item = 0
          i.use = true
          tick(2)
        }
        if (p.energy < 45 && p.survival.bag.stock[3]) {
          i.item = 3
          i.use = true
          tick(0.85)
        }
        if (p.energy < (starter ? 25 : 45) || p.grip.value < 80) tick(starter ? 5 : 8)
        i.equip = 1
        tick(0.28)
        for (
          let k = 0;
          k < 7 && h.fighting && p.climb.active && c.damage.get(key).durability && p.grip.value > 24;
          k++
        ) {
          const z = c.damage.get(key)
          const mark = z.center.clone()
          mark.y += key === 'Chest' ? 1.2 : safe === 'AR-15' ? 0.9 : -0.7
          mark.x += key === 'Chest' ? 0.85 : 0.55
          p.hook.aim.direction
            .subVectors(mark.applyMatrix4(z.part.matrixWorld), p.hook.aim.origin)
            .normalize()
          i.aim = true
          i.special = c.gauge >= 100
          i.attack = true
          tick(1.24)
          i.aim = false
          out(key + ' ' + c.damage.get(key).durability + ' ' + c.last?.partId + ' ' + Math.round(p.energy))
        }
      }
      if (p.climb.current && c.damage.get(key).durability === 0) {
        i.equip = 0
        tick(0.25)
        if (p.grip.value < 55 && p.survival.bag.stock[1]) {
          i.item = 1
          i.use = true
          tick(1.1)
        }
      }
    }
    // The divine set has a powerful blade but no rifle upgrades. Save energy for the cores.
    const melee = h.records.snapshot.level === 1 || ai.level === 'NIGHTMARE'
    if (melee) batter('Chest', 'AR-11')
    else fireAt('Chest')
    tick(1.6)
    if (c.damage.get('Chest').durability) return
    if (melee) moveTo('AR-11')
    fireAt('Primary')
    tick(1.6)
    if (c.damage.get('Primary').durability) return
    const perch = starter && h.boss.model === 'iron' ? 'AR-15' : 'AR-13'
    moveTo(perch)
    if (melee) batter('Head', perch)
    else fireAt('Head')
    tick(1.6)
    if (c.damage.get('Head').durability) return
    if (melee) moveTo(perch)
    fireAt('Final')
  }
  return { approach, breach, finish, trace, highRoute }
}
