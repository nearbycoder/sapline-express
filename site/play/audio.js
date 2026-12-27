import { story } from './content.js'
import { clamp } from './wood.js'

const source = (name) => new URL('../sound/' + name + '.mp3', import.meta.url)
export class Sound {
  constructor(opts, announce) {
    this.opts = opts
    this.announce = announce
    this.buffers = new Map()
    this.waiting = []
    this.cooldowns = {}
    this.playlist = ['whistlewood', 'brass', 'rings']
    this.index = 0
    this.suspended = false
    this.voicing = false
  }
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.suspended) this.ctx.resume().catch(() => {})
      if (!this.voicing && this.waiting.length) this.next()
      return
    }
    if (this.opts.mute) return
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)()
      const ctx = this.ctx
      for (const k of ['music', 'effects', 'speech']) {
        const g = ctx.createGain()
        g.connect(ctx.destination)
        this[k] = g
      }
      this.song = new Audio()
      this.song.preload = 'auto'
      this.stream = ctx.createMediaElementSource(this.song)
      this.stream.connect(this.music)
      this.song.addEventListener('ended', () => {
        this.index = (this.index + 1) % this.playlist.length
        this.start()
      })
      this.levels(0)
      this.start()
      for (const k of ['lever', 'tracks', 'ding', 'whistle', 'steam']) this.buffer(k)
    } catch {
      this.noAudio = true
    }
  }
  start() {
    if (!this.song || this.suspended || this.opts.mute || !this.opts.music) return
    const src = source(this.playlist[this.index]).href
    if (this.song.src !== src) this.song.src = src
    this.song.play().catch(() => {})
  }
  levels(fade = 0.18) {
    if (!this.ctx || this.noAudio) return
    for (const group of ['music', 'effects', 'speech']) {
      const vol = this.opts.mute ? 0 : this.opts[group] / 100
      const amount =
        vol *
        (group === 'music'
          ? this.voicing
            ? 0.18
            : 0.62
          : group === 'effects'
            ? this.voicing
              ? 0.36
              : 0.78
            : 0.9)
      const param = this[group].gain,
        t = this.ctx.currentTime
      param.cancelScheduledValues(t)
      if (!fade) param.value = amount
      else param.setTargetAtTime(amount, t, fade * 0.4)
    }
    if (this.opts.mute || !this.opts.music) this.song?.pause()
    else if (this.song?.paused && !this.suspended) this.start()
  }
  pause(flag) {
    this.suspended = flag
    if (flag) {
      this.song?.pause()
      this.ctx?.suspend().catch(() => {})
    } else {
      this.ctx?.resume().catch(() => {})
      this.start()
    }
  }
  async buffer(name) {
    if (!this.ctx) return null
    if (!this.buffers.has(name)) {
      this.buffers.set(
        name,
        fetch(source(name))
          .then((r) => r.arrayBuffer())
          .then((b) => this.ctx.decodeAudioData(b))
          .catch(() => null),
      )
    }
    return this.buffers.get(name)
  }
  play(buf, group, volume, rate = 1, span = 0) {
    if (!buf || !this.ctx || this.suspended) return
    const ctx = this.ctx,
      src = ctx.createBufferSource(),
      gain = ctx.createGain()
    src.buffer = buf
    src.playbackRate.value = rate
    src.connect(gain)
    gain.connect(this[group])
    gain.gain.value = clamp(volume, 0, 1.2)
    src.start()
    if (span) {
      const end = ctx.currentTime + span
      gain.gain.setValueAtTime(gain.gain.value, end - 0.05)
      gain.gain.linearRampToValueAtTime(0, end)
      src.stop(end)
    }
    return src
  }
  async fx(name, vol = 0.7, rate = 1, span = 0) {
    if (!this.ctx || this.opts.mute || !this.opts.effects || this.suspended) return
    const now = performance.now()
    if (now < (this.cooldowns[name] || 0)) return
    this.cooldowns[name] = now + (name === 'tracks' ? 1500 : name === 'ding' ? 920 : 95)
    const b = await this.buffer(name)
    this.play(b, 'effects', vol, rate, span)
  }
  stopSpeech() {
    clearTimeout(this.timeout)
    this.waiting = []
    this.sequence = (this.sequence || 0) + 1
    if (this.voice) {
      this.voice.onended = null
      try {
        this.voice.stop()
      } catch {}
    }
    this.voicing = false
    this.levels()
    this.announce(null)
  }
  say(name, interrupt = false) {
    if (interrupt) this.stopSpeech()
    if (this.waiting.includes(name) || !story[name]) return
    this.waiting.push(name)
    if (!this.voicing) this.next()
  }
  async next() {
    if (!this.waiting.length || this.voicing) return
    const seq = (this.sequence = (this.sequence || 0) + 1)
    const name = this.waiting.shift()
    this.voicing = true
    this.levels(0.08)
    const silent = this.opts.mute || !this.opts.speech || this.suspended
    const b = silent ? null : await this.buffer(name)
    if (seq !== this.sequence) return
    this.announce(name)
    const end = () => {
      if (this.sequence !== seq) return
      this.voicing = false
      this.announce(null)
      this.levels(0.65)
      this.timeout = setTimeout(() => this.next(), 350)
    }
    this.voice = b ? this.play(b, 'speech', 1) : null
    if (this.voice) this.voice.onended = end
    else this.timeout = setTimeout(end, clamp(story[name].length * 68, 3000, 6900))
  }
}
