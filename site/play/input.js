const focusables = 'button:not(:disabled),a[href],input:not([type="file"]):not(:disabled),[tabindex="0"]'
const visible = (el) => el.getClientRects().length && el.tabIndex >= 0 && !el.closest('[inert]')
const available = () =>
  [...(document.querySelector('dialog[open],main:not([hidden])')?.querySelectorAll(focusables) || [])].filter(
    visible,
  )
export function focusable() {
  const d = document.querySelector('dialog[open]')
  return d ? [...d.querySelectorAll(focusables)].filter(visible) : available()
}
export function aim(el, pad = false) {
  if (!el) return
  document.querySelector('.pad-focus')?.classList.remove('pad-focus')
  el.focus({ preventScroll: true })
  if (pad) el.classList.add('pad-focus')
  if (el.closest('dialog')) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function move(axis, dir, pad) {
  const all = focusable()
  const origin = document.activeElement
  if (!all.includes(origin))
    return aim(
      all.find((e) => e.dataset.primary != null) || all.find((e) => e.id === 'switch') || all[0],
      pad,
    )
  if (origin.matches('input[type="range"]') && axis === 'x') {
    if (dir > 0) origin.stepUp()
    else origin.stepDown()
    origin.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
  if (pad && origin.matches('input[type="number"]') && axis === 'x') {
    if (dir > 0) origin.stepUp()
    else origin.stepDown()
    origin.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
  const point = (e) => {
    const rect = e.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  }
  const a = point(origin)
  const other = axis === 'x' ? 'y' : 'x'
  const scores = all
    .filter((e) => e !== origin)
    .map((el) => {
      const p = point(el),
        fwd = (p[axis] - a[axis]) * dir,
        lateral = Math.abs(p[other] - a[other])
      return {
        el,
        score:
          fwd > 3 ? fwd + lateral * 0.9 + (lateral * lateral) / (fwd + 20) : 100000 + fwd + lateral * 2.7,
      }
    })
    .sort((a, b) => a.score - b.score)
  aim(scores[0]?.el, pad)
}
export function initInput(app) {
  const held = new Map(),
    desk = app.desk
  let padIndex = null,
    prompt = false
  const cycle = (step) => {
    const all = focusable()
    const i = all.indexOf(document.activeElement)
    aim(all[(i + step + all.length) % all.length], true)
  }
  const padButton = (k) => {
    app.sound.unlock()
    if (k === 'next' || k === 'prev') return cycle(k === 'next' ? 1 : -1)
    if (k === 'back') return app.back()
    if (k === 'pause') return app.action('pause')
    if (k === 'go') {
      const all = focusable()
      const e = all.includes(document.activeElement)
        ? document.activeElement
        : all.find((e) => e.dataset.primary != null) || all.find((e) => e.id === 'switch') || all[0]
      if (e) {
        aim(e, true)
        e.click()
      }
    } else if (k === 'up' || k === 'down') move('y', k === 'up' ? -1 : 1, true)
    else if (k === 'left' || k === 'right') move('x', k === 'left' ? -1 : 1, true)
    else if (!desk.open) app.action(k)
  }
  function padMode(on) {
    prompt = on
    const el = document.querySelector('#gamepad')
    el.hidden = !on
    el.textContent = 'D-pad · Move    A · Select    B · Back    X · Whistle    Y · Shop'
    document.body.classList.toggle('using-pad', on)
    if (!on) document.querySelector('.pad-focus')?.classList.remove('pad-focus')
  }
  window.addEventListener('gamepadconnected', (e) => {
    padIndex = e.gamepad.index
    padMode(true)
  })
  const disconnect = () => {
    if (padIndex === null) return
    held.clear()
    padIndex = null
    padMode(false)
    app.notify('Gamepad disconnected · Touch, mouse and keyboard are ready.')
  }
  window.addEventListener('gamepaddisconnected', (e) => {
    if (padIndex === e.gamepad.index) disconnect()
  })
  app.poll = (t) => {
    if (!navigator.getGamepads) return
    let pads
    try {
      pads = navigator.getGamepads()
    } catch {
      return
    }
    const pad = Array.from(pads).find((p) => p?.connected && (p.mapping === 'standard' || !p.mapping))
    if (!pad) {
      disconnect()
      return
    }
    padIndex = pad.index
    const pressed = (k) => pad.buttons[k]?.pressed || pad.buttons[k]?.value > 0.55
    const keys = {
      go: pressed(0),
      back: pressed(1),
      bell: pressed(2),
      shop: pressed(3),
      prev: pressed(4),
      next: pressed(5),
      pause: pressed(9),
      up: pressed(12) || pad.axes[1] < -0.62,
      down: pressed(13) || pad.axes[1] > 0.62,
      left: pressed(14) || pad.axes[0] < -0.62,
      right: pressed(15) || pad.axes[0] > 0.62,
    }
    for (const [k, on] of Object.entries(keys)) {
      if (!on) {
        held.delete(k)
        continue
      }
      const repeat = ['up', 'down', 'left', 'right', 'prev', 'next'].includes(k)
      if (!held.has(k) || (repeat && held.get(k) < t)) {
        if (!prompt) padMode(true)
        held.set(k, t + (held.has(k) ? 165 : 420))
        padButton(k)
      }
    }
  }
  document.addEventListener(
    'pointerdown',
    () => {
      app.sound.unlock()
      padMode(false)
    },
    { capture: true },
  )
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
    const k = e.key.toLowerCase()
    app.sound.unlock()
    padMode(false)
    if (k === 'escape') {
      e.preventDefault()
      if (!e.repeat) app.back()
      return
    }
    if (e.target.matches('input')) return
    if (k.startsWith('arrow')) {
      e.preventDefault()
      move(
        ['arrowup', 'arrowdown'].includes(k) ? 'y' : 'x',
        ['arrowleft', 'arrowup'].includes(k) ? -1 : 1,
        false,
      )
      return
    }
    if ((k === ' ' || k === 'enter') && e.target.closest('button,a')) {
      if (e.repeat) e.preventDefault()
      return
    }
    if (desk.open || e.repeat) return
    const actions = {
      u: 'shop',
      r: 'routes',
      b: 'bell',
      j: 'book',
      t: 'jobs',
      z: 'undo',
      p: 'pause',
      m: 'mute',
      '+': 'zoom-in',
      '=': 'zoom-in',
      '-': 'zoom-out',
      0: 'zoom-fit',
      ' ': 'guide',
      enter: 'guide',
    }
    if (actions[k]) {
      e.preventDefault()
      app.action(actions[k])
    }
  })
  document.addEventListener('focusin', (e) => {
    if (e.target.dataset.stop != null) app.world.focus(+e.target.dataset.stop)
  })
  const canvas = app.world.canvas,
    world = app.world
  const pointers = new Map()
  let separation = 0
  const spread = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!app.canZoom()) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 2) separation = spread()
  })
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 2) {
      const next = spread()
      if (separation > 0) world.zoomTo((world.zoom * next) / separation)
      separation = next
    } else if (pointers.size === 1) world.shift(e.clientX - prev.x, e.clientY - prev.y)
    app.redraw = true
  })
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(ev, (e) => pointers.delete(e.pointerId))
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!app.canZoom() || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      world.zoomTo(world.zoom * Math.exp(-e.deltaY * 0.0018), { x: e.clientX, y: e.clientY })
      app.redraw = true
    },
    { passive: false },
  )
}
