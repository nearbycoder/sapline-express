// Project the Blood station positions into the cut tree. This module only
// changes the drawn positions. Freight distance and fares stay in Blood.
import { Q } from './bindings.js'
import { clamp } from './wood.js'

export function mapLayout(r, w, h, n, out = false) {
  const wide = w > 740,
    intro = n < 2,
    small = h <= 510
  const top = small ? 52 : wide ? 84 : 72
  const bot = small ? 73 : intro ? (wide ? 156 : 178) : wide ? 139 : 163
  const safe = Math.max(145, h - top - bot)
  const vertical = safe > w * (intro ? 0.86 : 1.1)
  const rx = Math.min(w * (wide ? 0.433 : 0.461), safe * (small ? 1.65 : 1.13))
  const ry = Math.min(safe * 0.485, w * (vertical ? 0.95 : 0.59))
  const b = { cx: w * 0.5, cy: top + safe * 0.5, rx, ry }
  const m = Math.min(rx, ry)
  const scale = clamp(m / 233, 0.54, 1.48)
  const a = clamp(Math.min(rx * 0.37, ry * 0.65), small ? 52 : 78, 222)
  const stage = n <= 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4
  // Allow room for station plates on compact almost-square cuts. The
  // underlying Blood distances never change when rotating a device.
  const crowded = stage === 4 && w < 520 && !vertical
  const compact = [
    [0, 0],
    [-0.535, 0.058],
    [0.219, 0.42],
    [-0.214, -0.392],
    [0.566, 0.041],
    [-0.25, 0.43],
    [0.247, -0.484],
    [-0.68, -0.318],
    [0.68, 0.34],
    [0, 0.73],
    [-0.721, 0.409],
    [0.67, -0.3],
    [0.017, -0.739],
  ]
  const pts = []
  for (let i = 0; i <= n; i++) {
    let x = (r.q(Q.X, i) - 500) / 513,
      y = (r.q(Q.Y, i) - 304) / 358
    if (stage === 1) {
      x = i === 1 ? -0.575 : 0.575
      y = vertical ? (i === 1 ? 0.27 : -0.29) : 0.04
    } else if (stage === 2) {
      x = [0.093, -0.54, 0.51, -0.2][i]
      y = [0.07, 0.19, 0.46, -0.455][i]
      if (n === 2) {
        x = [0.29, -0.55, 0.04][i]
        y = [-0.251, 0.043, 0.607][i]
      }
    } else if (stage === 3) {
      x *= 1.22
      y *= 1.22
    }
    if (crowded) {
      x = compact[i][0] + x * 0.028
      y = compact[i][1] + y * 0.028
    }
    if (vertical) [x, y] = [-y, x]
    if (stage === 1 && vertical) {
      x *= 1.19
      y *= 0.88
    }
    let width =
      stage === 1
        ? a
        : stage === 2
          ? clamp(m * 0.423, 51, 141)
          : stage === 3
            ? clamp(m * (wide ? 0.337 : 0.291), 39, 128)
            : clamp(m * (wide ? 0.251 : 0.223), 30, 94)
    if (i === 0) width *= 1.15
    if (stage === 4 && vertical) width *= 0.94
    pts.push({ x: b.cx + x * rx, y: b.cy + y * ry + width * 0.178, w: width })
  }
  const dest = vertical
    ? { x: w * 0.31, y: top + 25, w: 45 }
    : { x: w - (wide ? 62 : 39), y: b.cy - b.ry * 0.77, w: 45 }
  if (out) pts.push(dest)
  const sleeper = clamp(
    scale * (stage === 1 ? 1.36 : stage === 2 ? 1.04 : stage === 3 ? 0.86 : 0.73),
    0.42,
    1.85,
  )
  if (n >= 4) spacePlates(pts, n, w, h, top, bot)
  return { b, vertical, scale, sleeper, points: pts }
}

// Widths of the names in the bundled Fraunces face at 13px, without the
// surrounding trim. Keeping them here lets first paint match the final layout
// even if the browser has not finished painting the type.
const widths = [74, 64, 66, 44, 58, 58, 49, 63, 51, 56, 74, 75, 69, 51]
export function plateSize(i, n, w, h) {
  const tight = w <= 740 || h <= 510
  const font = tight ? 11 : n > 6 ? 13 : clamp(w * 0.0123, 13, 19)
  const trim = tight ? (n > 6 && w <= 365 ? 8 : h <= 510 ? 10 : 12) : n > 6 ? 14 : 22
  const text = i === n ? Math.max(widths[i], 66) : widths[i]
  return {
    width: Math.ceil((text * font) / 13 + trim),
    height: Math.ceil(font * 1.11) + (h <= 510 || w <= 365 ? 6 : 8),
  }
}
function spacePlates(pts, n, w, h, top, bot) {
  const boxes = pts.map((p, i) => plateSize(i, n, w, h))
  const edges = pts.map((p, i) => {
    const half = boxes[i].width / 2 + 5
    return [half, w - half, top + Math.min(26, p.w * 0.48), h - bot - boxes[i].height - 2]
  })
  // Seed offsets can put two mainline platforms nearly on top of one
  // another. Separate them on the gentlest axis, sharing the movement.
  // This runs at layout changes only, never as part of the traffic loop.
  for (let pass = 0; pass < 20; pass++) {
    let overlap = false
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        e = edges[i]
      a.x = clamp(a.x, e[0], e[1])
      a.y = clamp(a.y, e[2], e[3])
      for (let j = 0; j < i; j++) {
        const b = pts[j]
        const dx = a.x - b.x,
          dy = a.y - b.y
        const extra = (boxes[i].width + boxes[j].width) / 2 + 5 - Math.abs(dx)
        const rise = Math.max(boxes[i].height, boxes[j].height) + 6 - Math.abs(dy)
        if (extra <= 0.2 || rise <= 0.2) continue
        overlap = true
        if (extra <= rise * 1.65) {
          const d = (dx < 0 ? -1 : 1) * (extra + 0.2) * 0.5
          a.x += d
          b.x -= d
        } else {
          const d = (dy < 0 ? -1 : 1) * (rise + 0.2) * 0.5
          a.y += d
          b.y -= d
        }
      }
    }
    if (!overlap) break
  }
}
