import { play, buyList } from './timetable.mjs'
import { A, F } from '../site/play/bindings.js'
import { strict as assert } from 'node:assert'
let rng = 8430041
const rand = (n) => Math.floor(((rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296) * n)
const trials = Number(process.argv[2] || 10000),
  q = []
let accepted = 0
for (const seed of [0, 606, 300, 24957]) {
  const { r } = await play('wild', seed),
    s = r.s
  for (const id of buyList([])) if (!r.has(id)) r.cmd(A.Buy, id)
  for (let i = 0; i < trials; i++) {
    const origin = 1 + rand(12)
    const op = [
      [A.Lay, origin, rand(13), 0],
      [A.Lay, origin, rand(13), 1],
      [A.Lay, origin, -1, 1],
      [A.Configure, origin, rand(4), rand(6)],
      [A.Configure, origin, 0, rand(6)],
      [A.Flip, origin],
      [A.Undo],
      [A.Buy, rand(96)],
      [A.Refund, rand(88)],
      [A.Kit, rand(12)],
      [A.Toggle, 1 + rand(4)],
      [A.Whistle],
      [A.Service, s[F.Service] && rand(2) ? 0 : rand(19)],
      [A.Batch, rand(8), rand(7) + 1],
    ][rand(14)]
    const before = r.snapshot()
    const code = r.cmd(...op)
    if (code) assert.deepEqual(r.snapshot(), before)
    else accepted++
    const n = rand(170)
    r.step(n)
    q.push([op, code, n])
    if (q.length > 10) q.shift()
    if (!r.valid(r.snapshot())) {
      console.log(
        'Invalid run',
        seed,
        i,
        'code',
        r.wasm.game_validate(r.tmp, r.size),
        'history',
        JSON.stringify(q),
      )
      console.log(
        'state',
        s.slice(0, 66),
        'stations',
        r.stops.map((z) => [
          z[F.Out],
          z[F.Alt],
          z[F.Policy],
          z[F.Grade],
          z[F.Queue],
          z[F.Load],
          z[F.Arm],
          z[F.Span],
          z[F.Wait],
          z[F.Ready],
        ]),
      )
      process.exit(1)
    }
  }
  console.log('Passed', seed, trials, accepted)
}
