// Accounts and per-user data, backed by MongoDB.
// Config comes from .env (see .env.example).
import fs from 'node:fs'
import path from 'node:path'
import { MongoClient, ObjectId } from 'mongodb'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

try {
  for (const line of fs.readFileSync(path.resolve('.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
} catch { /* no .env */ }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const send = (res, code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)) }
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code } }

// ---- database (connects on first use) ----
let dbp = null
function getDb() {
  if (!process.env.MONGODB_URI) throw new HttpError(503, 'Database is not configured. Set MONGODB_URI in .env (see README).')
  if (!process.env.JWT_SECRET) throw new HttpError(503, 'JWT_SECRET is not set in .env (see README).')
  dbp ||= new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 }).connect().then(async (c) => {
    const db = c.db(process.env.MONGODB_DB || 'voltwise')
    await db.collection('users').createIndex({ email: 1 }, { unique: true })
    await db.collection('userdata').createIndex({ userId: 1 }, { unique: true })
    return db
  }).catch((e) => { dbp = null; console.error('MongoDB connection failed:', e.message); throw new HttpError(503, 'Cannot reach the database. Check MONGODB_URI and Atlas network access.') })
  return dbp
}

// ---- helpers ----
const hits = new Map()
const limited = (ip) => { const now = Date.now(), a = (hits.get(ip) || []).filter((t) => now - t < 3600000); a.push(now); hits.set(ip, a); return a.length > 120 }
const sign = (payload, expiresIn) => jwt.sign(payload, process.env.JWT_SECRET, { expiresIn })
const pub = (u) => ({ id: String(u._id), name: u.name, email: u.email })
const session = (u) => ({ token: sign({ sub: String(u._id), typ: 'auth' }, '30d'), user: pub(u) })

function readBody(req, limit) {
  // On Vercel the body is already parsed into req.body.
  if (req.body !== undefined && req.body !== null) {
    try { return Promise.resolve(typeof req.body === 'string' ? JSON.parse(req.body || '{}') : Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString() || '{}') : req.body) } catch { return Promise.reject(new HttpError(400, 'Bad JSON')) }
  }
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = []
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Request too large')); req.destroy() } else chunks.push(c) })
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')) } catch { reject(new HttpError(400, 'Bad JSON')) } })
    req.on('error', reject)
  })
}

function authed(req) {
  const m = (req.headers.authorization || '').match(/^Bearer (.+)$/)
  try {
    const p = jwt.verify(m?.[1] || '', process.env.JWT_SECRET)
    if (p.typ !== 'auth') throw new Error()
    return new ObjectId(p.sub)
  } catch { throw new HttpError(401, 'Please log in again.') }
}

const routes = {
  'POST /api/auth/register': async (req) => {
    const b = await readBody(req, 4096)
    const name = String(b.name || '').trim(), email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '')
    if (name.length < 2) throw new HttpError(400, 'Enter your full name.')
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address.')
    if (password.length < 8 || !/\d/.test(password) || !/[A-Za-z]/.test(password)) throw new HttpError(400, 'Password needs 8+ characters with letters and numbers.')
    const db = await getDb()
    const doc = { name, email, passwordHash: await bcrypt.hash(password, 11), createdAt: new Date() }
    try { doc._id = (await db.collection('users').insertOne(doc)).insertedId } catch (e) {
      if (e.code === 11000) throw new HttpError(409, 'An account with this email already exists. Try logging in.')
      throw e
    }
    return session(doc)
  },

  'POST /api/auth/login': async (req) => {
    const b = await readBody(req, 4096)
    const email = String(b.email || '').trim().toLowerCase()
    const u = await (await getDb()).collection('users').findOne({ email })
    if (!u || !(await bcrypt.compare(String(b.password || ''), u.passwordHash))) throw new HttpError(401, 'Incorrect email or password.')
    return session(u)
  },

  'GET /api/auth/me': async (req) => {
    const u = await (await getDb()).collection('users').findOne({ _id: authed(req) })
    if (!u) throw new HttpError(401, 'Please log in again.')
    return { user: pub(u) }
  },

  'GET /api/data': async (req) => {
    const db = await getDb()
    const d = await db.collection('userdata').findOne({ userId: authed(req) })
    return { data: d?.data || null }
  },

  'PUT /api/data': async (req) => {
    const id = authed(req)
    const b = await readBody(req, 4 * 1024 * 1024)
    if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) throw new HttpError(400, 'Bad data')
    await (await getDb()).collection('userdata').updateOne({ userId: id }, { $set: { data: b.data, updatedAt: new Date() } }, { upsert: true })
    return { ok: true }
  },
}

/** Connect/Node style handler. Returns true if it handled the request. */
export function authHandler(req, res) {
  const pathname = new URL(req.url, 'http://x').pathname
  if (!pathname.startsWith('/api/auth/') && pathname !== '/api/data') return false
  const route = routes[`${req.method} ${pathname}`]
  if (!route) { send(res, 405, { error: 'Not found' }); return true }
  if (limited(req.socket?.remoteAddress || 'x')) { send(res, 429, { error: 'Too many requests. Try again later.' }); return true }
  route(req).then((out) => send(res, 200, out)).catch((e) => {
    if (!(e instanceof HttpError)) console.error(e)
    send(res, e instanceof HttpError ? e.code : 500, { error: e instanceof HttpError ? e.message : 'Server error. Please try again.' })
  })
  return true
}
