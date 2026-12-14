export function finalPilot(g, id, careful = false) {
  function launch(g, id) {
    const { player: p, input: i } = g
    g.advance(1 / 120)
    i.fire = true
    for (let j = 0; j < 600; j++) {
      if (p.hook.connected) {
        i.wheel = -8
        i.grab = true
      }
      g.advance(1 / 120)
      if (p.climb.current) break
    }
    if (p.climb.current?.id !== id) throw new Error('Failed to catch ' + id + ' at ' + p.climb.current?.id)
  }
  const { player: p, combat: c, ai, hunt: h, input: i } = g,
    trace = []
  function tick(n) {
    for (let j = 0; j < n && h.fighting; j++) {
      const x = ai.action
      i.hold = !!(
        x?.active &&
        pos() &&
        !p.climb.target &&
        (careful || (x.progress < 0.82 && x.progress > 0.08))
      )
      g.advance(1 / 120)
    }
    i.hold = false
  }
  const pos = () => p.climb.current
  function out(s = '') {
    trace.push(
      [
        h.time.toFixed(1),
        h.phase,
        pos()?.id,
        pos()?.owner,
        p.state,
        Math.round(p.health.value),
        Math.round(p.grip.value),
        Math.round(p.survival.balance),
        ai.action?.a.id,
        s,
      ].join(' '),
    )
  }
  function walk(owner, back = false) {
    for (let k = 0; k < 70 && h.fighting && pos() && pos().owner !== owner && pos().id !== owner; k++) {
      const a = pos()
      if (!(back ? a.back : a.forward)) {
        out('no path')
        return
      }
      if (p.survival.balance < 58 && a.rest) tick(260)
      if (ai.action && !ai.action.done && a.rest && ai.action.warning - ai.action.elapsed < 1.3) tick(480)
      if (careful && a.rest && p.grip.value < 48) tick(470)
      if (ai.action?.active && a.rest) tick(240)
      i.y = back ? -1 : 1
      i.run = true
      tick(6)
      i.y = 0
      for (let n = 0; n < 600 && p.climb.target; n++) tick(1)
      i.run = false
      tick(16)
      out()
      if (pos() === a && !careful) break
    }
  }
  function cut(id) {
    const z = c.damage.get(id)
    for (let k = 0; k < 62 && h.fighting && pos() && z.durability > 0; k++) {
      if (careful && pos().rest && p.grip.value < 25) tick(460)
      if (careful && g.beast.divine && ['GeneratorArmor0', 'GeneratorArmor1', 'Chest', 'Head'].includes(id)) {
        i.equip = p.energy > 25 ? 1 : 0
      } else if (careful) i.equip = 0
      i.attack = true
      i.special = c.gauge >= 100
      tick(59)
      if (p.health.value < 46 && p.survival.bag.stock[0]) {
        i.item = 0
        i.use = true
        tick(240)
      }
    }
    out(id + ' ' + z.durability + ' last ' + c.last?.partId)
  }
  function start() {
    launch(g, id)
    out()
  }
  function breach() {
    if (h.boss.id === 'god') {
      walk('Node')
      cut('Node')
      walk('GeneratorArmor0')
      cut('GeneratorArmor0')
    } else walk('Port')
    cut('Port')
    if (h.boss.id === 'god') {
      walk('GeneratorArmor1')
      cut('GeneratorArmor1')
    } else walk('Starboard')
    cut('Starboard')
  }
  function finish() {
    if (h.boss.id === 'god') {
      walk('Legacy')
      cut('Legacy')
    }
    walk('Chest')
    cut('Chest')
    cut('Primary')
    if (h.boss.id === 'god') {
      // Heal during the transformation, before leaving the last rest point.
      if (p.health.value < 50 && p.survival.bag.stock[0]) {
        i.item = 0
        i.use = true
      }
      tick(420)
      walk('Head')
      walk(g.beast.t.anchors.filter((a) => a.owner === 'Head').at(-1).id)
    } else walk(g.beast.t.anchors.filter((a) => a.owner === 'Head').at(-1).id)
    cut('Head')
    if (h.boss.id === 'god') cut('Seal')
    cut('Final')
  }
  return { trace, start, breach, finish, out, walk, cut, tick }
}
