// Fixed-step controller input only. Keep AI and all resource costs active.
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
  return { approach, breach, finish, trace }
}
