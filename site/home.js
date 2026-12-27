import { key } from './play/store.js'
import { marks } from './play/content.js'

const $ = (s) => document.querySelector(s)
const all = (s) => Array.from(document.querySelectorAll(s))
const wrap = (i, n) => (i + n) % n
const folio = (n) => String(n).padStart(2, '0')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
for (let i = 0; i < 22; i++) {
  const mote = document.createElement('i')
  const x = i % 3 === 0 ? 4 + Math.random() * 21 : 40 + Math.random() * 55
  mote.style.cssText =
    'left:' +
    x +
    '%;top:' +
    (Math.random() * 95 + 5) +
    '%;animation-delay:-' +
    Math.random() * 15 +
    's;animation-duration:' +
    (5 + Math.random() * 6) +
    's'
  $('#fireflies').append(mote)
}
const pausePrints = () => {
  const covered = document.hidden || !!document.querySelector('dialog[open]')
  for (const e of all('.rail img,#fireflies i')) {
    const out = e.closest('.rail,.scene').getBoundingClientRect()
    e.style.animationPlayState = covered || out.bottom < 0 || out.top > innerHeight ? 'paused' : 'running'
  }
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(pausePrints)
  for (const e of all('.scene,.rail')) observer.observe(e)
}
document.addEventListener('visibilitychange', pausePrints)

const slides = [
  [
    'first',
    'The first switch',
    'A red lever stands between Honeytap and Heartwood. A brass engine waits with two tanks of sap.',
  ],
  [
    'bud',
    'A branch for Nook Row',
    'The first new bud has bright green leaves. A dotted line shows a possible route home.',
  ],
  [
    'workshop',
    'In the workshop',
    'The conductor weighs a copper boiler against the starting engine in the workshop.',
  ],
  ['summer', 'A whistle over Sixpence', $('#still').alt],
  [
    'signals',
    'Two ways out of Sunbell',
    'The dispatcher sets a switch to alternate between Pippin and Heartwood on every trip.',
  ],
  [
    'autumn',
    'The outer hollows',
    'Nine stations form long loops of track. Trains meet at the Heartwood clock.',
  ],
  ['winter', 'Through the frost', 'Twelve stations are still working through the winter chill.'],
  [
    'lanterns',
    'Light every window',
    'Gold lanterns light up across the rings as the engines collect a load from each stop.',
  ],
]
let current = 3
const lightbox = $('#lightbox'),
  cinema = $('#cinema')
const view = (i) => {
  current = wrap(i, slides.length)
  const [id, title, alt] = slides[current]
  const src = 'press/' + id + '.webp'
  $('#enlarge').href = src
  for (const img of lightbox.open ? [$('#large'), $('#still')] : [$('#still')]) {
    img.alt = alt
    img.src = src
  }
  for (const item of all('.folio')) item.textContent = folio(current + 1) + ' / ' + folio(slides.length)
  for (const item of all('.caption')) item.textContent = title
  all('#pips button').forEach((p, j) => p.setAttribute('aria-pressed', j === current))
}
slides.forEach(([, caption], i) => {
  const b = document.createElement('button')
  b.setAttribute('aria-label', 'Show ' + caption)
  b.onclick = () => view(i)
  $('#pips').append(b)
})
view(current)
for (const button of all('.next,.prev'))
  button.onclick = () => view(current + (button.matches('.next') ? 1 : -1))
$('#enlarge').onclick = (e) => {
  e.preventDefault()
  lightbox.showModal()
  pausePrints()
  view(current)
}
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || (!lightbox.open && !e.target.closest('#album'))) return
  if (e.key === 'ArrowRight') view(current + 1)
  if (e.key === 'ArrowLeft') view(current - 1)
})
for (const dialog of [lightbox, cinema]) {
  dialog.addEventListener('close', pausePrints)
  dialog.querySelector('.exit').onclick = () => dialog.close()
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dialog.close()
  })
}
let speaker
const quiet = () => {
  if (speaker) {
    speaker.audio.pause()
    speaker.button.setAttribute('aria-pressed', 'false')
    speaker = null
  }
}
for (const button of all('[data-voice]')) {
  button.setAttribute('aria-pressed', 'false')
  button.onclick = () => {
    const playing = speaker?.button === button
    quiet()
    if (playing) return
    const audio = new Audio('sound/' + button.dataset.voice + '.mp3')
    speaker = { button, audio }
    button.setAttribute('aria-pressed', 'true')
    audio.onended = quiet
    audio.play().catch(() => {
      if (speaker?.audio === audio) {
        $('#media-status').textContent = 'The audio could not play. The caption is next to the button.'
        quiet()
      }
    })
  }
}
const notes = [
  'One trip home is enough to wake the first bud.',
  'The best seat in Nook Row faces the window. Every seat in Nook Row faces the window.',
  'A full load of apples makes the carriage smell like pie.',
  'Rain, then pollen, then beetles. Remember that order if you take the Wild pact.',
  '“The party of six? Oh, that’s just me,” said a small voice from the suitcase.',
  'Sunbell pays handsomely for a good pollinator. Try a Porter on the pollen run.',
]
const punched = new Set()
all('#departures button').forEach((button, i) => {
  button.setAttribute('aria-pressed', 'false')
  button.addEventListener('click', () => {
    const fresh = !punched.has(i)
    punched.add(i)
    button.setAttribute('aria-pressed', 'true')
    all('.punches i')[i].classList.add('done')
    $('#counter').textContent = punched.size + ' of 6 tickets punched.'
    $('#board-note').textContent = notes[i]
    if (fresh && punched.size === 6) {
      $('#sixth').hidden = false
      $('#board-note').textContent = 'A seventh departure! Someone tucked it inside the timetable.'
      $('#sixth').scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'instant' : 'smooth' })
    }
  })
})

async function catalogue() {
  const { upgrades } = await (await fetch('upgrades.json')).json()
  const branches = [...new Set(upgrades.map((u) => u.branch))]
  const select = $('#branches')
  select.replaceChildren(...branches.map((item) => new Option(item, item)))
  let part = 0
  function show(index) {
    const group = upgrades.filter((u) => u.branch === select.value)
    part = wrap(index, group.length)
    const entry = group[part]
    $('#serial').textContent = folio(part + 1) + ' of ' + group.length
    $('#part').textContent = entry.name
    $('#details').textContent = entry.description
    $('#part-img').src = 'art/' + marks[select.selectedIndex] + '.webp'
  }
  select.onchange = () => show(0)
  $('#part-prev').onclick = () => show(part - 1)
  $('#part-next').onclick = () => show(part + 1)
  show(0)
}
catalogue().catch(() => {
  $('#catalog').textContent = 'Open the workshop in the game to browse all 88 parts.'
})

const film = $('#film')
// Choose for the window at the moment of playback. A manual selection
// always wins, including on the next viewing after a rotation.
const defaultHeight = () => (innerWidth < 1050 || navigator.connection?.saveData ? 720 : 1080)
let height, selectedHeight
const track = film.textTracks[0]
let captionPreference = false
try {
  captionPreference = JSON.parse(localStorage.getItem(key + '.options'))?.captions === true
} catch {}
const captions = (on) => {
  captionPreference = on
  track.mode = on ? 'showing' : 'hidden'
  $('#captions').setAttribute('aria-pressed', on)
}
$('#captions').onclick = () => captions(track.mode !== 'showing')
film.textTracks.addEventListener('change', () => {
  if (cinema.open) $('#captions').setAttribute('aria-pressed', track.mode === 'showing')
})
const play = () =>
  film.play().catch((e) => {
    if (e.name === 'NotSupportedError') $('#film-error').hidden = false
  })
function switchFilm(target, initial = false) {
  const time = initial ? 0 : film.currentTime
  const start = initial || !film.paused
  if (!initial) captionPreference = track.mode === 'showing'
  height = target
  $('#film-error').hidden = true
  const file = height === 1080 ? 'press/trailer.mp4' : 'press/trailer-720.mp4'
  for (const b of all('[data-height]')) b.setAttribute('aria-pressed', +b.dataset.height === height)
  $('.watch-file').href = file
  film.onloadedmetadata = () => {
    if (!cinema.open) return
    if (time) film.currentTime = time
    captions(captionPreference)
  }
  film.src = file
  captions(captionPreference)
  if (start) play()
}
film.onerror = () => {
  if (cinema.open) $('#film-error').hidden = false
}
for (const b of all('[data-height]'))
  b.onclick = () => {
    selectedHeight = +b.dataset.height
    if (height !== selectedHeight) switchFilm(selectedHeight)
  }
for (const button of all('[data-watch]')) {
  button.addEventListener('click', (e) => {
    if (e.ctrlKey || e.shiftKey || e.metaKey) return
    e.preventDefault()
    quiet()
    cinema.showModal()
    pausePrints()
    switchFilm(selectedHeight ?? defaultHeight(), true)
  })
}
cinema.onclose = () => {
  captionPreference = track.mode === 'showing'
  film.pause()
  film.removeAttribute('src')
  film.load()
}
window.addEventListener('pagehide', () => {
  quiet()
  film.pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    quiet()
    film.pause()
  }
})

// A controller can enter the game straight from the landing page. The
// detail panels, selects and film have the same focus path as Tab.
let padFrame = 0,
  held = new Map()
const padFocus = (el) => {
  if (!el) return
  clearPad()
  el.focus({ preventScroll: true })
  el.classList.add('pad-focus')
  const r = el.getBoundingClientRect()
  if (r.top < 16 || r.bottom > innerHeight - 52) el.scrollIntoView({ behavior: 'instant', block: 'center' })
  $('#pad-hint').hidden = false
}
function clearPad() {
  $('.pad-focus')?.classList.remove('pad-focus')
  $('#pad-hint').hidden = true
}
function padAction(k) {
  const root = $('dialog[open]') || document
  const buttons = Array.from(root.querySelectorAll('a[href],button,select,summary,video')).filter(
    (el) => !el.disabled && el.getClientRects().length && !el.matches('.skip'),
  )
  const start = buttons.includes(document.activeElement)
    ? document.activeElement
    : root === document
      ? $('#play')
      : buttons[0]
  if (k === 'back') {
    if (root !== document) root.close()
    else padFocus($('#play'))
    return
  }
  if (k === 'go') {
    padFocus(start)
    if (start === film) {
      if (film.paused) play()
      else film.pause()
    } else if (start.tagName === 'SELECT') {
      start.selectedIndex = wrap(start.selectedIndex + 1, start.length)
      start.dispatchEvent(new Event('change'))
    } else start.click()
    return
  }
  if (
    (k === 'left' || k === 'right') &&
    (start.tagName === 'SELECT' || start === film || root === lightbox)
  ) {
    const d = k === 'left' ? -1 : 1
    if (start === film) film.currentTime = Math.max(0, Math.min(film.duration || 0, film.currentTime + d * 5))
    else if (root === lightbox) view(current + d)
    else {
      start.selectedIndex = wrap(start.selectedIndex + d, start.length)
      start.dispatchEvent(new Event('change'))
    }
    return
  }
  const d = k === 'left' || k === 'up' || k === 'prev' ? -1 : 1
  padFocus(
    start === document.activeElement ? buttons[wrap(buttons.indexOf(start) + d, buttons.length)] : start,
  )
}
function pads(t) {
  padFrame = 0
  let pad
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected && p.mapping === 'standard')
  } catch {
    return
  }
  if (!pad || document.hidden) {
    held.clear()
    clearPad()
    return
  }
  const down = (i) => !!pad.buttons[i]?.pressed
  for (const [key, on] of Object.entries({
    go: down(0),
    back: down(1),
    prev: down(4),
    next: down(5),
    up: down(12) || pad.axes[1] < -0.62,
    down: down(13) || pad.axes[1] > 0.62,
    left: down(14) || pad.axes[0] < -0.62,
    right: down(15) || pad.axes[0] > 0.62,
  })) {
    if (!on) {
      held.delete(key)
      continue
    }
    if (!held.has(key) || (!['go', 'back'].includes(key) && t > held.get(key))) {
      held.set(key, t + (held.has(key) ? 150 : 430))
      padAction(key)
    }
  }
  padFrame = requestAnimationFrame(pads)
}
const poll = () => {
  if (!padFrame) padFrame = requestAnimationFrame(pads)
}
window.addEventListener('gamepadconnected', poll)
window.addEventListener('gamepaddisconnected', clearPad)
document.addEventListener('visibilitychange', poll)
document.addEventListener('keydown', clearPad)
document.addEventListener('pointerdown', clearPad)
poll()
