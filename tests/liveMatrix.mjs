// Isolated rematch profiles. Combat runs at 120 Hz with AI, resource costs and normal damage.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { installProfiles } from './profile.mjs'
import { pilot } from './missionPilot.mjs'
import { variantPilot } from './variantPilot.mjs'
import { creaturePilot } from './creaturePilot.mjs'
import { finalPilot } from './finalPilot.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const dir = '.test/runs'
const filter = new RegExp(process.argv[2] ?? '.')
const maxAttempts = Number(process.argv[3] ?? 3)
assert.ok(Number.isSafeInteger(maxAttempts) && maxAttempts > 0)
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5361, watch: null, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const errors = [],
  results = []
let jobs
async function worker() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.game?.renderer.info.render.calls)
  await page.click('#enter')
  const { ids, levels } = await installProfiles(page)
  if (!jobs)
    jobs = ids
      .flatMap((id, n) =>
        levels.flatMap((level) =>
          [0, 1, 2].map((tier) => ({ id, n, level, tier, key: [id, level, tier].join('-') })),
        ),
      )
      .filter((row) => filter.test(row.key))
  await page.evaluate(
    'window.drivers=[' +
      [pilot, variantPilot, creaturePilot, finalPilot].map((f) => f.toString()).join(',') +
      '];void 0',
  )
  while (jobs.length) {
    const job = jobs.shift()
    const attempts = []
    let row
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      row = await page.evaluate(
        ({ id, n, level, tier, attempt }) => {
          const g = game,
            h = g.hunt,
            i = g.input,
            p = g.player,
            ai = g.ai
          g.change('title')
          profile(tier)
          document.querySelector('#hunt').click()
          for (const a of ['level-' + level, id, tier ? 'open' : 'standard', 'gear-0', 'brief', 'start'])
            document.querySelector('[data-action="' + a + '"]').click()
          const phases = [],
            attacks = [],
            previous = ai.onEvent
          const off = h.subscribe((e) => {
            if (e.type === 'ON_BOSS_PHASE_ENTER') phases.push(e.phase)
          })
          ai.onEvent = (...args) => {
            if (args[0] === 'ON_ATTACK_START') attacks.push(args[2].a.id)
            previous?.(...args)
          }
          i.jump = true
          for (let k = 0; k < 300 && !h.fighting; k++) g.advance(1 / 120)
          if (
            !h.fighting ||
            h.boss.id !== id ||
            ai.level !== level ||
            !ai.automatic ||
            h.records.snapshot.level !== [1, 20, 50][tier]
          )
            throw Error('invalid start ' + [id, level, tier])
          const careful =
            n >= 3 && n <= 5
              ? tier === 2 ||
                level === 'NIGHTMARE' ||
                level === 'VETERAN' ||
                (n !== 3 && tier === 1) ||
                n === 5
              : level === 'NIGHTMARE' && tier === 0
          // Let the first plasma volley pass before crossing the open ground with basic gear.
          if (id === 'iron' && tier === 0 && level === 'NIGHTMARE') g.advance(3.76 + attempt * 0.08)
          else if (attempt) g.advance([0, 0.22, 0.65, 1.1, 1.8, 2.2][attempt] ?? attempt * 0.4)
          const bot = drivers[n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : 3](
            g,
            n < 3 ? '' : n < 6 ? ['A-64', 'B-78', 'B-35'][n - 3] : g.beast.entry().id,
            careful,
          )
          let problem
          try {
            if ((n === 1 || n === 2) && ['VETERAN', 'NIGHTMARE'].includes(level)) bot.highRoute()
            else
              for (const step of n === 0 && (tier > 0 || level !== 'NORMAL')
                ? ['approach', 'precision']
                : [n < 3 ? 'approach' : 'start', 'breach', ...(n === 0 ? ['ascend'] : []), 'finish']) {
                if (step === 'precision') bot.precision(tier > 0)
                else bot[step]()
                if (!h.fighting) break
              }
          } catch (e) {
            problem = String(e)
          }
          ai.onEvent = previous
          off()
          const data = {
            phases,
            attacks,
            state: h.state,
            phase: h.phase,
            hp: p.health.value,
            grip: p.grip.value,
            time: h.time,
            broken: h.stats?.broken,
            problem,
            trace: bot.trace,
          }
          if (!p.position.toArray().every(Number.isFinite) || h.tainted || !ai.automatic)
            throw Error('invalid run')
          if (h.state === 'FINAL_STRIKE') {
            g.advance(3)
            if (id === 'god') {
              for (let j = 23; j <= 25; j++) {
                i.fire = true
                for (let k = 0; k < 480; k++) {
                  if (p.hook.connected) {
                    i.wheel = -9
                    i.grab = p.position.distanceTo(p.hook.anchor.world) < 3.7
                  }
                  g.advance(1 / 120)
                  if (p.climb.current?.id === 'Haven' + j) break
                }
                g.advance(0.1)
              }
            } else {
              i.jump = true
              i.x = 1
              i.boost = true
              g.advance(3)
              i.x = 0
            }
            g.advance(h.boss.collapse + h.boss.victory + 1)
            data.escaped = h.escaped
            data.reward = h.receipt?.reward
            if (
              h.state !== 'RESULT_SCREEN' ||
              !h.receipt ||
              h.records.data.paid.length !== 1 ||
              !h.records.data.paid.includes(h.id) ||
              !data.reward?.every(Number.isFinite) ||
              !(data.reward[0] > 0) ||
              phases.length !== h.boss.phases.length ||
              phases.some((phase, index) => phase !== index + 1)
            )
              throw Error('no receipt or phase skipped: ' + id + ' ' + phases)
          } else if (h.receipt || h.records.data.paid.length) throw Error('premature receipt')
          return data
        },
        { ...job, attempt },
      )
      attempts.push({ time: row.time, state: row.state, phase: row.phase, problem: row.problem })
      if (row.reward) break
    }
    const record = { ...job, ...row, attempts }
    results.push(record)
    console.log(
      job.key,
      row.state,
      row.phase,
      Math.round(row.time),
      Math.round(row.hp),
      row.escaped,
      row.problem ?? '',
    )
    await writeFile(dir + '/' + job.key + '.json', JSON.stringify(record, null, 2))
  }
}
try {
  await Promise.all(Array.from({ length: 2 }, worker))
  assert.deepEqual(errors, [])
  assert.ok(results.length)
  if (!process.argv[2]) assert.equal(new Set(results.map((r) => r.key)).size, 96)
  const incomplete = results.filter((x) => !x.reward || x.problem)
  console.log(
    'Wins',
    results.length - incomplete.length,
    'of',
    results.length,
    'distinct attacks',
    new Set(results.flatMap((x) => x.attacks)).size,
  )
  if (incomplete.length) console.log('Unfinished', incomplete.map((x) => x.key).join(' '))
  if (incomplete.length) process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
