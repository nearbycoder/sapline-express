import http from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { pipeline } from 'node:stream'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('../site/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.vtt': 'text/vtt',
  '.txt': 'text/plain; charset=utf-8',
}
export function serve(port = 43172) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      const filename = decodeURIComponent(url.pathname).replace(/^\/sapline-express(?=\/|$)/, '')
      const file = path.resolve(root, '.' + (filename || '/'))
      if (file !== root.slice(0, -1) && !file.startsWith(root)) throw Error()
      const info = await stat(file)
      const dir = info.isDirectory()
      if (dir && !url.pathname.endsWith('/')) {
        res.writeHead(301, { location: url.pathname + '/' + url.search })
        res.end()
        return
      }
      const name = dir ? path.join(file, 'index.html') : file
      const { size } = dir ? await stat(name) : info
      res.setHeader('Content-Type', types[path.extname(name)] || 'application/octet-stream')
      res.setHeader('Accept-Ranges', 'bytes')
      res.setHeader('Cache-Control', 'no-cache')
      // Seeking in the film should only read the requested region, even on
      // browsers that discard a large first request as soon as metadata lands.
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
      let start = 0,
        end = size - 1
      if (range && (range[1] || range[2])) {
        start = range[1] ? +range[1] : Math.max(0, size - Number(range[2]))
        if (range[1] && range[2]) end = Math.min(+range[2], end)
        if (start > end || !Number.isSafeInteger(start)) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + size })
          res.end()
          return
        }
        res.statusCode = 206
        res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
      }
      res.setHeader('Content-Length', end - start + 1)
      if (req.method === 'HEAD' || !size) return res.end()
      pipeline(createReadStream(name, { start, end }), res, () => {})
    } catch {
      res.writeHead(404)
      res.end('That stop is not on this map.')
    }
  })
  return server.listen(port, '127.0.0.1')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = serve(+process.env.PORT || 43172)
  server.on('listening', () =>
    console.log('Sapline Express at http://127.0.0.1:' + server.address().port + '/sapline-express/'),
  )
}
