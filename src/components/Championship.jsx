import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Trophy, X } from 'lucide-react'
import { useDerived } from '../state/useDerived'
import { useT } from '../i18n'
import { Button, Card, PageHeader } from './ui'
import { confetti, sfx } from '../utils/fx'

/* Rank comes from the user's REAL bills (not the games): how much the latest bill's units dropped versus the
   average of the earlier months. It is compared on-device with a fixed reference group, so nothing is sent anywhere. */
export const REF_GROUP = 1000
const KEY_JOIN = 'voltwise.rank.optin'
const KEY_LAST = 'voltwise.rank.lastpopup'
const KEY_MUTE = 'voltwise.rank.mute'
const KEY_ID = 'voltwise.rank.id'
const HOUR = 60 * 60 * 1000

const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* ignore */ } window.dispatchEvent(new Event('voltwise:rank')) }
const cdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp((-z * z) / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p }
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

export const RANK_TIPS = {
  low: ['Set the AC to 24–26 °C. It is the quickest big saving.', 'Switch devices off at the plug at night. Standby adds up.', 'Swap old bulbs for 9 W LEDs.', 'Use the geyser for a shorter time and switch it off early.', 'Run the washing machine only with full loads.'],
  mid: ['Try a fan first and the AC later in the evening.', 'Check the fridge door seal and keep it away from the wall.', 'Use a timer for the water pump and geyser.', 'Compare each month with the last one on the Compare Bills page.'],
  high: ['Keep it up! Check for any new heavy appliance that could raise your units.', 'Share your habits with family so everyone saves together.', 'Check the Compare Bills page now and then to stay on track.', 'Try the puzzle on the hardest level for fun.'],
}

// random anonymous id; it is not linked to the account, name or email
function anonId() {
  let id = read(KEY_ID)
  if (!id || id.length < 16) {
    const a = new Uint8Array(18); crypto.getRandomValues(a)
    id = btoa(String.fromCharCode(...a)).replace(/[+/=]/g, 'x')
    try { localStorage.setItem(KEY_ID, id) } catch { /* ignore */ }
  }
  return id
}
const api = async (method, id, body) => {
  const r = await fetch(`/api/rank${method === 'POST' ? '' : `?id=${encodeURIComponent(id)}`}`, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  if (!r.ok) throw new Error('rank api ' + r.status)
  return r.json()
}

export function useChampionship() {
  const d = useDerived()
  const [joined, setJoinedState] = useState(() => read(KEY_JOIN) === '1')
  useEffect(() => {
    const h = () => setJoinedState(read(KEY_JOIN) === '1')
    window.addEventListener('voltwise:rank', h)
    return () => window.removeEventListener('voltwise:rank', h)
  }, [])
  const info = useMemo(() => {
    const b = d.sorted || []
    if (b.length < 2) return null
    const latest = b[b.length - 1]
    const prior = b.slice(Math.max(0, b.length - 4), b.length - 1)
    const avg = prior.reduce((x, y) => x + y.units, 0) / prior.length
    const saved = avg ? ((avg - latest.units) / avg) * 100 : 0
    const pctile = cdf(saved / 10)
    const rank = Math.max(1, Math.round((1 - pctile) * REF_GROUP) + 1)
    const top = Math.max(1, Math.round((1 - pctile) * 100))
    return { saved, rank, top, tier: top <= 20 ? 'high' : top <= 60 ? 'mid' : 'low' }
  }, [d.sorted])
  // live standing among everyone who joined (falls back to the on-device benchmark if the server is unreachable)
  const [live, setLive] = useState(null)
  const [offline, setOffline] = useState(false)
  const savedKey = info ? Math.round(info.saved * 10) / 10 : null
  useEffect(() => {
    if (!joined || savedKey == null) return undefined
    let dead = false
    const id = anonId()
    const sync = () => api('POST', id, { id, saved: savedKey }).then((r) => { if (!dead) { setLive(r); setOffline(false) } }).catch(() => { if (!dead) setOffline(true) })
    sync()
    const t = setInterval(sync, 60 * 1000) // refresh the live rank every minute
    return () => { dead = true; clearInterval(t) }
  }, [joined, savedKey])
  const setJoined = useCallback((v) => {
    write(KEY_JOIN, v ? '1' : '0')
    if (v) { confetti(); sfx('join') }
    if (!v) { setLive(null); api('DELETE', anonId()).catch(() => {}) }
  }, [])
  const tips = useMemo(() => shuffle(RANK_TIPS[info?.tier || 'low']), [info?.tier])
  const shown = info && live?.joined ? { ...info, rank: live.rank, top: live.top, total: live.total, live: true, tier: live.top <= 20 ? 'high' : live.top <= 60 ? 'mid' : 'low' } : null
  return { joined, setJoined, info: shown, tips, offline, hasBills: !!info }
}

function Message({ tier }) {
  const t = useT()
  const head = tier === 'high' ? '🏅 ' + t('Champion level!') : tier === 'mid' ? '🌟 ' + t('Rising saver!') : '🌱 ' + t('Great start — you can climb fast!')
  const body = tier === 'high' ? t('Amazing work! You are using much less power than before. Keep going and inspire others at home.')
    : tier === 'mid' ? t('Good job! You are doing better than many. A few small changes can take you to the top.')
      : t('Do not worry — everyone starts somewhere. Small habits can move you up quickly. You can do it!')
  return <><div className="font-bold">{head}</div><p className="mt-0.5">{body}</p></>
}

function Stats({ info, compact }) {
  const t = useT()
  const cell = 'rounded-xl bg-[#f3f7f7] p-2.5 text-center'
  return (
    <div className="grid grid-cols-3 gap-2">
      <div className={cell}><div className="text-[11px] text-muted">{t('Your rank')}</div><div className={`${compact ? 'text-xl' : 'text-2xl'} font-extrabold tabular-nums text-brand-700`}>#{info.rank}</div></div>
      <div className={cell}><div className="text-[11px] text-muted">{t('You are in the')}</div><div className={`${compact ? 'text-xl' : 'text-2xl'} font-extrabold tabular-nums`}>{t('Top {n}%', { n: info.top })}</div></div>
      <div className={cell}><div className="text-[11px] text-muted">{t('Power saved')}</div><div className={`${compact ? 'text-xl' : 'text-2xl'} font-extrabold tabular-nums ${info.saved >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{info.saved >= 0 ? '' : '+'}{Math.abs(info.saved).toFixed(0)}%</div><div className="text-[10.5px] text-muted">{info.saved >= 0 ? t('less than usual') : t('more than usual')}</div></div>
    </div>
  )
}

/* ------------------------------------------------------------ side-panel page */
export default function ChampionshipPage() {
  const t = useT()
  const { joined, setJoined, info, tips, offline, hasBills } = useChampionship()
  return (
    <>
      <PageHeader title="Saving Championship" subtitle="Ranked by how much power you really save, not by the games." />
      <Card>
        {!joined ? (
          <div className="py-2">
            <div className="text-4xl">🏆</div>
            <h2 className="mt-2 text-lg font-bold">{t('Do you want to take part in the Saving Championship?')}</h2>
            <p className="mt-1 text-sm text-muted">🔒 {t('Only a rank is shown. No name, email or bill details are shared or sent anywhere.')}</p>
            <div className="mt-4 flex gap-2"><Button onClick={() => setJoined(true)}>Yes, join</Button><Button variant="secondary" onClick={() => setJoined(false)}>Not now</Button></div>
          </div>
        ) : !info ? (
          <p className="text-sm">{!hasBills ? t('Add at least 2 bills to get your rank. Your rank uses your real electricity bills.') : offline ? t('Live ranking is not reachable right now. Please try again later.') : t('Getting your live rank…')}</p>
        ) : (
          <div>
            <Stats info={info} />
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950"><Message tier={info.tier} />
              <ul className="mt-2 space-y-1">{tips.slice(0, 3).map((x) => <li key={x} className="flex gap-2"><span>💡</span><span>{t(x)}</span></li>)}</ul></div>
            <p className="mt-3 text-[11px] text-muted">{t('Live rank: compared with everyone who joined. Only your anonymous saving percentage is shared, never your name, email or bills. Updates every minute.')}</p>
            <button onClick={() => setJoined(false)} className="mt-2 text-xs text-muted underline hover:text-ink">{t('Leave the championship')}</button>
          </div>
        )}
      </Card>
    </>
  )
}

/* ------------------------------------------------- hourly floating window */
export function ChampionshipPopup() {
  const t = useT()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const { joined, setJoined, info, tips, offline, hasBills } = useChampionship()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const due = () => {
      if (read(KEY_MUTE) === '1') return false
      const last = +read(KEY_LAST) || 0
      return Date.now() - last >= HOUR
    }
    const show = () => { if (due() && document.visibilityState === 'visible') { write(KEY_LAST, String(Date.now())); setOpen(true) } }
    const first = setTimeout(show, 5000) // shortly after login
    const tick = setInterval(show, 60 * 1000) // then once an hour while the app is open
    return () => { clearTimeout(first); clearInterval(tick) }
  }, [])

  if (!open || pathname === '/game') return null
  const close = () => setOpen(false)
  return (
    <div className="page-enter fixed bottom-24 right-5 z-[45] w-[min(360px,calc(100vw-24px))] rounded-2xl border border-amber-200 bg-white p-4 shadow-2xl" role="dialog" aria-label={t('Saving Championship')}>
      <button onClick={close} aria-label={t('Close')} className="absolute right-2 top-2 rounded-md p-1 text-muted hover:bg-[#eef3f2]"><X size={16} /></button>
      <div className="flex items-center gap-2 pr-6"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600"><Trophy size={18} /></span><div className="text-sm font-bold leading-tight">{t('Saving Championship')}</div></div>

      {!joined ? (
        <>
          <p className="mt-3 text-sm">{t('Do you want to take part in the Saving Championship?')}</p>
          <p className="mt-1 text-[11px] text-muted">🔒 {t('Only a rank is shown. No name, email or bill details are shared or sent anywhere.')}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => { setJoined(true); nav('/rank'); close() }} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">{t('Yes, join')}</button>
            <button onClick={close} className="rounded-lg border border-[#cfdad9] px-4 py-2 text-sm font-semibold hover:bg-[#f3f7f7]">{t('Not now')}</button>
          </div>
          <button onClick={() => { write(KEY_MUTE, '1'); close() }} className="mt-2 text-[11px] text-muted underline hover:text-ink">{t('Do not show this again')}</button>
        </>
      ) : !info ? (
        <p className="mt-3 text-sm">{!hasBills ? t('Add at least 2 bills to get your rank. Your rank uses your real electricity bills.') : offline ? t('Live ranking is not reachable right now. Please try again later.') : t('Getting your live rank…')}</p>
      ) : (
        <>
          <div className="mt-3"><Stats info={info} compact /></div>
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-[13px] leading-snug text-amber-950"><Message tier={info.tier} /><p className="mt-1.5">💡 {t(tips[0])}</p></div>
          <div className="mt-3 flex gap-2">
            <button onClick={() => { nav('/rank'); close() }} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">{t('See details')}</button>
            <button onClick={close} className="rounded-lg border border-[#cfdad9] px-4 py-2 text-sm font-semibold hover:bg-[#f3f7f7]">{t('Close')}</button>
          </div>
        </>
      )}
    </div>
  )
}
