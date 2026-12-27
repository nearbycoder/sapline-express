// Stereo 48 kHz film mix. Everything starts with lossless Sound stems.
// Duck in advance of the syllable, then let the folk trio breathe in gaps.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('.work/film', { recursive: true })
const length = 54.3
const clips = {
  lever: [0.035, 0.78],
  whistle: [2.15, 3.88],
  tracks: [5.54, 11.42],
  steam: [11.43, 12.21],
  ding: [12.2, 14.19],
}
const cues = [
  // effect, cut time, trim length in seconds (zero means let it ring),
  // volume relative to a -20 LUFS master, playback rate
  ['tracks', 0.05, 4.56, -7],
  ['whistle', 0.44, 0, -3.9],
  ['steam', 4.43, 0, -7],
  ['lever', 6.485, 0, 0.8],
  ['steam', 6.75, 0, -6],
  ['tracks', 6.89, 4.32, -7.2, 0.91],
  ['ding', 11.24, 0, -1.5],
  ['lever', 14.32, 0, -4, 1.16],
  ['ding', 15.63, 0, -3, 1.3],
  ['tracks', 16.09, 1.64, -8],
  ['lever', 17.87, 0, -6, 1.14],
  ['ding', 18.93, 0, -5, 1.18],
  ['tracks', 19.47, 2.97, -8.2, 1.03],
  ['steam', 22.29, 0, -5],
  ['ding', 23.77, 0, -4.4, 1.25],
  ['lever', 25.83, 0, -3, 0.94],
  ['tracks', 26.39, 1.98, -5.3, 1.02],
  ['lever', 29.04, 0, -4],
  ['tracks', 29.65, 2.45, -8.5, 0.98],
  ['ding', 31.28, 0, -1.7, 1.17],
  ['tracks', 32.49, 2.38, -8.1, 0.84],
  ['whistle', 35.51, 0, -9, 1.09],
  ['tracks', 35.85, 1.94, -7, 1.04],
  ['lever', 37.88, 0, -3, 0.85],
  ['ding', 39.26, 0, -4, 0.81],
  ['steam', 40.48, 0, -6],
  ['tracks', 40.83, 3.65, -6, 0.925],
  ['ding', 43.21, 0, -4, 1.05],
  ['steam', 44.23, 0, -6],
  ['whistle', 47.59, 0, -2.5, 0.95],
  ['tracks', 47.84, 3, -7, 0.93],
  ['ding', 51.48, 0, -1.5, 0.96],
]
const speakers = [
  ['a', 0, 18, 0],
  ['b', 0, 4.76, 17.93],
  ['b', 4.76, 6.39, 22.92],
  ['b', 6.39, 8.04, 25.54],
  ['b', 8.04, 11.57, 28.51],
  ['b', 11.57, 17.7, 31.59],
  ['c', 0, 14.57, 37.39],
]
const windows = [
  [1.79, 4.55],
  [5.3, 9.26],
  [10.11, 13.88],
  [15.07, 21.99],
  [23.17, 24.46],
  [25.72, 26.99],
  [28.69, 31.08],
  [32.24, 36.82],
  [38.27, 41.94],
  [44.55, 46.45],
  [49.19, 51.55],
]
const filters = []
const gains = windows.map(
  ([a, b]) => 'max(0,min(1,min((t-' + (a - 0.32) + ')/.3,(' + (b + 0.59) + '-t)/.56)))',
)
const duck = gains.reduce((a, b) => 'max(' + a + ',' + b + ')')
const sources = ['brass', 'trailer-a', 'trailer-b', 'trailer-c', 'yard']
const filter = (inName, outName, chain) => filters.push('[' + inName + ']' + chain + '[' + outName + ']')
const split = (input, names) =>
  filters.push('[' + input + ']asplit=' + names.length + names.map((k) => '[' + k + ']').join(''))
const norm = (n) =>
  'loudnorm=I=' + n + ':TP=-3.0:LRA=7.0,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo'
const delay = (seconds) => 'adelay=' + Math.round(seconds * 1000) + ':all=1'
filter(
  '0:a',
  'band',
  'atrim=start=0.28,asetpts=PTS-STARTPTS,atempo=.985,atrim=duration=' +
    length +
    ",afade=t=in:d=.15,afade=t=out:st=52.7:d=1.45,volume='0.81-0.502*(" +
    duck +
    ")':eval=frame",
)
for (const [i, letter] of ['a', 'b', 'c'].entries()) {
  const parts = speakers.map((k, j) => (k[0] === letter ? 'speech' + j : '')).filter(Boolean)
  const id = parts.length > 1 ? letter : parts[0]
  filter(
    i + 1 + ':a',
    id,
    'highpass=f=72,acompressor=threshold=0.054:ratio=2.4:attack=4:release=130,' + norm(-16.5),
  )
  if (parts.length > 1) split(id, parts)
}
const mix = ['band']
speakers.forEach(([_, a, b, when], i) => {
  filter(
    'speech' + i,
    'v' + i,
    'atrim=start=' +
      a +
      ':end=' +
      b +
      ',asetpts=PTS-STARTPTS,afade=t=out:st=' +
      (b - a - 0.063) +
      ':d=.059,' +
      delay(when),
  )
  mix.push('v' + i)
})
split(
  '4:a',
  Object.keys(clips).map((k) => 'yard' + k),
)
for (const [name, [a, b]] of Object.entries(clips)) {
  filter('yard' + name, name, 'atrim=start=' + a + ':end=' + b + ',asetpts=PTS-STARTPTS,' + norm(-20))
  split(name, cues.map((cue, i) => (cue[0] === name ? 'cut' + i : '')).filter(Boolean))
}
cues.forEach(([name, when, sec, db, rate = 1], i) => {
  const [a, b] = clips[name]
  const duration = Math.min(sec || 100, (b - a) / rate)
  const chain =
    'asetrate=' +
    Math.round(48000 * rate) +
    ',aresample=48000,atrim=duration=' +
    duration +
    ',volume=' +
    db +
    'dB,afade=t=in:d=.006,afade=t=out:st=' +
    (duration - 0.084) +
    ':d=.08,' +
    delay(when)
  filter('cut' + i, 's' + i, chain)
  mix.push('s' + i)
})
filters.push(
  mix.map((name) => '[' + name + ']').join('') +
    'amix=inputs=' +
    mix.length +
    ':normalize=0,apad=whole_dur=' +
    length +
    ',atrim=duration=' +
    length +
    ',alimiter=limit=.818:level=false:attack=4:release=130:latency=1,aresample=48000[program]',
)
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-v',
    'error',
    ...sources.flatMap((name) => ['-i', 'audio/' + name + '.flac']),
    '-filter_complex',
    filters.join(';').replace(/(=|:)\.(\d)/g, '$10.$2'),
    '-map',
    '[program]',
    '-ac',
    '2',
    '-ar',
    '48000',
    '-c:a',
    'pcm_s24le',
    '.work/film/sound.wav',
  ],
  { stdio: 'inherit' },
)
