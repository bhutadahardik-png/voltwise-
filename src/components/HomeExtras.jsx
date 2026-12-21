import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flame, Target } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useT } from '../i18n'
import { SpeakText } from '../i18n/Listen'
import { confetti, sfx } from '../utils/fx'
import { num } from '../utils/format'

const day = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
const safe = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }

function useStreak() {
  const [s, setS] = useState(() => safe('voltwise.streak') || { last: '', count: 0, best: 0 })
  useEffect(() => {
    const today = day(), y = new Date(); y.setDate(y.getDate() - 1)
    const cur = safe('voltwise.streak') || { last: '', count: 0, best: 0 }
    if (cur.last === today) return setS(cur)
    const count = cur.last === day(y) ? cur.count + 1 : 1
    const n = { last: today, count, best: Math.max(cur.best || 0, count) }
    try { localStorage.setItem('voltwise.streak', JSON.stringify(n)) } catch { /* ignore */ }
    setS(n)
    if (count > 1 && count % 5 === 0) confetti()
  }, [])
  return s
}

/* big friendly ring: how healthy is this month's usage compared with your usual */
export function HealthRing({ d }) {
  const t = useT()
  const { household } = useStore()
  const { latest, sorted } = d
  const prior = sorted.slice(Math.max(0, sorted.length - 4), sorted.length - 1)
  const goal = Number(household.monthlyUnitGoal) || 0
  const base = goal || (prior.length ? prior.reduce((s, b) => s + b.units, 0) / prior.length : 0)
  if (!base) return null
  const ratio = latest.units / base
  const health = Math.max(5, Math.min(100, Math.round(100 - (ratio - 0.8) * 166)))
  const tone = health >= 66 ? ['#10b981', '😊', 'Your usage is healthy'] : health >= 40 ? ['#f5a524', '😐', 'Your usage is a little above usual'] : ['#ef4444', '😟', 'Your usage is above usual this month']
  const R = 46, C = 2 * Math.PI * R
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className="relative h-[116px] w-[116px] shrink-0">
        <svg viewBox="0 0 120 120" className="-rotate-90">
          <circle cx="60" cy="60" r={R} fill="none" stroke="#e6eeed" strokeWidth="11" />
          <circle cx="60" cy="60" r={R} fill="none" stroke={tone[0]} strokeWidth="11" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - health / 100)} style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-3xl leading-none">{tone[1]}</span><span className="mt-0.5 text-lg font-extrabold tabular-nums">{health}</span></div>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1 text-xs font-medium text-muted">{t('Bill health')}<SpeakText text={`${t('Bill health')}. ${t(tone[2])}. ${health}`} /></div>
        <div className="mt-0.5 font-bold leading-snug">{t(tone[2])}</div>
        <div className="mt-1 text-xs text-muted">{ratio <= 1 ? t('{n}% below {what}', { n: Math.round((1 - ratio) * 100), what: goal ? t('your goal') : t('your usual') }) : t('{n}% above {what}', { n: Math.round((ratio - 1) * 100), what: goal ? t('your goal') : t('your usual') })}</div>
      </div>
    </div>
  )
}

const BADGES = [
  { id: 'first', e: '📄', n: 'First bill added', ok: (c) => c.bills >= 1 },
  { id: 'three', e: '📚', n: '3 bills tracked', ok: (c) => c.bills >= 3 },
  { id: 'saver', e: '📉', n: 'Used less than last month', ok: (c) => c.saved },
  { id: 'goal', e: '🎯', n: 'Reached your goal', ok: (c) => c.goal },
  { id: 'streak', e: '🔥', n: '3-day streak', ok: (c) => c.best >= 3 },
  { id: 'brain', e: '🧠', n: 'Won a brain game', ok: (c) => c.game },
  { id: 'champ', e: '🏆', n: 'Joined the championship', ok: (c) => c.champ },
]

export function StreakBadges({ d }) {
  const t = useT()
  const { household } = useStore()
  const st = useStreak()
  const { latest, prev } = d
  const g = safe('voltwise.game.v2') || {}
  const goal = Number(household.monthlyUnitGoal) || 0
  const ctx = { bills: d.sorted.length, saved: !!prev && latest.units < prev.units, goal: goal > 0 && latest.units <= goal, best: st.best, game: (g.memory || 0) > 0 || (g.puzzle || []).some(Boolean), champ: (() => { try { return localStorage.getItem('voltwise.rank.optin') === '1' } catch { return false } })() }
  const earned = BADGES.filter((b) => b.ok(ctx))

  // celebrate once when a new badge is earned
  useEffect(() => {
    const seen = safe('voltwise.badges.seen') || []
    const now = earned.map((b) => b.id)
    if (now.some((i) => !seen.includes(i)) && seen.length) { confetti(); sfx('win') }
    try { localStorage.setItem('voltwise.badges.seen', JSON.stringify(now)) } catch { /* ignore */ }
  }, [earned.length]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-500"><Flame size={19} /></span>
          <div><div className="text-lg font-extrabold leading-none">{t('{n} day streak', { n: st.count })}</div><div className="mt-0.5 text-[11px] text-muted">{t('Open VoltWise daily to keep it going')}</div></div></div>
        <span className="rounded-full bg-[#f3f7f7] px-2.5 py-1 text-[11px] font-semibold text-muted">{earned.length}/{BADGES.length}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {BADGES.map((b) => { const on = earned.includes(b); return <span key={b.id} title={t(b.n)} className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium ${on ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-line text-muted opacity-50 grayscale'}`}><span>{b.e}</span>{t(b.n)}</span> })}
      </div>
    </div>
  )
}

/* savings goal: simple target on units, edit inline */
export function GoalCard({ d }) {
  const t = useT()
  const { household, setHousehold } = useStore()
  const [edit, setEdit] = useState(false)
  const goal = Number(household.monthlyUnitGoal) || 0
  const [v, setV] = useState(goal || '')
  const { latest } = d
  const pct = goal ? Math.min(100, Math.round((latest.units / goal) * 100)) : 0
  const ok = goal && latest.units <= goal
  const left = goal ? Math.round(goal - latest.units) : 0
  const save = () => { setHousehold({ monthlyUnitGoal: Math.max(0, +v || 0) }); setEdit(false); if (+v > 0 && latest.units <= +v) { confetti(); sfx('win') } }
  const suggest = useMemo(() => Math.round(latest.units * 0.9), [latest.units])
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Target size={19} /></span><div className="font-bold">{t('My saving goal')}</div></div>
        <button onClick={() => { setV(goal || suggest); setEdit((e) => !e) }} className="text-xs font-semibold text-brand-600 hover:underline">{goal ? t('Change') : t('Set goal')}</button>
      </div>
      {edit ? (
        <div className="mt-3 flex items-center gap-2">
          <input type="number" min="0" value={v} onChange={(e) => setV(e.target.value)} className="input !w-28" aria-label={t('Units per month')} />
          <span className="text-xs text-muted">{t('units per month')}</span>
          <button onClick={save} className="ml-auto rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white">{t('Save')}</button>
        </div>
      ) : goal ? (
        <>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#e6eeed]"><div className={`h-full rounded-full transition-all duration-700 ${ok ? 'bg-emerald-500' : 'bg-amber-400'}`} style={{ width: `${pct}%` }} /></div>
          <div className="mt-1.5 flex justify-between text-xs"><span className="font-semibold tabular-nums">{num(latest.units)} / {num(goal)} {t('units')}</span><span className={ok ? 'font-semibold text-emerald-600' : 'font-semibold text-amber-700'}>{ok ? t('{n} units to spare 🎉', { n: left }) : t('{n} units over', { n: -left })}</span></div>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">{t('Pick a target for units each month and watch the bar fill.')} <button onClick={() => { setV(suggest); setEdit(true) }} className="font-semibold text-brand-600 hover:underline">{t('Try {n} units', { n: suggest })}</button></p>
      )}
    </div>
  )
}

export default function HomeExtras({ d }) {
  // celebrate when the newest bill is lower than the one before (once per bill)
  useEffect(() => {
    const { latest, prev } = d
    if (!latest || !prev) return
    const k = 'voltwise.drop.seen'
    if (latest.units < prev.units && localStorage.getItem(k) !== String(latest.id)) {
      try { localStorage.setItem(k, String(latest.id)) } catch { /* ignore */ }
      setTimeout(() => { confetti(); sfx('win') }, 600)
    }
  }, [d])
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
      <HealthRing d={d} />
      <StreakBadges d={d} />
      <GoalCard d={d} />
    </div>
  )
}
