// Capture the public game at earned points in three timetables. The images
// are complete browser viewports, with no retouching, subtitles or overlays.
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { browser } from '../tests/browser.mjs'
import { capture } from './camera.mjs'
import { prepare } from './takes.mjs'
import { F } from '../site/play/bindings.js'
const take = process.argv.slice(2)
const { local, heavy, wild, restore, branch } = await prepare()
const bud = await restore(local.bud)
const boiler = await restore(local.boiler)
const summer = await branch(heavy.summer)
const autumn = await branch(wild.autumn)
const winter = await branch(local.winter)
while (winter.s[F.Frost] !== 290) winter.step(1)
const shots = {
  first: {},
  bud: {
    save: bud,
    before: [
      ['run', 1660],
      ['click', '.stop.bud'],
      ['run', 180],
    ],
  },
  workshop: { save: boiler, before: [['click', 'shop']] },
  summer: {
    save: summer,
    before: [
      ['click', 'bell'],
      ['run', 1350],
    ],
  },
  signals: {
    save: summer,
    before: [
      ['click', 'station:6'],
      ['click', 'station-tab:1'],
    ],
  },
  autumn: {
    save: autumn,
    before: [
      ['click', 'bell'],
      ['run', 1960],
    ],
  },
  winter: { save: winter, before: [['run', 710]] },
  lanterns: { save: local.lights, before: [['run', 1170]] },
}
const work = '.work/stills/'
await mkdir(work, { recursive: true })
await mkdir('site/press', { recursive: true })
const b = await browser()
try {
  for (const [name, shot] of Object.entries(shots)) {
    if (take.length && !take.includes(name)) continue
    const path = work + name + '.png'
    await capture(b, shot, path)
    execFileSync('magick', [path, '-strip', '-quality', '87', 'site/press/' + name + '.webp'])
    console.log(name)
  }
} finally {
  await b.close()
}
