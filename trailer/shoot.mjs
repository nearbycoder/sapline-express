import { browser } from '../tests/browser.mjs'
import { scenes } from './takes.mjs'
import { capture } from './camera.mjs'
const args = process.argv.slice(2)
const list = await scenes()
const b = await browser()
const stills = args.includes('--proof')
const names = args.filter((k) => k !== '--proof')
try {
  for (const shot of list) {
    if (names.length && !names.includes(shot.id)) continue
    console.log(shot.start.toFixed(2), shot.id, shot.seconds)
    await capture(b, shot, (stills ? '.work/proof/' : '.work/film/') + shot.id, {
      stills,
      width: 1920,
      height: 1080,
      scale: 1,
    })
  }
} finally {
  await b.close()
}
