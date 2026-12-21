import { createContext, useContext, useEffect, useMemo, useState } from 'react'

// Accounts live in MongoDB behind the VoltWise server. The browser only keeps a login token.
const TOKEN_KEY = 'voltwise.token'
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } }
const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ } }

/** fetch helper that talks to the VoltWise API and throws readable errors. */
export async function api(method, path, body, auth = true) {
  let r
  try {
    r = await fetch(path, { method, headers: { 'Content-Type': 'application/json', ...(auth && getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch { throw new Error('Cannot reach the VoltWise server. Is it running?') }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(j.error || 'Something went wrong. Please try again.'); e.status = r.status; throw e }
  return j
}

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!getToken()) { setReady(true); return }
    api('GET', '/api/auth/me').then((j) => setUser(j.user)).catch(() => setToken(null)).finally(() => setReady(true))
  }, [])

  const value = useMemo(() => {
    const start = (j) => { setToken(j.token); setUser(j.user) }
    return {
      user, ready,
      register: async ({ name, email, password }) => start(await api('POST', '/api/auth/register', { name, email, password }, false)),
      login: async ({ email, password }) => start(await api('POST', '/api/auth/login', { email, password }, false)),
      logout() { setToken(null); setUser(null) },
    }
  }, [user, ready])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
