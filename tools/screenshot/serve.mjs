/**
 * Tiny static server for the screenshot harness (dev-only).
 *
 * The harness page loads real files from this repo with root-relative URLs:
 *   /node_modules/react/umd/react.production.min.js
 *   /lib/client.js
 *   /tools/screenshot/harness.html …
 *
 * No dependency, no caching, no directory listing; paths are clamped to the
 * repository root. It binds to 127.0.0.1 on an ephemeral port by default.
 */
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ensureReactVendor } from './react-vendor.mjs'

const REPO_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)))

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

/**
 * Start the server.
 * @param {number} [port] - 0 picks an ephemeral port.
 * @returns {Promise<{server: import('node:http').Server, origin: string}>}
 */
export async function startServer(port = 0) {
  // React 19 ships no UMD build, so the harness page's globals are bundled here
  // (cached under tools/screenshot/.vendor, keyed by the installed version).
  await ensureReactVendor()
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      let pathname = decodeURIComponent(url.pathname)
      if (pathname.endsWith('/')) pathname += 'index.html'
      const file = resolve(REPO_ROOT, `.${pathname}`)
      if (file !== REPO_ROOT && !file.startsWith(REPO_ROOT + sep)) {
        res.writeHead(403).end('forbidden')
        return
      }
      const info = await stat(file)
      if (!info.isFile()) {
        res.writeHead(404).end('not found')
        return
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file)] ?? 'application/octet-stream',
        'content-length': info.size,
        'cache-control': 'no-store',
      })
      createReadStream(file).pipe(res)
    } catch {
      res.writeHead(404).end('not found')
    }
  })
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      const address = server.address()
      const actual = typeof address === 'object' && address !== null ? address.port : port
      resolvePromise({ server, origin: `http://127.0.0.1:${actual}` })
    })
  })
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { origin } = await startServer(Number(process.env.PORT ?? 4173))
  console.log(`[screenshot] harness at ${origin}/tools/screenshot/harness.html?scene=panel`)
}
