// The rolling save and the explicit undo slot are independent. An import is
// parsed, checksummed and validated in scratch memory before any replacement.
export const key = 'sapline.railway.v1'
const tag = 'Sapline Express / 1'
function check(text) {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  return (n >>> 0).toString(16).padStart(8, '0')
}
export function pack(r, paused = false, now = Date.now()) {
  const payload = { edition: tag, time: now, paused, railway: r.snapshot() }
  return JSON.stringify({ ...payload, check: check(JSON.stringify(payload)) })
}
export function unpack(r, text) {
  if (typeof text !== 'string' || text.length > 65536)
    throw Error('Choose a Sapline Express save under 64 KB.')
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw Error('This file isn’t a JSON timetable.')
  }
  if (data?.edition !== tag) throw Error('This ticket belongs to another edition.')
  const { edition, time, paused, railway } = data
  if (
    !Number.isSafeInteger(time) ||
    time < 0 ||
    typeof paused !== 'boolean' ||
    check(JSON.stringify({ edition, time, paused, railway })) !== data.check
  )
    throw Error('The save is incomplete or has been changed.')
  if (!r.valid(railway)) throw Error('The railway failed inspection. Your current line is safe.')
  return { time, paused, railway }
}
export class Saves {
  constructor(r, storage) {
    this.r = r
    // A full origin may reject writes while the player's timetable is
    // still readable. Keep that handle so they can resume and export.
    this.db = null
    this.writable = false
    try {
      this.db = storage ?? localStorage
      this.db.setItem(key + '.test', '1')
      this.db.removeItem(key + '.test')
      this.writable = true
    } catch {}
    this.conflict = false
  }
  get(suffix = '') {
    try {
      return this.db?.getItem(key + suffix) || ''
    } catch {
      return ''
    }
  }
  put(suffix, value) {
    if (!this.db) return false
    try {
      this.db.setItem(key + suffix, value)
      return true
    } catch {
      return false
    }
  }
  read() {
    for (const suffix of ['', '.previous', '.backup']) {
      const raw = this.get(suffix)
      if (!raw) continue
      try {
        return { ...unpack(this.r, raw), recovered: !!suffix }
      } catch {
        this.damaged = true
      }
    }
    return null
  }
  write(paused = false) {
    if (this.conflict || !this.db) return false
    const old = this.get()
    if (old && !this.damaged) this.put('.previous', old)
    const ok = this.put('', pack(this.r, paused))
    this.writable = ok
    if (ok) this.damaged = false
    return ok
  }
  previous() {
    return this.sessionBackup || this.get('.backup')
  }
  backup() {
    this.sessionBackup = pack(this.r, true)
    this.temporaryBackup = !this.put('.backup', this.sessionBackup)
    return !this.temporaryBackup
  }
  download(paused = false) {
    const url = URL.createObjectURL(new Blob([pack(this.r, paused)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'sapline-' + new Date().toISOString().slice(0, 10) + '.json'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
