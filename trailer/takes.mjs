// The crew starts from timetables earned on the public build. Rehearsals
// perform the same commands as the workshop, station and whistle buttons.
import { strict as assert } from 'node:assert'
import { create } from '../tests/timetable.mjs'
import { F, A, Q, U } from '../site/play/bindings.js'
import { fixtures } from '../tests/browser.mjs'

export async function prepare() {
  const local = await fixtures('local')
  const heavy = await fixtures('heavy')
  const wild = await fixtures('wild')
  async function restore(seed) {
    const r = await create()
    r.load(seed.snapshot())
    return r
  }
  async function branch(source) {
    const r = await restore(source),
      s = r.s
    const doIt = (...x) => assert.equal(r.cmd(...x), 0, x.join(','))
    if (s[F.Pigment]) doIt(A.Toggle, 1)
    if (s[F.AutoBell]) doIt(A.Toggle, 2)
    for (let i = 1; i <= s[F.Grown]; i++) {
      if (r.stops[i][F.Alt]) doIt(A.Lay, i, -1, 1)
      doIt(A.Lay, i, 0)
      doIt(A.Configure, i, 2, 0)
      doIt(A.Configure, i, 0, 0)
    }
    doIt(A.Lay, 5, 1)
    doIt(A.Lay, 4, 2)
    doIt(A.Lay, 6, 3)
    doIt(A.Lay, 6, 0, 1)
    doIt(A.Configure, 6, 1, 1)
    doIt(A.Configure, 5, 0, 3)
    doIt(A.Configure, 1, 3, 2)
    doIt(A.Configure, 3, 0, 1)
    if (r.has(U.Bison)) doIt(A.Configure, 2, 0, 2)
    if (s[F.Grown] >= 9) {
      doIt(A.Lay, 7, 1)
      doIt(A.Lay, 7, 3, 1)
      doIt(A.Configure, 7, 1, 1)
      doIt(A.Lay, 8, 4)
      doIt(A.Lay, 9, 5)
      doIt(A.Lay, 4, 0, 1)
      doIt(A.Configure, 4, 1, 1)
      doIt(A.Configure, 4, 3, 2)
      if (r.has(U.Tunnel)) doIt(A.Configure, 9, 3, 1)
      if (r.has(U.Courier)) doIt(A.Configure, 7, 0, 4)
    }
    if (s[F.Grown] === 12) {
      doIt(A.Lay, 10, 5)
      doIt(A.Lay, 11, 4)
      doIt(A.Lay, 12, 6)
      doIt(A.Configure, 12, 0, 3)
      doIt(A.Configure, 10, 0, 3)
      doIt(A.Configure, 11, 0, 4)
    }
    r.step(Math.max(270, s[F.Bell]))
    assert(r.valid(r.snapshot()))
    return r
  }
  return { local, heavy, wild, restore, branch }
}

export async function sampleTakes() {
  const { local, heavy, wild, branch } = await prepare()
  const summer = await branch(heavy.summer)
  const autumn = await branch(wild.autumn)
  const winter = await branch(local.winter)
  return {
    summer: { save: summer },
    autumn: { save: autumn },
    winter: { save: winter },
    summerZoom: { save: summer, before: [['click', 'zoom-in']] },
    first: {},
    branch: { save: local.summer },
    work: { save: wild.autumn },
    rush: {
      save: summer,
      before: [
        ['click', 'bell'],
        ['run', 1320],
      ],
    },
    busy: {
      save: autumn,
      before: [
        ['click', 'bell'],
        ['run', 1790],
      ],
    },
  }
}

export async function scenes() {
  const { local, heavy, wild, restore, branch } = await prepare()
  const summer = await branch(heavy.summer)
  const wet = await restore(summer)
  const beforeBridge = await restore(summer)
  const beforeFork = await restore(summer)
  const beetle = await restore(summer)
  const tips = await restore(summer)
  const winter = await branch(local.winter)
  const wide = await branch(wild.autumn)
  const spring = await create()
  const command = (r, ...x) => assert.equal(r.cmd(...x), 0, 'Director command ' + x.join(','))
  const wait = (r, until) => {
    let count = 0
    while (!until()) {
      r.step(1)
      if (++count > 15000) throw Error('Missed departure')
    }
  }
  command(spring, A.Start)
  spring.step(80)
  command(spring, A.Lay, 2, 0)
  wait(spring, () => spring.s[F.Sap] >= 72)
  const boiler = await restore(spring)
  wait(spring, () => spring.s[F.Grown] === 3)
  command(beforeBridge, A.Configure, 1, 3, 0)
  command(beforeFork, A.Configure, 6, 1, 0)
  if (beforeFork.stops[6][F.Arm]) command(beforeFork, A.Flip, 6)
  wait(wet, () => wet.stops[4][F.Elapsed] === 1 && !wet.stops[4][F.Return] && wet.stops[4][F.Load])
  wait(beetle, () => !beetle.stops[5][F.Span] && beetle.stops[5][F.Refill] <= 900)
  command(tips, A.Configure, 1, 0, 3)
  wait(tips, () => tips.stops[1][F.Class] === 3 && !tips.stops[1][F.Return] && tips.stops[1][F.Stow + 5] > 0)
  wait(winter, () => winter.s[F.Frost] === 290)
  const sky = await restore(local.boarding)
  command(sky, A.Finale, 1)
  for (let i = 1; i <= 3; i++) {
    command(sky, A.Finale, sky.q(Q.Checkpoint, i))
    sky.step(60)
  }
  // [end time, scene name, production instructions, crop keyframes]
  // A crop is the centre x/y in frame fractions and the optical zoom.
  const list = [
    [
      4.8,
      'timber',
      { save: wide, cues: [[0.5, 'click', 'bell']] },
      [
        [0.5, 0.5, 1],
        [0.5, 0.5, 1],
      ],
    ],
    [
      17.8,
      'lever',
      {
        prefs: { slow: true },
        cues: [
          [1.72, 'click', 'start'],
          [9.55, 'click', '.stop.bud'],
          [10.92, 'click', 'station:0'],
        ],
      },
      [
        [0.465, 0.451, 1.45],
        [0.53, 0.465, 1.4],
      ],
    ],
    [
      20.4,
      'market',
      {
        save: spring,
        cues: [
          [0.13, 'click', '.stop.bud'],
          [1.15, 'click', 'station:0'],
        ],
      },
      [
        [0.5, 0.5, 1],
        [0.5, 0.5, 1],
      ],
    ],
    [
      22.8,
      'rain',
      { save: wet },
      [
        [0.718, 0.509, 2.05],
        [0.65, 0.588, 1.88],
      ],
    ],
    [
      25.3,
      'boiler',
      { save: boiler, before: [['click', 'shop']], cues: [[1.02, 'click', 'fit:0']] },
      [
        [0.5, 0.5, 1.49],
        [0.5, 0.5, 1.62],
      ],
    ],
    [
      28.4,
      'bridge',
      {
        save: beforeBridge,
        before: [
          ['click', 'station:1'],
          ['click', 'station-tab:3'],
        ],
        cues: [
          [0.588, 'click', 'set:3:2'],
          [1.1, 'click', 'close'],
        ],
      },
      [
        [0.5, 0.5, 1.48],
        [0.5, 0.5, 1.48],
      ],
    ],
    [
      32.2,
      'signals',
      {
        save: beforeFork,
        before: [
          ['click', 'station:6'],
          ['click', 'station-tab:1'],
        ],
        cues: [
          [0.7, 'click', 'set:1:1'],
          [1.32, 'click', 'close'],
        ],
      },
      [
        [0.5, 0.5, 1.43],
        [0.5, 0.5, 1.43],
      ],
    ],
    [
      35.2,
      'passengers',
      { save: beetle, prefs: { slow: true } },
      [
        [0.369, 0.638, 2.38],
        [0.33, 0.583, 2.14],
      ],
    ],
    [
      38,
      'tippers',
      { save: tips, cues: [[0.37, 'click', 'bell']] },
      [
        [0.36, 0.56, 1.67],
        [0.487, 0.525, 1.45],
      ],
    ],
    [
      42.4,
      'ring',
      {
        save: local.seal1,
        before: [['click', 'season']],
        cues: [
          [1.29, 'click', 'seal'],
          [2.58, 'click', 'close'],
        ],
      },
      [
        [0.5, 0.5, 1.34],
        [0.5, 0.5, 1.4],
      ],
    ],
    [
      44.7,
      'snow',
      { save: winter },
      [
        [0.5, 0.5, 1],
        [0.5, 0.5, 1],
      ],
    ],
    [
      47.7,
      'question',
      { save: local.boarding },
      [
        [0.5, 0.5, 1.53],
        [0.5, 0.5, 1.77],
      ],
    ],
    [
      51.5,
      'outbound',
      { save: sky, cues: [[0.15, 'click', 'station:13']] },
      [
        [0.5, 0.5, 1],
        [0.5, 0.5, 1],
      ],
    ],
    [
      54.3,
      'last',
      { save: summer, cues: [[0.35, 'click', 'bell']] },
      [
        [0.5, 0.5, 1.6],
        [0.5, 0.5, 1.32],
      ],
    ],
  ]
  let start = 0
  return list.map(([end, id, take, zoom]) => {
    const item = { ...take, id, zoom, start, seconds: +(end - start).toFixed(4) }
    start = end
    if (take.save) assert(take.save.valid(take.save.snapshot()), id + ' save')
    return item
  })
}
