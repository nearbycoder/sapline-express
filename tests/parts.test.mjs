import { test } from 'node:test'
import assert from 'node:assert/strict'
import { play, create } from './timetable.mjs'
import { A, F, Q, U, parts } from '../site/play/bindings.js'

const { r: source } = await play('local', 0)
const yes = (r, ...a) => assert.equal(r.cmd(...a), 0, JSON.stringify(a))
for (let branch = 0; branch < 8; branch++) yes(source, A.Refund, branch * 11)
for (let i = 1; i <= 12; i++) yes(source, A.Lay, i, 0)
source.step(1500)
const plain = source.snapshot()
function acquire(r, id) {
  if (id === -1 || r.has(id)) return
  acquire(r, r.q(Q.Parent, id))
  yes(r, A.Buy, id)
}

const slots = new Map()
for (let g = 0; g < 5; g++)
  for (let v = 1; v <= 6; v++) {
    const id = source.q(Q.Requires, g, v)
    if (id >= 0) slots.set(id, [g, v])
  }
const slotsField = [F.Engine, F.Policy, F.Rule, F.Grade]
const toggles = [0, F.Pigment, F.AutoBell, F.AutoRoute, F.AutoFleet]

// Prepare the same earned seed and the same traffic for each pair.
// Only the indicated part differs. Use observable travel, storage, command,
// loading or settlement results instead of looking at the purchase flag.
async function setup(id) {
  const r = await create()
  r.load(plain)
  acquire(r, r.q(Q.Parent, id))
  const needs = (...list) => list.forEach((p) => acquire(r, p))
  const link = (i, j, s = 0) => yes(r, A.Lay, i, j, s)
  const set = (i, g, v) => yes(r, A.Configure, i, g, v)
  const fork = () => {
    needs(U.Tick)
    link(6, 2)
    link(6, 0, 1)
    set(6, 1, 1)
  }
  const full = (i) => {
    needs(U.Pack)
    set(i, 2, 1)
  }
  if (slots.get(id)?.[0] === 1) link(6, 2, 1)
  if ([U.Banking, U.Bellows].includes(id)) {
    needs(U.Bison)
    set(2, 0, 2)
    full(2)
    for (const i of [1, 3, 4, 5]) link(i, 2)
  }
  if (id === U.Racing) {
    needs(U.Swift)
    set(2, 0, 1)
  }
  if (id === U.Dividend || id === U.Divert) {
    fork()
    if (id === U.Divert) for (const i of [1, 3, 4, 5, 7, 8, 9]) link(i, 2)
  }
  if ([U.Cables, U.Toll, U.View].includes(id)) {
    needs(U.Bridge)
    set(5, 3, 2)
  }
  if ([U.Lift, U.Lining, U.Echo].includes(id)) {
    needs(U.Tunnel)
    set(6, 3, 1)
  }
  if ([U.Through, U.CargoLift, U.Mixed, U.Picnic].includes(id)) {
    link(3, 2)
    full(2)
  }
  if (id === U.Relief) for (let i = 2; i < 10; i++) link(i, 1)
  if ([U.Friends, U.Nectar, U.Colony].includes(id)) {
    needs(U.Porter)
    set(5, 0, 3)
    set(6, 0, 3)
    full(5)
    link(3, 5)
    link(4, 5)
  }
  if (id === U.Grain) {
    const hub = r.s[F.Rings]
    link(hub === 4 ? 5 : 4, hub)
  }
  if (id === U.Chorus) {
    let t = 0
    while (!r.stops.some((z) => z[F.Ready] > 0) && t++ < 200) r.step(1)
  }
  if (r.s[F.AutoBell]) yes(r, A.Toggle, 2)
  if (r.s[F.Bell]) r.step(r.s[F.Bell])
  return r
}
function observables(r, id) {
  const s = r.s
  const state = () => [
    r.q(Q.Prize, 5),
    r.q(Q.Platform),
    r.q(Q.AwayMax),
    r.q(Q.AwayRate),
    r.q(Q.Forecast),
    s[F.Bell],
    s[F.Rush],
    s[F.Bonus],
    s[F.BonusTime],
    s[F.Dispatches],
    s[F.Order],
    s[F.WorkTime],
    s[F.Hearts],
    s[F.Loads],
    s[F.Earned],
    s[F.Sap],
    s[F.FullTrains],
    s[F.MixedLoads],
    ...Array.from({ length: 6 }, (_, i) => r.q(Q.Ticket, i + 1)),
    ...r.stops
      .slice(1)
      .flatMap((z, v) => [
        r.q(Q.Next, v + 1),
        r.q(Q.Speed, v + 1),
        r.q(Q.Spaces, v + 1),
        r.q(Q.Travel, v + 1),
        r.q(Q.Rate, v + 1),
        z[F.Span],
        z[F.Queue],
        z[F.Load],
        z[F.Ready],
        z[F.To],
        z[F.Trips],
        z[F.LastPay],
      ]),
  ]
  const hist = [state()]
  if (id === U.Dawn || id === U.Watch) yes(r, A.Service, 10)
  if ((id >= U.Lark && id <= U.Band && id !== U.Dawn) || id === U.Moth) yes(r, A.Whistle)
  hist.push(state())
  // Sample frequently enough to catch waiting time and alternating arms.
  for (let t = 0; t < 1800; t += 10) {
    r.step(10)
    if (id === U.Encore && !s[F.Bell]) yes(r, A.Whistle)
    hist.push(state())
  }
  assert(r.valid(r.snapshot()), 'save rejected after ' + id)
  return hist
}
for (const [id, [name]] of parts.entries())
  test('Part ' + (id + 1) + ' · ' + name, async () => {
    const control = await setup(id),
      trial = await create()
    trial.load(control.snapshot())
    yes(trial, A.Buy, id)
    const slot = slots.get(id)
    if (slot) {
      const [g, v] = slot
      assert.equal(control.q(Q.Equipped, g, v), 0)
      assert.equal(trial.q(Q.Equipped, g, v), 1)
      if (g < 4) {
        const args = [A.Configure, 6, g, v]
        assert.notEqual(control.cmd(...args), 0)
        yes(trial, ...args)
        assert.equal(trial.stops[6][slotsField[g]], v)
        if (g === 0) {
          trial.step(225)
          assert.equal(trial.stops[6][F.Class], v)
        }
        if (g === 3) assert.equal(trial.q(Q.Track, 6, 0), v)
      } else {
        assert.notEqual(control.cmd(A.Toggle, v), 0)
        const was = trial.s[toggles[v]]
        yes(trial, A.Toggle, v)
        assert.equal(trial.s[toggles[v]], 1 - was)
        if (!trial.s[toggles[v]]) yes(trial, A.Toggle, v)
        if (id === U.Keeper) {
          trial.step(1)
          assert(trial.s[F.Rush] > 0)
        }
      }
    } else if (id === U.Fork) {
      assert.notEqual(control.cmd(A.Lay, 1, 2, 1), 0)
      yes(trial, A.Lay, 1, 2, 1)
      yes(trial, A.Flip, 1)
      assert.equal(trial.q(Q.Next, 1), 2)
    } else if (id === U.Oak) {
      const r = await create()
      yes(r, A.Start)
      r.step(5000)
      assert.equal(r.q(Q.Reach), 280)
      yes(r, A.Buy, id)
      assert.equal(r.q(Q.Reach), 330)
    } else if (id === U.Offer) {
      assert.notEqual(control.cmd(A.Market), 0)
      yes(trial, A.Market)
      assert.equal(trial.s[F.Order], control.s[F.NextOrder])
      assert.notEqual(trial.cmd(A.Market), 0)
    } else {
      const a = observables(control, id),
        b = observables(trial, id)
      const changes = a.findIndex((row, i) => row.some((v, j) => v !== b[i][j]))
      assert(changes >= 0, 'Missing effect for ' + name)
    }
    assert(trial.valid(trial.snapshot()))
  })

test('All 240 repeat levels, upper bounds and returns. Paid level refund matches the price.', async () => {
  const r = await create()
  r.load(plain)
  for (let b = 0; b < F.Branches; b++) {
    acquire(r, b * 11 + 4)
    for (let n = 0; n < 30; n++) yes(r, A.Buy, F.Parts + b)
    assert.equal(r.s[F.Tune + b], 30)
    assert.equal(r.cmd(A.Buy, F.Parts + b), 2)
    yes(r, A.Rewind, b)
    assert.equal(r.s[F.Tune + b], 29)
    yes(r, A.Refund, b * 11)
    assert.equal(r.s[F.Tune + b], 0)
    assert(r.valid(r.snapshot()))
  }
  const { r: paid } = await play('local', 0, { onTick: (r) => r.s[F.Season] !== 3 || r.s[F.Sap] < 10000 })
  assert(paid.s[F.Season] === 3 && paid.s[F.Grove] === 0)
  for (let b = 0; b < 8; b++) {
    acquire(paid, b * 11 + 4)
    const before = paid.s[F.Sap]
    for (let n = 0; n < 2; n++) yes(paid, A.Buy, F.Parts + b)
    assert(paid.s[F.Sap] < before)
    for (let n = 0; n < 2; n++) yes(paid, A.Rewind, b)
    assert.equal(paid.s[F.Sap], before)
    const value = paid.q(Q.Return, b * 11)
    assert(value > 0)
    yes(paid, A.Refund, b * 11)
    assert.equal(paid.s[F.Sap], before + value)
    assert(paid.valid(paid.snapshot()))
  }
})

test('Kit purchase is atomic. No duplicate charges or season skips.', async () => {
  const r = await create()
  yes(r, A.Start)
  r.step(60)
  const bare = r.snapshot()
  assert.equal(r.cmd(A.Kit, 1), 5)
  assert.deepEqual(r.snapshot(), bare)
  r.step(80000)
  for (let kit = 0; kit < 12; kit++) {
    const ids = parts.flatMap((_, id) => (r.q(Q.KitPart, kit, id) ? [id] : []))
    const price = r.q(Q.KitPrice, kit)
    if (!ids.length) {
      assert.equal(price, -1)
      continue
    }
    const amount = r.s[F.Sap]
    assert.equal(
      ids.reduce((n, i) => n + r.q(Q.Quote, i), 0),
      price,
    )
    yes(r, A.Kit, kit)
    assert.equal(amount - r.s[F.Sap], price)
    assert(ids.every((i) => r.has(i) && r.q(Q.Tier, i) === 0))
    assert.equal(r.q(Q.KitPrice, kit), -1)
    assert(r.valid(r.snapshot()))
  }
  assert.equal(r.s[F.Purchases], 24)
  r.load(plain)
  for (let k = 4; k < 12; k++) yes(r, A.Kit, k)
  assert.equal(r.s[F.Purchases], 88)
  for (let i = 0; i < 8; i++) {
    yes(r, A.Batch, i, 30)
    assert.equal(r.s[F.Tune + i], 30)
    assert.equal(r.cmd(A.Batch, i, 1), 1)
  }
  assert(r.valid(r.snapshot()))
})
