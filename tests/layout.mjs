// Run the live HUD at small sizes, in landscape and in portrait. An element
// can look fine at one frame and collide as soon as the market changes.
import { browser, fixtures, audit, ready } from './browser.mjs'
import { mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const views = '320x568 375x667 412x915 568x320 844x390 768x1024 1024x768 1440x900'
const states = 'idle first bud spring summer winter sky free'
const pages =
  'summer,shop,part:1 summer,shop,kits:0 summer,station:1 summer,station:5 summer,season summer,jobs summer,routes summer,routes,market summer,pause,settings lights,jobs boarding seed2'
const args = process.argv.slice(2)
const all = await fixtures(process.env.MODE || 'local', Number(process.env.SEED || 0))
const dims = (process.env.DIMS || views).split(' ')
const b = await browser()
const path = '.work/screens'
const issues = []
let tested = 0,
  scans = 0
mkdirSync(path, { recursive: true })
function measure() {
  const book = !!document.querySelector('dialog[open]')
  const targets = book
    ? ['.spine > button', '.spine > h2', '.spine > small', '.spine .balance']
    : ['#hud button', '#guide', '#actions button', '#stops .stop-label', '#camera button', '#switch .call']
  const items = Array.from(document.querySelectorAll(targets.join(','))).filter(
    (el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden',
  )
  const boxes = items.map((el) => [el.id || el.innerText || el.dataset.act, el.getBoundingClientRect()])
  const issues = []
  for (const [i, [name, b]] of boxes.entries()) {
    if (b.left < -0.5 || b.right > innerWidth + 0.5 || b.top < -0.5 || b.bottom > innerHeight + 0.5)
      issues.push(name + ' outside viewport')
    for (const [other, d] of boxes.slice(i + 1)) {
      const dx = Math.min(b.right, d.right) - Math.max(b.left, d.left)
      const dy = Math.min(b.bottom, d.bottom) - Math.max(b.top, d.top)
      if (dx > 2 && dy > 2) issues.push([name, other, Math.round(dx) + '×' + Math.round(dy)])
    }
  }
  const leaf = document.querySelector('dialog[open] .leaves')
  if (leaf && leaf.scrollWidth > leaf.clientWidth + 1) issues.push('Page wider than its ticket')
  if (!book) {
    for (const el of document.querySelectorAll('#stops .stop:not(:disabled)')) {
      if (!el.getClientRects().length) continue
      const r = el.getBoundingClientRect()
      if (
        el.querySelector('.fork-knob') &&
        document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5)?.closest('[data-act]') !== el
      )
        issues.push('Switch intercepts ' + el.innerText)
      const points = [
        [0.5, 0.5],
        [0.5, 0.8],
        [0.3, 0.6],
        [0.7, 0.6],
        [0.5, 0.3],
      ]
      if (
        !points.some(
          ([x, y]) =>
            document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)?.closest('.stop') === el,
        )
      )
        issues.push('Cannot tap ' + el.innerText)
    }
  }
  return issues
}
try {
  for (const size of dims) {
    const [width, height] = size.split('x').map(Number)
    const steps =
      process.env.STEPS || states + (['320x568', '844x390', '1440x900'].includes(size) ? ' ' + pages : '')
    for (const scenario of steps.split(' ')) {
      const [stage, ...actions] = scenario.split(',')
      assert(all[stage], stage)
      const p = await b.open({ width, height, save: all[stage], touch: width < 1000 })
      for (const action of actions) {
        const root = (await p.locator('dialog').evaluate((d) => d.open)) ? 'dialog' : 'main'
        await p
          .locator(root)
          .locator('[data-act="' + action + '"]')
          .first()
          .click()
        await ready(p)
      }
      const found = await p.evaluate(measure)
      if (actions[0]?.startsWith('station:') && !(await p.locator('dialog.desk-station').isVisible()))
        found.push('Centre tap missed the station')
      if (args.includes('--axe') || (!args.includes('--fast') && ['320x568', '1440x900'].includes(size))) {
        found.push(...(await audit(p)))
        scans++
      }
      if (found.length || args.includes('--record'))
        await p.screenshot({ path: path + '/' + size + '-' + scenario + '.png' })
      if (found.length) {
        console.error(size, scenario, JSON.stringify(found))
        issues.push({ size, scenario, found })
      }
      tested++
      await p.close()
    }
  }
  assert.deepEqual(b.errors, [])
  console.log(tested, 'views,', scans, 'accessibility scans,', issues.length, 'issues')
  assert.equal(issues.length, 0)
} finally {
  await b.close()
}
