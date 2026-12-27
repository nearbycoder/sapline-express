import { writeFileSync, mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const cues = [
  [0.04, 1.76, '[Music, wheels and a whistle]'],
  [1.8, 4.67, 'I built my first railway inside a living tree.'],
  [5.35, 6.35, 'One switch.'],
  [6.41, 7.03, '[Clack]'],
  [7.07, 9.36, 'One train full of golden sap.'],
  [10.02, 11.24, 'And on the way home,'],
  [11.3, 12.31, '[Bell rings]'],
  [12.35, 14.1, 'we grew a station.'],
  [15.11, 17.59, 'Ah. Care to try your hand?'],
  [17.94, 19.84, 'Lay a line to the market.'],
  [20.38, 22.36, 'Bring the rain down to the roots.'],
  [23.22, 24.76, 'Fit a bigger boiler,'],
  [25.76, 27.04, 'build a bridge,'],
  [28.72, 31.13, 'or let the switches mind themselves.'],
  [31.2, 32.14, '[Signal bell]'],
  [32.38, 35.04, 'And do leave a seat for the beetles.'],
  [35.35, 36.94, 'They’re very good tippers.'],
  [38.3, 39.62, 'Every season,'],
  [39.69, 42.13, 'the tree remembers our busiest line.'],
  [42.21, 44.34, '[Rails clatter and a bell chimes]'],
  [44.57, 46.65, 'Now there’s just one seed left.'],
  [47.64, 49.09, '[Train whistles]'],
  [49.25, 51.67, 'What would you put on the last train out?'],
  [51.8, 54.06, '[The tune ends with a bell]'],
]
const stamp = (n) => new Date(n * 1000).toISOString().slice(11, 23)
let prev = 0
for (const [a, b, text] of cues) {
  assert(a >= prev && b > a && b <= 54.3)
  assert(text.length / (b - a) <= 17, 'Too fast to read: ' + text)
  prev = b
}
const vtt =
  'WEBVTT\n\n' +
  cues
    .map(
      ([a, b, text]) =>
        stamp(a) + ' --> ' + stamp(b) + '\n' + (text.startsWith('[') ? text : '<v Oren>' + text + '</v>'),
    )
    .join('\n\n') +
  '\n'
const intro =
  'SAPLINE EXPRESS\nOfficial gameplay trailer · 54 seconds\n\nOren Thimble, the tree’s elderly conductor, narrates.\n\n'
const notes = new Map([
  [
    0.04,
    'The cross-section of a living tree carries a branching railway. Miniature brass trains ferry sap, apples and travellers between hollow stations.',
  ],
  [5.35, 'A carved red lever flips. A little engine pulls two golden tanks along a curved track.'],
  [
    11.3,
    'When the train reaches Heartwood, the stations make room for a new bud. A dotted line becomes a track to Nook Row.',
  ],
  [17.94, 'The player connects Pippin, the apple market. A train leaves the rain depot.'],
  [
    23.22,
    'In the workshop, a copper boiler raises the engine speed from 100 to 120. A trestle lifts a line above the wood. A switch is set to alternate its two tracks.',
  ],
  [
    32.38,
    'A green beetle waits at Sixpence. The Porter leaves and another train brings its cargo to the clock tower.',
  ],
  [38.3, 'The conductor seals a growth ring. The railway expands into autumn, then winter.'],
  [
    44.57,
    'Oren holds a golden seed. Three things could ride with her. The outbound train takes a high track towards the sky.',
  ],
  [
    51.8,
    'The winged acorn emblem appears over the moving railway. On screen, “Sapline Express. Play free in your browser. nearbycoder.github.io/sapline-express”.',
  ],
])
const sounds = new Map([
  [0.04, '[Plucked strings, rolling wheels and a whistle]'],
  [6.41, '[Lever clacks]'],
])
const transcript =
  intro +
  cues
    .map(
      ([t, , text]) =>
        (notes.has(t) ? '\n' + notes.get(t) + '\n' : '') +
        stamp(t).slice(3, 8) +
        '  ' +
        (sounds.get(t) ?? text),
    )
    .join('\n') +
  '\n'
mkdirSync('site/press', { recursive: true })
writeFileSync('site/press/trailer.en.vtt', vtt)
writeFileSync('site/press/transcript.txt', transcript)
