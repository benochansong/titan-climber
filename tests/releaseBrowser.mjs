import { chromium, firefox } from 'playwright-core'
import { loadEnv, preview } from 'vite'
import { readFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = '.test/release15'
await mkdir(dir, { recursive: true })
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const donationUrl = loadEnv('production', process.cwd()).VITE_ITCH_DONATE_URL?.trim()
const server = await preview({ base: '/titan-climber/', preview: { host: '127.0.0.1', port: 5315 } })
const url = server.resolvedUrls.local[0]
const failures = []
try {
  for (const channel of process.argv.length > 2 ? process.argv.slice(2) : ['chrome', 'msedge', 'firefox']) {
    let browser
    try {
      browser = channel === 'firefox' ? await firefox.launch() : await chromium.launch({ channel })
      console.log('Testing', channel, browser.version(), url)
      const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      p.setDefaultTimeout(17000)
      const errors = [],
        paths = new Set()
      p.on('pageerror', (e) => {
        console.log(e.message)
        errors.push(e.message)
      })
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push([r.url(), r.status()])
        paths.add(new URL(r.url()).pathname)
      })
      p.on('request', (r) => {
        if (r.url().startsWith('http') && !r.url().startsWith(url)) errors.push('nonlocal ' + r.url())
      })
      await p.goto(url)
      await p.waitForFunction(
        () =>
          document.querySelector('#boot').hidden ||
          document.querySelector('#bootText').textContent.includes('hardware'),
      )
      if (await p.isVisible('#boot')) {
        await p.screenshot({ path: dir + '/' + channel + '-blocked.jpg' })
        throw Error('WebGL unavailable, fallback ' + (await p.innerText('#bootText')))
      }
      await p.evaluate(() => document.fonts.ready)
      assert.equal(await p.innerText('footer span'), 'v' + version)
      assert.equal(await p.evaluate(() => !!window.game || !!document.querySelector('#tools')), false)
      assert.ok((await p.request.get(new URL('THIRD_PARTY.txt', url).href)).ok())
      await p.screenshot({ path: dir + '/' + channel + '-title.jpg' })
      const support = p.locator('#support')
      if (donationUrl) {
        assert.equal(await support.innerText(), '후원하기')
        assert.equal(await support.getAttribute('href'), donationUrl)
        assert.equal(await support.getAttribute('rel'), 'noopener noreferrer')
        assert.equal(await support.getAttribute('target'), '_blank')
        // Exercise native link navigation without contacting a payment provider.
        const context = p.context()
        await context.route(donationUrl, (route) =>
          route.fulfill({ body: 'Support', contentType: 'text/html' }),
        )
        const opened = context.waitForEvent('page', { timeout: 8000 })
        await support.click()
        const tab = await opened
        await tab.waitForURL(donationUrl)
        assert.equal(await tab.evaluate(() => window.opener === null), true)
        await tab.close()
        await context.unroute(donationUrl)
        assert.equal(p.url(), url)
        assert.ok(await p.isVisible('#enter'))
      } else assert.ok(await support.isHidden())
      await p.click('#help')
      await p.selectOption('#lang', 'en')
      await p.selectOption('#quality', 'MEDIUM')
      let fullscreen = false
      if (await p.isVisible('#fullscreen')) {
        await p.click('#fullscreen')
        await p.waitForTimeout(500)
        fullscreen = await p.evaluate(() => !!document.fullscreenElement)
        if (fullscreen) await p.click('#fullscreen')
      }
      await p.click('#close')
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem('titan-climber.hunt') || 'null')?.settings.lang === 'en',
      )
      await p.reload()
      await p.waitForFunction(() => document.documentElement.lang === 'en')
      assert.equal(await p.inputValue('#quality'), 'MEDIUM')
      await p.setViewportSize({ width: 1280, height: 720 })
      if (donationUrl) {
        await p.getByRole('link', { name: 'Support · Open itch.io in a new tab' }).waitFor()
        assert.equal(await support.innerText(), 'Support')
      }
      await p.click('#enter')
      assert.ok(await support.isHidden())
      await p.click('#hunt')
      assert.equal(await p.locator('.cards button').count(), 8)
      for (const a of ['guardian', 'standard', 'brief', 'start']) await p.click('[data-action="' + a + '"]')
      await p.keyboard.press('Space')
      await p.waitForSelector('#phaseLine', { state: 'visible' })
      await p.keyboard.down('w')
      await p.waitForFunction(() => document.querySelector('#state').textContent === 'WALKING')
      await p.keyboard.up('w')
      const locked = await p.evaluate(() => !!document.pointerLockElement)
      await p.mouse.move(500, 295)
      await p.mouse.down({ button: 'right' })
      await p.mouse.move(535, 270, { steps: 5 })
      await p.mouse.up({ button: 'right' })
      await p.mouse.click(535, 270)
      await p.keyboard.press('f')
      await p.waitForTimeout(500)
      await p.screenshot({ path: dir + '/' + channel + '-play.jpg' })
      if (locked) await p.evaluate(() => document.exitPointerLock())
      else await p.keyboard.press('Escape')
      await p.waitForSelector('#home')
      await p.click('#start')
      await p.waitForSelector('#phaseLine')
      await p.keyboard.press('Escape')
      await p.click('#home')
      await p.reload()
      await p.click('#continue')
      await p.waitForSelector('[data-action=brief]')
      assert.ok([...paths].some((s) => s.endsWith('.woff2')))
      assert.ok([...paths].every((s) => s.startsWith('/titan-climber/')))
      console.log(channel, { locked, fullscreen, assets: paths.size, errors })
      assert.deepEqual(errors, [])
      if (channel === 'chrome') {
        const off = await browser.newPage()
        await off.addInitScript(() => {
          HTMLCanvasElement.prototype.getContext = () => null
        })
        await off.goto(url)
        await off.waitForFunction(() => document.querySelector('#bootText').textContent.includes('hardware'))
        await off.screenshot({ path: dir + '/webgl.jpg' })
        const missing = await browser.newPage()
        await missing.route('**/assets/*.js', (r) => r.abort())
        await missing.goto(url)
        await missing.waitForFunction(() =>
          document.querySelector('#bootText').textContent.includes('Unable to load'),
        )
        await missing.unrouteAll()
        await missing.click('#boot a')
        await missing.waitForFunction(() => document.querySelector('#boot').hidden)
        console.log('WebGL and asset fallback OK')
      }
      console.log('PASS', channel)
    } catch (e) {
      console.error(channel, e.stack)
      failures.push(channel)
    } finally {
      await browser?.close()
    }
  }
} finally {
  server.httpServer.close()
}
assert.deepEqual(failures, [])
