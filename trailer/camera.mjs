import { filmClock } from '../tests/frame-clock.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { browser } from '../tests/browser.mjs'
import { sampleTakes } from './takes.mjs'
import { fileURLToPath } from 'node:url'
export const fps = 30

async function click(p, action) {
  const [x, y] = await p.evaluate((action) => {
    const root = document.querySelector('dialog[open]') || document.querySelector('main')
    const target = root.querySelector(
      action.startsWith('.') || action.startsWith('#') ? action : '[data-act="' + action + '"]',
    )
    if (!target || !target.getClientRects().length) throw Error('Missing ' + action)
    if (target.closest('dialog')) target.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    const rect = target.getBoundingClientRect()
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2
    if (document.elementFromPoint(x, y)?.closest('[data-act]') !== target) throw Error('Covered ' + action)
    return [x, y]
  }, action)
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.up()
  await p.mouse.move(1, 1)
}
export async function capture(
  b,
  take,
  path,
  { width = 1440, height = 810, scale = 4 / 3, stills = false } = {},
) {
  const p = await b.open({
    width,
    height,
    scale,
    save: take.save,
    init: filmClock,
    opts: { captions: false, ...take.prefs },
  })
  const cdp = await p.context().newCDPSession(p)
  await p.evaluate(() => window.film.hold())
  const frames = Math.round((take.seconds || 0) * fps)
  if (frames) await mkdir(path, { recursive: true })
  const run = async (ms, interval = 1000 / fps) =>
    p.evaluate(
      ([ms, interval]) => {
        window.film.run(ms, interval)
        // The game uses CSS for the hand lever, button press and hint. Sample
        // their real animations on the same timeline as the canvas.
        for (const animation of document.getAnimations()) {
          if (animation.playState === 'finished') continue
          animation.pause()
          animation.currentTime = (animation.currentTime || 0) + ms
        }
      },
      [ms, interval],
    )
  const doAction = async ([type, action, x, y]) => {
    if (type === 'click') await click(p, action)
    if (type === 'run') await run(action, 125)
    if (type === 'key') await p.keyboard.press(action)
    if (type === 'wheel') {
      await p.mouse.move(x, y)
      await p.mouse.wheel(0, action)
    }
    if (type === 'pause') await p.waitForTimeout(action)
    if (type === 'check') assert(await p.locator(action).isVisible(), action)
  }
  try {
    for (const op of take.before ?? []) await doAction(op)
    await run(18)
    await p.evaluate(() => Promise.all([...document.images].filter((i) => i.src).map((i) => i.decode())))
    await p.evaluate(() => document.fonts.ready)
    if (!frames) {
      await p.screenshot({ path })
    } else {
      const shot = async (i) => {
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 96,
          fromSurface: true,
          optimizeForSpeed: true,
        })
        await writeFile(path + '/' + String(i).padStart(4, '0') + '.jpg', Buffer.from(data, 'base64'))
      }
      for (let i = 0; i < frames; i++) {
        for (const [at, ...op] of take.cues ?? []) if (Math.round(at * fps) === i) await doAction(op)
        await run(1000 / fps)
        if (!stills || i % fps === 0 || i === frames - 1) await shot(i)
      }
    }
    assert.deepEqual(b.errors, [])
  } finally {
    await p.close()
  }
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const b = await browser()
  const takes = await sampleTakes()
  await mkdir('.work/shots', { recursive: true })
  const args = process.argv.slice(2)
  try {
    for (const id of args.length ? args : Object.keys(takes)) {
      await capture(b, takes[id], '.work/shots/' + id + '.png')
      console.log(id)
    }
  } finally {
    await b.close()
  }
}
