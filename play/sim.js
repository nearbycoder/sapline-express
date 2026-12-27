// One allocation for the railway and one for validation or shop previews.
// The host only reads the live array. All edits go through game_command.
import { F, Q, A } from './bindings.js'

export class Railway {
  static async create(source) {
    const { instance } = await WebAssembly.instantiate(
      source ?? (await (await fetch(new URL('game.wasm', import.meta.url))).arrayBuffer()),
    )
    const wasm = instance.exports
    wasm.__wasm_call_ctors?.()
    const rail = new Railway(wasm)
    rail.init()
    return rail
  }
  constructor(wasm) {
    this.wasm = wasm
    this.size = wasm.game_size()
    if (this.size !== F.Size)
      throw Error('The timetable and engine belong to different editions. Reload to update.')
    this.ptr = wasm.blood_alloc(this.size * 4, 16)
    this.tmp = wasm.blood_alloc(this.size * 4, 16)
    this.s = new Int32Array(wasm.memory.buffer, this.ptr, this.size)
    this.scratch = new Int32Array(wasm.memory.buffer, this.tmp, this.size)
    this.stops = Array.from({ length: F.Count + 1 }, (_, id) =>
      this.s.subarray(F.Home + id * F.Stride, F.Home + (id + 1) * F.Stride),
    )
  }
  init(seed = 0) {
    return this.wasm.game_init(this.ptr, this.size, seed)
  }
  step(ticks) {
    return this.wasm.game_step(this.ptr, this.size, ticks)
  }
  away(seconds) {
    return this.wasm.game_away(this.ptr, this.size, Math.min(seconds, 2147483647))
  }
  cmd(op, a = 0, b = 0, c = 0) {
    return this.wasm.game_command(this.ptr, this.size, op, a, b, c)
  }
  q(op, a = 0, b = 0, c = 0) {
    return this.wasm.game_query(this.ptr, this.size, op, a, b, c)
  }
  has(id) {
    return this.s[F.Part + id] === 1
  }
  snapshot() {
    return Array.from(this.s)
  }
  valid(data) {
    if (
      !Array.isArray(data) ||
      data.length !== this.size ||
      !data.every((x) => Number.isInteger(x) && x === (x | 0))
    )
      return false
    this.scratch.set(data)
    return this.wasm.game_validate(this.tmp, this.size) === 0
  }
  load(data) {
    if (!this.valid(data)) throw Error('This timetable is damaged or belongs to a different edition.')
    this.s.set(data)
  }
  // Show the effect of a new engine, policy or track on a real departure.
  forecast(id, group, value) {
    this.scratch.set(this.s)
    if (this.wasm.game_command(this.tmp, this.size, A.Configure, id, group, value)) return null
    const query = (op) => this.wasm.game_query(this.tmp, this.size, op, id, 0, 0)
    return { to: query(Q.Next), spaces: query(Q.Spaces), ticks: query(Q.Travel), speed: query(Q.Speed) }
  }
  // A small controlled experiment on a disposable copy. No time passes
  // in the real game and no fictional multiplier is shown in the shop.
  preview(part, seconds = 30) {
    const run = (buy) => {
      this.scratch.set(this.s)
      if (buy) {
        const price = this.q(Q.Quote, part)
        this.scratch[F.Sap] = Math.max(price, this.scratch[F.Sap])
        if (this.wasm.game_command(this.tmp, this.size, A.Buy, part, 0, 0)) return null
      }
      const query = (op) => this.wasm.game_query(this.tmp, this.size, op, 1, 0, 0)
      const stats = {
        speed: query(Q.Speed),
        spaces: query(Q.Spaces),
        reach: query(Q.Reach),
        platform: query(Q.Platform),
        rate: query(Q.Rate),
      }
      this.wasm.game_step(this.tmp, this.size, F.Hz * seconds)
      return {
        ...stats,
        loads: this.scratch[F.Loads] - this.s[F.Loads],
        earned: this.scratch[F.Earned] - this.s[F.Earned],
      }
    }
    return [run(false), run(true)]
  }
}
