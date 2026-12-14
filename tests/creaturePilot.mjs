export function creaturePilot(g, id, careful = false) {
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
    if (p.climb.current?.id !== id && !(careful && p.climb.current?.route === id[0]))
      throw new Error('Failed to catch ' + id + ' at ' + p.climb.current?.id)
  }
  const { player: p, combat: c, ai, hunt: h, input: i } = g,
    trace = []
  function tick(n) {
    for (let j = 0; j < n && h.fighting; j++) {
      if (careful) {
        const x = ai.action
        if (g.beast.ice && g.beast.hazards.frost >= 34) g.beast.hazards.heat()
        i.hold = !!(
          pos() &&
          !p.survival.bag.remaining &&
          (x?.active || (g.beast.ice && g.beast.hazards.slip > 0.26))
        )
      }
      g.advance(1 / 120)
    }
    if (careful) i.hold = false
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
    for (let k = 0; k < 40 && h.fighting && pos() && pos().owner !== owner && pos().id !== owner; k++) {
      const a = pos()
      if (!(back ? a.back : a.forward)) {
        out('no path')
        return
      }
      if (p.survival.balance < 58 && a.rest) tick(260)
      if (careful && a.rest && p.grip.value < 60) tick(600)
      if (
        careful &&
        !a.rest &&
        p.survival.balance < 53 &&
        p.survival.bag.stock[2] &&
        !p.survival.bag.cooldown[2]
      ) {
        i.item = 2
        i.use = true
        tick(60)
      }
      if (careful && !a.rest && p.grip.value < 35 && p.survival.bag.stock[1] && !p.survival.bag.cooldown[1]) {
        i.item = 1
        i.use = true
        tick(115)
      }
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
    for (let k = 0; k < 36 && h.fighting && pos() && z.durability > 0; k++) {
      if (careful && pos().rest && p.grip.value < 35) tick(580)
      if (careful && p.health.value < 49 && p.survival.bag.stock[0] && !p.survival.bag.cooldown[0]) {
        i.item = 0
        i.use = true
        tick(230)
      }
      i.attack = true
      i.special = c.gauge >= 100
      tick(59)
    }
    out(id + ' ' + z.durability + ' last ' + c.last?.partId)
  }
  function start() {
    launch(g, id)
    out()
  }
  function breach() {
    if (h.boss.id === 'desert' && !careful) {
      walk('Leg3')
      cut('Leg3')
      walk('A-0')
      i.item = 0
      i.use = true
      tick(230)
      walk('Tail2', true)
      cut('Tail2')
    }
    if (h.boss.id === 'storm') {
      walk('WingArmor0')
      cut('WingArmor0')
    } else walk('Port')
    cut('Port')
    if (h.boss.id === 'storm') {
      walk('WingArmor1')
      cut('WingArmor1')
    } else walk('Starboard')
    cut('Starboard')
    if (h.boss.id === 'storm') {
      i.hold = true
      tick(600)
      i.hold = false
    }
  }
  function finish() {
    if (p.health.value < 70) {
      i.item = 0
      i.use = true
      tick(230)
    }
    walk('Chest')
    cut('Chest')
    cut('Primary')
    walk('Head')
    cut('Head')
    cut('Final')
  }
  return { trace, start, breach, finish, out, walk, cut, tick }
}
