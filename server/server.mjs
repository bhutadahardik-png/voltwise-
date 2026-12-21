// Production server: serves the built app (dist/) and the live ranking API on one port.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { rankHandler } from './rankApi.mjs'
import { authHandler } from './authApi.mjs'

const PORT = process.env.PORT || 8787
const DIST = path.resolve('dist')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.png': 'image/png', '.ico': 'image/x-icon' }

http.createServer((req, res) => {
  if (rankHandler(req, res) || authHandler(req, res)) return
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = path.join(DIST, p)
  if (!file.startsWith(DIST)) { res.statusCode = 403; return res.end() }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html')
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream')
  fs.createReadStream(file).pipe(res)
}).listen(PORT, () => console.log(`VoltWise running on http://localhost:${PORT}`))
