import { test } from 'node:test'
import assert from 'node:assert/strict'
import { play, buyList } from './timetable.mjs'
import { A, F, Q, services, heirlooms } from '../site/play/bindings.js'

const { r } = await play('wild', 0)
const s = r.s
const doIt = (...args) => assert.equal(r.cmd(...args), 0, 'command ' + args.join(','))
for (const id of buyList([])) if (!r.has(id)) doIt(A.Buy, id)
function base() {
  if (s[F.AutoFleet]) doIt(A.Toggle, 4)
  for (let i = 1; i <= 12; i++) {
    if (r.stops[i][F.Alt]) doIt(A.Lay, i, -1, 1)
    doIt(A.Lay, i, 0)
    for (let type = 0; type <= 3; type++) if (type !== 1) doIt(A.Configure, i, type, 0)
  }
  doIt(A.Wear, 0)
  r.step(160)
}
for (let job = 1; job <= 18; job++)
  test('Earn ' + services[job - 1][0] + ' without deadline assist', () => {
    base()
    if ([3, 8, 13, 16].includes(job)) {
      for (let i of [1, 4, 6, 9]) doIt(A.Lay, i, 2)
      doIt(A.Configure, 2, 2, 1)
      if (job === 13) doIt(A.Configure, 2, 0, 1)
      if (job === 16) doIt(A.Configure, 2, 3, 1)
    }
    if (job === 5) for (let i = 1; i <= 12; i++) doIt(A.Configure, i, 2, 1)
    if ([11, 14].includes(job)) {
      doIt(A.Lay, 6, 3, 1)
      doIt(A.Configure, 6, 1, 1)
      doIt(A.Configure, 6, 0, 1)
    }
    if (job === 15) {
      doIt(A.Configure, 6, 0, 2)
      doIt(A.Configure, 6, 2, 1)
      doIt(A.Configure, 6, 3, 2)
      for (const i of [4, 8, 12]) doIt(A.Lay, i, 6)
    }
    if (job === 17) {
      doIt(A.Configure, 4, 0, 3)
      doIt(A.Configure, 4, 2, 1)
      doIt(A.Lay, 6, 4)
      doIt(A.Lay, 12, 4)
      doIt(A.Lay, 8, 4)
    }
    assert.equal(s[F.Assist], 0)
    doIt(A.Service, job)
    let ticks = 0
    while (s[F.Service] !== 0 && ticks < 4000) {
      r.step(10)
      ticks += 10
    }
    assert.equal(s[F.Work] >= r.q(Q.Quota, job), true, s[F.Work] + ' at ' + ticks + ' ticks')
    assert(s[F.Badges] & (1 << job))
    if (job > 12) assert.equal(s[F.Charm], job - 12)
    assert(r.valid(r.snapshot()))
  })
test('New seed carries choice of earned heirloom and starts without income or parts', () => {
  assert.equal(s[F.Keepsakes], 126)
  assert.equal(s[F.Badges], 524286)
  for (const [index] of heirlooms.entries()) doIt(A.Wear, index + 1)
  doIt(A.Replay, 217)
  assert.deepEqual(
    [s[F.Keepsakes], s[F.Charm], s[F.Seed], s[F.Phase], s[F.Sap], s[F.Purchases]],
    [126, 6, 217, 0, 0, 0],
  )
  assert(r.valid(r.snapshot()))
})
