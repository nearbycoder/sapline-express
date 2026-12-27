import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync, statSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { serve } from '../scripts/serve.mjs'
import { story } from '../site/play/content.js'
import { F } from '../site/play/bindings.js'

const root = fileURLToPath(new URL('../site/', import.meta.url))
const text = (p) => readFileSync(join(root, p), 'utf8')
const release = JSON.parse(text('release.json'))
const parts = JSON.parse(text('upgrades.json'))
const refs = [
  release.play,
  release.cover,
  ...release.screenshots,
  release.trailer,
  release.trailer720,
  release.poster,
  release.captions,
  release.transcript,
  release.voice,
  release.wasm,
  release.upgrades,
]
const base = 'https://nearbycoder.github.io/sapline-express/'

test('Public manifest, assets and opening quote match the release', () => {
  assert.equal(release.title, 'Sapline Express')
  assert.equal(release.slug, 'sapline-express')
  assert.equal(release.repo, 'https://github.com/nearbycoder/sapline-express')
  assert.equal(release.upgradeCount, F.Parts)
  assert.equal(release.upgradeCount, parts.upgrades.length)
  assert.equal(parts.title, release.title)
  assert.equal(release.voiceName, 'Oren Thimble')
  assert.equal(release.voiceText, story[release.voice.split('/').at(-1).split('.')[0]])
  assert(release.screenshots.length >= 5)
  assert.equal(new Set(release.screenshots).size, release.screenshots.length)
  const html = text('index.html')
  assert(html.includes('https://buymeacoffee.com/nearbycoder'))
  assert(html.includes(release.repo) && html.includes(release.tagline))
  for (const ref of refs) {
    assert(!ref.startsWith('/') && new URL(ref, base).href.startsWith(base), ref)
    assert(statSync(join(root, ref.endsWith('/') ? ref + 'index.html' : ref)).size > 0, ref)
  }
  for (const loc of ['index.html', 'play/index.html']) {
    const page = text(loc)
    for (const [, url] of page.matchAll(/\b(?:src|poster|href)="([^"]+)"/g)) {
      if (url.startsWith('https:') || url.startsWith('#')) continue
      const resolved = new URL(url, new URL(loc, base))
      assert(resolved.href.startsWith(base), url)
      assert(existsSync(join(root, resolved.pathname.slice('/sapline-express/'.length))), url)
    }
    assert(!/<(?:script|img|video|track|iframe)[^>]*\bsrc="(?:https?:)?\/\//i.test(page))
  }
  for (const p of readdirSync(root, { recursive: true })) {
    assert(!/node_modules|^\.work|\.dat$|\.env$|\.log$|\.map$/.test(p), p)
    assert(statSync(join(root, p)).size < 50 * 1024 * 1024, p)
  }
})
test('Every English cue fits the film and stays under 17 visible characters per second', () => {
  const vtt = text(release.captions).trim()
  const transcript = text(release.transcript)
  const [header, ...cues] = vtt.split(/\n\n+/)
  const sec = (s) => s.split(':').reduce((a, b) => a * 60 + Number(b), 0)
  assert.equal(header, 'WEBVTT')
  assert.equal(cues.length, 24)
  let previous = 0
  for (const cue of cues) {
    const [time, ...lines] = cue.split('\n')
    const [start, end] = time.split(' --> ').map(sec)
    assert(start >= previous && end > start && end <= 54.3, time)
    const caption = lines.join(' ').replace(/<[^>]+>/g, '')
    assert(caption.length / (end - start) <= 17, caption)
    if (!caption.startsWith('[')) assert(transcript.includes(caption), caption)
    previous = end
  }
})
test('Local project subpath serves playable files and MP4 seek ranges', async () => {
  const server = serve(0)
  try {
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port + '/sapline-express/'
    for (const [ref, type] of [
      ['', 'text/html'],
      [release.play, 'text/html'],
      [release.wasm, 'application/wasm'],
      ['release.json', 'application/json'],
      [release.captions, 'text/vtt'],
      [release.voice, 'audio/mpeg'],
    ]) {
      const response = await fetch(base + ref)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type')?.split(';')[0], type)
      await response.arrayBuffer()
    }
    for (const name of [release.trailer, release.trailer720]) {
      const response = await fetch(base + name, { headers: { Range: 'bytes=0-127' } })
      const head = Buffer.from(await response.arrayBuffer())
      assert.equal(response.status, 206)
      assert.equal(response.headers.get('content-type'), 'video/mp4')
      assert.equal(head.length, 128)
      assert(head.includes(Buffer.from('ftyp')) && head.includes(Buffer.from('moov')))
      const size = statSync(join(root, name)).size
      assert.equal(response.headers.get('content-range'), 'bytes 0-127/' + size)
      const metadata = await fetch(base + name, { method: 'HEAD' })
      assert.equal(+metadata.headers.get('content-length'), size)
      assert.equal((await metadata.arrayBuffer()).byteLength, 0)
      const last = await fetch(base + name, { headers: { Range: 'bytes=-64' } })
      assert.equal(last.status, 206)
      assert.equal(last.headers.get('content-range'), `bytes ${size - 64}-${size - 1}/${size}`)
      assert.equal((await last.arrayBuffer()).byteLength, 64)
      const past = await fetch(base + name, { headers: { Range: 'bytes=' + size + '-' } })
      assert.equal(past.status, 416)
      assert.equal(past.headers.get('content-range'), 'bytes */' + size)
    }
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
