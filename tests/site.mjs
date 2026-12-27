// Public site behaviour at the real project subpath. No helpers are
// installed on the site itself. Fresh contexts keep saves isolated.
import { strict as assert } from 'node:assert'
import { browser, audit, ready } from './browser.mjs'
import { controller, filmClock } from './frame-clock.mjs'
import { key } from '../site/play/store.js'
import { F } from '../site/play/bindings.js'

const b = await browser()
const checks = async (p) => assert.deepEqual(await audit(p), [])
const layouts = [
  [320, 568],
  [375, 667],
  [568, 320],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
]
async function landing(width, height) {
  const p = await b.open({ width, height, home: true, touch: width < 900 })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.waitForFunction(() => document.querySelector('#branches')?.options.length === 8)
  await p.evaluate(() =>
    Promise.all(
      [...document.images]
        .filter((m) => m.src)
        .map((m) => {
          m.loading = 'eager'
          return m.decode()
        }),
    ),
  )
  await ready(p)
  const out = await p.evaluate(() => {
    const issue = []
    for (const e of document.querySelectorAll(
      'body,a,button,.wrap,.schedule-heading small,button b,#guide>*,section,select',
    )) {
      if (!e.getClientRects().length) continue
      if (
        (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2) ||
        e.getBoundingClientRect().right > innerWidth + 0.5
      )
        issue.push(e.id || e.className || e.innerText.slice(0, 30))
    }
    for (const e of document.querySelectorAll('.starting .ticket')) {
      const box = e.getBoundingClientRect()
      if (box.bottom > innerHeight || box.top < 0 || box.height < 44) issue.push('Opening action cut off')
    }
    if (document.getAnimations().some((a) => a.playState === 'running')) issue.push('Reduced motion')
    return issue
  })
  assert.deepEqual(out, [], width + 'x' + height + ' ' + out.join(', '))
  if ([320, 768, 1440].includes(width)) await checks(p)
  await p.close()
}

async function albumAndGuide() {
  const p = await b.open({ home: true })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  const current = p.locator('#still')
  const seen = new Set()
  for (let i = 0; i < 8; i++) {
    await current.evaluate((e) => e.decode())
    assert.equal(await current.evaluate((e) => e.naturalWidth), 1920)
    seen.add(await current.getAttribute('src'))
    await p.locator('#album .next').click()
  }
  assert.equal(seen.size, 8)
  await p.locator('#enlarge').click()
  await p.locator('#large').evaluate((e) => e.decode())
  await checks(p)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.locator('#large').getAttribute('src'), 'press/workshop.webp')
  await p.keyboard.press('Escape')
  assert(!(await p.locator('#lightbox').isVisible()))
  await p.locator('[data-voice="oren-1"]').click()
  await p.waitForFunction(
    () => document.querySelector('[data-voice="oren-1"]').getAttribute('aria-pressed') === 'true',
  )
  const catalog = await p.evaluate(async () => {
    const expected = (await (await fetch('upgrades.json')).json()).upgrades
    const names = []
    for (const opt of document.querySelector('#branches').options) {
      const select = opt.parentElement
      select.value = opt.value
      select.dispatchEvent(new Event('change'))
      for (let i = 0; i < 11; i++) {
        const name = document.querySelector('#part').textContent
        const effect = document.querySelector('#details').textContent
        const entry = expected.find((x) => x.name === name)
        if (!entry || entry.description !== effect || entry.branch !== select.value)
          throw Error('Part card mismatch ' + name)
        names.push(name)
        document.querySelector('#part-next').click()
      }
    }
    return names
  })
  assert.equal(new Set(catalog).size, 88)
  await p.close()
}
async function secret() {
  const p = await b.open({ home: true, width: 375, height: 667, touch: true })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  for (const i of [3, 3, 4, 5, 2, 1, 6]) {
    assert(await p.locator('#sixth').isHidden())
    await p
      .locator('#departures button')
      .nth(i - 1)
      .tap()
  }
  assert(await p.locator('#sixth').isVisible())
  assert.equal(await p.locator('.punches .done').count(), 6)
  await checks(p)
  await p.locator('#sixth a').tap()
  await p.locator('#switch').waitFor()
  const state = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)).railway, key)
  assert.equal((await state())[F.Seed], 606)
  assert.equal(new URL(p.url()).search, '')
  await p.locator('#switch').tap()
  await p.goto(b.base + 'play/?seed=32')
  await p.locator('#seed-input').waitFor()
  assert.equal(await p.locator('#seed-input').inputValue(), '32')
  await p.locator('dialog [data-act=back]').tap()
  assert.equal((await state())[F.Seed], 606)
  await p.goto(b.base + 'play/?seed=100000')
  await p.locator('#game').waitFor()
  assert.equal((await state())[F.Seed], 606)
  assert(await p.locator('.desk-restart').isHidden())
  await p.goto(b.base + 'play/?seed=103')
  await p.locator('dialog [data-act=new]').tap()
  assert.equal((await state())[F.Seed], 103)
  const old = await p.evaluate((key) => JSON.parse(localStorage.getItem(key + '.backup')).railway, key)
  assert.equal(old[F.Seed], 606)
  await p.close()
}
async function movie(touch, full) {
  const p = await b.open({ home: true, width: touch ? 375 : 1366, height: touch ? 667 : 768, touch })
  const click = (sel) => (touch ? p.locator(sel).first().tap() : p.locator(sel).first().click())
  const movie = () =>
    p.evaluate(() => {
      const f = document.getElementById('film')
      return {
        time: f.currentTime,
        duration: f.duration,
        width: f.videoWidth,
        ready: f.readyState,
        cues: f.textTracks[0]?.cues?.length,
        showing: f.textTracks[0]?.mode,
        paused: f.paused,
        frames: f.getVideoPlaybackQuality?.().totalVideoFrames,
        dropped: f.getVideoPlaybackQuality?.().droppedVideoFrames,
      }
    })
  await click('[data-watch]')
  await p.waitForFunction(() => document.getElementById('film').currentTime > 0.35, null, { timeout: 15000 })
  const start = await movie()
  assert(Math.abs(start.duration - 54.3) < 0.05)
  assert.equal(start.width, touch ? 1280 : 1920)
  assert(
    await p
      .locator('.rail img,#fireflies i')
      .evaluateAll(
        (nodes) => nodes.length > 0 && nodes.every((n) => n.style.animationPlayState === 'paused'),
      ),
  )
  if (start.showing !== 'showing') await click('#captions')
  await p.waitForFunction(() => document.getElementById('film').textTracks[0]?.cues?.length === 24)
  assert.equal((await movie()).showing, 'showing')
  await checks(p)
  if (full) {
    await p.waitForFunction(() => document.getElementById('film').ended, null, { timeout: 78000 })
    const end = await movie()
    console.log('Played to end', end)
    assert(Math.abs(end.time - 54.3) < 0.1)
    assert(!end.frames || end.frames >= 1600)
  } else {
    await p.locator('#film').evaluate((e) => (e.currentTime = 22.6))
    await p.waitForFunction(() => document.getElementById('film').currentTime > 22.8)
    await click(touch ? '[data-height="1080"]' : '[data-height="720"]')
    await p.waitForFunction(
      () =>
        document.getElementById('film').currentTime > 23 && document.getElementById('film').readyState >= 2,
    )
    const second = await movie()
    assert.equal(second.width, touch ? 1920 : 1280)
    assert.equal(second.showing, 'showing')
    assert(!second.paused)
    await click('#captions')
    assert.notEqual((await movie()).showing, 'showing')
  }
  if (touch) await click('#cinema .exit')
  else await p.keyboard.press('Escape')
  await p.waitForFunction(
    () => document.getElementById('film').paused && !document.getElementById('film').getAttribute('src'),
  )
  await p.waitForFunction(() => document.querySelector('#fireflies i').style.animationPlayState === 'running')
  await p.close()
}

async function resizeBeforePlayback() {
  const p = await b.open({ home: true, width: 1280, height: 720 })
  const start = async (width) => {
    await p.locator('[data-watch]').first().click()
    await p.waitForFunction(() => document.querySelector('#film').currentTime > 0.1)
    assert.equal(await p.locator('#film').evaluate((v) => v.videoWidth), width)
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !document.querySelector('#film').getAttribute('src'))
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await start(1280)
  await p.setViewportSize({ width: 1280, height: 720 })
  await start(1920)
  await p.locator('[data-watch]').first().click()
  await p.locator('[data-height="720"]').click()
  await p.keyboard.press('Escape')
  await p.waitForFunction(() => !document.querySelector('#film').getAttribute('src'))
  await start(1280)
  await p.close()
}

async function pad() {
  const p = await b.open({ home: true, init: filmClock })
  await p.evaluate(() => window.film.hold())
  await p.evaluate(controller)
  await p.evaluate(() => window.controller.connect(true))
  const press = (i) => p.evaluate((i) => window.controller.press(i), i)
  await press(13)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'play')
  await press(5)
  assert(await p.evaluate(() => document.activeElement.matches('[data-watch]')))
  await press(0)
  assert(await p.locator('#cinema').isVisible())
  await press(1)
  assert(await p.locator('#cinema').isHidden())
  await p.evaluate(() => window.controller.connect(false))
  assert(await p.locator('#pad-hint').isHidden())
  await p.close()
}
try {
  if (!process.argv.includes('--movie')) {
    for (const [w, h] of layouts) await landing(w, h)
    console.log('Landing views and reduced motion passed')
    await albumAndGuide()
    console.log('Album, workshop catalogue and voice passed')
    await secret()
    console.log('Touch timetable, seed link, save conflict, invalid map and restart passed')
    await pad()
    console.log('Controller navigation and disconnect passed')
  }
  if (!process.argv.includes('--skip-movie')) {
    const full = process.argv.includes('--full')
    for (const touch of [true, false]) await movie(touch, full)
    if (!full) await resizeBeforePlayback()
    console.log('Both film renditions, captions and player passed')
  }
  assert.deepEqual(b.errors, [])
} finally {
  await b.close()
}
