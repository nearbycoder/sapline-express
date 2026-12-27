import { A, F, Q, U, parts, services, schools, letters } from './bindings.js'
import { Railway } from './sim.js'
import { World, images } from './world.js'
import { clamp } from './wood.js'
import { Saves, unpack, key } from './store.js'
import { Sound } from './audio.js'
import { initInput, aim } from './input.js'
import { Desk } from './panels.js'
import { fmt, story, names, goods, routeErrors, seasons, bitCount, icon, safe } from './content.js'

const $ = (id) => document.getElementById(id)
const show = (id, value) => {
  const el = $(id)
  if (el.textContent !== String(value)) el.textContent = value
}
const artwork = (el, name) => {
  const path = '../art/' + name + '.webp'
  if (el.getAttribute('src') !== path) el.src = path
}
const svg = (path) => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">' + path + '</svg>'
const speaker = (muted) =>
  svg(
    '<path d="M3 9h4l5-4v14l-5-4H3z"/>' +
      (muted ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>'),
  )
const progress = (v, a) => clamp(v / Math.max(1, a), 0, 1)
function preferences(save) {
  const opts = {
    mute: false,
    music: 55,
    effects: 68,
    speech: 84,
    captions: true,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    labels: true,
    contrast: false,
    slow: false,
  }
  try {
    const old = JSON.parse(save.get('.options') || '{}')
    for (const k in opts)
      if (typeof old[k] === typeof opts[k])
        opts[k] = typeof opts[k] === 'number' ? clamp(old[k], 0, 100) : old[k]
  } catch {}
  return opts
}
class Game {
  constructor(r, imgs) {
    this.r = r
    this.s = r.s
    this.desk = $('desk')
    this.saves = new Saves(r)
    this.opts = preferences(this.saves)
    this.speed = 1
    this.time = 0
    this.elapsed = 0
    this.redraw = true
    this.lastPaint = -1
    this.lastUI = -1
    this.voice = ''
    this.pick = null
    this.paused = false
    this.routeStep = 0
    this.world = new World($('world'), r, imgs)
    this.sound = new Sound(this.opts, (name) => this.caption(name))
    this.menu = new Desk(this)
    this.lastSave = performance.now()
    this.bind()
    this.apply()
    const saved = this.saves.read()
    if (saved) this.resume(saved)
    else if (this.saves.damaged) this.menu.open('damaged')
    // A printed timetable can invite a player to a particular map. Never
    // replace a save on navigation, including a recovered or paused one.
    const url = new URL(location.href),
      invite = url.searchParams.get('seed')
    if (invite !== null) {
      url.searchParams.delete('seed')
      history.replaceState(history.state, '', url)
      if (/^\d{1,5}$/.test(invite) && !this.saves.damaged) {
        const seed = Number(invite)
        if (saved) {
          if (seed !== this.s[F.Seed]) this.menu.open('restart', { seed })
        } else {
          this.r.init(seed)
          this.resetVisuals()
          this.save()
        }
      }
    }
    if (!this.saves.writable)
      this.notify('Saving unavailable. Use Pause → Save & resume → Export JSON.', 9000)
    this.sync()
    requestAnimationFrame((t) => this.frame(t))
  }
  bind() {
    $('pause').innerHTML = svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>')
    this.desk.addEventListener('cancel', (e) => {
      e.preventDefault()
      this.back()
    })
    document.addEventListener('click', (e) => {
      const control = e.target.closest('[data-act]')
      if (!control) return
      const act = control.dataset.act
      if (!['bell', 'mute', 'start', 'confirm-buy', 'flip', 'fit'].includes(act))
        this.sound.fx('lever', 0.28, 1.25)
      this.action(act, control)
    })
    $('import').addEventListener('change', async (e) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      try {
        if (file.size > 65536) throw Error('Files must be smaller than 64 KB.')
        this.menu.imported = unpack(this.r, await file.text())
        this.menu.open('confirm-import')
      } catch (err) {
        this.notify(err.message)
      }
    })
    window.addEventListener('resize', () => {
      this.world.resize()
      this.redraw = true
    })
    document.addEventListener('visibilitychange', () => (document.hidden ? this.hide() : this.wake()))
    window.addEventListener('pagehide', () => this.hide())
    window.addEventListener('pageshow', () => this.wake())
    window.addEventListener('storage', (e) => {
      if (e.key !== key || !e.newValue || this.saves.conflict) return
      this.saves.conflict = true
      this.paused = true
      this.sound.pause(true)
      this.menu.open('conflict')
    })
    initInput(this)
  }
  apply() {
    this.world.reduced = this.opts.reduced
    document.body.classList.toggle('reduced', this.opts.reduced)
    document.body.classList.toggle('strong', this.opts.contrast)
    $('game').classList.toggle('nolabels', !this.opts.labels)
    $('mute').innerHTML = speaker(this.opts.mute)
    $('mute').setAttribute('aria-label', this.opts.mute ? 'Enable sound' : 'Mute sound')
    this.sound.levels()
    this.saves.put('.options', JSON.stringify(this.opts))
    this.caption(this.voice)
    this.redraw = true
  }
  save() {
    if (this.saves.damaged && !this.s[F.Phase]) return
    if (!this.saves.write(this.paused) && !this.warned && !this.saves.conflict) {
      this.warned = true
      this.notify('Could not save. Use Pause → Save & resume → Export JSON.', 9000)
    }
    this.lastSave = performance.now()
  }
  hide() {
    if (this.hiddenAt) return
    this.hiddenAt = Date.now()
    this.sound.pause(true)
    this.save()
  }
  wake() {
    if (!this.hiddenAt || document.hidden) return
    const away = Math.floor((Date.now() - this.hiddenAt) / 1000)
    this.hiddenAt = 0
    this.last = performance.now()
    this.sound.pause(false)
    this.offline(away)
    this.redraw = true
    this.sync()
  }
  resume(saved) {
    this.r.load(saved.railway)
    this.paused = !!saved.paused
    this.resetVisuals()
    if (saved.recovered) this.notify('Recovered a valid backup of your railway.', 6000)
    const age = Math.floor((Date.now() - saved.time) / 1000)
    if (this.paused) this.menu.open('pause')
    else if (age > 0) this.offline(age)
    if (!this.desk.open) this.storyPage()
  }
  resetVisuals() {
    this.pick = null
    this.world.pick = null
    this.world.motion = []
    this.world.lastN = 0
    this.world.firstAt = null
    this.world.fit()
    this.world.layout(true)
    this.sound.stopSpeech()
    this.speed = 1
    this.time = 0
    this.elapsed = 0
    this.menu.selected = 0
    this.menu.group = 0
    this.menu.jobPage = null
    this.stopKey = ''
    this.redraw = true
    this.sync()
  }
  offline(seconds) {
    if (this.paused || seconds < 2 || this.saves.conflict) return
    const s = this.s
    const before = [s[F.Sap], s[F.Loads], s[F.Grown]]
    const rate = this.r.q(Q.AwayRate)
    const used = this.r.away(seconds)
    if (used) {
      this.recap = {
        seconds,
        used,
        rate,
        sap: s[F.Sap] - before[0],
        loads: s[F.Loads] - before[1],
        buds: s[F.Grown] - before[2],
      }
      if (seconds >= 20) this.menu.open('recap')
      this.save()
    } else if (s[F.Service] && seconds >= 20)
      this.notify('The service clock waited for you. No offline gains during a service.', 5500)
  }
  caption(name) {
    if (this.voice !== name) this.voiceAt = performance.now()
    this.voice = name
    const el = $('voice')
    const msg = name
      ? '<b>' + (name.startsWith('pip') ? 'Pip' : 'Oren') + '</b> &nbsp; ' + safe(story[name])
      : ''
    el.innerHTML = msg
    el.hidden = !name || !this.opts.captions || this.desk.open
    const inside = $('desk-voice')
    if (inside) {
      inside.innerHTML = name
        ? '<img id="reader" src="../art/' +
          (name.startsWith('pip') ? 'pip' : 'oren-0') +
          '.webp" alt=""><span>' +
          msg +
          '</span>'
        : ''
      inside.hidden = !name || !this.opts.captions
    }
  }
  notify(text, ms = 3000) {
    const el = this.desk.open ? $('desk-note') : $('notice')
    if (!el) return
    el.hidden = false
    el.textContent = text
    clearTimeout(el.timer)
    el.timer = setTimeout(() => (el.hidden = true), ms)
  }
  start() {
    if (this.s[F.Phase] !== F.Idle) return
    this.sound.unlock()
    if (this.r.cmd(A.Start)) return
    this.sound.fx('lever', 1)
    this.sound.say('oren-0', true)
    this.world.firstAt = this.time
    $('switch').classList.add('thrown')
    setTimeout(() => this.sound.fx('whistle', 0.45), 450)
    setTimeout(() => this.sound.fx('tracks', 0.48, 1, 2), 600)
    this.sync()
    this.save()
  }
  after(phase, grown, won, dispatch, service, stamp, journey, boost, loads, trips) {
    const s = this.s,
      r = this.r
    if (phase !== s[F.Phase]) this.storyPage()
    if (s[F.Grown] !== grown) {
      this.world.layout()
      this.world.sparkle(s[F.Grown], '#eefb91', 34)
      this.sound.fx('ding', 0.93)
      if (s[F.Grown] === 2) this.sound.say('oren-1')
      if (s[F.Grown] === 5) this.sound.say('oren-4')
      if (s[F.Grown] === 9) this.sound.say('pip-1')
      if (s[F.Grown] > 2) this.notify(names[s[F.Grown]] + ' has sprouted!')
      this.save()
    }
    if (s[F.Runs] !== trips) {
      for (let i = 1; i <= s[F.Grown]; i++) {
        const z = r.stops[i]
        const age = (s[F.Clock] - z[F.PaidAt] + 86400000) % 86400000
        if (age < this.delta && z[F.LastPay] > 0)
          this.world.paid(z[F.To], z[F.LastPay], !z[F.To] && s[F.Phase] === F.Running ? z[F.Gift] : 0)
      }
    }
    if (s[F.Loads] !== loads) this.sound.fx('ding', 0.28, 0.94 + (s[F.Loads] % 4) * 0.06)
    if (s[F.Dispatches] !== dispatch) this.whistle()
    if (s[F.Stamps] !== stamp) this.sound.fx('ding', 0.8, 1.23)
    if (service && s[F.Service] !== service) {
      this.notify(
        s[F.Prize] > 0
          ? services[service - 1][0] + ' complete! +' + fmt(s[F.Prize]) + ' sap.'
          : 'Time’s up. Retry freely or relax deadlines.',
        4800,
      )
      if (s[F.Prize] > 0) {
        this.world.sparkle(0)
        this.sound.fx('whistle', 0.52, 1.31)
      }
      this.save()
    }
    if (journey && !s[F.Journey]) {
      this.sound.fx('ding', 0.8)
      this.save()
      if (s[F.Phase] === F.Planting && s[F.Germ] === 2) this.sound.say('oren-8')
    }
    if (this.time > this.nextTrack && s[F.Grown] > 1) {
      this.sound.fx('tracks', 0.2, 1 + this.rngSpeed(), 2.6)
      this.nextTrack = this.time + 3900 + this.rngSpeed() * 18000
    }
  }
  rngSpeed() {
    return ((this.s[F.Clock] * 7) % 17) / 100
  }
  nextTrack = 4800
  whistle() {
    this.sound.fx('whistle', 0.7, 1.02)
    this.world.sparkle(0, '#ffe05e', 24)
  }
  update(ticks) {
    const s = this.s
    const before = [
      F.Phase,
      F.Grown,
      F.Won,
      F.Dispatches,
      F.Service,
      F.Stamps,
      F.Journey,
      F.Extra,
      F.Loads,
      F.Runs,
    ].map((k) => s[k])
    this.delta = ticks
    this.r.step(ticks)
    this.after(...before)
  }
  frame(now) {
    this.poll(now)
    if (!document.hidden && !this.hiddenAt) {
      const dt = clamp(now - (this.last ?? now), 0, 250)
      if (!this.paused) {
        const elapsed = dt * this.speed * (this.opts.slow ? 0.55 : 1)
        this.time += elapsed
        this.elapsed += elapsed
        const ticks = Math.floor(this.elapsed / 50)
        if (ticks) {
          this.elapsed -= ticks * 50
          if (this.s[F.Phase] !== F.Idle) this.update(ticks)
        }
      }
      const interval = this.opts.reduced ? 49 : innerWidth < 680 ? 30 : 15
      if (this.redraw || (!this.paused && now - this.lastPaint >= interval)) {
        this.world.draw(this.time, this.elapsed / 50)
        $('game').classList.toggle('vertical', this.world.vertical)
        this.position()
        this.lastPaint = now
        this.redraw = false
      }
      if (now - this.lastUI > 180) {
        this.sync()
        this.lastUI = now
      }
      if (now - this.lastSave > 8000 && !this.paused && this.s[F.Phase]) this.save()
    }
    this.last = now
    requestAnimationFrame((t) => this.frame(t))
  }
  canZoom() {
    return this.s[F.Grown] >= 2 && ![F.Planting, F.Ending].includes(this.s[F.Phase])
  }
  position() {
    const w = this.world
    const place = (el, p) => {
      if (!el || !p) return
      const z = w.locate(p)
      const key = [z.x.toFixed(2), z.y.toFixed(2), z.w.toFixed(2)].join(':')
      if (el.dataset.pos === key) return
      el.dataset.pos = key
      el.style.cssText = 'left:' + z.x + 'px;top:' + z.y + 'px;--size:' + z.w + 'px'
    }
    if (!$('switch').hidden) place($('switch'), w.handle)
    for (const el of $('stops').children) place(el, w.current[+el.dataset.index])
  }
  syncStops() {
    const { s, r, pick } = this,
      root = $('stops')
    const hidden = [F.Planting, F.Ending].includes(s[F.Phase])
    root.hidden = hidden
    if (hidden) return
    const out = s[F.Phase] === F.Outbound
    const n = s[F.Grown] + (out ? 1 : 0)
    const key = [n, s[F.Seed], out, s[F.Grown] === 1].join()
    if (this.stopKey !== key) {
      const id = document.activeElement?.dataset.stop
      root.innerHTML = Array.from(
        { length: n + 1 },
        (_, i) =>
          '<button class="stop" data-index="' +
          i +
          '" data-stop="' +
          i +
          '" data-act="station:' +
          i +
          '"><span class="queue" aria-hidden="true" hidden></span><span class="stop-label"></span><span class="sr-only"></span></button>',
      ).join('')
      if (id != null) aim(root.children[+id])
      this.stopKey = key
    }
    const next = out ? r.q(Q.Checkpoint, s[F.Stop] + 1) : 0
    for (let i = 0; i <= n; i++) {
      const el = root.children[i],
        z = r.stops[i],
        bud = i > 0 && i <= 12 && !z[F.Out]
      const label = el.querySelector('.stop-label'),
        q = el.querySelector('.queue')
      const selected = pick?.id === i
      const available = pick && !selected && !r.q(Q.RouteCheck, pick.id, i, pick.alt)
      const marked = s[F.Phase] === F.Lanterns && s[F.Stamps] & (1 << i)
      const caption = i === 13 ? 'The sky' : bud ? 'Connect' : names[i]
      if (label.textContent !== caption) label.textContent = caption
      el.disabled = s[F.Grown] === 1 || (out && i !== next) || s[F.Phase] === F.Boarding
      el.tabIndex = el.disabled ? -1 : 0
      el.classList.toggle('bud', bud)
      el.classList.toggle('available', !!available)
      el.classList.toggle('unavailable', !!pick && !selected && !available)
      el.classList.toggle('target', !!selected || (out && i === next))
      const wait = i && z ? z[F.Queue] : 0
      const jam = wait >= r.q(Q.Platform) || !!z?.[F.Block]
      q.hidden = !(i > 0 && !out && !bud && (wait || marked || jam))
      if (!q.hidden) {
        const txt = marked ? '✓' : (jam ? '! ' : '') + wait
        if (q.textContent !== String(txt)) q.textContent = txt
        q.classList.toggle('crowded', jam)
        q.classList.toggle('done', !!marked)
      }
      let text = bud ? ' ' + names[i] + ' · ' + goods[r.q(Q.Kind, i)] : ''
      if (i > 0 && i <= 12 && !bud)
        text += ', ' + goods[r.q(Q.Kind, i)] + ', ' + wait + ' waiting' + (jam ? ', crowded' : '')
      if (available) text += ', lay track here'
      if (out && i === next) text += ', send the train'
      if (marked) text += ', window lit'
      const desc = el.querySelector('.sr-only')
      if (desc.textContent !== text) desc.textContent = text
      let fork = el.querySelector('.fork-knob')
      if (z?.[F.Alt] && !out && !pick) {
        if (!fork) {
          fork = document.createElement('span')
          fork.className = 'fork-knob'
          fork.setAttribute('aria-hidden', 'true')
          fork.dataset.act = 'flip:' + i
          el.append(fork)
        }
        const arm = r.q(Q.ActiveArm, i)
        fork.textContent = arm ? 'B' : 'A'
        fork.classList.toggle('b', !!arm)
      } else fork?.remove()
    }
    this.position()
  }
  portrait(base) {
    if (!this.voice || this.opts.reduced) return base
    const ms = performance.now() - this.voiceAt
    const pip = this.voice.startsWith('pip')
    const rest = pip ? 'pip' : this.voice === 'oren-6' ? 'oren-2' : 'oren-0'
    const cel = pip
      ? this.voice === 'pip-0' && ms < 1650
        ? 'pip-whistle'
        : 'pip-point'
      : ['oren-1', 'oren-4', 'oren-7'].includes(this.voice)
        ? 'oren-1'
        : ['oren-2', 'oren-5', 'oren-9'].includes(this.voice)
          ? 'oren-punch'
          : this.voice === 'oren-6' || this.voice === 'oren-8'
            ? 'oren-2'
            : 'oren-talk'
    const pose = ms < 320 || (ms > 1460 && ms < 1950) || ms > 3840 ? rest : cel
    const reader = $('reader')
    if (reader) artwork(reader, pose)
    return pose
  }
  guide() {
    const s = this.s,
      r = this.r,
      phase = s[F.Phase],
      grown = s[F.Grown]
    const ordinary = s[F.Season]
    const goal = r.q(Q.Goal),
      need = r.q(Q.NextBud),
      made = s[F.SeasonMade],
      won = s[F.Won]
    let person = 'oren-0',
      tag = 'Oren · Conductor',
      title = 'The first train',
      hint = 'Flip the red switch to send the sap home.',
      p = 0,
      act = 'start'
    if (s[F.Letter]) tag = 'Pip · ' + letters[s[F.Letter] - 1][0]
    let missing = 0
    for (let i = 1; i <= grown; i++)
      if (!r.stops[i][F.Out]) {
        missing = i
        break
      }
    if (phase !== F.Idle) {
      if (phase === F.Outbound) {
        const i = r.q(Q.Checkpoint, s[F.Stop] + 1)
        tag = 'The outbound train · ' + (s[F.Stop] + 1) + ' / 4'
        person = 'pip'
        title = s[F.Journey]
          ? 'Next stop, ' + (names[i] || 'the sky')
          : 'Depart for ' + (names[i] || 'the sky')
        hint = s[F.Journey] ? 'Watch for the next signal.' : 'Choose the lit station or press this ticket.'
        act = 'station:' + i
        p = s[F.Stop] / 4
      } else if (phase === F.Planting) {
        tag = 'A new place to grow'
        person = 'pip'
        const v = Math.min(s[F.Germ], 2)
        title = ['Nestle Pip in the earth', 'Water the seed', 'Let in the sun'][v]
        hint = [
          'Touch the seed or this ticket.',
          'A drop from Rainwell will do.',
          'Open the leaves above her.',
        ][v]
        p = v / 3
        act = 'plant'
        if (s[F.Journey]) {
          title = ['', 'A warm bed', 'The first two leaves', 'A home of her own'][s[F.Germ]]
          hint = [
            '',
            'Pip nestles in the earth.',
            'The rain has found its way home.',
            'Listen for the whistle.',
          ][s[F.Germ]]
          act = 'none'
          p = s[F.Germ] / 3
        }
      } else if (phase === F.Ending) {
        title = 'A little railway'
        hint = 'Read the last page and credits.'
        act = 'ending'
        p = 1
      } else if (phase === F.Boarding) {
        title = 'One seat left'
        hint = 'Choose what travels with Pip.'
        act = 'boarding'
        person = 'oren-2'
      } else if (grown === 1) {
        title = 'Homeward bound'
        hint = 'The sap is on its way. Watch the wood.'
        act = 'none'
        p = progress(r.stops[1][F.Elapsed], r.stops[1][F.Span])
      } else if (missing) {
        tag = 'New bud · ' + goods[r.q(Q.Kind, missing)]
        title = 'Connect ' + names[missing]
        hint = 'Tap the bud, then a station to lay track.'
        act = 'pick:' + missing + ':0'
        p = 1
        person = 'oren-1'
      } else if (phase === F.Lanterns) {
        const count = bitCount(s[F.Stamps])
        title = count < 12 ? 'Light every window' : 'Punch the last ticket'
        hint = count < 12 ? 'Bring one load home from every station.' : 'Meet Pip at the platform.'
        tag = 'Final collection · ' + count + ' / 12'
        p = count / 12
        act = count < 12 ? 'routes' : 'collect'
        person = 'pip'
      } else if (phase === F.Running && !r.q(Q.Seal)) {
        tag = 'Season complete'
        title = 'Seal the growth ring'
        hint = names[r.q(Q.Winner)] + ' led the way. Keep every line.'
        p = 1
        act = 'season'
        person = 'oren-1'
      } else if (phase === F.Running && r.q(Q.Seal) === 5) {
        tag = 'Pip · ' + r.q(Q.PostCount) + ' / ' + r.q(Q.PostGoal) + ' stamps'
        title = letters[s[F.Letter] - 1][0]
        hint = 'Tap to see which stations need a stamp.'
        p = progress(r.q(Q.PostCount), r.q(Q.PostGoal))
        act = 'letter:' + s[F.Letter]
        person = 'pip-point'
      } else if (!s[F.Purchases] && s[F.Season] === 0 && s[F.Sap] >= r.q(Q.Quote, 0)) {
        title = 'Fit a copper boiler'
        hint = 'Open the workshop. All trains will run faster.'
        p = 1
        act = 'shop:0'
        person = 'oren-1'
      } else if (s[F.Service]) {
        const j = s[F.Service],
          quota = r.q(Q.Quota, j)
        tag =
          (s[F.Assist] ? 'Relaxed' : Math.ceil(s[F.WorkTime] / 20) + 's left') +
          ' · ' +
          s[F.Work] +
          ' / ' +
          quota +
          ' ' +
          services[j - 1][2]
        title = services[j - 1][0]
        hint = services[j - 1][1]
        p = progress(s[F.Work], quota)
        act = 'jobs'
        if (j === 18)
          hint = 'Whistle and bring ' + goods[[2, 5, 3][s[F.Work] % 3]].toLowerCase() + ' home next.'
        if (j === 14 && s[F.ChallengeStop])
          hint = 'Alternate the switch at ' + names[s[F.ChallengeStop]] + '.'
      } else if (phase === F.Free) {
        tag = 'Free build · ' + bitCount(s[F.Keepsakes]) + ' / 6 heirlooms'
        title = 'The open railway'
        hint = 'Try a gold service or a letter from Pip.'
        p = bitCount(s[F.Keepsakes]) / 6
        act = 'postgame'
        person = 'pip'
      } else if (!won && r.q(Q.Connected) >= ordinary * 3 + 2 && s[F.Purchases]) {
        title = 'Take a special service'
        hint = 'Finish one this season. Choose a ticket.'
        act = 'jobs'
        p = progress(made, goal)
        tag = seasons[ordinary] + ' · ' + fmt(made) + ' growth'
      } else if (!s[F.Purchases] && s[F.Season] === 0) {
        const cost = r.q(Q.Quote, 0)
        title = 'Save for the workshop'
        hint = fmt(s[F.Sap]) + ' / ' + cost + ' sap for your first part.'
        p = progress(s[F.Sap], cost)
        act = 'shop:0'
      } else {
        const target = grown < r.q(Q.MaxStops) ? need : goal
        p = progress(made, target)
        act = 'season'
        tag = schools[s[F.School]][0] + ' · ' + fmt(made) + ' / ' + fmt(target)
        title = grown < r.q(Q.MaxStops) ? 'Grow ' + names[grown + 1] : 'Fill the growth ring'
        hint =
          ordinary === 0
            ? 'Each load home adds one growth.'
            : [
                'Every fourth load adds one bonus growth.',
                'Relay via a Swift for extra growth.',
                'A full Bison earns more on a trestle.',
                goods[r.q(Q.Expected)] + ' next · Finish the set for +16 growth.',
              ][s[F.School]]
        if (s[F.Letter] && r.q(Q.PostCount) < r.q(Q.PostGoal)) {
          tag = letters[s[F.Letter] - 1][0] + ' · ' + r.q(Q.PostCount) + ' / ' + r.q(Q.PostGoal) + ' stamps'
          hint = [
            '',
            'Use a transfer for each stamp.',
            'Bring loads home during a whistle.',
            'Send two full trains per platform.',
          ][s[F.Letter]]
          act = 'letter:' + s[F.Letter]
          person = 'pip'
        }
      }
    }
    if (this.pick) {
      const id = this.pick.id
      const focused = document.activeElement?.dataset.stop
      const dest = focused != null && !r.q(Q.RouteCheck, id, +focused, this.pick.alt) ? +focused : null
      const note =
        dest === null
          ? 'Pick a destination'
          : names[dest] +
            ' · ' +
            r.q(Q.Length, id, dest) +
            ' paces' +
            (s[F.Pigment] ? ' · ' + (r.q(Q.GhostTime, id, dest) / 20).toFixed(1) + 's' : '')
      show('pick-label', names[id] + ' → ' + note)
    }
    artwork($('friend'), this.portrait(person))
    show('eyebrow', tag)
    show('objective', title)
    show('hint', hint)
    $('progress').style.width = p * 100 + '%'
    this.guideAction = act
  }
  sync() {
    const s = this.s,
      r = this.r,
      intro = s[F.Grown] === 1,
      phase = s[F.Phase]
    const game = $('game')
    game.classList.toggle('intro', intro)
    game.classList.toggle('dense', s[F.Grown] > 6)
    game.classList.toggle('story', phase >= F.Boarding && phase <= F.Ending)
    game.classList.toggle('picking', !!this.pick)
    $('switch').hidden =
      phase !== F.Idle && (this.world.firstAt === null || this.time - this.world.firstAt > 550)
    $('switch').classList.toggle('thrown', phase !== F.Idle)
    $('tend').hidden = phase !== F.Planting
    $('tend').disabled = s[F.Journey] > 0
    $('camera').hidden = !this.canZoom()
    $('routing').hidden = !this.pick
    const compact = innerWidth < 1240 && s[F.Sap] >= 10000
    const balance = compact
      ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(s[F.Sap])
      : fmt(s[F.Sap])
    show('money', balance)
    show('pace', this.speed + '×')
    show('hot', goods[s[F.Order]] + ' · ' + Math.ceil(s[F.OrderTime] / 20) + 's')
    artwork($('hot-icon'), 'wagon-' + s[F.Order])
    const act = s[F.Season]
    show('chapter', act === 4 ? 'Heartwood' : 'Growth ring ' + ['I', 'II', 'III', 'IV'][act])
    show('season-name', s[F.Frost] ? 'Frost' : seasons[act])
    show(
      'growth',
      act === 4
        ? phase === F.Free
          ? 'Free build'
          : 'Last seed'
        : fmt(Math.min(s[F.SeasonMade], r.q(Q.Goal))) + ' / ' + fmt(r.q(Q.Goal)),
    )
    $('season').classList.toggle('ready', r.q(Q.Seal) === 0)
    $('season').disabled = phase >= F.Boarding && phase <= F.Ending
    show(
      'bell-label',
      s[F.Rush]
        ? 'Rush ' + Math.ceil(s[F.Rush] / 20) + 's'
        : s[F.Bell]
          ? Math.ceil(s[F.Bell] / 20) + 's'
          : 'Whistle',
    )
    $('bell').classList.toggle('on', s[F.Rush] > 0)
    const bell = $('bell-label').textContent
    $('bell').setAttribute(
      'aria-label',
      bell === 'Whistle' ? bell : bell + (s[F.Rush] ? ' · Whistle active' : ' · Whistle cooldown'),
    )
    $('undo').setAttribute('aria-disabled', String(s[F.History] === 0))
    const ready = parts.some((_, i) => r.q(Q.Fit, i) === 0)
    $('shop').querySelector('i').hidden = !ready
    $('jobs').querySelector('i').hidden = !!s[F.Service] || !!s[F.Won] || r.q(Q.Connected) < act * 3 + 2
    $('shop').classList.toggle('highlight', !s[F.Purchases] && ready)
    this.guide()
    this.syncStops()
    this.menu.live()
  }
  storyPage() {
    const phase = this.s[F.Phase]
    if (phase === F.Boarding) this.menu.open('boarding')
    else if (phase === F.Ending) {
      this.sound.say('pip-4', true)
      this.menu.open('ending')
    } else if (phase === F.Planting) {
      this.world.fit()
      this.sound.fx('steam', 0.82)
      this.world.sparkle(0)
    }
  }
  back() {
    if (this.desk.open) this.menu.back()
    else if (this.pick) this.action('cancel')
    else this.action('pause')
  }
  action(code, el) {
    const [op, ...args] = code.split(':'),
      [i, j, k] = args.map(Number)
    const { r, s, world: w } = this
    if (op === 'guide') {
      if (this.guideAction) this.action(this.guideAction)
      return
    }
    if (op === 'none') return
    if (
      s[F.Grown] === 1 &&
      ['pick', 'bell', 'shop', 'undo', 'routes', 'jobs', 'zoom-in', 'zoom-out', 'zoom-fit'].includes(op)
    )
      return
    if (
      s[F.Phase] >= F.Boarding &&
      s[F.Phase] <= F.Ending &&
      ['pick', 'bell', 'shop', 'undo', 'routes', 'jobs', 'season', 'market'].includes(op)
    )
      return
    if (op === 'start') {
      this.start()
      return
    }
    if (op === 'mute') {
      this.opts.mute = !this.opts.mute
      this.sound.unlock()
      this.apply()
      return
    }
    if (op === 'pause') {
      if (this.desk.open) {
        this.back()
        return
      }
      this.menu.open('pause')
      this.save()
      return
    }
    if (op === 'speed') {
      this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1
      this.sync()
      return
    }
    if (op.startsWith('zoom-')) {
      w.zoomTo(op === 'zoom-fit' ? 1 : w.zoom * (op === 'zoom-in' ? 1.32 : 1 / 1.32))
      this.redraw = true
      return
    }
    if (op === 'station') {
      if (s[F.Phase] === F.Outbound) {
        if (s[F.Journey]) return
        if (r.cmd(A.Finale, i)) this.notify('Follow the golden signal.')
        else {
          this.sound.fx('tracks', 0.6, 1, 2.85)
          w.sparkle(i)
          if (i === 13) this.sound.say('oren-7', true)
          this.save()
        }
      } else if (s[F.Phase] === F.Boarding) this.menu.open('boarding')
      else if (this.pick) this.action('lay:' + i)
      else if (i === 0) this.action('season')
      else if (!r.stops[i][F.Out]) this.action('pick:' + i + ':0')
      else this.menu.open('station', i)
      return
    }
    if (op === 'pick') {
      this.menu.close()
      w.fit()
      this.pick = w.pick = { id: i, alt: j || 0 }
      w.selected = i
      this.sync()
      this.redraw = true
      const best = r.q(Q.Suggested, i)
      const valid = [...$('stops').querySelectorAll('.available')]
      const initial = valid.find((e) => +e.dataset.index === best) || valid[0]
      $('routing').querySelector('button').hidden = !valid.length
      if (!valid.length) {
        this.notify('No legal link here. Connect a nearer stop or upgrade your track.', 4000)
      }
      aim(initial || $('routing').lastElementChild)
      return
    }
    if (op === 'suggest' && this.pick) {
      const a = this.pick.id
      const first = $('stops').querySelector('.available')
      const best = r.q(Q.Suggested, a)
      if (!first) return
      return this.action(
        'lay:' + (best >= 0 && !r.q(Q.RouteCheck, a, best, this.pick.alt) ? best : first.dataset.index),
      )
    }
    if (op === 'lay' && this.pick) {
      const { id, alt } = this.pick
      const result = r.cmd(A.Lay, id, i, alt)
      if (result) {
        this.notify(routeErrors[result])
        return
      }
      this.sound.fx('ding', 0.75, 1.37)
      w.sparkle(id)
      this.notify(names[id] + ' → ' + names[i] + ' · Track laid')
      if (s[F.Grown] === 2 && r.stops[id][F.Trips] === 0) this.sound.say('oren-2')
      this.action('cancel')
      aim($('stops').children[id])
      this.save()
      return
    }
    if (op === 'cancel') {
      this.pick = w.pick = null
      w.selected = 0
      this.sync()
      this.redraw = true
      return
    }
    if (op === 'flip') {
      if (!r.cmd(A.Flip, i)) {
        this.sound.fx('lever', 0.95)
        this.notify(names[i] + ' → ' + names[r.q(Q.Next, i)] + ' · Manual')
      }
    } else if (op === 'bell') {
      if (r.cmd(A.Whistle)) {
        this.notify('Whistle ready in ' + Math.ceil(s[F.Bell] / 20) + ' s · Boost departing trains.')
        return
      }
      this.whistle()
    } else if (op === 'undo') {
      const result = r.cmd(A.Undo)
      this.notify(result ? 'No route edits to undo.' : 'Last edit undone. Freight stays aboard.')
    } else if (op === 'plant') {
      if (!r.cmd(A.Finale, s[F.Germ] + 1)) {
        this.sound.fx('ding', 1, 1 + s[F.Germ] * 0.13)
        w.sparkle(0)
      }
    } else if (op === 'collect') {
      if (!r.cmd(A.Finale)) {
        this.sound.say('oren-6', true)
        this.storyPage()
      }
    } else if (!this.menu.handle(op, args, el)) return
    this.save()
    this.redraw = true
    this.sync()
  }
}
async function boot() {
  const [r, assets] = await Promise.all([Railway.create(), images()])
  $('loading').hidden = true
  $('game').hidden = false
  new Game(r, assets)
}
boot().catch((err) => {
  console.error(err)
  $('loading').hidden = false
  show('load-status', 'The engine could not start. Check that WebAssembly is allowed, then reload.')
  const retry = document.createElement('button')
  retry.textContent = 'Try again'
  retry.onclick = () => location.reload()
  $('loading').append(retry)
})
