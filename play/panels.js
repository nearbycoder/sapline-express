import { F, A, Q, U, parts, branches, kits, services, schools, heirlooms, letters } from './bindings.js'
import {
  goods,
  names,
  engines,
  groups,
  groupInfo,
  marks,
  tuneNames,
  tuneDesc,
  story,
  pages,
  seasons,
  choices,
  jobTips,
  fmt,
  icon,
  time,
  safe,
  bitCount,
} from './content.js'
import { aim } from './input.js'
import { unpack } from './store.js'

const button = (act, label, cls = '', extra = '') =>
  '<button type="button" data-act="' + act + '" class="' + cls + '" ' + extra + '>' + label + '</button>'
const main = (act, label) => button(act, label, 'solid', 'data-primary')
const tiny = (act, label) => button(act, label, 'minor')
const h = (title, subtitle = '') => '<h3>' + title + '</h3>' + (subtitle ? '<p>' + subtitle + '</p>' : '')
const card = (img, title, body, cls = '') =>
  '<div class="vignette ' + cls + '">' + icon(img) + '<div>' + h(title, body) + '</div></div>'
const row = (contents, cls = '') => '<div class="buttons ' + cls + '">' + contents + '</div>'
const line = (a, b) => '<div class="line"><span>' + a + '</span><b>' + b + '</b></div>'
const tabs = (labels, action, index) =>
  row(labels.map((label, i) => button(action + ':' + i, label, i === index ? 'active' : '')).join(''), 'tabs')
const check = (on) => '<b class="tick ' + (on ? 'lit' : '') + '">' + (on ? 'On' : 'Off') + '</b>'
const toggle = (code, text, on) =>
  button(code, '<span>' + text + '</span>' + check(on), 'setting', 'aria-pressed="' + on + '"')
const price = (n) => (n ? icon('sap', 'coin') + ' ' + fmt(n) : 'Free')
const tally = (amount, total) =>
  '<span class="meter"><i style="width:' + Math.min(100, (100 * amount) / total) + '%"></i></span>'
const titleMap = {
  pause: 'Station office',
  settings: 'Preferences',
  controls: 'How to play',
  saves: 'Save & resume',
  recap: 'While you were away',
  kits: 'Parts kits',
  kit: 'Fit a kit',
  assign: 'Choose a station',
  routes: 'Route book',
  market: 'Fruit exchange',
  station: 'Station',
  shop: 'Workshop',
  refund: 'Return parts',
  jobs: 'Special services',
  season: 'Growth rings',
  school: 'Operating lines',
  book: 'Travel journal',
  boarding: 'The last ticket',
  ending: 'The first ring',
  credits: 'Credits',
  postgame: 'The open railway',
  heirlooms: 'Heirlooms',
  restart: 'A new timetable',
  'confirm-import': 'Restore railway',
  letters: 'Letters from Pip',
  letter: 'Return ticket',
  'put-away': 'Put the letter away',
  chapter: 'A new season',
  conflict: 'Another railway is open',
  damaged: 'Ticket inspection',
}
const pausedPages = new Set([
  'pause',
  'settings',
  'controls',
  'saves',
  'recap',
  'restart',
  'confirm-import',
  'conflict',
  'damaged',
  'chapter',
  'credits',
  'letters',
  'letter',
  'put-away',
])
const postArt = ['ticket', 'robin-0', 'bell', 'wagon-3']
const lockedPages = new Set(['conflict', 'damaged'])
const branchStory = [
  'Equip a specialist at any station. Its current train finishes the trip first.',
  'Lay a siding in a station, then choose a timetable there.',
  'Use Choose line to fit a bridge or a tunnel to a station.',
  'Each train takes one rule. Full waits for cargo. Ready leaves immediately.',
  'Check demand at the market. A train earns the fare at its time of arrival.',
  'A train can carry neighbours from several stops at once.',
  'Whistle before a departure. Fitted bell effects stack.',
  'Rings stay with this tree. Seal one at the end of every season.',
]
export class Desk {
  constructor(app) {
    this.app = app
    this.d = app.desk
    this.r = app.r
    this.s = app.s
    this.stack = []
    this.slots = new Map()
    for (let group = 0; group < 5; group++)
      for (let n = 1; n <= 6; n++) {
        const id = this.r.q(Q.Requires, group, n)
        if (id >= 0) this.slots.set(id, { group, n })
      }
    this.selected = 0
    this.group = 0
    this.jobPage = null
    this.folder = 0
    this.mode = 0
    this.d.addEventListener('input', (e) => {
      const k = e.target.dataset.volume
      if (k) {
        app.opts[k] = Number(e.target.value)
        app.apply()
        e.target.nextElementSibling.textContent = app.opts[k] + '%'
      }
    })
    this.d.addEventListener('click', (e) => {
      if (e.target !== this.d) return
      const b = this.d.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) this.back()
    })
  }
  get page() {
    return this.stack.at(-1)?.page
  }
  get arg() {
    return this.stack.at(-1)?.arg
  }
  open(page, arg = 0, replace = false) {
    if (page === 'season' && this.s[F.Phase] === F.Free) page = 'postgame'
    if (!this.d.open) {
      this.returnTo = document.activeElement
      this.stack = []
    }
    if (this.d.open && this.page === page) replace = true
    if (this.d.open && this.stack.length) {
      this.stack.at(-1).scroll = this.d.querySelector('.leaves')?.scrollTop || 0
      this.stack.at(-1).focus = document.activeElement?.dataset.act
    }
    if (replace) this.stack.pop()
    this.stack.push({ page, arg })
    if (page === 'station') {
      this.group = 0
      this.app.world.selected = arg
    }
    if (page === 'book' || page === 'settings') this.folder = 0
    if (page === 'jobs')
      this.jobPage = this.s[F.Service]
        ? Math.floor((this.s[F.Service] - 1) / 3)
        : this.s[F.Phase] === F.Free
          ? 4
          : Math.min(3, this.s[F.Season])
    if (page === 'season') this.school = this.s[F.School]
    this.render()
  }
  close() {
    if (!this.d.open) return
    this.stack = []
    this.d.close()
    this.app.world.selected = 0
    this.app.paused = false
    this.app.last = performance.now()
    this.app.redraw = true
    this.app.caption(this.app.voice)
    if (this.returnTo?.isConnected && !this.returnTo.hidden) aim(this.returnTo)
    this.app.sync()
    this.app.save()
  }
  back() {
    if (lockedPages.has(this.page)) return
    if (this.stack.length <= 1) {
      this.close()
      return
    }
    this.stack.pop()
    this.render(true)
  }
  refresh(act) {
    const top = this.stack.at(-1)
    if (!top) return
    top.scroll = this.d.querySelector('.leaves')?.scrollTop || 0
    top.focus = act || document.activeElement?.dataset.act
    this.render(true)
  }
  render(retain = false) {
    const page = this.page,
      app = this.app,
      s = this.s
    if (!page) return
    app.paused = this.stack.some((v) => pausedPages.has(v.page))
    const title =
      page === 'station' ? names[this.arg] : page === 'chapter' ? pages[s[F.Season]][0] : titleMap[page]
    const body = this.body(page)
    const prev = this.stack.length > 1
    const tools = ['shop', 'station', 'market', 'kit', 'kits'].includes(page)
      ? '<div class="balance">' + icon('sap') + '<b id="balance">' + fmt(s[F.Sap]) + '</b></div>'
      : '<small>' +
        (app.paused
          ? 'Paused'
          : s[F.Phase] === F.Running || s[F.Phase] === F.Free
            ? 'Trains running'
            : 'Sapline Express') +
        '</small>'
    this.d.className = 'paper desk-' + page
    this.d.innerHTML =
      '<header class="spine">' +
      (prev ? button('back', '‹', 'circle', 'aria-label="Back"') : '') +
      '<h2 id="desk-title" tabindex="-1">' +
      title +
      '</h2>' +
      tools +
      (lockedPages.has(page) ? '' : button('close', '×', 'circle', 'aria-label="Close"')) +
      '</header><div id="desk-voice" role="status" hidden></div><div id="desk-note" hidden role="status"></div>' +
      '<div class="leaves">' +
      body +
      '</div>'
    if (!this.d.open) this.d.showModal()
    app.caption(app.voice)
    const item = this.stack.at(-1)
    if (retain) this.d.querySelector('.leaves').scrollTop = item.scroll
    const wanted = retain
      ? [...this.d.querySelectorAll('[data-act]')].find((el) => el.dataset.act === item.focus)
      : null
    const primary =
      this.d.querySelector('[data-primary]') ||
      this.d.querySelector('.leaves button') ||
      this.d.querySelector('button')
    const leaf = this.d.querySelector('.leaves')
    // Keep the first paragraph and picture in view when the whole page
    // won't fit. The next Tab or direction enters the ticket controls.
    const long =
      !retain && primary && primary.getBoundingClientRect().bottom > leaf.getBoundingClientRect().bottom
    aim(
      wanted || (long ? this.d.querySelector('#desk-title') : primary),
      document.body.classList.contains('using-pad'),
    )
    this.live()
  }
  live() {
    if (!this.d.open) return
    const r = this.r,
      s = this.s
    const set = (sel, value) => {
      const e = this.d.querySelector(sel)
      if (e && e.textContent !== String(value)) e.textContent = value
    }
    set('#balance', fmt(s[F.Sap]))
    if (this.page === 'shop') {
      const btn = this.d.querySelector('[data-fit]')
      if (btn) {
        const can = r.q(Q.Fit, this.selected)
        btn.classList.toggle('waiting', can === 5)
        set(
          '#fit-text',
          can === 5 ? 'Save ' + fmt(r.q(Q.Quote, this.selected) - s[F.Sap]) + ' more' : 'Fit part',
        )
      }
      for (const el of this.d.querySelectorAll('[data-pid]'))
        el.classList.toggle('ready', r.q(Q.Fit, +el.dataset.pid) === 0)
      for (const el of this.d.querySelectorAll('.workshop nav button')) {
        const j = Number(el.dataset.act.split(':')[1])
        let stock = false
        for (let i = j * 11; i < j * 11 + 11; i++)
          if (r.q(Q.Fit, i) === 0) {
            stock = true
            break
          }
        el.classList.toggle('has-stock', stock)
      }
      if (Math.abs(s[F.Clock] - this.previewAt) > 40 || this.previewAt == null) this.livePreview()
    }
    if (this.page === 'kit') {
      const price = r.q(Q.KitPrice, this.arg)
      set(
        '#kit-action',
        price > s[F.Sap]
          ? 'Save ' + fmt(price - s[F.Sap]) + ' more'
          : price === 0
            ? 'Fit free'
            : 'Fit for ' + fmt(price),
      )
    }
    if (this.page === 'station') {
      const i = this.arg,
        z = r.stops[i]
      set('#queue-count', z[F.Queue] + ' / ' + r.q(Q.Platform))
      set(
        '#eta',
        z[F.Block]
          ? 'Held at signal'
          : !z[F.Span]
            ? 'Loading'
            : (z[F.Return] ? 'Returning · ' : 'Arrives · ') +
              ((z[F.Span] - z[F.Elapsed]) / 20).toFixed(1) +
              's',
      )
      set('#to', names[r.q(Q.Next, i)] || 'No track')
      set('#capacity', r.q(Q.Spaces, i) + ' spaces')
      set('#station-fare', fmt(z[F.Delivered]))
      set('#waiting-kinds', this.waiting(i))
      set('#station-rate', r.q(Q.Rate, i) + '%')
      set('#engine-name', engines[r.q(Q.Engine, i)])
      set('[data-act="switch:' + i + '"]', 'Flip to ' + (r.q(Q.ActiveArm, i) ? 'main' : 'siding'))
    }
    if (this.page === 'market') {
      if (this.d.querySelector('[data-order]')?.dataset.order !== String(s[F.Order])) return this.refresh()
      set('#market-time', Math.ceil(s[F.OrderTime] / 20) + 's')
      set('#charter-count', bitCount(s[F.Hearts]) + ' / 6')
      for (let i = 1; i <= 6; i++) {
        set('#market-name-' + i, goods[i] + (r.q(Q.Demand, i) ? ' · Hot' : ''))
        set('#market-price-' + i, fmt(r.q(Q.Ticket, i)))
      }
    }
    if (this.page === 'routes') {
      const list = this.d.querySelectorAll('[data-line]')
      if (list.length !== s[F.Grown]) return this.refresh()
      for (const row of list) {
        const i = +row.dataset.line
        const z = r.stops[i]
        const jam = !!z[F.Block] || z[F.Queue] >= r.q(Q.Platform)
        row.classList.toggle('jam', jam)
        set('[data-line="' + i + '"] small', this.routeInfo(i))
        set('[data-line="' + i + '"] b', this.routeName(i))
        set('[data-line="' + i + '"] strong', (jam ? '! ' : '') + z[F.Queue])
      }
    }
    const seal = this.d.querySelector('[data-seal]')
    if (this.page === 'season' && seal) {
      if (seal.dataset.seal !== String(r.q(Q.Seal)) || seal.dataset.service !== String(s[F.Won]))
        return this.refresh()
      const win = r.q(Q.Winner)
      set('#season-amount', fmt(s[F.SeasonMade]) + ' / ' + fmt(r.q(Q.Goal)))
      set('#season-connected', r.q(Q.Connected) + ' / ' + r.q(Q.MaxStops))
      set('#season-winner', names[win] + ' · ' + fmt(r.stops[win][F.Volume]) + ' loads')
      set('#ring-name', names[win])
      set('#season-extra', fmt(s[F.Extra]) + ' · ' + schools[s[F.School]][0])
      const bar = this.d.querySelector('.meter i')
      if (bar) bar.style.width = Math.min(100, (s[F.SeasonMade] * 100) / r.q(Q.Goal)) + '%'
    }
    set('#window-count', bitCount(s[F.Stamps]) + ' / 12')
    if (s[F.Letter] && s[F.Phase] === F.Running) {
      set('#letter-count', r.q(Q.PostCount) + ' / ' + r.q(Q.PostGoal))
    }
    if (this.page === 'jobs') {
      if (s[F.Phase] === F.Lanterns) return
      const tag = this.d.querySelector('[data-job]')
      if (tag?.dataset.job !== String(s[F.Service]) || tag.dataset.connected !== String(r.q(Q.Connected)))
        return this.refresh()
      set('#service-next', this.serviceNext(s[F.Service]))
      set('#job-time', s[F.Assist] ? 'No deadline' : Math.ceil(s[F.WorkTime] / 20) + 's left')
      set('#job-work', s[F.Work] + ' / ' + r.q(Q.Quota, s[F.Service]))
    }
  }
  serviceNext(id) {
    const s = this.s
    if (id === 18) return ' Next up, ' + goods[[2, 5, 3][s[F.Work] % 3]] + '.'
    if (id === 14 && s[F.ChallengeStop]) return ' At ' + names[s[F.ChallengeStop]] + '.'
    if (id === 10) {
      const stops = names.slice(1).filter((_, i) => !(s[F.Marks] & (1 << (i + 1))))
      if (stops.length <= 5) return ' Still waiting for ' + stops.join(', ') + '.'
    }
    if (id === 6) {
      const kinds = goods.slice(1).filter((_, i) => !(s[F.Marks] & (1 << (i + 1))))
      if (kinds.length <= 4) return ' Still waiting for ' + kinds.join(', ') + '.'
    }
    return ''
  }
  livePreview() {
    this.previewAt = this.s[F.Clock]
    const el = this.d.querySelector('#preview')
    if (!el) return
    const [before, after] = this.r.preview(this.selected)
    if (!after) return
    const field = Object.keys({ speed: 1, spaces: 1, reach: 1, platform: 1, rate: 1 }).find(
      (k) => before[k] !== after[k],
    )
    const labels = {
      speed: 'Honeytap speed',
      spaces: 'Honeytap spaces',
      reach: 'Track reach',
      platform: 'Platform spaces',
      rate: 'Honeytap supply',
    }
    const change = field
      ? labels[field] + ' ' + before[field] + ' → ' + after[field] + (field === 'rate' ? '%' : '')
      : ''
    const forecast =
      before.earned === after.earned && before.loads === after.loads
        ? ''
        : 'Next 30s · ' +
          fmt(before.loads) +
          ' → ' +
          fmt(after.loads) +
          ' loads  ·  ' +
          fmt(before.earned) +
          ' → ' +
          fmt(after.earned) +
          ' sap'
    el.textContent = [change, forecast].filter(Boolean).join('  ·  ') || this.usage(this.selected)
  }
  usage(id) {
    const slot = this.slots.get(id)
    if (slot?.group === 4)
      return 'Toggle in Routes. ' + (id === U.Ghost || id === U.Keeper ? 'Starts on.' : 'Starts off.')
    if (slot) return branchStory[slot.group === 0 ? 0 : slot.group === 1 ? 1 : slot.group === 2 ? 3 : 2]
    if (id === U.Fork) return 'Choose a stop with two reachable destinations.'
    if ([U.Chalk, U.Offer, U.Charter].includes(id)) return 'Open Demand to see the change.'
    if (id === U.Dawn) return 'One service rush per 30 seconds. Season rushes are separate.'
    if (id === U.Restful || id === U.Night)
      return 'Applies when you leave an active line without a timed service.'
    return 'Works automatically when fitted. No change in the next 30s on these routes.'
  }
  assign() {
    const { r, s } = this,
      id = this.arg,
      slot = this.slots.get(id)
    let rows = ''
    const target = id === U.Fork ? 'Lay a siding' : groups[slot.group][slot.n]
    for (let i = 1; i <= s[F.Grown]; i++) {
      const z = r.stops[i]
      if (!z[F.Out]) continue
      const ready = id !== U.Fork && (slot.group !== 1 || z[F.Alt])
      const next = ready ? r.forecast(i, slot.group, slot.n) : null
      const action = next ? 'assign-to:' + i : 'pick:' + i + ':1'
      const previous = names[r.q(Q.Next, i)]
      const eta = next
        ? (r.q(Q.Travel, i) / 20).toFixed(1) +
          's → ' +
          (next.ticks / 20).toFixed(1) +
          's · ' +
          r.q(Q.Spaces, i) +
          ' → ' +
          next.spaces +
          ' spaces'
        : 'Choose second track'
      rows += button(
        action,
        icon('stop-' + r.q(Q.Kind, i)) +
          '<span><b>' +
          names[i] +
          ' → ' +
          previous +
          '</b><small>' +
          eta +
          '</small></span><strong>' +
          (ready ? 'Fit' : 'Lay') +
          '</strong>',
      )
    }
    return (
      card(
        slot?.group === 0 ? 'engine-' + slot.n : marks[Math.floor(id / 11)],
        target,
        'Choose a line. Current trains finish their trip before the change.' +
          (slot?.group === 0 && s[F.AutoFleet] ? ' Selecting an engine turns off auto-fleet.' : ''),
      ) +
      '<div class="route-list">' +
      rows +
      '</div>' +
      row(tiny('back', 'Back to workshop'))
    )
  }
  first(branch) {
    const list = Array.from({ length: 11 }, (_, i) => branch * 11 + i)
    return (
      list.find((i) => this.r.q(Q.Fit, i) === 0) ??
      list.find((i) => this.r.q(Q.Fit, i) === 5) ??
      list.find((i) => !this.r.has(i)) ??
      F.Parts + branch
    )
  }
  shop() {
    const r = this.r,
      s = this.s,
      id = this.selected,
      repeat = id >= F.Parts,
      b = repeat ? id - F.Parts : Math.floor(id / 11)
    const parent = repeat ? b * 11 + 4 : r.q(Q.Parent, id),
      fit = r.q(Q.Fit, id),
      cost = r.q(Q.Quote, id),
      owned = !repeat && r.has(id)
    const count = (j) => s.slice(F.Part + j * 11, F.Part + j * 11 + 11).reduce((a, n) => a + n, 0)
    const level = s[F.Tune + b]
    const nav = branches
      .map(([name], j) => {
        const ready = Array.from({ length: 11 }, (_, k) => r.q(Q.Fit, j * 11 + k)).includes(0)
        return button(
          'branch:' + j,
          icon(marks[j]) +
            '<span>' +
            name +
            '</span><b>' +
            count(j) +
            '</b><span class="sr-only"> of 11 fitted</span>',
          (b === j ? 'selected ' : '') + (ready ? 'has-stock' : ''),
          'aria-pressed="' + (b === j) + '"',
        )
      })
      .join('')
    const partButton = (i) => {
      const has = r.has(i),
        state = r.q(Q.Fit, i)
      const sub = has
        ? '✓ Fitted'
        : state === 3
          ? seasons[r.q(Q.Tier, i)]
          : state === 4
            ? 'Locked'
            : fmt(r.q(Q.Quote, i)) + ' sap'
      return button(
        'part:' + i,
        '<b>' + parts[i][0] + '</b><small>' + sub + '</small>',
        (i === id ? 'selected ' : '') + (has ? 'owned ' : '') + (state === 3 || state === 4 ? 'later' : ''),
        'data-pid="' + i + '" aria-pressed="' + (i === id) + '"',
      )
    }
    const tree =
      '<div class="tree">' +
      [0, 1, 3, 5, 7, 9, 2, 4, 6, 8, 10].map((i) => partButton(b * 11 + i)).join('') +
      '</div>'
    const title = repeat ? tuneNames[b] + ' · ' + level + '/30' : parts[id][0]
    let detail = repeat ? tuneDesc[b] + ' per level.' : parts[id][1]
    let action = '',
      context = ''
    if (owned) {
      const slot = this.slots.get(id),
        automatic = slot?.group === 4
      const sale = tiny('refund:' + id, s[F.Grove] ? 'Return part' : 'Return for ' + fmt(r.q(Q.Return, id)))
      const market = [U.Chalk, U.Offer, U.Charter].includes(id)
      const label = automatic
        ? 'Automation'
        : slot || id === U.Fork
          ? 'Choose line'
          : market
            ? 'Demand'
            : 'Back to play'
      action = sale + main('equip:' + id, label)
      context =
        slot || id === U.Fork || market || id === U.Dawn
          ? this.usage(id)
          : 'Active on your railway. No setup needed.'
    } else if (fit === 3) {
      action = tiny('season', 'Growth rings')
      context =
        'Opens in ' +
        seasons[r.q(Q.Tier, id)] +
        '.' +
        (parent >= 0 ? ' Requires ' + parts[parent][0] + '.' : '')
    } else if (fit === 4) {
      action = main('part:' + parent, 'See ' + parts[parent][0])
      context = 'Requires ' + parts[parent][0] + '.'
    } else if (fit === 2) context = 'All thirty levels fitted.'
    else {
      action = button('fit:' + id, '<span id="fit-text">Fit part</span>', 'solid', 'data-fit data-primary')
      if (repeat && level) action = tiny('unlevel:' + b, 'Return one') + action
      if (!repeat) context = '<span id="preview"></span>'
    }
    if (repeat && level && fit === 2) action = tiny('unlevel:' + b, 'Return one level')
    if (repeat && level < 29 && fit !== 4) {
      const count = s[F.Grove] ? 30 - level : Math.min(30 - level, 5)
      action += tiny('batch:' + b + ':' + count, '+' + count + ' · ' + price(r.q(Q.BatchPrice, b, count)))
    }
    const jump = tiny('kits:' + b, 'Kits') + tiny('ready', 'Next ready ›')
    this.previewAt = null
    const spec = this.slots.get(id)
    const previewImage = spec?.group === 0 ? icon('engine-' + spec.n, 'fleet-icon') : ''
    return (
      '<div class="workshop"><nav aria-label="Workshop branches">' +
      nav +
      '</nav><div class="counter">' +
      '<div class="strip"><small>' +
      branches[b][0] +
      ' · ' +
      s[F.Purchases] +
      '/88</small>' +
      jump +
      '</div>' +
      '<div class="part-info">' +
      previewImage +
      '<div class="strip"><h3>' +
      title +
      '</h3><strong>' +
      (owned ? '✓' : price(cost)) +
      '</strong></div><p>' +
      detail +
      '</p>' +
      '<div class="fine">' +
      context +
      '</div>' +
      row(action) +
      '</div>' +
      tree +
      button(
        'part:' + (F.Parts + b),
        'Repeatable · ' + tuneNames[b] + ' ' + level + '/30',
        'repeatable' + (repeat ? ' selected' : ''),
      ) +
      '</div></div>'
    )
  }
  kits(branch) {
    const r = this.r
    const rows = [4 + branch, 0, 1, 2, 3]
      .map((id) => {
        const [title, info] = id >= 4 ? branches[branch] : kits[id]
        const symbol = id >= 4 ? marks[branch] : ['engine-1', 'engine-2', 'beetle-0', 'watch'][id]
        const cost = r.q(Q.KitPrice, id)
        return button(
          'kit:' + id,
          icon(symbol) +
            '<span><b>' +
            title +
            '</b>' +
            (id >= 4 ? 'All open parts in this branch.' : info) +
            '</span><strong>' +
            (cost < 0 ? '✓' : price(cost)) +
            '</strong>',
        )
      })
      .join('')
    return (
      h(
        'One trip to the workshop',
        'Kits group parts at their usual prices. Preview the list before fitting. Already fitted parts are never charged twice.',
      ) +
      '<div class="route-list kits">' +
      rows +
      '</div>' +
      row(tiny('back', 'Back to workshop'))
    )
  }
  kit(id) {
    const r = this.r,
      cost = r.q(Q.KitPrice, id)
    const [title, info] = id >= 4 ? branches[id - 4] : kits[id]
    const lines = parts
      .map(([name, desc], i) =>
        r.q(Q.KitPart, id, i)
          ? '<div class="manifest">' + line(name, price(r.q(Q.Quote, i))) + '<p>' + desc + '</p></div>'
          : '',
      )
      .join('')
    return (
      h(title, info) +
      (cost < 0
        ? '<p class="banner">Everything available in this set is fitted.</p>'
        : '<p class="banner"><b>Total · ' +
          price(cost) +
          '</b> &nbsp; Assign engines and schedules in Routes. Return parts for a full refund.</p>' +
          row(main('buy-kit:' + id, '<span id="kit-action"></span>') + tiny('back', 'Cancel')) +
          lines) +
      row(tiny('back', 'All kits'))
    )
  }
  waiting(id) {
    const z = this.r.stops[id]
    const list = []
    for (let j = 1; j <= this.s[F.Grown]; j++)
      if (z[F.Hold + j]) list.push(goods[this.r.q(Q.Kind, j)] + ' ×' + z[F.Hold + j])
    return list.join(' · ') || 'Platform clear'
  }
  station() {
    const i = this.arg,
      r = this.r,
      z = r.stops[i],
      k = r.q(Q.Kind, i)
    const p = this.group,
      fields = [F.Engine, F.Policy, F.Rule, F.Grade]
    const image = 'stop-' + k
    const dest = r.q(Q.Next, i)
    const current = z[fields[p]]
    const available = !!z[F.Alt]
    const mainLine = names[z[F.Out] - 1] || 'None'
    let body =
      '<div class="station-info">' +
      icon(image) +
      '<div><small>' +
      goods[k] +
      ' · <span id="station-rate"></span> supply</small>' +
      '<h3>Next → <span id="to">' +
      (names[dest] || 'No track') +
      '</span></h3><div id="eta"></div></div><div class="count"><b id="queue-count"></b><small>waiting</small></div></div>' +
      '<p class="subtle" id="waiting-kinds"></p>' +
      '<div class="strip"><small><span id="engine-name"></span> · <span id="capacity"></span></small><small><span id="station-fare"></span> home</small></div>' +
      row(
        main('pick:' + i + ':0', 'Main → ' + mainLine) +
          (r.has(U.Fork)
            ? tiny('pick:' + i + ':1', available ? 'Siding → ' + names[z[F.Alt] - 1] : 'Lay siding')
            : tiny('shop:' + U.Fork, 'Unlock siding')),
      )
    if (available)
      body += row(
        tiny('switch:' + i, 'Flip to ' + (r.q(Q.ActiveArm, i) ? 'main' : 'siding')) +
          tiny('remove:' + i, 'Lift siding'),
      )
    body += tabs(['Engine', 'Schedule', 'Dispatch', 'Track'], 'station-tab', p)
    if (p === 1 && !available)
      return body + '<p>Lay a siding first. The clock can then divide trains between two destinations.</p>'
    const options = groups[p]
      .map((name, v) => {
        const req = r.q(Q.Requires, p, v),
          ok = r.q(Q.Equipped, p, v)
        return button(
          ok ? 'set:' + p + ':' + v : 'shop:' + req,
          (p === 0 ? icon('engine-' + v) : '') +
            '<span><b>' +
            name +
            '</b><small>' +
            (ok ? (current === v ? 'Fitted' : 'Select') : 'Needs ' + parts[req][0]) +
            '</small></span>',
          current === v ? 'active' : '',
          'aria-pressed="' + (current === v) + '"',
        )
      })
      .join('')
    body +=
      '<div class="choices ' +
      (p === 0 ? 'trains' : '') +
      '">' +
      options +
      '</div><p class="subtle">' +
      groupInfo[p][current] +
      '</p>'
    if (p === 3)
      body +=
        line('Range', r.q(Q.Reach) >= 1200 ? 'Any gap' : r.q(Q.Reach) + ' paces') +
        line('Main line', r.q(Q.Length, i, z[F.Out] - 1) + ' paces')
    if (p === 0 && this.s[F.AutoFleet])
      body += '<p>Auto-fleet is active. Selecting an engine restores manual control.</p>'
    return body
  }
  routeInfo(i) {
    const { r, s } = this,
      z = r.stops[i]
    if (!z[F.Out]) return 'Waiting for a connection'
    let info = engines[r.q(Q.Engine, i)] + ' → ' + names[r.q(Q.Next, i)]
    if (s[F.Pigment]) info += ' · ' + (r.q(Q.Travel, i) / 20).toFixed(1) + 's'
    if (z[F.Alt]) info += ' · ' + groups[1][z[F.Policy]]
    return info
  }
  routeName(i) {
    let stamp = this.s[F.Phase] === F.Lanterns ? (this.s[F.Stamps] & (1 << i) ? '✓ ' : '○ ') : ''
    if (this.s[F.Letter] && this.s[F.Phase] === F.Running)
      stamp = this.s[F.Postmarks] & (1 << i) ? '✓ ' : this.s[F.Paired] & (1 << i) ? '½ ' : '○ '
    return stamp + names[i]
  }
  routes() {
    const { r, s } = this
    let rows = ''
    for (let i = 1; i <= s[F.Grown]; i++) {
      const z = r.stops[i],
        jam = z[F.Block] || z[F.Queue] >= r.q(Q.Platform)
      rows += button(
        z[F.Out] ? 'station:' + i : 'pick:' + i + ':0',
        icon('stop-' + r.q(Q.Kind, i)) +
          '<span><b>' +
          this.routeName(i) +
          '</b><small>' +
          this.routeInfo(i) +
          '</small></span><strong>' +
          (jam ? '! ' : '') +
          z[F.Queue] +
          '</strong>',
        jam ? 'jam' : '',
        'data-line="' + i + '"',
      )
    }
    const auto = () =>
      [1, 2, 3, 4]
        .filter((i) => r.q(Q.Equipped, 4, i))
        .map((i) =>
          toggle(
            'toggle:' + i,
            ['', 'Ghost routes', 'Auto-whistle', 'Auto-route new buds', 'Auto-fleet'][i],
            !!s[[0, F.Pigment, F.AutoBell, F.AutoRoute, F.AutoFleet][i]],
          ),
        )
        .join('')
    return (
      h(
        'From branch to heart',
        s[F.Phase] === F.Lanterns
          ? 'Each station saved a last load. Fresh production waits until the windows are lit. Open circles need a delivery home.'
          : 'Choose a station to reroute it. A red count marks a full platform or held train. Changes apply next trip.',
      ) +
      this.postMeter() +
      '<div class="route-list">' +
      rows +
      '</div>' +
      auto() +
      row(tiny('shop:' + U.Fork, 'Switchbox') + tiny('market', 'Demand') + tiny('controls', 'Routing help'))
    )
  }
  jobs() {
    const s = this.s,
      r = this.r,
      j = s[F.Service],
      group = this.jobPage
    if (s[F.Phase] === F.Lanterns) return this.lanterns()
    const labels = ['Spring', 'Summer', 'Autumn', 'Winter', 'Gold I', 'Gold II'].slice(
      0,
      s[F.Phase] === F.Free ? 6 : 4,
    )
    let body = '<div data-job="' + j + '" data-connected="' + r.q(Q.Connected) + '"></div>'
    if (j) {
      body +=
        h(services[j - 1][0], services[j - 1][1] + '<b id="service-next"></b>') +
        line('<span id="job-time"></span>', '<span id="job-work"></span> ' + services[j - 1][2]) +
        '<p class="subtle">' +
        jobTips[j - 1] +
        '</p>' +
        row(main('close', 'Back to the rails') + tiny('job:0', 'Cancel service'))
    } else if (s[F.Prize] < 0)
      body +=
        '<p class="banner">Time ran out. You keep all fares. Retry freely or turn on relaxed deadlines.</p>'
    else if (s[F.Prize] > 0)
      body += '<p class="banner">Ticket punched · Earned ' + fmt(s[F.Prize]) + ' sap.</p>'
    else
      body +=
        '<p>Complete one service in the current season to seal a ring. Return later to collect every stamp.</p>'
    body += tabs(labels, 'job-page', group)
    if (group > s[F.Season] && s[F.Phase] !== F.Free)
      return body + '<p>These tickets open in ' + seasons[group] + '.</p>'
    for (let offset = 1; offset <= 3; offset++) {
      const id = group * 3 + offset
      const [name, desc, unit] = services[id - 1]
      const won = !!(s[F.Badges] & (1 << id)),
        needed = r.q(Q.Workable, id)
      const ready = r.q(Q.Connected) >= needed
      const prizeText = id > 12 ? heirlooms[id - 13][0] + ' heirloom' : fmt(r.q(Q.Prize, id)) + ' sap'
      const label = j ? '' : !ready ? 'Connect ' + needed + ' stops' : won ? 'Run again' : 'Take service'
      body +=
        '<article class="service"><div><small>' +
        r.q(Q.Quota, id) +
        ' ' +
        unit +
        ' · ' +
        (s[F.Assist] ? 'Relaxed' : r.q(Q.Duration, id) / 20 + 's') +
        ' · ' +
        prizeText +
        '</small>' +
        h((won ? '✓ ' : '') + name, desc) +
        '</div>' +
        (j ? '' : button(ready ? 'job:' + id : 'routes', label, ready ? 'solid' : 'minor')) +
        '</article>'
    }
    return (
      body +
      toggle('relax', 'Relax deadlines', !!s[F.Assist]) +
      (s[F.Phase] === F.Free ? row(tiny('heirlooms', 'Wear an heirloom')) : '')
    )
  }
  market() {
    const s = this.s,
      r = this.r
    let list =
      '<div data-order="' +
      s[F.Order] +
      '">' +
      card(
        'wagon-' + s[F.Order],
        goods[s[F.Order]] + ' in demand',
        'Prices change in <b id="market-time"></b>. Fares are paid on arrival.',
      ) +
      '</div>'
    for (let k = 1; k <= 6; k++) {
      list += line(
        icon('wagon-' + k) + ' <span id="market-name-' + k + '"></span>',
        icon('sap', 'coin') + ' <span id="market-price-' + k + '"></span> each',
      )
    }
    if (r.has(U.Charter)) list += line('Royal charter', '<span id="charter-count"></span>')
    if (r.q(Q.Forecast)) list += line('Next demand', goods[r.q(Q.Forecast)])
    return (
      list +
      row(
        (r.has(U.Offer) && !s[F.Override] ? main('offer', 'Change demand') : '') +
          tiny('shop:' + U.Honey, 'Market upgrades'),
      )
    )
  }
  lanterns() {
    return (
      card(
        'lamp',
        'The last collection',
        'Every station kept a parcel for Pip. Ordinary services return after the last train. Bring each parcel to Heartwood and check the Route book for unlit stops.',
      ) +
      line('Windows lit', '<span id="window-count"></span>') +
      row(main('routes', 'Route book') + tiny('close', 'Back to the line'))
    )
  }
  postMeter() {
    const l = this.s[F.Letter]
    if (!l || this.s[F.Phase] !== F.Running) return ''
    return row(tiny('letter:' + l, letters[l - 1][0] + ' · <span id="letter-count"></span> stamps ›'))
  }
  season() {
    const { r, s } = this,
      j = s[F.Season],
      reason = r.q(Q.Seal)
    if (s[F.Phase] === F.Free) return this.postgame()
    const text = pages[j]
    const complete = reason === 0
    let out =
      '<div data-seal="' +
      reason +
      '" data-service="' +
      s[F.Won] +
      '">' +
      card(['bud', 'wagon-5', 'punch', 'seed-0', 'seed-2'][j], text[0], text[1]) +
      '</div>'
    if (s[F.Phase] === F.Lanterns) out += this.lanterns()
    out += this.postMeter()
    if (j < 4) {
      out +=
        line('Season growth', '<span id="season-amount"></span>') +
        tally(s[F.SeasonMade], r.q(Q.Goal)) +
        line('Connected stations', '<span id="season-connected"></span>') +
        line('Special service', s[F.Won] ? services[s[F.Won] - 1][0] + ' ✓' : 'Choose one') +
        line('Busiest line', '<span id="season-winner"></span>')
      if (j) out += line('Bonus growth', '<span id="season-extra"></span>')
      if (complete) {
        out +=
          '<p>Keep all lines and parts. Seal <span id="ring-name"></span> into the wood for <b>+1 space</b> there and <b>+7 speed</b> everywhere.</p>'
        if (s[F.Service])
          out +=
            '<p class="banner">Sealing ends the current special service. You can take it again next season.</p>'
        if (j < 3) out += this.schools(true)
        out += row(main('seal', 'Seal ' + seasons[j] + ' ring'))
      } else {
        out += row(
          tiny('routes', 'Manage routes') +
            (s[F.Won] ? '' : main('jobs', 'Services')) +
            (j ? tiny('school', 'Switch line') : ''),
        )
      }
    }
    if (j) {
      out += h('In the grain')
      for (let i = 0; i < j; i++)
        out += line(seasons[i], names[s[F.Rings + i]] + ' → ' + names[s[F.RingTo + i]])
    }
    return out
  }
  schools(future = false) {
    return (
      h(
        future ? 'Next season’s line' : 'Choose a specialty',
        'One growth per load, plus your line’s bonus. Change freely without losing growth.',
      ) +
      '<div class="schools">' +
      schools
        .map(([name, info], i) =>
          button(
            (future ? 'choose:' : 'school-set:') + i,
            '<b>' + name + '</b><span>' + info + '</span>',
            (future ? this.school : this.s[F.School]) === i ? 'active' : '',
          ),
        )
        .join('') +
      '</div>'
    )
  }
  postgame() {
    return (
      card(
        'seed-2',
        'The workshop is yours',
        'Parts are free and every distance is open. Gold services earn heirlooms to carry onto your next railway.',
      ) +
      line('Service stamps', bitCount(this.s[F.Badges]) + ' / 18') +
      line('Heirlooms', bitCount(this.s[F.Keepsakes]) + ' / 6') +
      line('Farewells', bitCount(this.s[F.Endings]) + ' / 3') +
      row(main('jobs', 'Gold services') + tiny('heirlooms', 'Heirlooms') + tiny('shop', 'Workshop')) +
      row(tiny('letters', 'Letters from Pip · ' + bitCount(this.s[F.Album]) + ' / 3')) +
      row(tiny('again', 'Replay last train') + tiny('restart', 'New seed') + tiny('credits', 'Credits'))
    )
  }
  mail() {
    const s = this.s
    return (
      card(
        'pip-point',
        'From a very small tree',
        'Each letter is an optional challenge for a new game. It changes how the trains work and asks for stamps in every season. Finish the story to get a reply.',
      ) +
      '<div class="parcels">' +
      letters
        .map(([name, rule, perk], i) =>
          button(
            'letter:' + (i + 1),
            icon(postArt[i + 1]) +
              '<span><b>' +
              (s[F.Album] & (2 << i) ? '✓ ' : '') +
              name +
              '</b>' +
              rule +
              '<small>' +
              perk +
              '</small></span>',
          ),
        )
        .join('') +
      '</div>'
    )
  }
  letter() {
    const s = this.s,
      r = this.r,
      l = this.arg
    const [name, rule, perk, tip, reply] = letters[l - 1]
    let text = card(postArt[l], name, rule) + '<p class="banner">' + perk + '</p><p>' + tip + '</p>'
    if (s[F.Album] & (1 << l)) text += '<blockquote>“' + reply + '” <b>— Pip</b></blockquote>'
    if (l === s[F.Letter] && s[F.Phase] === F.Running) {
      const list = names
        .slice(1, s[F.Grown] + 1)
        .map((station, i) => {
          const stamp = 2 << i
          return line(
            station,
            s[F.Postmarks] & stamp ? '✓ Stamped' : s[F.Paired] & stamp ? 'One more train' : 'Open',
          )
        })
        .join('')
      return (
        text +
        line('This season', r.q(Q.PostCount) + ' / ' + r.q(Q.PostGoal) + ' stamps') +
        list +
        row(main('routes', 'Route book') + tiny('put-away', 'Put away letter'))
      )
    }
    return text + row(main('invite:' + l, 'Choose map') + tiny('back', 'Back'))
  }
  body(page) {
    const a = this.app,
      { r, s } = this,
      opts = a.opts
    switch (page) {
      case 'shop':
        return this.shop()
      case 'assign':
        return this.assign()
      case 'kits':
        return this.kits(this.arg)
      case 'kit':
        return this.kit(this.arg)
      case 'routes':
        return this.routes()
      case 'station':
        return this.station()
      case 'jobs':
        return this.jobs()
      case 'market':
        return this.market()
      case 'season':
        return this.season()
      case 'school':
        return this.schools()
      case 'postgame':
        return this.postgame()
      case 'pause':
        return (
          card(
            'watch',
            'Trains paused',
            'Seed ' +
              String(s[F.Seed]).padStart(5, '0') +
              ' · ' +
              time(s[F.PlayTime] / 20) +
              ' on the railway',
          ) +
          '<div class="menu-list">' +
          main('close', 'Resume') +
          tiny('settings', 'Sound & assistance') +
          tiny('controls', 'How to play') +
          tiny('saves', 'Save & resume') +
          tiny('restart', 'New timetable') +
          tiny('credits', 'Credits') +
          '</div>' +
          '<a class="footer-link" href="../">Back to Sapline Express</a>'
        )
      case 'controls':
        return (
          h(
            'Send the sap home',
            'Flip the red lever. When a bud grows, choose it and then a destination. Use Best fit for a suggestion. Each new stop comes with its own train.',
          ) +
          h(
            'Read the line',
            'The lantern number counts waiting loads. A red ! means a crowded platform or a held train. The route book lists all queues. Route to another platform for a transfer, or go straight to Heartwood for payment.',
          ) +
          h(
            'Work the switches',
            'Select a stop to change its main line. Fit Forked tongue for a second track, then flip A or B or use a schedule. Undo reverses five edits. Return workshop parts for a full refund. In-flight trains finish safely.',
          ) +
          h(
            'Grow a ring',
            'Finish one service this season, connect the buds and fill the growth target. Gold numbers show fares. Green leaves show bonus growth on larger maps. The busiest station becomes part of the next ring. Tap the season at the top for details. A whistle boosts new departures.',
          ) +
          h(
            'Touch or mouse',
            'Tap buttons and stations. No dragging required. Use +, − and Fit for the map. You can also pinch or scroll to zoom, and drag to pan when zoomed.',
          ) +
          h(
            'Keyboard',
            'Tab or arrows to move, Enter or Space to act, Esc to go back. U workshop, B whistle, J journal, T services, R routes, Z undo, M sound, P pause. Use + and − to zoom, 0 to fit.',
          ) +
          h(
            'Standard gamepad',
            'D-pad or left stick to move, A to select, B to go back, X to whistle, Y for workshop, Start to pause. Shoulder buttons visit every control in order. Left and right adjust sliders and map seeds. Press a button to reconnect.',
          ) +
          row(tiny('settings', 'Sound & assistance') + main('close', 'Back to the line'))
        )
      case 'settings':
        return (
          h('Sound', 'The first press enables playback. Voice lines also appear in the journal.') +
          toggle('option:mute', 'Mute everything', opts.mute) +
          ['music', 'effects', 'speech']
            .map(
              (key, i) =>
                '<label class="setting">' +
                ['Music', 'Rail effects', 'Voices'][i] +
                '<input type="range" data-volume="' +
                key +
                '" min="0" max="100" step="5" value="' +
                opts[key] +
                '"><b>' +
                opts[key] +
                '%</b></label>',
            )
            .join('') +
          row(tiny('speak:oren-1', 'Hear Oren') + tiny('listen', 'Test whistle')) +
          h('Assistance') +
          toggle('option:captions', 'Voice captions', opts.captions) +
          toggle('option:labels', 'Station names', opts.labels) +
          toggle('option:contrast', 'High contrast', opts.contrast) +
          toggle('option:reduced', 'Reduce motion & glow', opts.reduced) +
          toggle('option:slow', 'Slow play · 55% speed', opts.slow) +
          toggle('relax', 'Relax service deadlines', !!s[F.Assist]) +
          '<p class="subtle">Relaxed services have no time limit. All rewards and endings stay available.</p>'
        )
      case 'saves':
        return (
          h(
            'Your local timetable',
            a.saves.writable
              ? 'Saved on this browser every eight seconds and after edits. Export a copy before clearing site data.'
              : 'Local storage is unavailable. Export a copy before leaving.',
          ) +
          line('Loads home', fmt(s[F.Loads])) +
          line('Parts fitted', s[F.Purchases] + ' / 88') +
          line('Play time', time(s[F.PlayTime] / 20)) +
          row(main('export', 'Export JSON') + tiny('import', 'Import save')) +
          (a.saves.previous()
            ? row(
                tiny(
                  'backup',
                  a.saves.temporaryBackup
                    ? 'Restore previous railway · this tab only'
                    : 'Restore before last restart or import',
                ),
              )
            : '') +
          h(
            'While you’re away',
            'Active timetables run at ' +
              r.q(Q.AwayRate) +
              '% speed for up to ' +
              (r.has(U.Restful) ? 4 : 2) +
              ' hours away. Paused trains, special services and the last journey wait for you. Imports open paused and do not earn back pay.',
          ) +
          '<p class="subtle">Progress stays on this device. No account, analytics or cloud saves.</p>'
        )
      case 'confirm-import':
        return (
          h(
            'Replace the current timetable?',
            'The file passed inspection. Importing will open it paused. Your current line is backed up here first.' +
              (a.saves.writable ? '' : ' This backup will last only until the tab closes.'),
          ) +
          line('Sap', fmt(this.imported.railway[F.Sap])) +
          line('Loads', fmt(this.imported.railway[F.Loads])) +
          row(main('restore', 'Restore this railway') + tiny('back', 'Cancel'))
        )
      case 'letters':
        return this.mail()
      case 'letter':
        return this.letter()
      case 'put-away':
        return (
          h(
            'Finish this timetable without a letter?',
            'Keep the railway and all your parts. The letter’s rules and stamp goals will end. You can try again on a new map.',
          ) + row(main('back', 'Keep collecting') + tiny('standard', 'Put away letter'))
        )
      case 'restart':
        return (
          h(
            'Begin a new timetable',
            'Leave the seed at 0 for the story map, or choose another number for a new arrangement of cargo and stops. Your previous timetable will be kept in Save & resume.' +
              (a.saves.writable ? '' : ' Export it first to keep a copy after closing the tab.'),
          ) +
          (s[F.Phase] === F.Free || s[F.Reruns]
            ? '<p>You keep your heirlooms and Pip’s replies. The railway starts again from one switch.</p>'
            : '<p>Your new railway starts with no parts or income.</p>') +
          (this.arg?.letter
            ? '<p class="banner">Challenge · ' +
              letters[this.arg.letter - 1][0] +
              '. ' +
              letters[this.arg.letter - 1][1] +
              '</p>'
            : '') +
          '<label class="setting">Map seed <input id="seed-input" type="number" max="99999" min="0" step="1" value="' +
          (this.arg?.seed ?? (s[F.Phase] === F.Free ? (s[F.Seed] + 13691) % 100000 : 0)) +
          '" inputmode="numeric"></label>' +
          row(tiny('roll', 'Roll seed') + tiny('export', 'Export current save')) +
          row(main('back', 'Keep this railway') + button('new', 'Start new game', 'danger'))
        )
      case 'damaged':
        return (
          h(
            'This timetable needs mending',
            'The saved copy failed inspection. Import a backup or start a clean railway.',
          ) + row(main('import', 'Import backup') + tiny('clean', 'Start fresh'))
        )
      case 'conflict':
        return (
          h(
            'Another tab saved this railway',
            'This tab has stopped writing to protect your progress. You can export it or reload the other tab’s save.',
          ) + row(main('reload', 'Reload latest') + tiny('export', 'Export this copy'))
        )
      case 'recap': {
        const info = a.recap
        const dur = (x) =>
          x >= 3600 ? Math.floor(x / 3600) + 'h ' + Math.floor((x % 3600) / 60) + 'm' : time(x)
        return (
          card(
            'oren-0',
            'Night mail',
            'Away for ' +
              dur(info.seconds) +
              '. Credited ' +
              dur(info.used) +
              ' at ' +
              info.rate +
              '% speed.' +
              (info.used < info.seconds ? ' You reached the offline cap.' : ''),
          ) +
          line('Golden sap', '+' + fmt(info.sap)) +
          line('Loads home', '+' + fmt(info.loads)) +
          line('New buds', '+' + info.buds) +
          row(main('close', 'Back to the line'))
        )
      }
      case 'refund': {
        const id = this.selected,
          removed = parts.filter((_, j) => r.q(Q.Removed, id, j)).map((p) => p[0])
        return (
          h(
            'Return ' + parts[id][0] + '?',
            'This also returns dependent parts and their repeat levels. Engines and rules that need them return to standard settings. The route undo list clears. Your main lines stay connected.',
          ) +
          '<p class="banner">' +
          removed.join(' · ') +
          '</p>' +
          row(
            main('sell:' + id, 'Return for ' + fmt(r.q(Q.Return, id)) + ' sap') + tiny('back', 'Keep fitted'),
          )
        )
      }
      case 'book': {
        const max = s[F.Season],
          n = Math.min(this.folder, max)
        const voiceKeys = [
          ['oren-0', 'oren-1', 'oren-2'],
          ['oren-4'],
          ['oren-3', 'oren-5', 'pip-0', 'pip-1'],
          ['pip-2', 'oren-6'],
          ['pip-3', 'oren-7', 'oren-8', 'pip-4', 'oren-9'],
        ][n]
        return (
          tabs(seasons.slice(0, max + 1), 'folder', n) +
          card(['oren-0', 'beetle-2', 'punch', 'oren-2', 'pip'][n], pages[n][0], pages[n][1]) +
          '<div class="readings">' +
          voiceKeys
            .filter((key) => n < 4 || s[F.Endings] || key === 'pip-3')
            .map((k) =>
              button('speak:' + k, '<b>▷ ' + (k.startsWith('pip') ? 'Pip' : 'Oren') + '</b> ' + story[k]),
            )
            .join('') +
          '</div>' +
          row(
            tiny('controls', 'How to play') +
              (s[F.Keepsakes] ? tiny('heirlooms', 'Heirlooms') : '') +
              tiny('saves', 'Save & resume'),
          )
        )
      }
      case 'chapter': {
        const n = s[F.Season]
        return (
          card(['bud', 'beetle-1', 'oren-2', 'pip', 'seed-0'][n], seasons[n] + ' · Ring ' + n, pages[n][1]) +
          h(
            names[s[F.Rings + n - 1]] + ' in the wood',
            'One more space there and seven more speed points for every engine. All of your lines still run.',
          ) +
          '<p class="banner">' +
          [
            '',
            'Rain depots, beetle passengers and pollen trains are stirring.',
            'Look for outer stops and autumn’s apple harvest. Try a graft tunnel.',
            'Frost slows the engines for fifteen seconds each minute. A winter firebox keeps them warm.',
            'Each stop has saved a last load. New freight waits while you collect twelve stamps. Transfers count.',
          ][n] +
          '</p>' +
          row(main('close', n === 4 ? 'Light the windows' : 'Start the season'))
        )
      }
      case 'boarding':
        return (
          card(
            'oren-2',
            'One passenger, one parcel',
            'The ticket punch opened like a shell. “I’m frightened,” said Pip. Oren took off his cap. “So was I on my first trip.” In the carriage there was just enough room for one piece of home.',
          ) +
          '<div class="parcels">' +
          choices
            .map(([name, img, note, bonus], i) =>
              button(
                'choose-final:' + (i + 1),
                icon(img) +
                  '<span><b>' +
                  name +
                  '</b>' +
                  note +
                  '<small>Free build · ' +
                  bonus +
                  '</small></span>',
              ),
            )
            .join('') +
          '</div>'
        )
      case 'ending':
        return (
          '<img class="print" src="../art/farewell.webp" alt="Oren waves from his train as Pip opens a first tiny window in the new tree.">' +
          h('A railway takes root', choices[s[F.Choice] - 1][4]) +
          (s[F.Letter] ? '<blockquote>“' + letters[s[F.Letter] - 1][4] + '” <b>— Pip</b></blockquote>' : '') +
          '<blockquote>“Keep the punch. It’s your railway now.” <b>— Oren</b></blockquote>' +
          line('First journey', time(s[F.FinishTime] / 20)) +
          line('Loads home', fmt(s[F.Loads])) +
          line('Growth rings', '4') +
          row(main('credits', 'Roll credits') + tiny('continue', 'Enter free build'))
        )
      case 'credits':
        return (
          '<div class="credits">' +
          icon('crest') +
          '<h3>Sapline Express</h3><p>A railway in a living tree</p>' +
          '<p><b>A game by nearbycoder</b><br>Made with Codex and the Blood language</p><p>Oren Thimble, conductor · Pip, the last seed<br>Original illustrations created with OpenAI ImageGen<br>Character performances, rail effects and score created with OpenAI Sound</p>' +
          '<p><i>Whistlewood · A Little Brass · In the Rings</i><br>Lettering in Rye, Fraunces and Barlow Semi Condensed</p><p>Thank you for tending every branch.</p>' +
          '<a href="https://github.com/nearbycoder/sapline-express" target="_blank" rel="noopener">Source & licenses</a> · <a href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener">Support</a>' +
          row(
            s[F.Phase] === F.Ending
              ? main('continue', 'Enter free build')
              : main('close', 'Back to the rails'),
          ) +
          '</div>'
        )
      case 'heirlooms':
        return (
          h(
            'One pin on your cap',
            'Complete gold services in free build. Wear one reward here or bring it aboard a new timetable.',
          ) +
          '<div class="schools">' +
          heirlooms
            .map(([name, info], i) => {
              const got = s[F.Keepsakes] & (1 << (i + 1))
              return button(
                got ? 'wear:' + (i + 1) : 'jobs',
                '<b>' + (got ? '' : '◇ ') + name + '</b><span>' + info + '</span>',
                s[F.Charm] === i + 1 ? 'active' : '',
              )
            })
            .join('') +
          '</div>' +
          row(tiny('wear:0', 'Put away') + main('jobs', 'View tickets'))
        )
      default:
        return ''
    }
  }
  handle(op, args, el) {
    const [i = 0, j = 0] = args.map(Number)
    const { r, s, app: a } = this
    const command = (...args) => {
      const code = r.cmd(...args)
      if (code) a.notify('That change is unavailable. Check the requirements.')
      return !code
    }
    switch (op) {
      case 'back':
        this.back()
        break
      case 'close':
        this.close()
        break
      case 'shop': {
        if (args.length) this.selected = i
        else if (!this.r.has(this.selected) && [3, 4].includes(this.r.q(Q.Fit, this.selected)))
          this.selected = this.first(0)
        this.open('shop')
        break
      }
      case 'book':
        this.open('book')
        this.folder = s[F.Season]
        this.refresh()
        break
      case 'part':
        this.selected = i
        this.refresh('part:' + i)
        break
      case 'branch':
        this.selected = this.first(i)
        this.refresh('branch:' + i)
        break
      case 'ready': {
        let k = this.selected
        for (let n = 0; n < F.Parts; n++) {
          k = (k + 1) % F.Parts
          if (!r.q(Q.Fit, k)) {
            this.selected = k
            this.refresh('ready')
            return true
          }
        }
        a.notify('No new parts ready yet. Check repeat levels or the next ring.')
        break
      }
      case 'fit': {
        if (r.q(Q.Fit, i) === 5) {
          a.notify('Still earning sap. Trains keep running while you shop.')
          return false
        }
        if (!command(A.Buy, i)) return false
        a.sound.fx('ding', 1, 1.25)
        a.world.sparkle(0)
        const name = i >= F.Parts ? tuneNames[i - F.Parts] : parts[i][0]
        this.refresh(i < F.Parts ? 'equip:' + i : 'fit:' + i)
        a.notify(name + ' fitted!')
        break
      }
      case 'equip': {
        const slot = this.slots.get(i)
        if (slot?.group === 4) this.open('routes')
        else if (slot || i === U.Fork) this.open('assign', i)
        else if ([U.Chalk, U.Offer, U.Charter].includes(i)) this.open('market')
        else this.close()
        break
      }
      case 'buy-kit': {
        if (r.q(Q.KitPrice, i) > s[F.Sap]) {
          a.notify('Trains keep earning while the workshop is open.')
          return false
        }
        const n = s[F.Purchases]
        if (command(A.Kit, i)) {
          const count = s[F.Purchases] - n
          a.sound.fx('ding', 1, 1.13)
          a.world.sparkle(0)
          this.back()
          a.notify(count + ' part' + (count === 1 ? '' : 's') + ' fitted. Set up engines in Routes.')
        }
        break
      }
      case 'batch': {
        if (r.q(Q.BatchPrice, i, j) > s[F.Sap]) {
          a.notify('You need more sap to fit these levels together.')
          return false
        }
        if (command(A.Batch, i, j)) {
          this.refresh()
          a.sound.fx('ding', 0.9, 1.18)
        }
        break
      }
      case 'assign-to': {
        const slot = this.slots.get(this.arg)
        if (command(A.Configure, i, slot.group, slot.n)) {
          this.close()
          a.world.sparkle(i)
          a.notify(names[i] + ' · ' + groups[slot.group][slot.n] + ' next trip')
        }
        break
      }
      case 'sell':
        if (command(A.Refund, i)) {
          this.back()
          this.refresh()
          a.notify('Parts returned at full price.')
        }
        break
      case 'unlevel':
        if (command(A.Rewind, i)) this.refresh()
        break
      case 'toggle':
        if (command(A.Toggle, i)) this.refresh()
        break
      case 'station-tab':
        this.group = i
        this.refresh()
        break
      case 'set':
        if (command(A.Configure, this.arg, i, j)) {
          this.refresh()
          a.notify('Ready for the next trip.')
        }
        break
      case 'switch':
        if (command(A.Flip, i)) this.refresh()
        break
      case 'remove':
        if (command(A.Lay, i, -1, 1)) {
          this.group = 0
          this.refresh()
        }
        break
      case 'job-page':
        this.jobPage = i
        this.refresh()
        break
      case 'job':
        if (command(A.Service, i)) {
          if (i) {
            this.close()
            a.notify(services[i - 1][0] + ' · Service started')
            a.sound.fx('whistle', 0.6)
          } else this.refresh()
        }
        break
      case 'offer':
        if (command(A.Market)) this.refresh()
        break
      case 'choose':
        this.school = i
        this.refresh()
        break
      case 'school-set':
        if (command(A.School, i)) {
          this.back()
          a.notify(schools[i][0] + ' selected.')
        }
        break
      case 'seal': {
        if (!command(A.Seal, this.school)) return false
        this.close()
        a.world.fit()
        a.world.sparkle(0, '#ffee98', 40)
        a.sound.fx('ding', 1, 0.73)
        this.open('chapter')
        const n = s[F.Season]
        if (n === 2) {
          a.sound.say('oren-3', true)
          a.sound.say('oren-5')
          a.sound.say('pip-0')
        }
        if (n === 3) a.sound.say('pip-2', true)
        if (n === 4) a.sound.say('pip-3', true)
        break
      }
      case 'wear':
        if (command(A.Wear, i)) this.refresh()
        break
      case 'invite':
        this.open('restart', { letter: i })
        break
      case 'standard':
        if (command(A.PutAway)) {
          this.close()
          a.notify('Back on the regular timetable.')
        }
        break
      case 'again':
        if (command(A.Finale, 0)) {
          this.close()
          a.notify('Light every window for another farewell.')
        }
        break
      case 'choose-final':
        if (command(A.Finale, i)) {
          this.close()
          a.world.fit()
          a.sound.fx('whistle', 0.62)
        }
        break
      case 'continue':
        if (command(A.Finale)) {
          this.close()
          a.world.fit()
          this.open('postgame')
        }
        break
      case 'credits':
        this.open('credits')
        if (s[F.Phase] === F.Ending) a.sound.say('oren-9')
        break
      case 'folder':
        this.folder = i
        this.refresh()
        break
      case 'speak':
        a.sound.say(args[0], true)
        break
      case 'listen':
        a.sound.fx('whistle', 0.83)
        break
      case 'option':
        a.opts[args[0]] = !a.opts[args[0]]
        a.sound.unlock()
        a.apply()
        this.refresh()
        break
      case 'relax':
        command(A.Relax, 1 - s[F.Assist])
        this.refresh()
        break
      case 'export':
        a.saves.download(a.paused)
        return false
      case 'import':
        document.getElementById('import').click()
        return false
      case 'backup':
        try {
          this.imported = unpack(r, a.saves.previous())
          this.open('confirm-import')
        } catch {
          a.notify('The backup could not be read.')
        }
        return false
      case 'restore': {
        a.saves.backup()
        r.load(this.imported.railway)
        this.close()
        a.resetVisuals()
        this.open('pause')
        a.notify(
          a.saves.temporaryBackup ? 'Restored. Previous railway kept in this tab only.' : 'Save restored.',
        )
        break
      }
      case 'reload':
        location.reload()
        return false
      case 'clean':
        a.saves.damaged = false
        this.close()
        break
      case 'roll':
        document.getElementById('seed-input').value = Math.floor(Math.random() * 100000)
        return false
      case 'new': {
        const seed = document.getElementById('seed-input').valueAsNumber
        if (!Number.isInteger(seed) || seed < 0 || seed > 99999) {
          a.notify('Choose a seed from 0 to 99999.')
          return false
        }
        a.saves.backup()
        if (s[F.Phase] === F.Free || s[F.Reruns]) {
          if (!command(A.Replay, seed, this.arg?.letter || 0)) return false
        } else r.init(seed)
        this.close()
        a.resetVisuals()
        if (a.saves.temporaryBackup)
          a.notify('Previous railway kept in this tab only. Use Save & resume to restore it.', 9000)
        aim(document.getElementById('switch'))
        break
      }
      default:
        if (!titleMap[op]) return false
        this.open(op, i)
    }
    return true
  }
}
