// Re-slice the original transparent plates and resample the studio stems.
// No network, keys, or generation tools needed. See art/PROMPTS.md.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const run = (tool, ...args) => execFileSync(tool, args.map(String), { stdio: 'inherit' })
const magick = (...args) => run('magick', ...args)
const dest = 'site/art/'
mkdirSync(dest, { recursive: true })
mkdirSync('site/sound', { recursive: true })
const plates = {
  travellers: [
    ['beetle-0', 0, 0, 508, 490],
    ['beetle-1', 508, 0, 531, 490],
    ['beetle-2', 1039, 0, 497, 490],
    ['robin-0', 0, 490, 489, 534],
    ['robin-1', 489, 490, 493, 534],
    ['robin-2', 982, 490, 554, 534],
  ],
  verge: Array.from({ length: 6 }, (_, i) => [
    'verge-' + (i % 6),
    (i % 3) * 512,
    Math.floor(i / 3) * 510,
    512,
    i < 3 ? 510 : 514,
  ]),
  instruments: [
    ['fork', 0, 0, 442, 422],
    ['bell', 442, 0, 388, 422],
    ['tools', 830, 0, 424, 415],
    ['book', 0, 422, 400, 430],
    ['ticket', 400, 422, 432, 374],
    ['watch', 832, 415, 422, 431],
    ['can', 0, 850, 456, 404],
    ['lamp', 456, 796, 330, 458],
    ['crest', 786, 854, 468, 400],
  ],
  stations: [
    ['stop-0', 0, 0, 512, 507],
    ['stop-1', 512, 0, 512, 507],
    ['stop-2', 1024, 0, 512, 507],
    ['stop-3', 0, 507, 512, 517],
    ['stop-4', 512, 507, 512, 517],
    ['stop-5', 1024, 507, 512, 517],
  ],
  engines: [
    ['engine-0', 0, 0, 745, 343],
    ['engine-1', 745, 0, 791, 343],
    ['engine-2', 0, 343, 745, 316],
    ['engine-3', 745, 343, 791, 316],
    ['engine-4', 0, 659, 745, 365],
    ['engine-5', 745, 659, 791, 365],
  ],
  acting: [
    ['oren-talk', 0, 0, 603, 619],
    ['oren-punch', 603, 0, 651, 619],
    ['pip-point', 0, 619, 603, 635],
    ['pip-whistle', 603, 619, 651, 635],
  ],
  cast: [
    ['oren-0', 0, 0, 616, 603],
    ['oren-1', 616, 0, 638, 603],
    ['oren-2', 0, 603, 616, 651],
    ['pip', 616, 603, 638, 651],
  ],
  freight: Array.from({ length: 6 }, (_, i) => [
    'wagon-' + (i + 1),
    (i % 3) * 512,
    Math.floor(i / 3) * 510,
    512,
    i < 3 ? 510 : 514,
  ]),
  wayside: [
    ['stop-6', 0, 0, 510, 502],
    ['bud', 510, 0, 502, 502],
    ['portal', 1012, 0, 524, 502],
    ['lever', 0, 502, 490, 522],
    ['sap', 490, 502, 466, 522],
    ['punch', 956, 502, 580, 522],
  ],
  spring: [
    ['seed-0', 0, 0, 490, 941],
    ['seed-1', 490, 0, 508, 941],
    ['seed-2', 998, 0, 674, 941],
  ],
}
if (!process.argv.includes('--sound')) {
  for (const file of ['departure', 'grove', 'farewell'])
    magick('art/' + file + '.png', '-strip', '-quality', 90, dest + file + '.webp')
  for (const [plate, cells] of Object.entries(plates))
    for (const [name, x, y, w, h] of cells) {
      const size =
        plate === 'travellers'
          ? 256
          : plate === 'spring'
            ? 680
            : plate === 'cast'
              ? 480
              : plate === 'engines'
                ? 460
                : plate === 'freight'
                  ? 224
                  : 390
      magick(
        'art/' + plate + '.png',
        '-crop',
        w + 'x' + h + '+' + x + '+' + y,
        '+repage',
        '-channel',
        'A',
        '-level',
        '2%,98%',
        '+channel',
        '-fuzz',
        '4%',
        '-trim',
        '+repage',
        '-resize',
        size + 'x' + size + '>',
        '-strip',
        '-quality',
        89,
        dest + name + '.webp',
      )
    }
}
const clips = {
  oren: [
    [0.21, 4],
    [4.55, 9],
    [9.57, 14.53],
    [14.98, 20.22],
    [20.8, 26.28],
    [26.78, 32.55],
    [33.1, 38.55],
    [39.14, 43.14],
    [43.6, 48.65],
    [49.14, 53.48],
  ],
  pip: [
    [0.37, 4.44],
    [5.12, 9.59],
    [10.16, 15.03],
    [15.71, 20.85],
    [21.21, 27.65],
  ],
  yard: [
    [0.035, 0.86, 'lever'],
    [2.14, 3.98, 'whistle'],
    [5.54, 11.65, 'tracks'],
    [12.21, 14.25, 'ding'],
    [11.45, 12.19, 'steam'],
  ],
  whistlewood: [[4.65, 95.99, 'whistlewood']],
  rings: [[0, 97.99, 'rings']],
  brass: [[0, 54.5, 'brass']],
}
if (!process.argv.includes('--art'))
  for (const [stem, list] of Object.entries(clips)) {
    const music = ['whistlewood', 'rings', 'brass'].includes(stem)
    const sfx = stem === 'yard'
    for (const [i, [start, end, name = stem + '-' + i]] of list.entries()) {
      const d = end - start,
        fade = music ? (stem === 'brass' ? 0.7 : 2.75) : sfx ? 0.065 : 0.12
      const gain = music ? -21 : sfx ? -20 : -16
      run(
        'ffmpeg',
        '-y',
        '-v',
        'error',
        '-ss',
        start,
        '-t',
        d,
        '-i',
        'audio/' + stem + '.flac',
        '-af',
        'afade=t=in:d=' +
          (music ? 0.17 : 0.012) +
          ',afade=t=out:st=' +
          (d - fade) +
          ':d=' +
          fade +
          (music ? '' : ',aformat=channel_layouts=mono') +
          ',loudnorm=I=' +
          gain +
          ':TP=-3.5:LRA=10:linear=false,aresample=44100,alimiter=limit=0.70:level=false:latency=1',
        '-map_metadata',
        '-1',
        '-ac',
        music ? 2 : 1,
        '-ar',
        44100,
        '-codec:a',
        'libmp3lame',
        '-q:a',
        music ? 2 : 1,
        'site/sound/' + name + '.mp3',
      )
    }
  }
