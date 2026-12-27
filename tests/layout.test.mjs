import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { mapLayout, plateSize } from '../site/play/layout.js'
import { create } from './timetable.mjs'

// The Blood offsets are modulo 49 and 35. After 245 seeds a complete
// set of offsets repeats. Seed zero is the separate story map.
test('Every distinct map geometry keeps station names apart at 19 viewport sizes', async () => {
  const r = await create()
  const viewports = [
    [320, 568],
    [320, 640],
    [375, 667],
    [390, 844],
    [412, 915],
    [568, 320],
    [640, 360],
    [667, 375],
    [740, 510],
    [741, 511],
    [768, 1024],
    [800, 600],
    [844, 390],
    [915, 412],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [1024, 1366],
  ]
  let cases = 0
  for (let seed = 0; seed <= 245; seed++) {
    r.init(seed)
    for (const [w, h] of viewports) {
      for (let stage = 4; stage <= 13; stage++) {
        const n = Math.min(stage, 12)
        const { points } = mapLayout(r, w, h, n, stage === 13)
        const boxes = points.map((_, i) => plateSize(i, n, w, h))
        for (const [i, a] of points.entries()) {
          assert(a.x >= boxes[i].width / 2 && a.x <= w - boxes[i].width / 2)
          for (let j = 0; j < i; j++) {
            const b = points[j]
            const dx = (boxes[i].width + boxes[j].width) * 0.5 - Math.abs(a.x - b.x)
            const dy = boxes[i].height - Math.abs(a.y - b.y)
            if (dx > 0 && dy > 0) assert.fail('Overlap ' + JSON.stringify({ w, h, n, seed, i, j, dx, dy }))
          }
        }
        cases++
      }
    }
  }
  assert.equal(cases, 46740)
})
