// Offline cut and delivery. Node selects the actual frames. FFmpeg crops
// the close-ups, assembles the edit and adds the title and mastered audio.
import { execFileSync } from 'node:child_process'
import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { scenes } from './takes.mjs'
import { fps } from './camera.mjs'

const work = '.work/film/'
const options = process.argv.slice(2)
const ff = (...args) =>
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args.map(String)], {
    stdio: 'inherit',
  })
const title = async () => {
  const bin = process.env.CHROME || '/usr/bin/google-chrome-stable'
  const b = await chromium.launch(existsSync(bin) ? { executablePath: bin } : {})
  try {
    const page = await b.newPage({ viewport: { width: 1920, height: 1080 } })
    await page.goto(new URL('./title.html', import.meta.url).href)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ omitBackground: true, path: work + 'title.png' })
  } finally {
    await b.close()
  }
}
const axis = (a, b, n) =>
  a === b ? String(a) : '(' + a + '+(' + b + '-' + a + ')*(.5-.5*cos(PI*on/' + (n - 1) + ')))'
function camera(pair, frames) {
  const [[x, y, z], [x2, y2, z2]] = pair
  const zoom = axis(z, z2, frames)
  const fx = axis(x, x2, frames),
    fy = axis(y, y2, frames)
  const direct = z === 1 && z2 === 1
  const size = direct ? '1920:1080' : '3840:2160'
  const mm =
    'scale=' + size + ':flags=bicubic:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709'
  if (direct) return mm + ',format=yuv420p'
  return (
    mm +
    ",format=yuv444p,zoompan=z='" +
    zoom +
    "':x='iw*" +
    fx +
    "-iw/(2*zoom)':y='ih*" +
    fy +
    "-ih/(2*zoom)':s=1920x1080:fps=30:d=1,format=yuv420p"
  )
}
// A cut to the rail on the exact frame the player closes the station book.
const closeups = {
  lever: [
    200,
    [
      [0.5, 0.483, 1.374],
      [0.5, 0.483, 1.341],
    ],
  ],
  bridge: [
    33,
    [
      [0.37, 0.55, 1.92],
      [0.375, 0.524, 1.77],
    ],
  ],
  signals: [
    40,
    [
      [0.545, 0.385, 1.89],
      [0.505, 0.393, 1.7],
    ],
  ],
  ring: [
    78,
    [
      [0.5, 0.5, 1],
      [0.5, 0.5, 1],
    ],
  ],
}
const color = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
const list = await scenes()
const timeline = []
let duration = 0
for (const { id, seconds, zoom } of list) {
  const frames = Math.round(seconds * fps)
  const after = closeups[id]
  const takes = after
    ? [
        [0, after[0], zoom],
        [after[0], frames - after[0], after[1]],
      ]
    : [[0, frames, zoom]]
  for (const [index, n, pair] of takes) {
    const name = id + '-' + index + '.mp4'
    timeline.push("file '" + name + "'")
    duration += n
    if (options.includes('--finish') || (options.length && !options.includes(id))) continue
    console.log(name, n + ' frames')
    ff(
      '-filter_threads',
      4,
      '-framerate',
      fps,
      '-start_number',
      index,
      '-i',
      work + id + '/%04d.jpg',
      '-vf',
      camera(pair, n),
      '-an',
      '-frames:v',
      n,
      '-c:v',
      'libx264',
      '-threads',
      6,
      '-preset',
      'veryfast',
      '-crf',
      12,
      '-pix_fmt',
      'yuv420p',
      '-video_track_timescale',
      30000,
      ...color,
      work + name,
    )
  }
}
if (options.length && !options.includes('--finish')) process.exit(0)
await title()
writeFileSync(work + 'timeline.txt', timeline.join('\n') + '\n')
mkdirSync('site/press', { recursive: true })
const program = (size, q, audio, file) => {
  const overlay =
    '[1:v]format=rgba,fade=t=in:st=50.96:d=0.54:alpha=1[title];[0:v]setpts=N/(30*TB)[film];[film][title]overlay=shortest=1:format=auto,fade=t=out:st=54:d=0.30,scale=' +
    size +
    ':flags=lanczos,format=yuv420p[out]'
  ff(
    '-filter_complex_threads',
    5,
    '-f',
    'concat',
    '-safe',
    0,
    '-i',
    work + 'timeline.txt',
    '-loop',
    1,
    '-framerate',
    fps,
    '-i',
    work + 'title.png',
    '-i',
    work + 'sound.wav',
    '-filter_complex',
    overlay,
    '-map',
    '[out]',
    '-map',
    '2:a:0',
    '-t',
    duration / fps,
    '-c:v',
    'libx264',
    '-threads',
    7,
    '-preset',
    'medium',
    '-crf',
    q,
    '-g',
    60,
    '-profile:v',
    'high',
    '-level:v',
    '4.1',
    '-c:a',
    'aac',
    '-b:a',
    audio,
    '-ar',
    48000,
    '-ac',
    2,
    ...color,
    '-map_metadata',
    '-1',
    '-metadata',
    'title=Sapline Express — Official Gameplay Trailer',
    '-movflags',
    '+faststart',
    'site/press/' + file,
  )
}
program('1920:1080', 19, '192k', 'trailer.mp4')
program('1280:720', 20, '160k', 'trailer-720.mp4')
// The poster is one real frame from the lever shot.
ff(
  '-ss',
  5.7,
  '-i',
  'site/press/trailer.mp4',
  '-frames:v',
  1,
  '-vf',
  'scale=1600:900:flags=lanczos',
  '-c:v',
  'libwebp',
  '-quality',
  90,
  'site/press/poster.webp',
)
