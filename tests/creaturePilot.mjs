export function creaturePilot(g, id) {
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
    for (let j = 0; j < n && h.fighting; j++) g.advance(1 / 120)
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
      i.y = back ? -1 : 1
      i.run = true
      tick(6)
      i.y = 0
      for (let n = 0; n < 600 && p.climb.target; n++) tick(1)
      i.run = false
      tick(16)
      out()
      if (pos() === a) break
    }
  }
  function cut(id) {
    const z = c.damage.get(id)
    for (let k = 0; k < 36 && h.fighting && pos() && z.durability > 0; k++) {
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
    if (h.boss.id === 'desert') {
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
