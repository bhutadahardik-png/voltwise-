// Anonymous live ranking for the Saving Championship.
// Stores ONLY a random anonymous id and a saving percentage. No names, emails or bill details.
import fs from 'node:fs'
import path from 'node:path'

const FILE = path.resolve(process.env.RANK_DATA || 'server/data/rank.json')
const MAX_BODY = 2048
const ID_RE = /^[A-Za-z0-9_-]{16,64}$/

let db = { entries: {} }
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')) } catch { /* first run */ }
let timer = null
const persist = () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(db)) } catch (e) { console.error('rank save failed', e.message) }
  }, 300)
}

function standing(id) {
  const all = Object.values(db.entries)
  const mine = db.entries[id]
  if (!mine) return { joined: false, total: all.length }
  const better = all.filter((e) => e.saved > mine.saved).length
  const rank = better + 1
  return { joined: true, rank, total: all.length, top: Math.max(1, Math.round((rank / all.length) * 100)), saved: mine.saved }
}

// very small per-IP rate limit
const hits = new Map()
const limited = (ip) => {
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 60000)
  arr.push(now); hits.set(ip, arr)
  return arr.length > 60
}

const send = (res, code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)) }

/** Connect/Node style handler. Returns true if it handled the request. */
export function rankHandler(req, res) {
  const url = new URL(req.url, 'http://x')
  if (url.pathname !== '/api/rank') return false
  const ip = req.socket?.remoteAddress || 'x'
  if (limited(ip)) { send(res, 429, { error: 'slow down' }); return true }
  const id = url.searchParams.get('id') || ''

  if (req.method === 'GET') {
    if (!ID_RE.test(id)) { send(res, 400, { error: 'bad id' }); return true }
    send(res, 200, standing(id)); return true
  }
  if (req.method === 'DELETE') {
    if (!ID_RE.test(id)) { send(res, 400, { error: 'bad id' }); return true }
    delete db.entries[id]; persist(); send(res, 200, standing(id)); return true
  }
  if (req.method === 'POST') {
    let size = 0, data = ''
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { send(res, 413, { error: 'too large' }); req.destroy() } else data += c })
    req.on('end', () => {
      try {
        const { id: bid, saved } = JSON.parse(data || '{}')
        const s = Number(saved)
        if (!ID_RE.test(bid || '') || !Number.isFinite(s)) return send(res, 400, { error: 'bad input' })
        db.entries[bid] = { saved: Math.max(-100, Math.min(100, Math.round(s * 10) / 10)), at: Date.now() }
        persist()
        send(res, 200, standing(bid))
      } catch { send(res, 400, { error: 'bad json' }) }
    })
    return true
  }
  send(res, 405, { error: 'method' }); return true
}
