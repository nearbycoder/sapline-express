// Slower, deliberately non-optimal play. No previews, no route search,
// one decision per visit, including time spent reading the tickets.
import { create } from './timetable.mjs'
import { A, F, Q, U } from '../site/play/bindings.js'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

export async function ordinary(seed = 0, style = 'casual') {
  const r = await create(seed),
    s = r.s
  let n = seed + 11
  const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
  const one = (items) => items[Math.floor(random() * items.length)]
  const stats = {
    seed,
    style,
    parts: 0,
    spring: 0,
    buy: 0,
    minutes: 0,
    retries: 0,
    loads: 0,
    queues: 0,
    actions: 0,
  }
  const act = (...x) => {
    assert.equal(r.cmd(...x), 0, 'command ' + x.join(','))
    stats.actions++
  }
  const sparse = style === 'sparse'
  const helper = style === 'occasional'
  const doNothing = () => {}
  act(A.Start)
  r.step(80)
  let fail = 0
  let season = 0
  let time = 4
  while (time < 7200) {
    assert(r.valid(r.snapshot()), 'Invalid save while playing at ' + time)
    if (s[F.Season] !== season) {
      season = s[F.Season]
      fail = 0
      if (season === 1) stats.spring = time
    }
    const phase = s[F.Phase]
    const b = r.stops.findIndex((z, i) => i > 0 && i <= s[F.Grown] && !z[F.Out])
    if (phase === F.Ending) {
      stats.parts = s[F.Purchases]
      stats.minutes = +(time / 60).toFixed(2)
      stats.loads = s[F.Loads]
      act(A.Finale)
      return { r, stats }
    }
    if (s[F.Journey]) doNothing()
    else if (phase === F.Planting) act(A.Finale, s[F.Germ] + 1)
    else if (phase === F.Outbound) act(A.Finale, r.q(Q.Checkpoint, s[F.Stop] + 1))
    else if (phase === F.Boarding) act(A.Finale, 1 + (seed % 3))
    else if (b > 0) {
      const best = r.q(Q.Suggested, b)
      if (best < 0) throw Error('Isolated station ' + b + ' on seed ' + seed)
      act(A.AssistRoute, b)
    } else if (phase === F.Lanterns) {
      if (s[F.Stamps] === 8190) act(A.Finale)
    } else if (!r.q(Q.Seal)) act(A.Seal, helper ? 0 : seed % 4)
    else if (!s[F.Purchases] && !r.q(Q.Fit, U.Boiler)) act(A.Buy, U.Boiler)
    else if (s[F.Won] === 0 && s[F.Service] === 0 && r.q(Q.Connected) === r.q(Q.MaxStops)) {
      if (s[F.Prize] < 0) {
        stats.retries++
        fail++
      }
      if (fail >= 2 && !s[F.Assist]) act(A.Relax, 1)
      else {
        let job = [1, 4, 9, 10][s[F.Season]]
        if (!fail && !sparse && !helper && season < 2) job = one(season === 0 ? [1, 2, 3] : [4, 5, 6])
        act(A.Service, job)
      }
    } else if (!sparse) {
      const ready = Array.from({ length: F.Parts }, (_, i) => i).filter((i) => !r.q(Q.Fit, i))
      const first = [U.Lark, U.Keeper, U.Couple, U.Oak, U.Bridge, U.Honey].find((i) => ready.includes(i))
      if (helper && first != null) act(A.Buy, first)
      else if (random() < 0.18 && !s[F.Bell]) act(A.Whistle)
      else if (ready.length) act(A.Buy, one(ready))
    }
    stats.queues = Math.max(stats.queues, ...r.stops.map((z) => z[F.Queue]))
    if (s[F.Purchases] && !stats.buy) stats.buy = time
    const delay =
      phase === F.Running
        ? helper
          ? time < 30
            ? 13
            : 44
          : 7 + Math.floor(random() * 11)
        : phase === F.Lanterns
          ? 3
          : 2
    r.step(delay * F.Hz)
    time += delay
  }
  throw Error(
    'Stalled ' +
      JSON.stringify({
        stats,
        season,
        progress: s[F.SeasonMade],
        work: s[F.Work],
        service: s[F.Service],
        stamps: s[F.Stamps],
      }),
  )
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const style of ['casual', 'sparse', 'occasional']) {
    const rows = []
    for (const seed of [0, 11, 192, 2107, 22421, 99999]) rows.push((await ordinary(seed, style)).stats)
    console.table(rows)
  }
}
