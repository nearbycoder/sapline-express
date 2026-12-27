// Wider balance survey. Use the release WASM to check opening reach on
// every seed, play four dispatch styles on the same maps, then deliberately
// leave the railway unattended. No random game state or save injection.
import { strict as assert } from 'node:assert'
import { F, A, Q } from '../site/play/bindings.js'
import { create, play, policies } from './timetable.mjs'
import { ordinary } from './ordinary.mjs'

// 245 is the joint period of the horizontal and vertical offsets. Vary
// the high digits too, so the longer run also includes different markets.
const seeds = process.argv.includes('--all-layouts')
  ? Array.from({ length: 246 }, (_, i) => i + 245 * ((i * 17) % 403))
  : [0, 1, 5, 8, 37, 49, 75, 103, 115, 134, 176, 245, 606, 2038, 12257, 99999]
const r = await create()
const worst = Array(F.Count + 1).fill(0)
for (let seed = 0; seed <= 99999; seed++) {
  r.init(seed)
  for (let i = 1; i <= F.Count; i++) {
    let distance = 1200
    for (let j = 0; j < i; j++) distance = Math.min(distance, r.q(Q.Length, i, j))
    worst[i] = Math.max(worst[i], distance)
  }
}
assert(Math.max(...worst) <= r.q(Q.Reach))
console.log('100,000 maps. Longest necessary first connection to an earlier stop by station', worst.slice(1))
const range = (arr) => [Math.min(...arr), Math.max(...arr)].map((v) => +v.toFixed(2)).join('–')
const styles = []
for (const policy of Object.keys(policies)) {
  const rows = []
  for (const seed of seeds) {
    const { r, stats } = await play(policy, seed)
    assert.equal(r.s[F.Phase], F.Free)
    assert(r.valid(r.snapshot()))
    assert.equal(r.s[F.Assist], 0)
    assert.equal(stats.bud, 2.6)
    assert(stats.buy >= 15 && stats.buy <= 40)
    assert(stats.bell > 0 && stats.bell < 240)
    assert(stats.time < 1800)
    rows.push(stats)
  }
  styles.push({
    policy,
    maps: rows.length,
    firstPart: range(rows.map((x) => x.buy)),
    autoBell: range(rows.map((x) => x.bell)),
    minutes: range(rows.map((x) => x.time / 60)),
    loads: range(rows.map((x) => x.loads)),
    parts: range(rows.map((x) => x.parts)),
  })
}
console.table(styles)
const casual = []
for (const style of ['casual', 'sparse', 'occasional']) {
  const rows = []
  for (const seed of seeds) {
    const { r, stats } = await ordinary(seed, style)
    assert.equal(r.s[F.Phase], F.Free)
    assert(r.valid(r.snapshot()))
    rows.push(stats)
  }
  casual.push({
    style,
    maps: seeds.length,
    minutes: range(rows.map((x) => x.minutes)),
    actions: range(rows.map((x) => x.actions)),
    parts: range(rows.map((x) => x.parts)),
    loads: range(rows.map((x) => x.loads)),
  })
}
console.table(casual)
const unattended = []
for (const seed of seeds) {
  r.init(seed)
  assert.equal(r.cmd(A.Start), 0)
  r.step(4 * F.Hz)
  assert.equal(r.away(24 * 3600), 7200)
  assert.equal(r.s[F.Grown], 2)
  assert.equal(r.s[F.Season], 0)
  assert.equal(r.s[F.Purchases], 0)
  assert.equal(r.s[F.PlayTime], 4 * F.Hz)
  assert(r.valid(r.snapshot()))
  unattended.push(r.s[F.Sap])
}
console.log(
  'Untended after the first delivery. One day away, 2 hours maximum at 25%, no purchases or automatic seals. Sap',
  range(unattended),
)
