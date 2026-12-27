// Inspect actual output streams and decode every frame, including the
// independent arcade shot. Fail on truncated frames or a missing seek index.
import { strict as assert } from 'node:assert'
import { readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const probe = (path) =>
  JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-of', 'json', '-show_format', '-show_streams', path]))
const ff = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { maxBuffer: 4 * 1024 * 1024 })
const release = JSON.parse(readFileSync('site/release.json', 'utf8'))
for (const [path, w, h, count] of [
  ['site/' + release.trailer, 1920, 1080, 1629],
  ['site/' + release.trailer720, 1280, 720, 1629],
  ['press/gameplay.mp4', 1440, 810, 210],
]) {
  const { streams, format } = probe(path)
  const [v, a] = streams
  const tags = readFileSync(path)
  assert(tags.indexOf('moov') > 0 && tags.indexOf('moov') < tags.indexOf('mdat'))
  assert.equal(v.codec_name, 'h264')
  assert.equal(v.pix_fmt, 'yuv420p')
  assert.equal(v.width, w)
  assert.equal(v.height, h)
  assert.equal(v.avg_frame_rate, '30/1')
  assert.equal(Number(v.nb_frames), count)
  assert(Math.abs(Number(format.duration) - count / 30) < 0.04)
  if (count === 210) {
    assert.equal(streams.length, 1)
    assert(tags.length < 12000000)
  } else {
    assert.equal(a.codec_name, 'aac')
    assert.equal(a.channels, 2)
    assert.equal(a.sample_rate, '48000')
    assert(Math.abs(Number(a.duration) - 54.3) < 0.05)
  }
  const frames = ff(
    '-v',
    'error',
    '-xerror',
    '-i',
    path,
    '-an',
    '-vf',
    'scale=160:90,format=gray',
    '-f',
    'framemd5',
    'pipe:1',
  )
    .toString()
    .split('\n')
    .filter((s) => s && !s.startsWith('#'))
  assert.equal(frames.length, count)
  const different = new Set(frames.map((line) => line.split(',').at(-1).trim())).size
  assert(different > count * 0.96, path + ' frozen frames')
  console.log(path, w + '×' + h, format.duration + 's', count + ' frames,', different + ' distinct samples')
}
for (const item of release.screenshots.concat([release.poster, release.cover])) {
  const [image] = probe('site/' + item).streams
  assert(image.width >= 1280 && image.height >= 720)
}
const audio = readdirSync('site/sound').filter((f) => f.endsWith('.mp3'))
assert.equal(audio.length, 23)
for (const file of audio) {
  const [a] = probe('site/sound/' + file).streams
  assert(a.codec_name === 'mp3' && a.sample_rate === '44100' && Number(a.duration) > 0.25, file)
}
console.log('All release media passed')
