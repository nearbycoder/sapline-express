// A public-build test harness. Fixtures are ordinary autosaves earned by
// playing the same WebAssembly binary shipped to the browser.
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as playwright from 'playwright'
import { serve } from '../scripts/serve.mjs'
import { key, pack } from '../site/play/store.js'
import { F, A, Q } from '../site/play/bindings.js'
import { play, create } from './timetable.mjs'

const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
export async function browser(engine = process.env.ENGINE || 'chromium') {
  const options = { headless: true }
  if (engine === 'chromium') {
    const override = process.env.CHROME || '/usr/bin/google-chrome-stable'
    if (existsSync(override)) options.executablePath = override
  }
  const instance = await playwright[engine].launch(options)
  const server = serve(0)
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/sapline-express/'
  const errors = []
  const open = async ({
    width = 1366,
    height = 800,
    touch = false,
    save,
    opts,
    init,
    age = 0,
    home = false,
    multi = false,
    scale = 1,
    url,
    seed,
    time,
  } = {}) => {
    const view = {
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: touch,
      isMobile: engine !== 'firefox' && touch,
      locale: 'en-US',
      colorScheme: 'light',
    }
    const page = multi ? await (await instance.newContext(view)).newPage() : await instance.newPage(view)
    page.setDefaultTimeout(6000)
    page.on('pageerror', (e) => errors.push(e.stack || e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    if (time) await page.clock.install({ time })
    if (save || opts)
      await page.addInitScript(
        ({ key, save, opts }) => {
          if (!localStorage.getItem(key) && save) localStorage.setItem(key, save)
          if (!localStorage.getItem(key + '.options') && opts)
            localStorage.setItem(key + '.options', JSON.stringify(opts))
        },
        { key, save: save && pack(save, false, Date.now() - age * 1000), opts },
      )
    if (init) await page.addInitScript(init)
    await page.goto((url || base) + (home ? '' : 'play/') + (seed == null ? '' : '?seed=' + seed), {
      waitUntil: 'domcontentloaded',
    })
    await page
      .locator(home ? 'h1' : '#game:not([hidden])')
      .first()
      .waitFor({ state: 'visible' })
    await ready(page)
    return page
  }
  const close = async () => {
    await instance.close()
    server.closeAllConnections()
    server.close()
  }
  return { instance, base, open, errors, close }
}
export async function ready(page) {
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
}
export async function audit(page, all = true) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axe })
  return page.evaluate(async (all) => {
    const result = await axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', ...(all ? ['best-practice'] : [])],
      },
      resultTypes: ['violations'],
    })
    return result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target.join(' ')),
      detail: v.nodes[0].failureSummary,
    }))
  }, all)
}
export async function fixtures(policy = 'local', seed = 0) {
  const states = { idle: (await create(seed)).snapshot() }
  const { r } = await play(policy, seed, {
    onTick(r, t) {
      const s = r.s
      const capture = (name) => (states[name] ??= r.snapshot())
      if (t === 1.2) capture('first')
      if (s[F.Grown] === 2 && r.q(Q.Connected) === 1) capture('bud')
      if (t >= 19) capture('boiler')
      if (!r.q(Q.Seal)) capture('seal' + s[F.Season])
      if (
        [3, 6, 9, 12].includes(s[F.Grown]) &&
        r.q(Q.Connected) === s[F.Grown] &&
        s[F.Phase] === F.Running &&
        s[F.Grown] === (1 + s[F.Season]) * 3
      )
        capture(['spring', 'summer', 'autumn', 'winter'][s[F.Season]])
      if (s[F.Phase] === F.Lanterns) capture('lights')
      if (s[F.Phase] === F.Boarding) capture('boarding')
      if (s[F.Phase] === F.Outbound) {
        capture('departure')
        if (s[F.Stop] === 3) capture('sky')
      }
      if (s[F.Phase] === F.Planting) capture('seed' + s[F.Germ])
    },
  })
  states.free = r.snapshot()
  const refs = {}
  for (const [name, data] of Object.entries(states)) {
    const rail = await create()
    rail.load(data)
    refs[name] = rail
  }
  return refs
}
