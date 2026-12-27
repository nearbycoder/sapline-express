import { clamp, lerp, TAU, line, oval, glow, sprite } from './wood.js'

// A cubic rail with a cumulative arc-length table. Every coupler and wheel
// samples the same path by distance, including through tight bends.
export function rail(points, id, dest, scale, first = false) {
  const a = points[id],
    b = points[dest],
    dx = b.x - a.x,
    dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1,
    ux = dx / len,
    uy = dy / len
  let bend = clamp(len * 0.16, 11, 86) * (id % 2 ? 1 : -1),
    best = Infinity
  if (first) bend = Math.min(105, len * 0.27)
  else
    for (const m of [1, -1, 1.8, -1.8, 0.3, -0.3, 2.5, -2.5]) {
      const turn = clamp(len * 0.18, 10, 74) * m * (id % 2 ? 1 : -1)
      let cost = Math.abs(m - 1) * 0.5
      for (let j = 0; j < points.length; j++) {
        if (j === id || j === dest || !points[j]) continue
        const { x, y, w } = points[j],
          px = x - a.x,
          py = y - a.y - w * 0.18
        const t = (px * ux + py * uy) / len
        if (t < 0 || t > 1) continue
        const offset = -px * uy + py * ux
        const gap = Math.abs(offset - 3 * turn * t * (1 - t))
        cost += Math.max(0, w * 0.6 + 6 - gap)
      }
      if (cost < best) {
        best = cost
        bend = turn
      }
    }
  const pts = [],
    steps = Math.ceil(len / 5) + 10
  let length = 0
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      r = 3 * t * (1 - t) * bend
    const x = a.x + dx * t - uy * r,
      y = a.y + dy * t + ux * r
    const tx = dx - uy * 3 * (1 - 2 * t) * bend,
      ty = dy + ux * 3 * (1 - 2 * t) * bend
    if (i) length += Math.hypot(x - pts.at(-1).x, y - pts.at(-1).y)
    pts.push({ x, y, angle: Math.atan2(ty, tx), d: length })
  }
  const at = (t) => {
    const d = clamp(t, 0, 1) * length
    let l = 0,
      h = pts.length - 1
    while (h > l + 1) {
      const i = (l + h) >> 1
      if (pts[i].d < d) l = i
      else h = i
    }
    const p = pts[l],
      q = pts[h],
      u = (d - p.d) / (q.d - p.d || 1)
    let delta = q.angle - p.angle
    if (delta > Math.PI) delta -= TAU
    if (delta < -Math.PI) delta += TAU
    return { x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u), angle: p.angle + delta * u }
  }
  return { pts, length, at, scale }
}
export function railLine(c, p, color, width, offset = 0, from = 0, to = 1) {
  c.beginPath()
  for (let i = 0; i < p.pts.length; i++) {
    const dot = p.pts[i],
      t = dot.d / p.length
    if (t < from || t > to) continue
    c.lineTo(dot.x - Math.sin(dot.angle) * offset, dot.y + Math.cos(dot.angle) * offset)
  }
  line(c, color, width)
}
function trestle(c, p, s) {
  c.save()
  c.lineJoin = 'round'
  const bars = Math.max(3, Math.round(p.length / (46 * s)))
  for (let i = 0; i < bars; i++) {
    const a = p.at(i / bars),
      b = p.at((i + 1) / bars)
    const height = 10 + Math.sin((i / bars) * Math.PI) * 16
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(a.x - 2, a.y + height * s)
    c.lineTo(b.x, b.y)
    c.moveTo(a.x, a.y)
    c.lineTo(b.x - 2, b.y + height * s)
    line(c, '#40202a', 7 * s)
    line(c, '#ad562b', 4 * s)
    line(c, '#f4ae5b', 1.5 * s)
  }
  railLine(c, p, '#48222b', 24 * s)
  railLine(c, p, '#a34a24', 21 * s)
  railLine(c, p, '#ffc169', 2 * s, -10 * s)
  railLine(c, p, '#ffc169', 2 * s, 10 * s)
  c.restore()
}
export function track(c, p, grade, active, images, memory = false) {
  const s = p.scale
  c.save()
  c.lineJoin = 'round'
  if (memory) {
    railLine(c, p, '#fff7acb0', 16 * s)
    railLine(c, p, '#b960284f', 10 * s)
    c.restore()
    return
  }
  if (grade === 2) trestle(c, p, s)
  if (grade === 1) {
    railLine(c, p, '#5d362e7d', 12 * s)
    c.setLineDash([4 * s, 6 * s])
    railLine(c, p, '#a9fff1', 3 * s)
    c.setLineDash([])
  }
  if (!active) c.globalAlpha = 0.74
  const stretches =
    grade === 1
      ? [
          [0, 0.25],
          [0.75, 1],
        ]
      : [[0, 1]]
  for (const [f, t] of stretches) {
    const stripe = (col, w, off = 0) => railLine(c, p, col, w * s, off * s, f, t)
    c.save()
    c.translate(1 * s, 3 * s)
    stripe('#5f271f60', 16)
    c.restore()
    stripe('#3b2225', 14)
    stripe('#bc7541', 12)
    const bars = Math.ceil(((t - f) * p.length) / (11 * s))
    for (let i = 0; i <= bars; i++) {
      const a = p.at(f + (i / bars) * (t - f))
      c.save()
      c.translate(a.x, a.y)
      c.rotate(a.angle)
      c.scale(s, s)
      c.fillStyle = '#4c2623'
      c.fillRect(-3.4, -10, 6.8, 20)
      c.fillStyle = i % 3 ? '#9f542d' : '#b86936'
      c.fillRect(-2.4, -8.8, 4.8, 17.6)
      c.fillStyle = '#efae60'
      c.fillRect(-2.5, -8.6, 1.35, 17.2)
      c.restore()
    }
    for (const side of [-5, 5]) {
      stripe('#341c21', 3.6, side)
      stripe(active ? '#f9cb71' : '#ba9359', 2.1, side - 0.35)
      stripe(active ? '#fff1bc' : '#ead6a9', 0.88, side - 1)
    }
  }
  if (grade === 1)
    for (const t of [0.245, 0.755]) {
      const a = p.at(t)
      sprite(c, images.portal, a.x, a.y + 4 * s, 37 * s, 0.93)
    }
  c.restore()
}
export function chevrons(c, p, t, back = false, color = '#fff5bf') {
  const pos = p.at(t),
    s = p.scale
  c.save()
  c.translate(pos.x, pos.y)
  c.rotate(pos.angle + (back ? Math.PI : 0))
  c.scale(s, s)
  c.beginPath()
  c.moveTo(-3, -4)
  c.lineTo(3, 0)
  c.lineTo(-3, 4)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  line(c, '#41201b', 4)
  line(c, color, 2.5)
  c.restore()
}

const hubs = [
  [-0.221, -0.1, 0.075],
  [-0.105, -0.11, 0.063],
  [-0.1, -0.081, 0.07],
  [-0.1, -0.093, 0.074],
  [-0.05, -0.09, 0.064],
  [-0.13, -0.088, 0.075],
]
function car(c, view, path, t, size, img, engine, back, alpha, motion) {
  const pos = path.at(t),
    dx = Math.cos(pos.angle),
    dy = Math.sin(pos.angle)
  const facing = (back ? -1 : 1) * (dx < 0 ? -1 : 1)
  let angle = Math.atan2(dy * Math.sign(dx || 1), Math.abs(dx))
  // The wood is upright like a theatre set. Limit the pitch of the
  // side-on miniature so it stays upright on a nearly vertical track.
  angle = clamp(angle, -0.72, 0.72)
  c.save()
  c.globalAlpha *= alpha
  c.translate(pos.x, pos.y)
  oval(c, 1, 4, size * 0.52, size * 0.096, '#35122661')
  c.rotate(angle)
  c.scale(facing, 1)
  if (engine >= 0) {
    const grad = c.createLinearGradient(size * 0.41, 0, size * 1.17, 0)
    grad.addColorStop(0, '#fffaafc2')
    grad.addColorStop(1, '#fff4a000')
    c.fillStyle = grad
    c.beginPath()
    c.moveTo(size * 0.38, -size * 0.245)
    c.lineTo(size * 1.14, -size * 0.51)
    c.lineTo(size * 1.14, -size * 0.02)
    c.fill()
  }
  sprite(c, img, 0, 2, size, 1)
  if (engine >= 0) {
    const [x, y, r] = hubs[engine]
    const phase = ((t * path.length) / Math.max(1, size * 0.061)) * facing
    const a = x * size + Math.cos(phase) * size * r * 0.55
    const b = y * size + Math.sin(phase) * size * r * 0.55
    if (motion && size > 37) {
      c.beginPath()
      c.moveTo(a, b)
      c.lineTo(a + size * 0.191, b)
      line(c, '#60271c', size * 0.035)
      line(c, '#ffcc5d', size * 0.021)
      oval(c, a, b, size * 0.029, size * 0.029, '#ffd873')
    }
    glow(c, size * 0.403, -size * 0.237, size * 0.25, '#fffac0bb')
  }
  c.restore()
  return pos
}
export function train(c, view, path, info) {
  const { e, t, back, goods, grade, parked = false } = info
  const imgs = view.images,
    w = info.w
  const idx = grade === 1 && t > 0.21 && t < 0.79
  const alpha = idx ? 0.18 : 1
  const dir = back ? -1 : 1
  const size = w * (e === 2 ? 1.1 : e === 1 ? 0.92 : 1)
  // Wagons are independently coupled along the same arc as the locomotive.
  const n = back ? 0 : Math.min(4, goods.length)
  for (let j = n - 1; j >= 0; j--) {
    const u = t - dir * ((size * 0.755 + j * size * 0.47) / path.length)
    if (u < -0.05 || u > 1.06) continue
    const a = grade === 1 && u > 0.21 && u < 0.79 ? 0.14 : 1
    car(
      c,
      view,
      path,
      u,
      size * 0.442,
      imgs['wagon-' + goods[j]],
      -1,
      back,
      a * clamp((u + 0.05) * 14, 0.15, 1),
      false,
    )
  }
  const pos = car(c, view, path, t, size, imgs['engine-' + e], e, back, alpha, !parked && !view.reduced)
  if (!view.reduced && !idx && size >= 19) {
    const time = view.now / 1000
    const facing = (Math.cos(pos.angle) < 0 ? -1 : 1) * dir
    for (let i = 0; i < 4; i++) {
      const k = (time * (parked ? 0.5 : 1.2) + i * 0.25) % 1
      const puff = path.at(t - (dir * k * size * (parked ? 0 : 0.51)) / path.length)
      const x = puff.x + size * (0.248 * facing + Math.sin(k * 4.3 + time * 2) * 0.05)
      const y = puff.y - size * (0.42 + k * 0.54)
      c.save()
      c.globalAlpha = 0.82 * (1 - k)
      const r = size * (0.044 + 0.09 * k)
      oval(c, x, y, r, r * 0.91, grade === 1 ? '#d2fffa' : e === 5 ? '#ffdf75' : '#fff3d2')
      oval(c, x + r * 0.56, y + r * 0.11, r * 0.69, r * 0.7, '#fff5e0')
      c.restore()
    }
  }
}
