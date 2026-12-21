import { useEffect, useState } from 'react'
import { Leaf, Trophy } from 'lucide-react'
import { Card, CountUp, cx } from './ui'
import { ACHIEVEMENTS, co2Factor } from '../utils/assistant'
import { monthLabel, num } from '../utils/format'

export function ScoreRing({ score }) {
  const r = 52, c = 2 * Math.PI * r
  const [p, setP] = useState(0)
  useEffect(() => { const t = setTimeout(() => setP(score.score), 150); return () => clearTimeout(t) }, [score.score])
  const color = score.score >= 80 ? '#1baf7a' : score.score >= 60 ? '#2a78d6' : score.score >= 40 ? '#eda100' : '#e34948'
  return (
    <Card title="Household score" subtitle="Trend, goal, budget and stability">
      <div className="flex items-center gap-5">
        <div className="relative h-32 w-32 shrink-0">
          <svg viewBox="0 0 128 128" className="-rotate-90">
            <circle cx="64" cy="64" r={r} fill="none" stroke="#e9f0ef" strokeWidth="11" />
            <circle cx="64" cy="64" r={r} fill="none" stroke={color} strokeWidth="11" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)' }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-3xl font-bold tabular-nums"><CountUp value={String(score.score)} duration={1100} /></span><span className="text-[11px] text-muted">{score.grade}</span></div>
        </div>
        <ul className="min-w-0 flex-1 space-y-2">
          {score.parts.map((x) => (
            <li key={x.name} className="text-xs"><div className="flex justify-between"><span className="truncate font-medium">{x.name}</span><span className="text-muted">{x.value}/25</span></div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#e9f0ef]"><div className="h-full rounded-full bg-brand-500 transition-all duration-1000" style={{ width: `${(x.value / 25) * 100}%` }} /></div></li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

export function EcoCard({ latest, settings, goal }) {
  const f = co2Factor(settings)
  const kg = latest.units * f
  const trees = kg / 21
  const avoided = goal && latest.units > goal ? (latest.units - goal) * f : 0
  return (
    <Card title={<span className="flex items-center gap-2"><Leaf size={16} className="text-emerald-600" />Eco impact</span>} subtitle={`${monthLabel(latest.month)} · estimated emissions`}>
      <div className="text-3xl font-bold tabular-nums text-emerald-700"><CountUp value={`${num(kg)} kg`} /> <span className="text-sm font-medium text-muted">CO₂</span></div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-emerald-50 p-2.5"><div className="text-lg font-bold">🌳 {num(trees, 1)}</div><div className="text-[11px] text-muted">trees needed for a year to absorb it</div></div>
        <div className="rounded-lg bg-[#f3f7f7] p-2.5"><div className="text-lg font-bold">{avoided ? `−${num(avoided)} kg` : '✓ on goal'}</div><div className="text-[11px] text-muted">{avoided ? 'avoidable by meeting your unit goal' : 'no excess over your goal'}</div></div>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted">Assumes {f} kg CO₂ per kWh (approximate grid average; editable in Settings) and ~21 kg CO₂ absorbed per tree per year. Indicative only.</p>
    </Card>
  )
}

export function Achievements({ state, d }) {
  const list = ACHIEVEMENTS(state, d)
  const done = list.filter((x) => x.done).length
  return (
    <Card title={<span className="flex items-center gap-2"><Trophy size={16} className="text-amber-500" />Achievements</span>} subtitle={`${done} of ${list.length} unlocked`}>
      <div className="grid grid-cols-2 gap-2">
        {list.map((a) => (
          <div key={a.id} title={a.hint} className={cx('flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition', a.done ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-line bg-[#f7fafa] text-muted opacity-70')}>
            <span className={cx('text-lg', !a.done && 'grayscale')}>{a.icon}</span>
            <div className="min-w-0"><div className="truncate font-semibold">{a.name}</div><div className="truncate text-[10px] opacity-80">{a.done ? 'Unlocked' : a.hint}</div></div>
          </div>
        ))}
      </div>
    </Card>
  )
}
