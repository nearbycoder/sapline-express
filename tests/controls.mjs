// Each run drives a fresh canvas from the very first switch through the
// credits, the open railway and a restart. No save fixture or state edits.
import { strict as assert } from 'node:assert'
import { browser } from './browser.mjs'
import { filmClock, controller } from './frame-clock.mjs'
import { F } from '../site/play/bindings.js'
import { key } from '../site/play/store.js'
import { mkdirSync } from 'node:fs'

const b = await browser()
const modes = {
  mouse: [1440, 900],
  keyboard: [1024, 720],
  pad: [1280, 800],
  phone: [375, 667],
  tablet: [768, 1024],
  compact: [320, 568],
  landscape: [844, 390],
}
const arguments_ = process.argv.slice(2)
const targets = arguments_.length ? arguments_ : ['mouse', 'keyboard', 'phone', 'tablet', 'pad']
const say = (...v) => process.env.LOG && console.log(...v)
mkdirSync('.work/errors', { recursive: true })
try {
  for (const mode of targets) {
    const touch = ['phone', 'compact', 'tablet', 'landscape'].includes(mode),
      pad = mode === 'pad',
      keyboard = mode === 'keyboard'
    const [width, height] = modes[mode]
    const p = await b.open({ width, height, touch, init: filmClock })
    const run = (ms, n = 250) => p.evaluate(([ms, n]) => window.film.run(ms, n), [ms, n])
    const press = (k) => p.evaluate((k) => window.controller.press(k), k)
    const control = (act) =>
      p
        .locator('dialog[open]')
        .locator('[data-act="' + act + '"]')
        .first()
    const read = () =>
      p.evaluate(() => ({
        title: document.querySelector('#objective').textContent,
        tag: document.querySelector('#eyebrow').textContent,
        buds: document.querySelectorAll('#stops .bud').length,
        grown: document.querySelectorAll('#stops .stop').length - 1,
        desk: document.querySelector('dialog[open]')?.className || '',
        ring: document.querySelector('#season-name').textContent,
      }))
    const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key))?.railway, key)
    let visits = 0
    const click = async (action) => {
      visits++
      say(mode, action)
      const selector =
        action.startsWith('.') || action.startsWith('#') ? action : '[data-act="' + action + '"]'
      const root = (await p.locator('dialog').evaluate((d) => d.open)) ? 'dialog' : 'main'
      const el = p.locator(root).locator(selector).first()
      assert(await el.isVisible(), mode + ' cannot reach ' + selector + ' in ' + JSON.stringify(await read()))
      assert(await el.isEnabled(), 'Disabled ' + selector)
      if (keyboard || pad) {
        let steps = 0
        while (!(await el.evaluate((element) => element === document.activeElement))) {
          if (++steps > 80) throw Error('No focus path to ' + selector)
          if (keyboard) await p.keyboard.press('Tab')
          else await press(5)
        }
        if (keyboard) await p.keyboard.press('Enter')
        else await press(0)
      } else {
        const pt = await el.evaluate((el) => {
          if (el.closest('dialog')) el.scrollIntoView({ block: 'nearest', behavior: 'instant' })
          const rect = el.getBoundingClientRect()
          const nested = el.dataset.stop != null ? el.querySelector('.stop-label') : null
          for (const r of [rect, nested?.getBoundingClientRect()].filter(Boolean)) {
            for (const [dx, dy] of [
              [0.5, 0.5],
              [0.55, 0.67],
              [0.5, 0.8],
              [0.29, 0.6],
              [0.7, 0.4],
            ]) {
              const x = r.x + r.width * dx,
                y = r.y + r.height * dy
              const actual = document.elementFromPoint(x, y)
              if (actual?.closest('[data-act]') === el) return { x, y }
            }
          }
          throw Error('Covered ' + el.outerHTML.slice(0, 260))
        })
        if (touch) await p.touchscreen.tap(pt.x, pt.y)
        else await p.mouse.click(pt.x, pt.y)
      }
      await run(18)
      if (b.errors.length) throw Error(b.errors.join('\n'))
    }
    const back = async () => {
      if (pad) await press(1)
      else if (keyboard) await p.keyboard.press('Escape')
      else await click('close')
    }
    const route = async () => {
      await click('.stop.bud')
      await click('suggest')
      await run(550)
    }
    const part = async (id) => {
      await click('shop')
      await click('branch:' + Math.floor(id / 11))
      await click('part:' + id)
      await click('fit:' + id)
      await click('close')
      assert.equal((await saved())[F.Part + id], 1, 'Missed purchase ' + id)
    }
    try {
      await p.evaluate(() => window.film.hold())
      if (pad) {
        await p.evaluate(controller)
        await p.evaluate(() => window.controller.connect(true))
        await press(13)
        assert(await p.locator('#gamepad').isVisible())
        assert.equal(await p.evaluate(() => document.activeElement.id), 'switch')
        await p.evaluate(() => window.controller.connect(false))
        assert(!(await p.locator('#gamepad').isVisible()))
        await p.evaluate(() => window.controller.connect(true))
      }
      await click('mute')
      await click('pause')
      await click('settings')
      await click('relax')
      if (touch) await click('option:reduced')
      await click('close')
      await click('start')
      await run(3900)
      assert.equal((await read()).buds, 1)
      await route()
      await click('undo')
      assert.equal((await read()).buds, 1)
      await route()
      await run(19000)
      await click('guide')
      await click('fit:0')
      await click('equip:0')
      assert.equal((await saved())[F.Part], 1)
      await click('speed')
      await click('speed')
      if (pad) await press(2)
      else await click('bell')
      for (let season = 0; season < 4; season++) {
        const stops = 3 * (season + 1)
        let job = false
        for (let visit = 0; visit < 100; visit++) {
          const state = await read()
          assert(!state.desk, 'Unexpected modal ' + state.desk)
          if (state.buds) {
            await route()
            continue
          }
          if (state.grown === stops && !job) {
            await click('jobs')
            await click('job:' + [1, 4, 9, 10][season])
            job = true
          }
          if (state.title === 'Seal the growth ring') break
          await run(8500)
          if (visit === 99) throw Error('Stationary at ' + JSON.stringify(await read()))
        }
        if (season === 0) {
          await part(66)
          await part(67)
        }
        if (season === 1) {
          await part(2)
          await part(4)
          await click('shop')
          await click('equip:4')
          await click('assign-to:1')
        }
        if (season === 2) {
          await part(11)
          await part(12)
          await click('station:6')
          await click('pick:6:1')
          await click('suggest')
          await click('station:6')
          await click('station-tab:1')
          await click('set:1:1')
          await back()
        }
        await click('guide')
        if (season < 3) await click('choose:0')
        await click('seal')
        await click('close')
        await run(600)
        say('Sealed', season, await read())
      }
      for (let i = 0; i < 45 && (await read()).title !== 'Punch the last ticket'; i++) await run(4000)
      await click('guide')
      await click('choose-final:' + (touch ? 2 : pad ? 3 : 1))
      for (let i = 0; i < 4; i++) {
        if (touch) await click('.stop.target')
        else await click('guide')
        await run(1500)
      }
      for (let i = 0; i < 3; i++) {
        await click(touch ? 'plant' : 'guide')
        await run(2100)
      }
      await click('credits')
      assert(await control('continue').isVisible())
      await click('continue')
      assert.equal((await saved())[F.Phase], F.Free)
      await click('jobs')
      await click('job-page:5')
      assert(await control('job:18').isVisible())
      await click('close')
      await click('season')
      await click('restart')
      await click('roll')
      await click('new')
      assert(await p.locator('#switch').isVisible())
      await click('pause')
      await click('saves')
      await click('backup')
      await click('restore')
      assert.equal((await saved())[F.Phase], F.Free)
      await click('close')
      const letter = pad ? 1 : touch ? 2 : 3
      await click('season')
      await click('letters')
      await click('letter:' + letter)
      await click('invite:' + letter)
      if (pad) {
        for (
          let i = 0;
          i < 8 && !(await p.locator('#seed-input').evaluate((e) => e === document.activeElement));
          i++
        )
          await press(5)
        const start = Number(await p.locator('#seed-input').inputValue())
        await press(15)
        assert.equal(Number(await p.locator('#seed-input').inputValue()), start + 1)
      }
      await click('new')
      assert.equal((await saved())[F.Letter], letter)
      await click('start')
      await run(3900)
      await route()
      await click('season')
      await click('letter:' + letter)
      await click('put-away')
      await click('standard')
      assert.equal((await saved())[F.Letter], 0)
      assert.equal((await saved())[F.Phase], F.Running)
      if (pad) {
        await p.evaluate(() => window.controller.connect(false))
        assert(!(await p.locator('#gamepad').isVisible()))
      }
      assert.deepEqual(b.errors, [])
      console.log(
        mode,
        width + '×' + height,
        'passed',
        visits,
        'actions · opening to credits, replay and backup',
      )
    } catch (e) {
      console.log('Failed', mode, await read(), b.errors)
      await p.screenshot({ path: '.work/errors/' + mode + '.png', timeout: 3000 }).catch(() => {})
      throw e
    } finally {
      await p.close()
    }
  }
} finally {
  await b.close()
}
