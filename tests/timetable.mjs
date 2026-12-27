// Agents here are deterministic button-pushing policies, never save editors.
// This same trace is used to stage trailer shots in an ordinary browser build.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { Railway } from '../site/play/sim.js'
import { F, A, Q, U, parts } from '../site/play/bindings.js'
export const binary = readFileSync(new URL('../site/play/game.wasm', import.meta.url))
export const create = async (seed = 0) => {
  const r = await Railway.create(binary)
  r.init(seed)
  return r
}
export const policies = {
  local: [
    U.Boiler,
    U.Swift,
    U.Honey,
    U.Sapwood,
    U.Fork,
    U.Tick,
    U.Brass,
    U.Needle,
    U.Seat,
    U.Garden,
    U.Chalk,
    U.Crane,
    U.Tunnel,
    U.Keeper,
    U.Chime,
    U.Press,
    U.Architect,
    U.Wheel,
    U.Bellows,
    U.Gold,
    U.Racing,
    U.Firebox,
  ],
  heavy: [
    U.Couple,
    U.Oak,
    U.Bridge,
    U.Cables,
    U.Sapwood,
    U.Bison,
    U.Pack,
    U.Crane,
    U.Wax,
    U.Sort,
    U.Loft,
    U.Garden,
    U.Banking,
    U.Through,
    U.Toll,
    U.Viaduct,
    U.Bellows,
    U.Firebox,
    U.Echo,
  ],
  wild: [
    U.Garden,
    U.Sapwood,
    U.Honey,
    U.Keeper,
    U.Boiler,
    U.Porter,
    U.Rain,
    U.Press,
    U.Boots,
    U.Basket,
    U.Chime,
    U.Amber,
    U.Tea,
    U.Dew,
    U.Moth,
    U.Bloom,
    U.Colony,
  ],
  idle: [U.Keeper, U.Architect, U.Couple, U.Boiler, U.Honey, U.Bison, U.Bellows, U.Yardmaster],
}
export function buyList(priority) {
  const order = []
  function include(i) {
    if (order.includes(i)) return
    if (i % 11) include(i - (i % 11 === 1 ? 1 : 2))
    order.push(i)
  }
  priority.forEach(include)
  for (let i = 0; i < 11; i++) for (let b = 0; b < 8; b++) include(b * 11 + i)
  return order
}
export function chooseRoute(r, policy, id) {
  const ok = (dest) => r.q(Q.RouteCheck, id, dest) === 0
  const all = Array.from({ length: r.s[F.Grown] + 1 }, (_, i) => i).filter(ok)
  if (policy === 'local') return all.sort((a, b) => r.q(Q.Length, id, a) - r.q(Q.Length, id, b))[0]
  if (ok(0)) return 0
  return r.q(Q.Suggested, id)
}
export function tend(r, policy, order, options = {}) {
  const s = r.s
  const send = (...args) => {
    let result = r.cmd(...args)
    if (!result) options.onAction?.(args, r)
    return result
  }
  for (let i = 1; i <= s[F.Grown]; i++) {
    let z = r.stops[i]
    if (!z[F.Out]) {
      const dest = chooseRoute(r, policy, i)
      if (dest >= 0) send(A.Lay, i, dest)
    }
    if (!z[F.Out]) continue
    const kind = r.q(Q.Kind, i)
    let e = 0
    if (policy === 'local' && r.has(U.Swift) && r.q(Q.Length, i, z[F.Out] - 1) <= 220) e = 1
    if (policy === 'heavy' && r.has(U.Bison)) e = 2
    if (policy === 'wild' && r.has(U.Porter) && [5, 6].includes(kind)) e = 3
    if (policy === 'heavy' && r.has(U.Pack) && z[F.Rule] !== 1 && s[F.Phase] === F.Running)
      send(A.Configure, i, 2, 1)
    if (e && e !== z[F.Engine]) send(A.Configure, i, 0, e)
    if (policy === 'local' && r.has(U.Tick) && !z[F.Alt] && z[F.Out] !== 1 && !r.q(Q.RouteCheck, i, 0, 1)) {
      send(A.Lay, i, 0, 1)
      send(A.Configure, i, 1, 1)
    }
  }
  const act = s[F.Season]
  if (!s[F.Bell] && policy !== 'idle') send(A.Whistle)
  if (!s[F.Service] && !s[F.Won] && r.q(Q.Connected) >= act * 3 + 2 && act < 4) {
    const job = options.jobs?.[act] ?? [1, 4, 9, 12][act]
    if (job !== 10 || r.q(Q.Connected) === 12) send(A.Service, job)
  }
  const fit = order.find((i) => !r.q(Q.Fit, i))
  if (fit != null) send(A.Buy, fit)
  if (r.has(U.Architect) && !s[F.AutoRoute]) send(A.Toggle, 3)
  if (policy === 'idle' && r.has(U.Yardmaster) && !s[F.AutoFleet]) send(A.Toggle, 4)
  if (!options.hold && !r.q(Q.Seal)) send(A.Seal, { local: 1, heavy: 2, wild: 3 }[policy] ?? 0)
}
export async function play(policy = 'wild', seed = 0, options = {}) {
  const r = options.railway ?? (await create(seed)),
    s = r.s
  assert.equal(s[F.Seed], seed)
  assert.equal(s[F.Phase], F.Idle)
  const order = buyList(policies[policy])
  const stats = { seed, policy, bud: 0, buy: 0, bell: 0, seasons: [], parts: 0, loads: 0, earned: 0, time: 0 }
  assert.equal(r.cmd(A.Start), 0)
  for (let ticks = 0; ticks < 90 * 60 * F.Hz; ticks += 2) {
    r.step(2)
    const t = ticks + 2,
      seconds = t / F.Hz
    if (s[F.Grown] > 1 && !stats.bud) stats.bud = seconds
    if (s[F.Phase] === F.Running || s[F.Phase] === F.Lanterns) {
      if (t % (policy === 'idle' ? 200 : 40) === 0) tend(r, policy, order, options)
      if (s[F.Purchases] && !stats.buy) stats.buy = seconds
      if (s[F.AutoBell] && !stats.bell) stats.bell = seconds
      if (stats.seasons.length < s[F.Season]) stats.seasons.push(seconds)
      if (s[F.Phase] === F.Lanterns && s[F.Stamps] === 8190) r.cmd(A.Finale)
    } else if (s[F.Phase] === F.Boarding) r.cmd(A.Finale, 1 + (seed % 3))
    else if (s[F.Phase] === F.Outbound && !s[F.Journey]) r.cmd(A.Finale, r.q(Q.Checkpoint, s[F.Stop] + 1))
    else if (s[F.Phase] === F.Planting && !s[F.Journey]) r.cmd(A.Finale, s[F.Germ] + 1)
    else if (s[F.Phase] === F.Ending) {
      stats.parts = s[F.Purchases]
      stats.time = seconds
      stats.loads = s[F.Loads]
      stats.earned = s[F.Earned]
      assert(r.valid(r.snapshot()), 'Ending must save')
      r.cmd(A.Finale)
      return { r, stats }
    }
    if (t % 400 === 0) assert(r.valid(r.snapshot()), 'save rejected at ' + seconds + 's')
    if (options.onTick?.(r, seconds) === false) return { r, stats }
  }
  throw Error(
    JSON.stringify({
      policy,
      seed,
      globals: Array.from(s.slice(0, 80)),
      queues: r.stops.map((z) => [z[F.Queue], z[F.Out], z[F.Block], z[F.Delivered]]),
    }),
  )
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [i, key] of Object.keys(policies).entries()) {
    const { r, stats } = await play(key, [0, 115, 2038, 12257][i])
    console.log(stats)
    assert.equal(r.s[F.Phase], F.Free)
    for (let id of buyList([])) if (!r.has(id)) assert.equal(r.cmd(A.Buy, id), 0, parts[id][0])
    assert.equal(r.s[F.Purchases], F.Parts)
    assert.equal(r.cmd(A.Buy, F.Parts), 0)
    r.step(2400)
    assert(r.valid(r.snapshot()))
  }
}
