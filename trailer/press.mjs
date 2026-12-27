// A clean, silent, uninterrupted seven-second game capture for the arcade.
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { browser } from '../tests/browser.mjs'
import { capture, fps } from './camera.mjs'
import { prepare } from './takes.mjs'

const { branch, heavy } = await prepare()
const save = await branch(heavy.summer)
const b = await browser()
const path = '.work/film/press'
await mkdir('press', { recursive: true })
try {
  await capture(b, { save, seconds: 7, cues: [[1.55, 'click', 'bell']] }, path)
} finally {
  await b.close()
}
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(fps),
    '-i',
    path + '/%04d.jpg',
    '-frames:v',
    String(7 * fps),
    '-an',
    '-vf',
    'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v',
    'libx264',
    '-threads',
    '6',
    '-preset',
    'slow',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-movflags',
    '+faststart',
    'press/gameplay.mp4',
  ],
  { stdio: 'inherit' },
)
