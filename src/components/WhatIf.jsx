import { useMemo, useState } from 'react'
import { RotateCcw, Save, Sparkles } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Button, Card, Notice } from './ui'
import { applianceKwh } from '../utils/analytics'
import { confetti } from '../utils/confetti'
import { inr, num } from '../utils/format'

/** What-if simulator: drag daily hours and instantly see the units and money effect. */
export default function WhatIf() {
  const { appliances, saveAppliance } = useStore()
  const { rate, latest } = useDerived()
  const [hours, setHours] = useState({})
  const top = useMemo(() => [...appliances].sort((a, b) => applianceKwh(b) - applianceKwh(a)).slice(0, 6), [appliances])
  if (!top.length) return null

  const h = (a) => (hours[a.id] ?? a.hours)
  const rows = top.map((a) => {
    const before = applianceKwh(a)
    const after = applianceKwh({ ...a, hours: h(a) })
    return { a, before, after }
  })
  const saved = rows.reduce((s, r) => s + (r.before - r.after), 0)
  const money = saved * rate
  const changed = rows.filter((r) => Math.abs(r.before - r.after) > 0.001)

  const apply = () => { changed.forEach((r) => saveAppliance({ ...r.a, hours: h(r.a), sample: false })); setHours({}); if (saved > 0) confetti({ count: 90 }) }

  return (
    <Card className="mt-4" title={<span className="flex items-center gap-2"><Sparkles size={16} className="text-amber-500" />What-if simulator</span>} subtitle="Drag the sliders to see what changing your habits would do — nothing is saved until you apply it.">
      <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
        {rows.map(({ a, before, after }) => (
          <div key={a.id}>
            <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{a.name}</span><span className="tabular-nums text-xs text-muted">{h(a).toFixed(2).replace(/\.?0+$/, '')} h/day {Math.abs(before - after) > 0.001 && <b className={after < before ? 'text-emerald-600' : 'text-red-600'}>({after < before ? '−' : '+'}{num(Math.abs(before - after), 1)} kWh)</b>}</span></div>
            <input type="range" min="0" max="24" step="0.25" value={h(a)} onChange={(e) => setHours({ ...hours, [a.id]: +e.target.value })} className="mt-1 w-full accent-teal-700" aria-label={`Hours per day for ${a.name}`} />
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3">
        <div>
          <div className="text-xs text-muted">Estimated effect per month</div>
          <div className="text-xl font-bold tabular-nums"><span className={saved >= 0 ? 'text-emerald-700' : 'text-red-600'}>{saved >= 0 ? 'Save' : 'Extra'} {inr(Math.abs(money))}</span> <span className="text-sm font-medium text-muted">· {num(Math.abs(saved), 1)} kWh</span></div>
          {latest && <div className="text-xs text-muted">Bill could go from {inr(latest.total)} to about {inr(Math.max(0, latest.total - money))}</div>}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={RotateCcw} disabled={!changed.length} onClick={() => setHours({})}>Reset</Button>
          <Button icon={Save} disabled={!changed.length} onClick={apply}>Apply to my appliances</Button>
        </div>
      </div>
      <Notice className="mt-3">Based on your entered wattage and valued at {inr(rate, 2)}/kWh (marginal rate). An estimate, not a guarantee.</Notice>
    </Card>
  )
}
