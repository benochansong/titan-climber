// Deterministic controller input at 120 Hz. No player transforms, part edits or AI overrides.
export function pilot(g) {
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
  function breach() {
    cut('R Knee')
    walk()
    tick(0.18)
    const anchor = t.anchors.find((a) => a.id === 'AR-87'),
      aim = p.hook.aim
    aim.direction.subVectors(anchor.world, aim.origin).normalize()
    i.fire = true
    tick(0.23)
    out()
    i.wheel = -8
    tick(0.93)
    out()
    i.grab = true
    tick(0.62)
    out()
    walk()
    cut('Chest Lower')
    walk()
    i.item = 1
    i.use = true
    tick(0.92)
    out('item')
    cut('Chest')
    walk()
    tick(0.55)
    walk(-1, 1, -1)
  }
  function ascend() {
    cut('Primary')
    i.item = 0
    i.use = true
    tick(9)
    walk(1, 5)
    cut('Head')
    i.run = true
    i.y = -1
    tick(0.34)
    i.run = false
    i.y = 0
    tick(1.32)
    out()
    walk(1, 2)
  }
  function finish() {
    tick(3)
    out()
    cut('Final')
  }
  function rifle(id, n = 34) {
    i.equip = 2
    tick(0.24)
    for (let j = 0; j < n && c.damage.get(id).durability > 0 && p.climb.active; j++) {
      const z = c.damage.get(id)
      p.hook.aim.direction
        .subVectors(z.center.clone().applyMatrix4(z.part.matrixWorld), p.hook.aim.origin)
        .normalize()
      i.aim = true
      i.special = c.gauge >= 100
      i.attack = true
      tick(0.27)
    }
    i.aim = false
    out(id + ' ' + c.damage.get(id).durability + ' ' + c.last?.partId + ' energy ' + Math.round(p.energy))
  }

  function precision(ranged = false) {
    if (!ranged && ai.level === 'NIGHTMARE') {
      walk(1, 7)
      tick(0.75)
      i.equip = 1
      tick(0.22)
      i.attack = true
      tick(1.24)
      i.equip = 0
      tick(0.2)
      cut('Chest Lower')
      walk()
      i.equip = 1
      tick(0.22)
      i.attack = true
      tick(1.24)
      i.attack = true
      tick(1.24)
      i.item = 1
      i.use = true
      tick(0.9)
      i.equip = 0
      tick(0.2)
      cut('Chest')
      walk()
      i.grab = true
      tick(0.49)
      walk(-1, 1, -1)
      i.equip = 0
      tick(0.25)
      cut('Primary')
      i.item = 0
      i.use = true
      tick(15)
      out('rest')
      walk(1, 5)
      out('head')
      walk()
      for (let j = 0; j < 36; j++) {
        i.special = c.gauge >= 100
        i.attack = true
        tick(0.14)
        if (!c.damage.get('Head').durability) break
        tick(0.345)
      }
      out('head')
      i.run = true
      i.y = -1
      tick(0.62)
      i.run = false
      i.y = 0
      tick(0.64)
      out('jaw')
      i.grab = true
      tick(0.06)
      i.run = true
      walk()
      i.run = false
      walk(1, 2)
      tick(1)
      out('fin')
      cut('Final')
      return
    }
    walk(1, 4)
    if (loc() === 'AR-102') walk(0, 1, -1)
    out('rest')
    rifle('Chest Lower')
    tick(1.6)
    rifle('Chest')
    tick(2)
    i.equip = 0
    tick(0.21)
    walk(1, 3)
    out('core')
    cut('Primary')
    i.item = 0
    i.use = true
    tick(3)
    walk(1, 2)
    out('shoulder')
    if (
      (!ranged && ai.level === 'VETERAN') ||
      (ranged && ai.level === 'NIGHTMARE' && h.records.snapshot.level === 20)
    ) {
      walk(1, 3)
      for (let n = 0; n < 7; n++) {
        i.special = c.gauge >= 100
        i.attack = true
        tick(0.485)
      }
      tick(0.5)
      i.item = 1
      i.use = true
      tick(0.96)
      out('item')
      cut('Head')
      i.run = true
      i.y = -1
      tick(0.34)
      i.run = false
      i.y = 0
      tick(1.32)
      out('jaw')
      if (loc() === 'AR-91') walk()
      walk()
      i.item = 0
      i.use = true
      tick(2)
      out('final')
      cut('Final')
    } else {
      rifle('Head', 45)
      tick(2)
      rifle('Final', 40)
      rifle('Final', 30)
    }
  }
  return { precision, trace, approach, breach, ascend, finish }
}
