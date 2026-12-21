import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { api } from './AuthContext'
import { SAMPLE_TARIFFS } from '../data/tariffs'
import { uid } from '../utils/format'

const emptyState = (name) => ({
  bills: [], appliances: [], daily: [], tariffs: SAMPLE_TARIFFS,
  household: { name: name ? `${name.split(' ')[0]}’s Household` : 'My Household', address: '', city: '', provider: '', tariffId: 'tar_msedcl', monthlyBudget: 0, monthlyUnitGoal: 0, members: name ? [{ id: 'mem_owner', name, relation: 'Self', role: 'Primary account holder' }] : [] },
  settings: { dismissedAlerts: [], readNotifications: [], defaultRate: 8 },
  usingSample: false,
})

function normalise(saved, userName) {
  const o = { ...emptyState(userName), ...(saved || {}) }
  for (const k of ['bills', 'appliances', 'daily']) o[k] = (o[k] || []).filter((x) => !x.sample)
  if (o.household?.members) o.household = { ...o.household, members: o.household.members.filter((m) => !m.sample) }
  o.usingSample = false
  return o
}

function reducer(state, a) {
  switch (a.type) {
    case 'UPSERT': {
      const list = state[a.key]
      const exists = list.some((x) => x.id === a.item.id)
      return { ...state, [a.key]: exists ? list.map((x) => (x.id === a.item.id ? a.item : x)) : [...list, a.item] }
    }
    case 'REMOVE_MANY': return { ...state, [a.key]: state[a.key].filter((x) => !a.ids.includes(x.id)) }
    case 'SET_HOUSEHOLD': return { ...state, household: { ...state.household, ...a.patch } }
    case 'SET_SETTINGS': return { ...state, settings: { ...state.settings, ...a.patch } }
    case 'CLEAR_ALL': return emptyState(a.name)
    case 'IMPORT': return { ...state, ...a.data }
    default: return state
  }
}

const Ctx = createContext(null)

/** Loads the signed-in user's data from the server, then mounts the store. */
export function StoreProvider({ children, userId, userName = '' }) {
  const [initial, setInitial] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    api('GET', '/api/data').then((j) => { if (live) setInitial(normalise(j.data, userName)) }).catch((e) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [userId, userName])
  if (error) return <div className="p-8 text-center text-sm text-red-700">Could not load your data: {error}.</div>
  if (!initial) return <div className="flex h-full items-center justify-center text-sm text-muted">Loading your data…</div>
  return <Loaded initial={initial} userId={userId} userName={userName}>{children}</Loaded>
}

function Loaded({ children, initial, userId, userName }) {
  const [state, dispatch] = useReducer(reducer, initial)
  const first = useRef(true)

  // Save to MongoDB (via the server) shortly after every change.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const id = setTimeout(() => {
      api('PUT', '/api/data', { data: state }).catch((e) => console.error('save failed', e.message))
    }, 600)
    return () => clearTimeout(id)
  }, [state, userId])

  const value = useMemo(() => {
    const upsert = (key, prefix) => (x) => {
      const item = { ...x, id: x.id || uid(prefix) }
      dispatch({ type: 'UPSERT', key, item })
      return item
    }
    const remove = (key) => (id) => dispatch({ type: 'REMOVE_MANY', key, ids: [id] })
    return {
      ...state,
      saveBill: upsert('bills', 'bill'),
      deleteBill: remove('bills'),
      deleteBills: (ids) => dispatch({ type: 'REMOVE_MANY', key: 'bills', ids }),
      saveAppliance: upsert('appliances', 'app'),
      deleteAppliance: remove('appliances'),
      saveDaily: upsert('daily', 'day'),
      deleteDaily: remove('daily'),
      saveTariff: upsert('tariffs', 'tar'),
      deleteTariff: remove('tariffs'),
      saveMember: (m) => {
        const item = { ...m, id: m.id || uid('mem') }
        const ms = state.household.members
        const members = ms.some((x) => x.id === item.id) ? ms.map((x) => (x.id === item.id ? item : x)) : [...ms, item]
        dispatch({ type: 'SET_HOUSEHOLD', patch: { members } })
      },
      deleteMember: (id) => dispatch({ type: 'SET_HOUSEHOLD', patch: { members: state.household.members.filter((x) => x.id !== id) } }),
      setHousehold: (patch) => dispatch({ type: 'SET_HOUSEHOLD', patch }),
      setSettings: (patch) => dispatch({ type: 'SET_SETTINGS', patch }),
      clearAll: () => dispatch({ type: 'CLEAR_ALL', name: userName }),
      importData: (data) => dispatch({ type: 'IMPORT', data }),
    }
  }, [state, userName])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
