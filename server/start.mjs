import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { handleProjects } from './projects.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const index = resolve(dist, 'index.html')
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
}
await stat(index)

const statFile = (file) => stat(file).catch((error) => {
  if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
  return null
})

const server = createServer(async (request, response) => {
  try {
    if (await handleProjects(request, response)) return
    if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405).end(); return }
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const target = resolve(dist, `.${path}`)
    const name = relative(dist, target)
    if (name === '..' || name.startsWith(`..${sep}`) || isAbsolute(name)) { response.writeHead(404).end(); return }
    let file = extname(target) ? target : target === dist ? index : target + '.html'
    let info = await statFile(file)
    if (!info && !extname(target)) {
      file = index
      info = await statFile(file)
    }
    if (!info?.isFile()) { response.writeHead(404).end(); return }
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Content-Length': info.size, 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': file !== index && path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    if (request.method === 'HEAD') response.end()
    else await pipeline(createReadStream(file), response)
  } catch (error) {
    if (!response.headersSent) response.writeHead(error instanceof URIError ? 400 : 500).end()
    else response.destroy()
  }
})

const port = Number(process.env.PORT ?? 4173)
server.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(`Blokvale is listening on port ${server.address().port}`))
