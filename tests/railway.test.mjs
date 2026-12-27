import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { A, F, Q, U, parts, branches } from '../site/play/bindings.js'
import { key, pack, unpack, Saves } from '../site/play/store.js'
import { binary, create, play, buyList, policies } from './timetable.mjs'
import { ordinary } from './ordinary.mjs'

const yes = (r, ...x) => assert.equal(r.cmd(...x), 0, 'rejected ' + x.join(','))
const leaves = (r, seconds = 1) => {
  assert.equal(r.step(seconds * F.Hz), 0)
  assert(r.valid(r.snapshot()))
}
const seeded = await play('local', 0)
const twins = async (r) => {
  const other = await create()
  other.load(r.snapshot())
  return other
}

test('Freestanding Blood module, no host imports or network dependency', async () => {
  const module = await WebAssembly.compile(binary)
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  assert.equal(binary.includes(Buffer.from('/home/')), false)
  const r = await create()
  assert.equal(r.size, F.Size)
  assert.equal(r.s[F.Format], F.Version)
  assert(r.valid(r.snapshot()))
  const upgrades = JSON.parse(readFileSync(new URL('../site/upgrades.json', import.meta.url)))
  assert.equal(upgrades.title, 'Sapline Express')
  assert.equal(upgrades.upgrades.length, 88)
  assert.deepEqual(
    upgrades.upgrades,
    parts.map(([name, description], id) => ({
      id: Object.keys(U)[id],
      branch: branches[Math.floor(id / 11)][0],
      name,
      description,
    })),
  )
})

test('First press has a moving engine, delivery, new bud and purchasable boiler in seconds', async () => {
  const r = await create(),
    s = r.s
  const start = r.snapshot()
  leaves(r, 12)
  assert.deepEqual(start, r.snapshot())
  yes(r, A.Start)
  assert.equal(r.stops[1][F.Load], 2)
  leaves(r, 1)
  assert(r.stops[1][F.Elapsed] > 0)
  leaves(r, 2)
  assert.equal(s[F.Grown], 2)
  assert(s[F.Sap] > 0)
  assert.equal(s[F.Loads], 2)
  yes(r, A.AssistRoute, 2)
  while (s[F.Clock] < 800 && r.q(Q.Fit, U.Boiler)) r.step(1)
  assert(s[F.Clock] >= 15 * F.Hz && s[F.Clock] <= 40 * F.Hz)
  const now = r.snapshot()
  const [before, after] = r.preview(U.Boiler)
  assert(after.speed > before.speed)
  assert.deepEqual(r.snapshot(), now)
  yes(r, A.Buy, U.Boiler)
  leaves(r, 30)
  assert.equal(s[F.Loads] - now[F.Loads], after.loads)
  assert.equal(s[F.Earned] - now[F.Earned], after.earned)
})
test('Every part reachable at its campaign price using genuine receipts', async () => {
  let total = 0
  const bought = new Set()
  const { r } = await play('local', 0, {
    onAction: ([op, id], r) => {
      if (op !== A.Buy) return
      assert(!bought.has(id))
      bought.add(id)
      assert(r.q(Q.Quote, id) > 0 && r.q(Q.Tier, id) <= r.s[F.Season])
      total += r.q(Q.Quote, id)
      assert.equal(r.s[F.Sap] + total, r.s[F.Earned])
    },
  })
  assert.equal(r.s[F.Purchases], F.Parts)
  assert.equal(bought.size, 88)
})

test('The five edits undo in order. Rejected loops have no side effects. Cargo stays on board.', async () => {
  const r = await twins(seeded.r),
    z = r.stops[6]
  for (let i = 1; i <= 12; i++) {
    if (r.stops[i][F.Alt]) yes(r, A.Lay, i, -1, 1)
    yes(r, A.Lay, i, 0)
  }
  yes(r, A.Lay, 2, 1)
  yes(r, A.Lay, 3, 2)
  const before = r.snapshot()
  assert.equal(r.cmd(A.Lay, 1, 3), 7)
  assert.equal(r.cmd(A.Lay, 1, 3, 1), 7)
  assert.deepEqual(r.snapshot(), before)
  for (let n = 0; n < 400 && (!z[F.Load] || z[F.Return]); n++) r.step(1)
  assert(z[F.Load] > 0)
  const load = z[F.Load],
    to = z[F.To]
  const snapshots = []
  for (const a of [
    [A.Lay, 6, 1],
    [A.Lay, 6, 3, 1],
    [A.Configure, 6, 1, 2],
    [A.Flip, 6],
    [A.Configure, 6, 0, 3],
  ]) {
    snapshots.push(Array.from(z.slice(0, 7)))
    yes(r, ...a)
  }
  assert(r.valid(r.snapshot()))
  for (const data of snapshots.reverse()) {
    yes(r, A.Undo)
    assert.deepEqual(Array.from(z.slice(0, 7)), data)
    assert.equal(z[F.Load], load)
    assert.equal(z[F.To], to)
  }
  assert.notEqual(r.cmd(A.Undo), 0)
  leaves(r, 20)
})

test('Ordinary production cannot crowd the last local ticket out, even at a single saturated junction', async () => {
  const busy = await play('wild', 0)
  for (const hub of [1, 4, 7, 11]) {
    const r = await twins(busy.r),
      s = r.s
    for (const id of buyList([])) if (!r.has(id)) yes(r, A.Buy, id)
    for (let i = 1; i <= 12; i++) {
      if (r.stops[i][F.Alt]) yes(r, A.Lay, i, -1, 1)
      yes(r, A.Lay, i, 0)
    }
    for (let i = 1; i <= 12; i++) if (i !== hub) yes(r, A.Lay, i, hub)
    yes(r, A.Configure, hub, 0, 1)
    yes(r, A.Configure, hub, 2, 3)
    yes(r, A.Refund, U.Couple)
    leaves(r, 600)
    assert(r.stops[hub][F.Queue] >= 60)
    yes(r, A.Finale)
    assert.notEqual(r.cmd(A.Finale), 0)
    leaves(r, 200)
    assert.equal(s[F.Stamps], 8190)
    yes(r, A.Finale)
    assert.equal(s[F.Phase], F.Boarding)
  }
})

test('All three epilogues can replay on one line. Save/restore every leg, tap and credit.', async () => {
  const r = await twins(seeded.r),
    s = r.s
  for (let ending = 1; ending <= 3; ending++) {
    yes(r, A.Finale)
    leaves(r, 120)
    yes(r, A.Finale)
    yes(r, A.Finale, ending)
    for (let n = 1; n <= 4; n++) {
      const next = r.q(Q.Checkpoint, n)
      assert.notEqual(r.cmd(A.Finale, 0), 0)
      yes(r, A.Finale, next)
      leaves(r, 1)
      r.load(unpack(r, pack(r)).railway)
      leaves(r, 2)
    }
    assert.equal(s[F.Phase], F.Planting)
    for (let tap = 1; tap <= 3; tap++) {
      yes(r, A.Finale, tap)
      assert.notEqual(r.cmd(A.Finale, tap + 1), 0)
      leaves(r, 1)
      r.load(unpack(r, pack(r)).railway)
      leaves(r, 5)
    }
    assert.equal(s[F.Phase], F.Ending)
    yes(r, A.Finale)
    assert.equal(s[F.Grove], ending)
    assert.equal(s[F.Phase], F.Free)
    assert(r.valid(r.snapshot()))
  }
  assert.equal(s[F.Endings], 14)
})

test('Untended saves earn only capped simulation time, preserve purchases and never advance service deadlines', async () => {
  const r = await create()
  assert.equal(r.away(100000), 0)
  yes(r, A.Start)
  leaves(r, 4)
  const opening = r.snapshot()
  assert.equal(r.away(-3600), 0)
  assert.equal(r.away(0), 0)
  assert.deepEqual(r.snapshot(), opening)
  const offline = async (seconds, cap, rate) => {
    const real = await twins(r)
    const before = r.s[F.PlayTime]
    const used = Math.min(cap, seconds)
    assert.equal(r.q(Q.AwayMax), cap)
    assert.equal(r.q(Q.AwayRate), rate)
    assert.equal(r.away(seconds), used)
    const expected = (used * rate) / 100
    leaves(real, expected)
    const state = real.snapshot()
    state[F.PlayTime] = before
    assert.deepEqual(state, r.snapshot())
    assert(r.valid(r.snapshot()))
  }
  await offline(50000, 7200, 25)
  assert.equal(r.s[F.Grown], 2)
  assert(r.s[F.Loads] > 120)
  assert.equal(r.s[F.Purchases], 0)
  yes(r, A.AssistRoute, 2)
  yes(r, A.Service, 1)
  const old = r.snapshot()
  assert.equal(r.away(3600), 0)
  assert.deepEqual(r.snapshot(), old)
  yes(r, A.Service, 0)
  yes(r, A.Buy, U.Wax)
  yes(r, A.Buy, U.Night)
  await offline(20000, 7200, 50)
  assert.equal(r.s[F.Season], 0)
  assert(r.s[F.SeasonMade] > r.q(Q.Goal))
  r.load(seeded.r.snapshot())
  await offline(99999999, 14400, 50)
  assert.equal(r.s[F.Phase], F.Free)
})
test('Save validation is isolated. Broken timetables fail before replacement or undo.', async () => {
  const r = await twins(seeded.r),
    before = r.snapshot()
  const raw = pack(r, false, 654321)
  assert.deepEqual(unpack(r, raw), { time: 654321, paused: false, railway: before })
  for (const val of ['', '[]', raw.substring(0, 100), raw.replace('654321', '654320'), '0'.repeat(65537)])
    assert.throws(() => unpack(r, val))
  const ix = F.Home + F.Stride
  for (const [k, v] of [
    [F.Order, 7],
    [F.Stamps, 1],
    [F.Seed, 100000],
    [F.Phase, 15],
    [F.Germ, 0],
    [F.Stop, 99],
    [F.Season, -1],
    [F.OrderTime, undefined],
    [ix + F.Queue, 88],
    [ix + F.To, 100],
    [ix + F.Out, 2],
    [ix + F.Engine, 10],
    [ix + F.Hold + 1, 1.5],
    [F.Part + 1, 4],
    [F.Part, '1'],
    [F.Charm, 5],
  ]) {
    const data = before.slice()
    data[k] = v
    assert(!r.valid(data), 'accepted ' + k + '=' + v)
    assert.throws(() => r.load(data))
  }
  for (let i = 0; i < 5; i++) {
    const data = before.slice()
    data[F.History] = i + 1
    data[F.Past + 8 * i] = 2147483647
    assert(!r.valid(data))
  }
  const bad = { snapshot: () => before.slice(0, -1) }
  assert.throws(() => unpack(r, pack(bad)))
  assert.deepEqual(r.snapshot(), before)
})
test('A full storage quota preserves read access, transient undo and later recovery', async () => {
  const r = await twins(seeded.r)
  const first = r.snapshot()
  const files = new Map([[key, pack(r)]])
  let full = true
  const db = {
    getItem(k) {
      return files.get(k) ?? null
    },
    setItem(k, v) {
      if (full) throw new DOMException('Storage full', 'QuotaExceededError')
      files.set(k, v)
    },
    removeItem(k) {
      files.delete(k)
    },
  }
  const saves = new Saves(r, db)
  assert.equal(saves.writable, false)
  assert.deepEqual(saves.read().railway, first)
  leaves(r, 2)
  const next = r.snapshot()
  assert.notDeepEqual(first, next)
  assert(!saves.backup())
  assert(saves.temporaryBackup)
  assert(!saves.write())
  assert.deepEqual(saves.read().railway, first)
  assert.deepEqual(unpack(r, saves.previous()).railway, next)
  full = false
  assert(saves.write())
  assert(saves.writable)
  assert.deepEqual(saves.read().railway, next)
  assert(saves.backup())
  assert(!saves.temporaryBackup)
  assert.deepEqual(unpack(r, new Saves(r, db).previous()).railway, next)
})

test('Rolling save recovery, independent manual backup, storage loss and other-tab conflict', async () => {
  class Memory extends Map {
    getItem(k) {
      return this.get(k) || null
    }
    setItem(k, v) {
      this.set(k, v)
    }
    removeItem(k) {
      this.delete(k)
    }
  }
  const db = new Memory(),
    r = await twins(seeded.r),
    saves = new Saves(r, db)
  const first = r.snapshot()
  assert(saves.write())
  leaves(r, 2)
  assert(saves.write())
  assert(saves.backup())
  const later = r.snapshot()
  db.set(key, 'incomplete')
  assert.deepEqual(saves.read().railway, first)
  assert(saves.read().recovered)
  saves.conflict = true
  assert(!saves.write())
  assert.equal(db.get(key), 'incomplete')
  db.delete(key + '.previous')
  assert.deepEqual(saves.read().railway, later)
  const blocked = new Saves(r, {
    setItem() {
      throw Error('denied')
    },
  })
  assert(!blocked.write())
  assert(!blocked.backup())
  assert.deepEqual(unpack(r, blocked.previous()).railway, later)
})

for (const style of ['casual', 'sparse', 'occasional'])
  test('Six ordinary campaigns · ' + style, async () => {
    for (const seed of [0, 11, 192, 2107, 22421, 99999]) {
      const { r, stats } = await ordinary(seed, style)
      assert.equal(r.s[F.Phase], F.Free)
      assert(stats.minutes < 60)
      if (style === 'sparse') assert.equal(stats.parts, 1)
    }
  })
for (const policy of Object.keys(policies))
  test('Active timetables · ' + policy, async () => {
    for (let i = 0; i < 8; i++) {
      const { r, stats } = await play(policy, (i * 9137) % 100000)
      assert.equal(r.s[F.Phase], F.Free)
      assert(stats.buy <= 40 && stats.buy >= 15)
      assert(stats.bell < 300)
      assert(stats.time < 3600)
    }
  })

test('Each seeded summer timetable visits all six markets without changing the prior forecast', async () => {
  for (let seed = 0; seed < 10; seed++) {
    const { r } = await play('wild', seed, { onTick: (r) => r.s[F.Season] !== 1 })
    assert.equal(r.s[F.Season], 1)
    const orders = new Set()
    for (let i = 0; i < 6; i++) {
      const next = r.s[F.NextOrder]
      assert.equal(r.step(r.s[F.OrderTime]), 0)
      assert.equal(r.s[F.Order], next)
      orders.add(next)
    }
    assert.equal(orders.size, 6, 'seed ' + seed)
  }
})
