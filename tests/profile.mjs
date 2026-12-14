// Isolated browser saves with the same three equipment tiers across both suites.
export async function installProfiles(p) {
  return p.evaluate(async () => {
    const { registry } = await import('/src/BossConfig.ts')
    const { validate, levels, saveKey } = await import('/src/HuntRecords.ts')
    const { divine } = await import('/src/Gear.ts')
    const g = game
    g.renderer.setAnimationLoop(null)
    g.input.lock = () => {}
    const ids = registry.map((b) => b.id)
    window.profile = (tier) => {
      const s = validate({
        version: 3,
        unlocked: ids,
        first: ids,
        wallet: [0, 0, 0, [0, 23800, 132300][tier]],
      })
      const a = s.growth
      if (tier === 2) {
        for (const [i, id] of divine.entries()) {
          const uid = 'i' + ++a.serial
          a.items.push({ uid, id, plus: 10, lock: false, fav: false })
          a.kit.ids[[0, 6, 7, 8, 9, 10][i]] = uid
        }
        a.ranks = Array.from({ length: 20 }, (_, i) => (i < 16 ? 3 : i === 16 ? 1 : 0))
      }
      if (tier === 1) {
        a.items.forEach((x) => (x.plus = 5))
        a.ranks = [3, 2, 0, 0, 0, 3, 2, 0, 0, 0, 3, 2, 0, 0, 0, 3, 1, 0, 0, 0]
      }
      localStorage.setItem(saveKey, JSON.stringify(s))
      g.hunt.records.settings({})
    }
    return { ids, levels }
  })
}
