// Real timers for gesture audio, storage events, browser file pickers and
// checksums. Run separately from the accelerated campaign test.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { browser, fixtures } from './browser.mjs'
import { unpack, key } from '../site/play/store.js'
import { story } from '../site/play/content.js'
import { F } from '../site/play/bindings.js'

function listen() {
  const Original = window.AudioContext || window.webkitAudioContext
  window.monitor = { channels: [], sources: [], voices: [] }
  window.AudioContext = class extends Original {
    constructor(...args) {
      super(...args)
      window.monitor.ctx = this
    }
    createGain() {
      const gain = super.createGain()
      if (window.monitor.channels.length < 3) window.monitor.channels.push(gain)
      return gain
    }
    createMediaElementSource(el) {
      window.monitor.music = el
      return super.createMediaElementSource(el)
    }
    createBufferSource() {
      const source = super.createBufferSource()
      const start = source.start.bind(source)
      source.start = (...args) => {
        window.monitor.sources.push(source.buffer.duration)
        return start(...args)
      }
      return source
    }
  }
}
const b = await browser()
const states = await fixtures()
const ui = (p, act) => p.locator('dialog[open] [data-act="' + act + '"]').first()
const act = async (p, cmd) => ui(p, cmd).click()
const value = (p, k) => p.evaluate(([key, k]) => JSON.parse(localStorage.getItem(key))?.railway[k], [key, k])
const probe = (p) =>
  p.evaluate(() => ({
    state: window.monitor.ctx?.state,
    levels: window.monitor.channels.map((c) => +c.gain.value.toFixed(3)),
    started: window.monitor.sources.length,
    seconds: window.monitor.music?.currentTime,
  }))
try {
  const page = await b.open({ init: listen })
  assert.equal((await probe(page)).state, undefined)
  await page.locator('#switch').click()
  await page.waitForFunction(
    () => window.monitor?.music.currentTime > 0.15 && window.monitor.sources.length >= 2,
  )
  await page.waitForFunction(() => document.querySelector('#voice')?.textContent?.includes('little switch'))
  const start = await probe(page)
  assert.equal(start.state, 'running')
  assert(start.levels[0] > 0 && start.levels[0] < 0.15)
  assert(start.levels[2] > 0.65)
  await page.locator('#pause').click()
  await act(page, 'settings')
  await act(page, 'option:captions')
  assert(!(await page.locator('#desk-voice').isVisible()))
  const range = page.locator('[data-volume="music"]')
  await range.focus()
  await page.keyboard.press('Home')
  await page.waitForFunction(() => window.monitor.music.paused)
  await page.waitForFunction(() => window.monitor.channels[0].gain.value < 0.01)
  await page.keyboard.press('End')
  await act(page, 'option:captions')
  await act(page, 'speak:oren-1')
  await page.locator('#desk-voice').filter({ hasText: story['oren-1'] }).waitFor()
  await act(page, 'option:mute')
  await page.waitForFunction(() => window.monitor.channels.every((g) => g.gain.value < 0.01))
  assert((await probe(page)).started >= 3)
  await act(page, 'option:mute')
  await act(page, 'close')
  const data = await page.evaluate(
    async (keys) => {
      const output = []
      for (const name of keys) {
        const response = await fetch('../sound/' + name + '.mp3')
        const audio = await window.monitor.ctx.decodeAudioData(await response.arrayBuffer())
        const samples = audio.getChannelData(0)
        let peak = 0
        for (let n = 0; n < samples.length; n += 3) peak = Math.max(peak, Math.abs(samples[n]))
        output.push({ name, seconds: +audio.duration.toFixed(2), peak: +peak.toFixed(3) })
      }
      return output
    },
    [...Object.keys(story), 'lever', 'tracks', 'ding', 'whistle', 'steam', 'whistlewood', 'rings', 'brass'],
  )
  for (const clip of data) {
    assert(clip.seconds > 0.25 && clip.peak > 0.02 && clip.peak < 1, JSON.stringify(clip))
  }
  console.log(
    'Gesture audio, speech ducking, mute, captions. Decoded',
    data.length,
    'non-silent tracks in browser.',
  )
  await page.close()

  // Some private browsing contexts throw as soon as localStorage is read.
  // The game must remain playable, with an export that survives the tab.
  const temporary = await b.open({
    width: 320,
    height: 568,
    touch: true,
    init: () => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage denied', 'SecurityError')
        },
      })
    },
  })
  assert.match(await temporary.locator('#notice').innerText(), /Save & resume → Export JSON/)
  await temporary.locator('#switch').tap()
  await temporary.locator('#pause').tap()
  await act(temporary, 'saves')
  assert.match(await temporary.locator('.leaves').innerText(), /Local storage is unavailable/)
  const temporaryDownload = temporary.waitForEvent('download')
  await act(temporary, 'export')
  const exported = unpack(states.idle, await readFile(await (await temporaryDownload).path(), 'utf8'))
  assert.equal(exported.railway[F.Phase], F.Running)
  await temporary.close()
  console.log('Blocked local storage still permits play and a valid file export.')

  const save = await b.open({ width: 390, height: 844, touch: true, multi: true, save: states.summer })
  await save.locator('#pause').tap()
  await act(save, 'saves')
  const download = save.waitForEvent('download')
  await act(save, 'export')
  const file = await download
  assert.match(file.suggestedFilename(), /^sapline-\d{4}-\d\d-\d\d\.json$/)
  const raw = await readFile(await file.path(), 'utf8')
  const values = unpack(states.idle, raw)
  assert.equal(values.railway[F.Season], 1)
  async function upload(text) {
    const request = save.waitForEvent('filechooser')
    await act(save, 'import')
    await (
      await request
    ).setFiles({ name: 'ticket.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  }
  await upload(raw.substring(0, 120))
  await save.locator('#desk-note').filter({ hasText: 'JSON' }).waitFor()
  await act(save, 'back')
  await act(save, 'restart')
  await act(save, 'new')
  assert.equal(await value(save, F.Phase), F.Idle)
  await save.locator('#pause').click()
  await act(save, 'saves')
  await upload(raw)
  await act(save, 'restore')
  assert.equal(await value(save, F.Loads), values.railway[F.Loads])
  assert(await ui(save, 'saves').isVisible())
  await save.reload()
  await ui(save, 'saves').waitFor()
  await act(save, 'close')
  const other = await save.context().newPage()
  await other.goto(b.base + 'play/')
  await other.locator('#pause').click()
  await act(other, 'settings')
  await save.locator('.desk-conflict').waitFor()
  assert(await ui(save, 'export').isVisible())
  await other.close()
  await save.context().close()
  console.log(
    'Download, damaged import, restart, validated import, pause reload and cross-tab protection passed.',
  )

  const away = await b.open({ save: states.free, age: 18000 })
  await away.locator('.desk-recap').waitFor()
  const body = await away.locator('.leaves').innerText()
  assert(body.includes('4h 0m') && body.includes('50%') && body.includes('offline cap'))
  assert((await value(away, F.Loads)) > states.free.s[F.Loads])
  await act(away, 'close')
  await away.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const when = await value(away, F.Clock)
  await away.waitForTimeout(370)
  assert.equal(await value(away, F.Clock), when)
  await away.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await away.locator('#pause').click()
  await away.close()
  const service = await b.open({ save: states.spring, age: 9000 })
  assert(!(await service.locator('#desk').isVisible()))
  assert(states.spring.s[F.Service] > 0)
  await service.locator('#pause').click()
  assert(Math.abs((await value(service, F.WorkTime)) - states.spring.s[F.WorkTime]) < 80)
  await service.close()
  console.log('Capped offline recap, visibility, service clock passed.')
  assert.deepEqual(b.errors, [])
} finally {
  await b.close()
}
