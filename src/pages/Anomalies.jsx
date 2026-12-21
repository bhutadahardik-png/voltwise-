import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CheckCircle2, Eye, EyeOff, ShieldAlert, ShieldCheck, UploadCloud } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, EmptyState, Notice, PageHeader, StatCard, Tabs, sevTone } from '../components/ui'
import { C, ChartTooltip, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, yAxisProps, yLabel } from '../components/charts/Fancy'
import { mean, monthLabel, num, stdev } from '../utils/format'

export default function Anomalies() {
  const { bills, settings, setSettings } = useStore()
  const d = useDerived()
  const [filter, setFilter] = useState('all')
  const [showDismissed, setShowDismissed] = useState(false)
  const dismissed = settings.dismissedAlerts || []

  if (bills.length < 2) return (
    <>
      <PageHeader title="Anomaly Detection" subtitle="Spot unusual electricity consumption early." />
      <EmptyState icon={ShieldAlert} title="More data needed" text="Anomaly detection compares months with each other. Add at least two bills." action={<Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>} />
    </>
  )

  const all = d.anomalies
  const active = all.filter((a) => !dismissed.includes(a.id))
  const list = (showDismissed ? all : active).filter((a) => filter === 'all' || a.severity === filter)
  const units = d.sorted.map((b) => b.units)
  const m = mean(units), sd = stdev(units)
  const chart = d.sorted.map((b, i) => ({ label: monthLabel(b.month, true), units: b.units, mom: i ? +(((b.units - units[i - 1]) / units[i - 1]) * 100).toFixed(1) : null, flagged: all.some((a) => a.month === b.month && a.severity !== 'low') ? b.units : null }))
  const count = (s) => active.filter((a) => a.severity === s).length

  return (
    <>
      <PageHeader title="Anomaly Detection" subtitle="Alerts are computed from your bills, daily readings and appliance data using month-over-month change, deviation from your historical average and daily outliers." />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Open alerts" value={active.length} icon={ShieldAlert} accent={active.length ? 'amber' : 'brand'} sub={active.length ? 'need your attention' : 'all clear'} />
        <StatCard label="Normal range" value={`${num(Math.max(0, m - sd))}–${num(m + sd)} kWh`} sub={`mean ${num(m)} kWh · σ ${num(sd, 1)}`} accent="blue" />
      </div>

      <Card chart view3d={barsSpec(chart, { key: 'units', color: C.units, fmt: (v) => num(v), unit: 'kWh', avg: m })} className="mt-4" title="Consumption vs your normal range" subtitle="Shaded lines mark the average ± 1 standard deviation; orange dots are flagged months">
        <div className="h-64"><ResponsiveContainer><ComposedChart data={chart} margin={chartMargin}>
          <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} /><YAxis {...yAxisProps} />
          <Tooltip content={<ChartTooltip fmt={{ units: (v) => `${num(v)} kWh`, mom: (v) => `${v}%` }} />} />
          <ReferenceLine y={m} stroke="#5b6b6a" strokeDasharray="4 4" label={{ value: 'Average', fontSize: 11, fill: '#5b6b6a', position: 'insideTopLeft' }} />
          <ReferenceLine y={m + sd} stroke="#cfdad9" /><ReferenceLine y={Math.max(0, m - sd)} stroke="#cfdad9" />
          <Bar dataKey="units" name="Units" fill="#9ec3ee" shape={barShape} maxBarSize={34} />
          <Line dataKey="flagged" name="Flagged" stroke="none" dot={{ r: 6, fill: '#eb6834', stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
        </ComposedChart></ResponsiveContainer></div>
      </Card>

      <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-2">
        <span />
        <Button size="sm" variant="ghost" icon={showDismissed ? EyeOff : Eye} onClick={() => setShowDismissed((s) => !s)}>{showDismissed ? 'Hide' : 'Show'} dismissed ({all.length - active.length})</Button>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No alerts here" text="Your consumption looks consistent with your history for this filter." />
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <div key={a.id} className={`card p-4 ${dismissed.includes(a.id) ? 'opacity-55' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2"><Badge>{a.type}</Badge><h3 className="text-[15px] font-semibold">{a.title}</h3></div>
                <Button size="sm" variant="ghost" icon={dismissed.includes(a.id) ? Eye : CheckCircle2} onClick={() => setSettings({ dismissedAlerts: dismissed.includes(a.id) ? dismissed.filter((x) => x !== a.id) : [...dismissed, a.id] })}>{dismissed.includes(a.id) ? 'Restore' : 'Dismiss'}</Button>
              </div>
              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                <div><div className="text-xs font-semibold uppercase tracking-wide text-muted">Detected change</div><div className="mt-0.5 font-semibold">{a.change}</div></div>
                <div><div className="text-xs font-semibold uppercase tracking-wide text-muted">Possible explanation</div><div className="mt-0.5">{a.explanation}</div></div>
                <div><div className="text-xs font-semibold uppercase tracking-wide text-muted">Suggested action</div><div className="mt-0.5">{a.action}</div></div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Notice className="mt-4">Thresholds: month-over-month rise ≥ 15% (medium) / ≥ 30% (high); ≥ 1.5σ or ≥ 25% above your historical mean; daily usage &gt; 1.6× the month’s average or mean + 2σ. Alerts are indicators, not diagnoses.</Notice>
    </>
  )
}
