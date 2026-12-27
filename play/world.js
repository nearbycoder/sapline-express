import { mapLayout } from './layout.js'
import { F, Q, U } from './bindings.js'
import { TAU, clamp, lerp, dice, sprite, oval, line, glow, carve } from './wood.js'
import { rail, track, train, railLine, chevrons } from './rail.js'

const art = [
  'robin-0',
  'robin-1',
  'robin-2',
  'beetle-0',
  'beetle-1',
  'beetle-2',
  'oren-talk',
  'oren-punch',
  'pip-point',
  'pip-whistle',
  'bud',
  'lever',
  'portal',
  'sap',
  'punch',
  'pip',
  'grove',
  'lamp',
  'crest',
  'bell',
  'ticket',
  'book',
  'fork',
  'watch',
  'can',
  'tools',
  ...['verge', 'engine', 'stop', 'wagon', 'oren', 'seed'].flatMap((name, j) =>
    Array.from({ length: [6, 6, 7, 6, 3, 3][j] }, (_, i) => name + '-' + (i + (j === 3 ? 1 : 0))),
  ),
]
export function images() {
  const imgs = {}
  return Promise.all(
    art.map(async (name) => {
      const img = new Image()
      img.src = new URL('../art/' + name + '.webp', import.meta.url)
      await img.decode()
      imgs[name] = img
    }),
  ).then(() => imgs)
}
const bg = (width, height, scale) => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  return [canvas, ctx]
}
const ease = (t) => t * t * (3 - 2 * t)
const blend = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t) })
export class World {
  constructor(canvas, r, assets) {
    this.canvas = canvas
    this.c = canvas.getContext('2d')
    this.r = r
    this.s = r.s
    this.images = assets
    this.now = 0
    this.reduced = false
    this.zoom = 1
    this.pan = { x: 0, y: 0 }
    this.motion = []
    this.selected = 0
    this.pick = null
    this.firstAt = null
    this.lastN = 0
    this.points = []
    this.current = []
    this.railKey = ''
    this.rng = dice(1204)
    this.motes = Array.from({ length: 82 }, () => [this.rng(), this.rng(), this.rng(), this.rng()])
    this.resize()
  }
  resize() {
    const { width: w, height: h } = this.canvas.getBoundingClientRect()
    const ratio = Math.min(devicePixelRatio || 1, w < 750 ? 2 : 1.65, Math.sqrt(3900000 / (w * h)))
    if (this.w === w && this.h === h && this.ratio === ratio) return
    this.canvas.width = Math.round(w * ratio)
    this.canvas.height = Math.round(h * ratio)
    this.ratio = ratio
    this.w = w
    this.h = h
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.boardKey = ''
    this.railKey = ''
    this.key = ''
    this.fit()
    this.layout(true)
  }
  fit() {
    this.zoom = 1
    this.pan.x = 0
    this.pan.y = 0
  }
  zoomTo(factor, anchor) {
    const prev = this.zoom
    this.zoom = clamp(factor, 1, 2.8)
    const f = this.zoom / prev
    const x = (anchor?.x ?? this.b.cx) - this.b.cx,
      y = (anchor?.y ?? this.b.cy) - this.b.cy
    this.shift((1 - f) * (x - this.pan.x), (1 - f) * (y - this.pan.y))
  }
  shift(x, y) {
    const l = (this.zoom - 1) * this.b.rx,
      h = (this.zoom - 1) * this.b.ry
    this.pan.x = clamp(this.pan.x + x, -l, l)
    this.pan.y = clamp(this.pan.y + y, -h, h)
  }
  locate(p) {
    const { cx, cy } = this.b
    return {
      x: cx + (p.x - cx) * this.zoom + this.pan.x,
      y: cy + (p.y - cy) * this.zoom + this.pan.y,
      w: p.w * this.zoom,
    }
  }
  focus(i) {
    if (!this.current[i]) return
    const point = this.locate(this.current[i])
    if (this.zoom > 1 && (point.x < 40 || point.x > this.w - 40 || point.y < 115 || point.y > this.h - 130))
      this.shift(this.b.cx - point.x, this.b.cy - point.y)
  }
  layout(force = false) {
    const s = this.s,
      r = this.r,
      w = this.w,
      h = this.h,
      n = s[F.Grown]
    const intro = s[F.Phase] === F.Idle || n < 2
    const out = s[F.Phase] === F.Outbound
    const key = [n, w, h, s[F.Seed], intro, s[F.Season], out].join()
    if (!force && this.key === key) return
    const { b, points: pts, vertical, scale, sleeper } = mapLayout(r, w, h, n, out)
    const { rx, ry } = b
    this.b = b
    this.scale = scale
    this.vertical = vertical
    this.intro = intro
    this.sleeper = sleeper
    this.from = this.current
    this.changed = force || this.reduced || !this.lastN ? this.now - 1200 : this.now
    this.points = pts
    this.lastN = n
    this.key = key
    this.railKey = ''
    if (!force && this.zoom !== 1) this.fit()
    const boardKey = [w, h, rx, ry, b.cy, s[F.Season], s[F.Seed]].join()
    if (boardKey !== this.boardKey) {
      const [canvas, c] = bg(w, h, this.ratio)
      carve(c, b, this.images, s[F.Season], s[F.Season], s[F.Seed])
      this.boardKey = boardKey
      this.board = canvas
    }
    this.reposition()
  }
  reposition() {
    const t = this.reduced ? 1 : ease(clamp((this.now - this.changed) / 880, 0, 1))
    if (t >= 1 && this.current === this.points) return
    this.current =
      t < 1
        ? this.points.map((p, i) => blend(this.from[i] || { ...p, w: p.w * 0.35, y: p.y + 18 }, p, t))
        : this.points
    const { cx, cy, rx, ry } = this.b
    this.handle = this.vertical
      ? { x: cx + rx * 0.431, y: cy - ry * 0.025, w: clamp(rx * 0.41, 52, 94) }
      : { x: cx + rx * 0.08, y: cy - ry * 0.21, w: clamp(ry * 0.38, 53, 115) }
  }
  cacheRails() {
    const r = this.r,
      s = this.s
    const key = [this.key, s[F.Grown], s[F.Phase], s[F.Stop], s[F.Choice]]
    for (let i = 1; i <= s[F.Grown]; i++) {
      const z = r.stops[i]
      const legacy = z[F.Span] && z[F.To] !== z[F.Out] - 1 && z[F.To] !== z[F.Alt] - 1
      key.push(z[F.Out], z[F.Alt], z[F.Grade], legacy ? z[F.To] : -1, legacy ? z[F.Freight] : -1)
    }
    key.push(+r.has(U.Oak), +r.has(U.Bridge))
    if (this.current !== this.points) key.push(this.now)
    const k = key.join()
    if (this.railKey === k) return
    this.railKey = k
    this.paths = {}
    this.lines = []
    if (!this.layer || this.layer.width !== this.canvas.width || this.layer.height !== this.canvas.height) {
      ;[this.layer, this.brush] = bg(this.w, this.h, this.ratio)
    }
    const c = this.brush
    c.clearRect(0, 0, this.w, this.h)
    const add = (id, dest, g, secondary = false, legacy = false) => {
      const p = this.path(id, dest)
      track(c, p, g, !secondary, this.images, legacy)
      if (!legacy) this.lines.push({ p, id, dest, g, secondary })
    }
    for (let j = 0; j < s[F.Season]; j++) add(s[F.Rings + j], s[F.RingTo + j], 0, false, true)
    for (let i = 1; i <= s[F.Grown]; i++) {
      const z = r.stops[i],
        dest = z[F.To]
      if (z[F.Span] && dest !== z[F.Out] - 1 && dest !== z[F.Alt] - 1) add(i, dest, z[F.Freight], true)
      if (z[F.Alt]) add(i, z[F.Alt] - 1, r.q(Q.Track, i, z[F.Alt] - 1), true)
      if (z[F.Out]) add(i, z[F.Out] - 1, r.q(Q.Track, i, z[F.Out] - 1))
    }
    if (s[F.Phase] === F.Outbound) {
      for (let j = 0; j <= s[F.Stop]; j++) {
        const a = r.q(Q.Checkpoint, j),
          b = r.q(Q.Checkpoint, j + 1)
        const p = this.path(a, b)
        railLine(c, p, '#ffc440', 24 * this.sleeper)
        track(c, p, 2, true, this.images)
      }
    }
  }
  path(a, b) {
    const k = a + ',' + b
    return (this.paths[k] ??= rail(this.current, a, b, this.sleeper, this.intro))
  }
  sparkle(id, color = '#fffac4', count = 18) {
    const p = this.current[id] || this.b
    if (this.reduced) return
    for (let i = 0; i < count; i++) {
      const a = this.rng() * TAU,
        d = this.rng() * 58 + 15
      const seed = this.s[F.Phase] === F.Planting
      this.motion.push({
        x: seed ? this.w * 0.5 : p.x || p.cx,
        y: seed ? this.h * 0.49 : (p.y || p.cy) - 32,
        vx: Math.cos(a) * d,
        vy: Math.sin(a) * d - 45,
        at: this.now,
        color,
      })
    }
  }
  paid(dest, value, bonus) {
    const p = this.current[dest]
    if (!p || !value) return
    // One legible receipt per platform. Closely spaced payments accumulate
    // into the same ticket while several trains unload side by side.
    const receipt = this.motion.find((m) => m.label && m.dest === dest && this.now - m.at < 820)
    if (receipt) {
      receipt.total += value
      receipt.bonus += bonus
      receipt.label = '+' + receipt.total
    } else
      this.motion.push({
        x: p.x,
        y: p.y - p.w * 0.72,
        at: this.now,
        label: '+' + value,
        total: value,
        dest,
        bonus,
      })
    this.sparkle(dest, '#fff7ad', 3)
  }
  effects(c) {
    this.motion = this.motion.filter((m) => this.now - m.at < (m.label ? 1350 : 920)).slice(-150)
    for (const m of this.motion) {
      const t = clamp((this.now - m.at) / (m.label ? 1350 : 920), 0, 1)
      c.save()
      c.globalAlpha = clamp((1 - t) * 3, 0, 1)
      if (m.label) {
        const y = m.y - (this.reduced ? 10 : Math.sqrt(t) * 45)
        c.font = 'bold ' + clamp(this.scale * 20, 15, 25) + 'px "Barlow",sans-serif'
        c.textAlign = 'center'
        c.lineWidth = 4
        c.lineJoin = 'round'
        c.strokeStyle = '#512619'
        const plus = m.bonus && this.w >= 700 && this.h >= 500 ? ' +' + m.bonus : ''
        const dx = plus ? c.measureText(plus).width / 2 + 6 : 0
        c.strokeText(m.label, m.x - dx, y)
        c.fillStyle = '#fff8b4'
        c.fillText(m.label, m.x - dx, y)
        if (plus) {
          const x = m.x + c.measureText(m.label).width / 2
          c.strokeStyle = '#14413a'
          c.strokeText(plus, x, y)
          c.fillStyle = '#daff9e'
          c.fillText(plus, x, y)
          const edge = x + dx - 3
          c.beginPath()
          c.moveTo(edge, y - 2)
          c.quadraticCurveTo(edge - 5, y - 13, edge + 11, y - 16)
          c.quadraticCurveTo(edge + 13, y - 4, edge, y - 2)
          c.lineWidth = 2
          c.stroke()
          c.fill()
        }
      } else {
        c.translate(m.x + m.vx * t, m.y + m.vy * t + 42 * t * t)
        c.rotate(t * 4)
        c.fillStyle = m.color
        c.fillRect(-1, -3, 2, 6)
        c.fillRect(-3, -1, 6, 2)
      }
      c.restore()
    }
  }
  sky(c) {
    const { w, h, images: imgs } = this
    const m = imgs.grove,
      a = Math.max(w / m.width, h / m.height)
    c.drawImage(m, (w - m.width * a) / 2, (h - m.height * a) / 2, m.width * a, m.height * a)
    c.fillStyle = ['#12182925', '#1c41132e', '#a8341245', '#121d5066', '#28144445'][this.s[F.Season]]
    c.fillRect(0, 0, w, h)
    if (this.reduced) return
    for (const [x, y, p, z] of this.motes) {
      const t = this.now / 1000
      const i = this.s[F.Season]
      const px = x * w + Math.cos(z * 36 + t * 0.32) * 21
      const py = i === 3 ? (y * h + t * (24 + 28 * z)) % h : h * y + Math.sin(t * 0.49 + z * 20) * 20
      const glowSize = 2 + Math.sin(t * 1.13 + p * 15)
      c.globalAlpha = 0.38 + 0.47 * z
      if (i !== 3) glow(c, px, py, glowSize * 4, '#ffd46e85')
      oval(c, px, py, glowSize * (i === 3 ? 0.8 : 0.63), glowSize * 0.72, i === 3 ? '#fffbea' : '#fff39a')
    }
    c.globalAlpha = 1
  }
  station(c, i) {
    const { x, y, w } = this.current[i],
      z = this.r.stops[i],
      s = this.s
    const on = i === 0 || z[F.Out],
      k = this.r.q(Q.Kind, i)
    const img = on ? this.images['stop-' + k] : this.images.bud
    const next = s[F.Phase] === F.Outbound && this.r.q(Q.Checkpoint, s[F.Stop] + 1) === i
    const target =
      this.pick && i !== this.pick.id && this.r.q(Q.RouteCheck, this.pick.id, i, this.pick.alt) === 0
    const stamp = s[F.Phase] === F.Lanterns && i && s[F.Stamps] & (1 << i)
    const selected = this.selected === i && this.selected > 0
    const pulse = this.reduced ? 1 : Math.sin(this.now * 0.004) * 0.5 + 0.5
    c.save()
    if (next || !on || target || selected || stamp) {
      const col = next || !on ? '#fff681' : stamp || target ? '#caffcc' : '#fff4b3'
      glow(c, x, y - w * 0.35, w * (0.99 + pulse * 0.12), col + 'da')
      oval(c, x, y, w * 0.66 + 3, w * 0.19, '#6c3b2373')
      line(c, col, 3.6)
      if (!on || next) {
        c.beginPath()
        c.arc(x, y - w * 0.34, w * (0.68 + pulse * 0.07), 0, TAU)
        c.setLineDash([4, 7])
        line(c, col, 2.6)
        c.setLineDash([])
      }
    }
    oval(c, x + 2, y + 4, w * 0.55, w * 0.16, '#5c271e5e')
    oval(c, x + 1, y + 1, w * 0.492, w * 0.12, '#49231f80')
    c.shadowColor = '#35161568'
    c.shadowBlur = 4
    c.shadowOffsetY = 3
    sprite(c, img, x, y + 2, w * (on ? 1 : 0.81), 0.952)
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    if (on && k === 5 && w * this.zoom >= 41) {
      const wave = z[F.Span] && !z[F.Return] && z[F.Elapsed] < 20
      const pose = this.reduced ? 0 : wave ? 1 : z[F.Queue] > 1 ? 2 : 0
      const wide = pose === 1 ? 0.53 : 0.47
      oval(c, x - w * 0.453, y, w * 0.2, w * 0.058, '#361e32af')
      sprite(c, this.images['beetle-' + pose], x - w * 0.453, y, w * wide, 0.98)
    }
    if (stamp) {
      const size = clamp(w * 0.5, 22, 36)
      glow(c, x, y - w * 0.7, size * 1.33, '#fff27fe0')
      sprite(c, this.images.lamp, x, y - w * 0.64, size, 0.76)
    }
    if (on) glow(c, x - w * 0.391, y - w * 0.386, w * (0.12 + 0.04 * pulse), '#ffde62d6')
    if (!this.reduced && on && w > 40 && (k === 0 || k === 3 || k === 4)) {
      for (let j = 0; j < 3; j++) {
        const t = (this.now / 3300 + i * 0.33 + j * 0.333) % 1
        c.globalAlpha = (1 - t) * 0.49
        oval(
          c,
          x + w * (0.05 + Math.sin(t * 4 + i) * 0.06),
          y - w * (0.68 + t * 0.39),
          w * (0.019 + t * 0.044),
          w * (0.023 + t * 0.04),
          '#fff1cf',
        )
      }
    }
    c.restore()
  }
  rolling(c, fraction) {
    const { r, s } = this
    const opening = s[F.Phase] === F.Idle
    if (s[F.Phase] === F.Outbound) {
      const k = s[F.Stop],
        a = r.q(Q.Checkpoint, k),
        b = r.q(Q.Checkpoint, k + 1)
      const p = this.path(a, b),
        t = s[F.Journey] ? ease((60 - s[F.Journey] + fraction) / 60) : 0.01
      const info = {
        t,
        w: clamp(this.scale * 103, 55, 120),
        back: false,
        goods: [
          [2, 1],
          [5, 3],
          [4, 6],
        ][s[F.Choice] - 1],
        grade: 2,
        e: 5,
      }
      train(c, this, p, info)
      return
    }
    for (let i = 1; i <= s[F.Grown]; i++) {
      const z = r.stops[i]
      if (!z[F.Span] && !(opening && i === 1)) continue
      const p = this.path(i, z[F.To])
      const e = z[F.Class],
        back = !!z[F.Return]
      const w = clamp(
        this.current[i].w * (this.intro ? 0.79 : 0.82),
        this.intro ? 57 : 23,
        this.intro ? 157 : 107,
      )
      const pos = clamp((z[F.Elapsed] + fraction) / (z[F.Span] || 1), 0, 1)
      const start = this.vertical && this.w < 365 ? 0.5 : 0.385
      const t = opening
        ? start
        : back
          ? 0.96 - pos * 0.91
          : this.intro
            ? start + (0.98 - start) * pos
            : 0.045 + 0.908 * pos
      const goods = opening ? [1, 1] : []
      if (!opening && !back) {
        for (let j = 1; j <= s[F.Grown]; j++) if (z[F.Stow + j]) goods.push(r.q(Q.Kind, j))
        while (goods.length > 0 && goods.length < Math.min(4, z[F.Load])) goods.push(goods[0])
      }
      train(c, this, p, { t, w, e, back, goods, grade: z[F.Freight], parked: opening })
    }
  }
  dispatch(c) {
    for (const route of this.lines) {
      const { id, dest, p } = route
      const z = this.r.stops[id]
      if (!z[F.Alt] && !this.s[F.Pigment]) continue
      if (this.r.q(Q.Next, id) !== dest) continue
      c.save()
      c.lineCap = 'round'
      c.globalAlpha = 0.68
      if (this.s[F.Pigment]) {
        c.setLineDash([5, 7])
        c.lineDashOffset = this.reduced ? 0 : -this.now / 53
        railLine(c, p, '#f7ffb8', 3)
        c.setLineDash([])
      }
      chevrons(c, p, 0.44)
      c.restore()
    }
    if (this.pick) {
      const { id, alt } = this.pick
      for (let j = 0; j <= this.s[F.Grown]; j++) {
        if (j === id || this.r.q(Q.RouteCheck, id, j, alt) !== 0) continue
        const p = this.path(id, j)
        c.save()
        c.lineCap = 'round'
        c.setLineDash([6, 9])
        c.lineDashOffset = this.reduced ? 0 : -this.now / 48
        railLine(c, p, '#463725bb', 6)
        railLine(c, p, '#ddffb4', 3)
        c.setLineDash([])
        chevrons(c, p, 0.58)
        c.restore()
      }
    }
  }
  nest(c) {
    const { w, h, images: imgs, s } = this
    const small = h < 510
    const area = h - (small ? 129 : 230),
      middle = h * 0.46
    const size = Math.min(w * 0.87, Math.max(110, area * 0.8))
    const bottom = middle + size * 0.455
    const step = s[F.Germ],
      left = s[F.Journey]
    const u = this.reduced ? 1 : clamp(1 - left / [1, 30, 44, 90][step], 0, 1)
    const stage = step === 3 ? (u < 0.25 ? 1 : 2) : step === 2 && u > 0.48 ? 1 : 0
    const img = imgs['seed-' + stage]
    const span = size * [0.8, 0.81, 0.91][stage]
    const height = (span * img.naturalHeight) / img.naturalWidth
    const floor = bottom - (stage === 0 ? size * 0.14 : 0)
    const x = w / 2
    const t = this.reduced ? 0 : this.now / 1000
    c.save()
    const wash = c.createRadialGradient(x, middle, 1, x, middle, 1.2 * size)
    wash.addColorStop(0, '#f8c476aa')
    wash.addColorStop(0.7, '#11232d71')
    wash.addColorStop(1, '#0a1525cd')
    c.fillStyle = wash
    c.fillRect(0, 0, w, h)
    if (step === 3) {
      for (let j = 0; j < 17; j++) {
        const a = (TAU * j) / 17 + t * 0.048
        c.beginPath()
        c.moveTo(x, middle)
        c.lineTo(x + size * 1.8 * Math.cos(a), middle + size * 1.8 * Math.sin(a))
        c.lineTo(x + size * 1.8 * Math.cos(a + 0.14), middle + size * 1.8 * Math.sin(a + 0.14))
        c.closePath()
        c.globalAlpha = 0.24 * u
        c.fillStyle = wash
        c.fill()
      }
      c.globalAlpha = 1
    }
    if (step === 2 && u < 0.8) {
      for (let j = 0; j < 22; j++) {
        const v = clamp(u * 2 - j / 35, 0, 1)
        if (v <= 0 || v >= 1) continue
        const xx = x + size * (0.32 * (1 - v) + 0.115 * Math.cos(j * 1.93))
        const yy = middle - size * 0.46 + v * v * size * 0.61
        c.globalAlpha = 1 - v
        oval(c, xx, yy, size * 0.009, size * 0.018, '#b1f9ff')
      }
      c.globalAlpha = 1
    }
    glow(c, x, middle, size * 0.88, '#ffce77ce')
    oval(c, x, floor, span * 0.505, span * 0.065, '#13112170')
    c.save()
    c.shadowColor = '#0810268a'
    c.shadowBlur = 16
    c.shadowOffsetY = 7
    const rise = step === 1 ? Math.sin(u * Math.PI) * size * 0.055 : 0
    sprite(c, img, x, floor + rise, span, 0.98)
    c.restore()
    if (stage === 2) {
      const pos = x + span * 0.29
      glow(c, pos - span * 0.047, floor - height * 0.434, span * 0.135, '#ffdb5dc4')
      const perch = floor - height * 0.78
      if (u > 0.75 || this.reduced) sprite(c, imgs['robin-0'], pos, perch, span * 0.19, 0.92)
      else if (u > 0.25) {
        const v = ease((u - 0.25) * 2)
        sprite(
          c,
          imgs['robin-' + (1 + (Math.floor(t * 7) % 2))],
          pos + (1 - v) * w * 0.56,
          perch - size * 0.25 * Math.sin(v * Math.PI),
          span * 0.19,
          0.92,
        )
      }
    }
    if (!this.reduced)
      for (let i = 0; i < 36; i++) {
        const [r, y, z] = this.motes[i]
        const v = (y + t * (0.12 + 0.19 * z)) % 1
        const a = r * TAU + 0.9 * v
        c.globalAlpha = Math.sin(v * Math.PI)
        const xx = x + Math.cos(a) * span * 0.63 * (0.77 + z * 0.24),
          yy = floor - v * size * 1.16
        glow(c, xx, yy, size * 0.03, '#fff8a8c9')
        oval(c, xx, yy, 1.6, 1.6, '#fff9bf')
      }
    c.restore()
    this.effects(c)
  }
  robin(c) {
    if (this.reduced || this.s[F.Season] === 3) return
    const { cx, cy, rx, ry } = this.b
    const time = this.now / 1000
    const u = (time % 29) / 29
    if (u < 0.34 || u > 0.66) return
    const t = (u - 0.34) / 0.32,
      sz = clamp(this.scale * 52, 32, 88)
    const x = cx + rx * 1.9 * (1 - 2 * t),
      y = cy - ry * (0.77 + 0.13 * Math.cos(t * TAU * 1.5)) + Math.cos(time * 3.4) * 5
    oval(c, x + 8, y + sz * 0.6, sz * 0.38, sz * 0.1, '#4d242544')
    sprite(c, this.images['robin-' + (1 + (Math.floor(time * 7) % 2))], x, y, sz, 0.68)
  }
  draw(now, fraction = 0) {
    this.now = now
    this.layout()
    this.reposition()
    const c = this.c,
      s = this.s
    c.clearRect(0, 0, this.w, this.h)
    this.sky(c)
    if (s[F.Phase] === F.Planting || s[F.Phase] === F.Ending) {
      this.nest(c)
      return
    }
    this.cacheRails()
    c.save()
    const b = this.b
    c.translate(this.pan.x + b.cx, this.pan.y + b.cy)
    c.scale(this.zoom, this.zoom)
    c.translate(-b.cx, -b.cy)
    c.drawImage(this.board, 0, 0, this.w, this.h)
    if (s[F.Frost]) {
      c.fillStyle = '#b1e7ff32'
      c.fillRect(0, 0, this.w, this.h)
    }
    if (s[F.Rush]) {
      glow(c, b.cx, b.cy, b.rx, '#ffed7d49')
      if (!this.reduced) {
        for (let j = 0; j < 40; j++) {
          let [x, y, n] = this.motes[j]
          const a = TAU * x + this.now * 0.00052
          glow(c, b.cx + Math.cos(a) * b.rx * y, b.cy + Math.sin(a) * b.ry * y, 5 + n * 12, '#fffaa6cd')
        }
      }
    }
    c.drawImage(this.layer, 0, 0, this.w, this.h)
    if (s[F.Phase] === F.Lanterns || s[F.Phase] === F.Outbound) {
      c.fillStyle = s[F.Phase] === F.Outbound ? '#0e245371' : '#11275066'
      c.fillRect(0, 0, this.w, this.h)
      glow(c, b.cx, b.cy, b.ry * 0.69, '#ffdf9a8f')
    }
    if (s[F.Phase] === F.Outbound) {
      const sky = this.current[13]
      glow(c, sky.x, sky.y - 16, 55, '#ffe779ed')
      sprite(c, this.images.crest, sky.x, sky.y, sky.w, 0.94)
    } else this.dispatch(c)
    for (let i = 0; i <= s[F.Grown]; i++) this.station(c, i)
    this.rolling(c, fraction)
    if (s[F.Phase] <= F.Running || s[F.Phase] === F.Free) this.robin(c)
    this.effects(c)
    c.restore()
  }
}
