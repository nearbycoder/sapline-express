// Begin at the first switch. Earn an ending, then carry three letters
// through all four seasons, each on a fresh seed. No station state is edited.
import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { A, F, Q, U, letters } from '../site/play/bindings.js'
import { create, play } from './timetable.mjs'

const { r: earned } = await play('heavy', 115)
const doIt = (r, ...x) => assert.equal(r.cmd(...x), 0, x.join(','))
test('Pip’s letters are optional, validate their stamps, and leave no conditions after withdrawal', async () => {
  const r = await create()
  assert(r.cmd(A.Replay, 4, 1))
  r.load(earned.snapshot())
  const before = r.snapshot()
  assert(r.cmd(A.Replay, 4, 4))
  assert.deepEqual(r.snapshot(), before)
  doIt(r, A.Replay, 32, 2)
  assert(r.valid(r.snapshot()))
  doIt(r, A.Start)
  r.step(160)
  for (const [i, v] of [
    [F.Letter, 4],
    [F.Paired, 2],
    [F.Postmarks, 128],
    [F.Album, 1],
    [F.Reruns, 0],
  ]) {
    const data = r.snapshot()
    data[i] = v
    assert(!r.valid(data))
  }
  assert.equal(r.q(Q.PostGoal), 2)
  const sap = r.s[F.Sap]
  doIt(r, A.PutAway)
  assert.equal(r.q(Q.PostGoal), 0)
  assert.equal(r.s[F.Sap], sap)
  assert(r.valid(r.snapshot()))
})

test('All three reply stamps survive new maps and mid-run restarts', async () => {
  const r = await create(),
    s = r.s
  r.load(earned.snapshot())
  let album = 0
  for (const [index, [name]] of letters.entries()) {
    const id = index + 1,
      seed = [606, 7019, 53103][index]
    doIt(r, A.Replay, seed, id)
    assert.equal(s[F.Album], album)
    const plan = id === 2 ? 'local' : 'wild'
    let season = 0,
      met = 0,
      visited = 0
    const first = await create()
    const { stats } = await play(plan, seed, {
      railway: r,
      onTick(r, time) {
        if (s[F.Season] !== season) {
          assert.equal(met, season + 1, name + ', seals ' + (season + 1))
          season = s[F.Season]
          visited = 0
        }
        if (s[F.Phase] !== F.Running) return
        if (r.q(Q.PostCount) >= r.q(Q.PostGoal)) met = season + 1
        if (!Number.isInteger(time) || time % 2 !== 0) return
        first.load(r.snapshot())
        assert.equal(first.q(Q.PostCount), r.q(Q.PostCount))
        if (id === 1 && r.q(Q.Connected) === r.q(Q.MaxStops) && visited === 0) {
          // The first station in each group is a hub or has a direct
          // connection. Feed those hubs from seven distinct origins.
          const routes = [
            [1, 3],
            [4, 2],
            [5, 1],
            [7, 1],
            [8, 4],
            [9, 2],
            [10, 3],
            [11, 5],
            [12, 6],
          ]
          let connected = 0
          for (const [a, b] of routes) {
            if (a <= s[F.Grown] && !r.q(Q.RouteCheck, a, b)) {
              if (r.stops[a][F.Out] !== b + 1) doIt(r, A.Lay, a, b)
              connected++
            }
          }
          if (connected >= r.q(Q.PostGoal)) visited = 1
        }
        if (id === 3 && r.has(U.Swift)) {
          for (let i = 1; i <= s[F.Grown]; i++) {
            if (!r.stops[i][F.Out] || s[F.Postmarks] & (1 << i)) continue
            if (r.stops[i][F.Engine] !== 1) doIt(r, A.Configure, i, 0, 1)
            if (r.has(U.Pack) && r.stops[i][F.Rule] !== 1) doIt(r, A.Configure, i, 2, 1)
          }
        }
      },
    })
    assert(stats.time < 3600, name + ' took ' + stats.time)
    assert.equal(met, 4)
    assert.equal(s[F.Phase], F.Free)
    assert.equal(s[F.Assist], 0)
    album |= 1 << id
    assert.equal(s[F.Album], album)
    assert(r.valid(r.snapshot()))
    console.log(name + ' · ' + stats.time + ' seconds, ' + stats.loads + ' loads')
  }
  assert.equal(album, 14)
  doIt(r, A.Replay, 42)
  doIt(r, A.Start)
  doIt(r, A.Replay, 0)
  assert.equal(s[F.Album], 14)
  assert.equal(s[F.Letter], 0)
})
