// Serve a production build inside a different origin. No backend or live storefront needed.
import { createServer } from 'node:http'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const dir = '.test/itch'
await mkdir(dir, { recursive: true })
const game = await preview({ base: '/games/titan/', preview: { host: '127.0.0.1', port: 5378 } })
const url = game.resolvedUrls.local[0]
const host = createServer((_req, res) => {
  res.setHeader('Content-Type', 'text/html')
  res.end(
    `<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:none}</style><iframe src="${url}" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-downloads" allow="autoplay; fullscreen" allowfullscreen></iframe>`,
  )
})
await new Promise((resolve) => host.listen(0, '127.0.0.1', resolve))
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.goto('http://127.0.0.1:' + host.address().port)
  const gameFrame = () => p.frames().find((f) => f.url().startsWith(url))
  let frame = gameFrame()
  await frame.waitForSelector('#enter')
  await frame.click('#help')
  await frame.selectOption('#lang', 'en')
  await frame.selectOption('#quality', 'MEDIUM')
  await frame.click('#close')
  await frame.waitForFunction(() => document.documentElement.lang === 'en')
  await p.reload()
  frame = gameFrame()
  await frame.waitForFunction(() => document.documentElement.lang === 'en')
  assert.equal(await frame.inputValue('#quality'), 'MEDIUM')
  await frame.click('#enter')
  await frame.click('#hunt')
  for (const key of ['guardian', 'standard', 'brief', 'start'])
    await frame.click('[data-action="' + key + '"]')
  await p.keyboard.press('Space')
  await frame.waitForSelector('#phaseLine', { state: 'visible' })
  await p.keyboard.down('w')
  await frame.waitForFunction(() => document.querySelector('#state').textContent === 'WALKING')
  await p.keyboard.up('w')
  assert.ok(await frame.evaluate(() => !!document.pointerLockElement))
  await p.keyboard.press('f')
  await p.waitForTimeout(700)
  await p.screenshot({ path: dir + '/play.jpg', quality: 94 })
  await frame.evaluate(() => document.exitPointerLock())
  await frame.waitForSelector('#home')
  await frame.click('#start')
  await frame.waitForSelector('#phaseLine')
  await p.keyboard.press('Escape')
  await frame.click('#home')
  await p.reload()
  await gameFrame().click('#continue')
  await gameFrame().waitForSelector('[data-action=brief]')
  assert.deepEqual(errors, [])
  console.log('Embedded launch, settings, controls, pointer lock, pause, resume and continue OK')
  // Capture the running title scene without its menu controls for a 630:500 storefront card.
  const title = await browser.newPage({ viewport: { width: 1260, height: 1000 } })
  await title.goto(url)
  await title.waitForSelector('#enter')
  await title.addStyleTag({
    content: `
 #menu section > :not(.crest,h1,#subtitle),#menu footer,#menu aside{display:none!important}
 #menu section{left:3%!important;top:50%!important;width:45vw!important}
 #menu h1{font-size:13vw!important;line-height:1.04!important}
 #menu #subtitle{font-size:3vw!important;white-space:nowrap;margin-top:7%}
 `,
  })
  await title.evaluate(() => document.fonts.ready)
  await title.waitForTimeout(1200)
  await title.screenshot({ path: dir + '/cover.jpg', quality: 96 })
} finally {
  await browser.close()
  host.close()
  await game.close()
}
