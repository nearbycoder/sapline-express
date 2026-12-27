// Woodblock drawing primitives. The annual rings, bevel, cambium, scored
// bark, paper noise and sleeper marks are drawn at the current aspect ratio.
export const TAU = Math.PI * 2
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export function dice(seed = 815) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function oval(c, x, y, rx, ry, fill) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU)
  c.fill()
}
export function glow(c, x, y, r, tint) {
  if (r <= 0) return
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, tint)
  g.addColorStop(1, 'rgba(255,173,57,0)')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export function sprite(c, img, x, y, w, anchor = 0.5) {
  if (!img?.naturalWidth) return
  const h = (w * img.naturalHeight) / img.naturalWidth
  c.drawImage(img, x - w / 2, y - h * anchor, w, h)
}
export function woodPoint(b, a, r, j = 0) {
  const n =
    1 +
    0.017 * Math.cos(7 * a + 0.5) +
    0.016 * Math.sin(a * 4 + 1.2 + r) +
    0.01 * Math.sin(a * 13 - 1 + r * 0.47) +
    0.004 * Math.cos(22 * a + r * 3.6) +
    0.0025 * Math.sin(43 * a - j)
  return [
    b.cx + b.rx * (Math.cos(a) * n * r + 0.022 * (1 - r)),
    b.cy + b.ry * (Math.sin(a) * n * r + 0.045 * (1 - r)),
  ]
}
function trace(c, b, r, start = 0, sweep = TAU, j = 0) {
  const steps = Math.ceil(sweep * 56)
  c.beginPath()
  for (let i = 0; i <= steps; i++) {
    const a = start + (sweep * i) / steps
    const [x, y] = woodPoint(b, a, r, j)
    i ? c.lineTo(x, y) : c.moveTo(x, y)
  }
  if (sweep === TAU) c.closePath()
}
export function line(c, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function tone(c, b, colors) {
  c.save()
  c.translate(b.cx, b.cy)
  c.scale(b.rx, b.ry)
  const gradient = c.createRadialGradient(-0.09, -0.11, 0, 0, 0, 1.02)
  colors.forEach(([at, col]) => gradient.addColorStop(at, col))
  c.fillStyle = gradient
  c.fill()
  c.restore()
}
function grain(c, b, rand) {
  const r = Math.min(b.ry, b.rx)
  const f = clamp(r / 285, 0.58, 1.5)
  for (let ring = 0; ring < 36; ring++) {
    const u = 0.023 + 0.026 * ring + 0.004 * rand()
    trace(c, b, u, 0, TAU, ring)
    line(c, ring % 3 ? '#96421c2b' : '#7d2d1740', (1.5 + rand() * 4) * f)
    trace(c, b, u - 0.008, 0, TAU, ring)
    line(c, '#ffeb983d', 1.6 * f)
    for (let j = 0; j < 40; j++) {
      trace(c, b, u + rand() * 0.018, rand() * TAU, 0.02 + rand() * 0.63, rand() * 2)
      line(c, rand() > 0.52 ? '#87351a3d' : '#fff1a034', (0.32 + rand() * 1.29) * f)
    }
  }
  // With the grain and against it. Fine dotted vessels and chisel flecks.
  for (let i = 0; i < 5700; i++) {
    const a = rand() * TAU,
      d = 0.035 + Math.sqrt(rand()) * 0.93
    const [x, y] = woodPoint(b, a, d)
    c.fillStyle = rand() < 0.58 ? '#64171833' : '#fffad354'
    const w = rand() * 1.7 + 0.25
    c.fillRect(x, y, w * f, (0.6 + rand() * 0.9) * f)
  }
  for (let i = 0; i < 39; i++) {
    const a = (TAU * (i + 0.82 * rand())) / 39
    const len = 0.025 + rand() ** 4 * 0.17
    const [x, y] = woodPoint(b, a, 1)
    c.beginPath()
    c.moveTo(x, y)
    for (let j = 1; j <= 8; j++) {
      const p = woodPoint(b, a + 0.015 * (rand() - 0.5), 1 - (len * j) / 8)
      c.lineTo(...p)
    }
    c.lineTo(...woodPoint(b, a + 0.012, 1))
    c.fillStyle = '#68211773'
    c.fill()
  }
}
// Engraved leaves on trailing stems. They visually tie the individual
// doorways, lanterns and clumps of mushrooms to the bark.
function leaf(c, x, y, a, len, w, ink, vein, stroke) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(len * 0.18, -w, len * 0.77, -w * 0.64, len, 0)
  c.bezierCurveTo(len * 0.7, w * 0.73, len * 0.23, w, 0, 0)
  c.fillStyle = ink
  c.fill()
  if (stroke) line(c, stroke, 1.2)
  if (vein) {
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(len * 0.86, 0)
    for (let i = 1; i < 4; i++) {
      const u = len * 0.187 * i
      for (let j of [-1, 1]) {
        c.moveTo(u, 0)
        c.lineTo(u + len * 0.18, w * j * 0.39)
      }
    }
    line(c, vein, Math.max(0.4, len * 0.032))
  }
  c.restore()
}
function ground(c, b, angle, size, season, rand) {
  const [x, y] = woodPoint(b, angle, 0.99)
  const hue = [
    ['#194447', '#36775b', '#448873'],
    ['#2c554a', '#4b7849', '#699445'],
    ['#763625', '#ab4d23', '#c06a25'],
    ['#1e4451', '#436f77', '#598e89'],
    ['#21434b', '#29716a', '#5a8757'],
  ][season]
  c.save()
  c.translate(x + size * 0.045, y + size * 0.16)
  oval(c, 0, 0, size * 0.597, size * 0.144, '#2b142a4d')
  c.rotate(Math.atan2(b.ry * Math.cos(angle), -b.rx * Math.sin(angle)))
  for (const side of [-1, 1]) {
    const n = 5 + Math.floor(rand() * 5)
    const d = size * (rand() * 0.24 + 0.71)
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(side * d * 0.4, size * 0.15, side * d, 0)
    line(c, '#201e25', size * 0.05)
    line(c, '#9a803f', size * 0.021)
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const a = side === 1 ? 0 : Math.PI
      const v = size * (0.18 + 0.105 * rand()) * (1 - 0.4 * t)
      leaf(
        c,
        t * side * d,
        size * 0.26 * t * (1 - t),
        a + side * (k % 2 ? 1 : -1) * (0.63 + 0.28 * rand()),
        v,
        v * 0.52,
        hue[k % 3],
        season === 3 ? '#d4eacb' : '#e1b759',
        '#10282c',
      )
    }
    for (let k = 0; k < 3; k++) {
      const t = 0.3 + 0.52 * rand()
      const bx = t * d * side,
        by = size * (rand() - 0.45) * 0.3
      oval(c, bx, by, size * 0.047, size * 0.055, '#341c1c')
      oval(
        c,
        bx,
        by - size * 0.012,
        size * 0.034,
        size * 0.036,
        season === 3 ? '#d8f2ea' : k % 2 ? '#e25327' : '#f8b940',
      )
      oval(c, bx - size * 0.013, by - size * 0.028, size * 0.012, size * 0.014, '#fff1b1')
    }
  }
  c.restore()
}
function shadeBranches(c, b, rand) {
  c.save()
  c.globalAlpha = 0.115
  for (const [origin, sign] of [
    [-0.54, 1],
    [3.93, -1],
    [2.55, 1],
    [4.62, -1],
  ]) {
    const [x, y] = woodPoint(b, origin, 1.095)
    const a = origin + Math.PI + sign * 0.41,
      len = Math.min(b.rx, b.ry) * (0.78 + 0.19 * rand())
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(len * 0.55, -0.25 * len * sign, len, 0)
    line(c, '#31112a', len * 0.016)
    for (let i = 1; i < 22; i++) {
      const t = 0.11 + 0.04 * i
      const r = len * (0.27 - 0.135 * t) * (0.72 + 0.48 * rand())
      leaf(
        c,
        t * len,
        -0.5 * len * sign * t * (1 - t),
        sign * (i % 2 ? 1 : -1) * (0.58 + 0.67 * rand()),
        r,
        r * 0.55,
        '#421630',
      )
    }
    c.restore()
  }
  c.restore()
}
export function carve(c, b, images, season, rings, seed) {
  const rand = dice(179 + seed)
  const d = clamp(Math.min(b.ry, b.rx) * 0.15, 16, 56)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  // A dark relief, a carved bark skirt, two raised honey-coloured lips.
  c.save()
  c.translate(2, d)
  c.shadowColor = '#0c061dda'
  c.shadowBlur = 22
  c.shadowOffsetY = 14
  trace(c, b, 1.02)
  c.fillStyle = '#301f24'
  c.fill()
  c.restore()
  for (let i = 0; i < 188; i++) {
    const a = (i * TAU) / 188
    const n = 1.004 + rand() * 0.024
    const [x, y] = woodPoint(b, a, n)
    const [u, v] = woodPoint(b, a + 0.049, n)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 6, y + d * (0.88 + rand() * 0.22))
    c.lineTo(u + 4, v + d)
    c.lineTo(u, v)
    c.closePath()
    c.fillStyle = ['#58302b', '#65332a', '#8b4728', '#733520', '#904126'][Math.floor(rand() * 5)]
    c.fill()
    line(c, '#311922', 1.5)
    c.beginPath()
    c.moveTo(x + 3, y + 5)
    c.lineTo(x + 6, y + d * 0.79)
    line(c, '#efa34780', 1.4)
  }
  trace(c, b, 1.016)
  c.fillStyle = '#3a1b23'
  c.fill()
  line(c, '#211d22', 3)
  trace(c, b, 0.999)
  c.fillStyle = '#9b4a24'
  c.fill()
  line(c, '#bf6631', 2.5)
  trace(c, b, 0.967)
  tone(c, b, [
    [0, '#ffe199'],
    [0.33, '#f8c572'],
    [0.65, ['#e9a550', '#eba448', '#e0934d', '#db9864', '#e5a554'][season]],
    [0.85, '#c87235'],
    [1, '#a94f28'],
  ])
  line(c, '#ffbb5e', 4)
  c.save()
  c.clip()
  grain(c, b, rand)
  shadeBranches(c, b, rand)
  for (let i = 0; i < rings; i++) {
    const r = 0.85 - i * 0.15
    trace(c, b, r)
    line(c, '#80311787', 8)
    line(c, '#f8bd47', 5)
    line(c, '#ffe6a3', 1.8)
    for (let j = 0; j < 64; j++) {
      const a = (TAU * j) / 64
      const [x, y] = woodPoint(b, a, r)
      oval(c, x, y, 1.65, 1.65, '#bc6232')
    }
  }
  // Rosewood shadows fade gently across the cut surface.
  const shade = c.createLinearGradient(b.cx - b.rx, b.cy - b.ry, b.cx + b.rx, b.cy + b.ry)
  shade.addColorStop(0, '#fff7be50')
  shade.addColorStop(0.4, '#feab3800')
  shade.addColorStop(1, '#5c102631')
  c.fillStyle = shade
  c.fillRect(b.cx - b.rx, b.cy - b.ry, b.rx * 2, b.ry * 2)
  c.restore()
  for (let i = 0; i < 220; i++) {
    const a = TAU * rand()
    trace(c, b, 0.968 + rand() * 0.041, a, 0.013 + rand() * 0.11)
    line(c, rand() < 0.6 ? '#33131e70' : '#ef9e4699', 0.5 + rand() * 2.5)
  }
  // Wild garden at the rim. The playable cut remains clear.
  const edge = [
    [-0.48, 0, 0.76],
    [-0.13, 2, 0.85],
    [0.115, 1, 1.03],
    [0.32, 0, 0.72],
    [0.85, 2, 0.63],
    [1.05, 5, 0.78],
    [1.89, 0, 1.13],
    [2.14, 4, 0.95],
    [2.65, 2, 0.68],
    [2.85, 1, 0.84],
    [3.17, 3, 1.02],
    [3.73, 0, 0.86],
    [3.92, 2, 0.64],
    [4.33, 1, 0.75],
    [4.88, 2, 0.78],
    [5.43, 0, 0.84],
  ]
  const m = clamp(Math.min(b.rx, b.ry) * 0.32, 42, 128)
  for (const [angle, i, scale] of edge) {
    ground(c, b, angle, m * scale, season, rand)
  }
  for (const [angle, i, scale] of edge) {
    const [x, y] = woodPoint(b, angle, 0.989)
    const size = m * scale
    const img = images['verge-' + i]
    if (!img) continue
    c.save()
    c.translate(x, y)
    c.scale(Math.cos(angle) < 0 ? -1 : 1, 1)
    c.rotate(Math.cos(angle * 3) * 0.13)
    oval(c, 0, 7, size * 0.52, size * 0.126, '#43212762')
    c.shadowColor = '#27182477'
    c.shadowBlur = 4
    c.shadowOffsetX = 3
    c.shadowOffsetY = 4
    sprite(c, img, 0, size * 0.13, size, 0.77)
    if (i === 1 || i === 3 || i === 4) glow(c, 0, -size * 0.22, size * 0.45, '#ffe57555')
    c.restore()
  }
  c.restore()
}
