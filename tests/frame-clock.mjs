// Browser-runner clock shared with the film crew. Only animation timestamps
// and optional input devices are supplied here. Game code, drawing and
// WebAssembly run unmodified. There is no test interface in the public site.
export function filmClock() {
  const realRAF = window.requestAnimationFrame.bind(window)
  const realNow = performance.now.bind(performance)
  let pending = [],
    t = null,
    next = 1
  window.requestAnimationFrame = (callback) => {
    const id = next++
    if (t === null) realRAF((stamp) => (t === null ? callback(stamp) : pending.push(callback)))
    else pending.push(callback)
    return id
  }
  Object.defineProperty(performance, 'now', { value: () => t ?? realNow() })
  const advance = (ms) => {
    t += ms
    const list = pending
    pending = []
    list.forEach((callback) => callback(t))
  }
  window.film = {
    hold: () =>
      new Promise((resolve) => {
        t = realNow()
        realRAF(() => {
          advance(0)
          resolve()
        })
      }),
    advance,
    run(ms, interval = 250) {
      while (ms > 0) {
        const d = Math.min(interval, ms)
        advance(d)
        ms -= d
      }
    },
    normal() {
      t = null
      const list = pending
      pending = []
      list.forEach((callback) => window.requestAnimationFrame(callback))
    },
  }
}
export function controller() {
  const pad = {
    index: 0,
    id: 'Test pad',
    mapping: 'standard',
    connected: true,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0],
  }
  Object.defineProperty(navigator, 'getGamepads', { value: () => (pad.connected ? [pad] : []) })
  window.controller = {
    connect(on) {
      pad.connected = on
      const e = new Event(on ? 'gamepadconnected' : 'gamepaddisconnected')
      Object.defineProperty(e, 'gamepad', { value: pad })
      window.dispatchEvent(e)
      window.film.advance(16)
    },
    press(i) {
      const b = pad.buttons[i]
      b.pressed = true
      b.value = 1
      window.film.advance(16)
      b.pressed = false
      b.value = 0
      window.film.advance(16)
    },
  }
}
