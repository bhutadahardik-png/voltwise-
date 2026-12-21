import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, ChevronLeft, ChevronRight, Plus, Target, Trash2, UploadCloud } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Notice, PageHeader, ProgressBar, Table, Tabs } from '../components/ui'
import { C, ChartTooltip, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, xLabel, yAxisProps, yLabel } from '../components/charts/Fancy'
import { addMonths, dateLabel, daysInMonth, inr, mean, monthLabel, monthLong, num, sum } from '../utils/format'
import { applianceKwh } from '../utils/analytics'

function Calendar({ month, daily, onPick, avg }) {
  const first = new Date(+month.slice(0, 4), +month.slice(5) - 1, 1).getDay()
  const n = daysInMonth(month)
  const map = Object.fromEntries(daily.filter((d) => d.date.startsWith(month)).map((d) => [d.date, d]))
  const max = Math.max(1, ...Object.values(map).map((d) => d.kwh))
  const cells = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)]
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />
          const date = `${month}-${String(day).padStart(2, '0')}`
          const rec = map[date]
          const t = rec ? rec.kwh / max : 0
          const high = rec && avg && rec.kwh > avg * 1.6
          return (
            <button key={i} onClick={() => onPick(date, rec)} title={rec ? `${dateLabel(date)}: ${num(rec.kwh, 2)} kWh` : `${dateLabel(date)}: no reading — click to add`}
              className={`flex aspect-square flex-col items-center justify-center rounded-md border text-[11px] transition hover:ring-2 hover:ring-brand-500 ${high ? 'border-red-400' : 'border-transparent'}`}
              style={{ background: rec ? `rgba(42,120,214,${0.12 + t * 0.7})` : '#f3f7f7', color: rec && t > 0.6 ? '#fff' : '#0f1f1e' }}>
              <span className="font-semibold">{day}</span>
              {rec && <span className="text-[10px] opacity-90">{num(rec.kwh, 1)}</span>}
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-muted"><span className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded" style={{ background: 'rgba(42,120,214,.2)' }} />Low</span><span className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded" style={{ background: 'rgba(42,120,214,.8)' }} />High</span><span className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded border border-red-400" />Spike (&gt;1.6× avg)</span></div>
    </div>
  )
}

export default function Analytics() {
  const { bills, daily, household, saveDaily, deleteDaily, setHousehold, appliances } = useStore()
  const d = useDerived()
  const [view, setView] = useState('monthly')
  const [calMonth, setCalMonth] = useState(d.latest?.month || '2026-11')
  const [dlg, setDlg] = useState(null)
  const [form, setForm] = useState({ date: '', kwh: '' })
  const [err, setErr] = useState('')

  const monthDaily = useMemo(() => daily.filter((x) => x.date.startsWith(calMonth)).sort((a, b) => a.date.localeCompare(b.date)), [daily, calMonth])
  const avgDay = mean(monthDaily.map((x) => x.kwh))

  if (!bills.length) return (
    <>
      <PageHeader title="Consumption Analytics" subtitle="Daily and monthly usage, goals and budget tracking." />
      <EmptyState icon={BarChart3} title="No data to analyse" text="Add a bill to unlock usage analytics, budget and goal tracking." action={<Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>} />
    </>
  )

  const { sorted, latest } = d
  const goal = Number(household.monthlyUnitGoal) || 0
  const budget = Number(household.monthlyBudget) || 0
  const monthly = sorted.map((b) => ({ label: monthLabel(b.month, true), units: b.units, total: b.total, perDay: +(b.units / (b.periodStart && b.periodEnd ? Math.max(1, (new Date(b.periodEnd) - new Date(b.periodStart)) / 86400000 + 1) : 30)).toFixed(1) }))
  const dailyData = monthDaily.map((x) => ({ label: String(+x.date.slice(8)), kwh: x.kwh }))

  // savings tracker: units/₹ below the household's own earlier average (months before the latest)
  const earlier = sorted.slice(0, -1)
  const baseline = earlier.length ? mean(earlier.map((b) => b.units)) : 0
  const saved = sorted.map((b) => ({ ...b, vs: baseline ? baseline - b.units : 0 }))
  const cumulativeSaved = sum(saved.filter((s) => s.vs > 0), (s) => s.vs)

  const openDay = (date, rec) => { setForm({ date, kwh: rec ? String(rec.kwh) : '', id: rec?.id }); setErr(''); setDlg(true) }
  const submitDay = (e) => {
    e.preventDefault()
    if (!form.date) return setErr('Pick a date')
    if (form.kwh === '' || isNaN(+form.kwh) || +form.kwh < 0 || +form.kwh > 500) return setErr('Enter kWh between 0 and 500')
    const existing = daily.find((x) => x.date === form.date)
    saveDaily({ id: form.id || existing?.id, date: form.date, kwh: +form.kwh, sample: false })
    setDlg(null)
  }

  const goalPct = goal && latest ? (latest.units / goal) * 100 : 0
  const budgetPct = budget && latest ? (latest.total / budget) * 100 : 0
  const applianceTotal = sum(appliances, applianceKwh)

  return (
    <>
      <PageHeader title="Consumption Analytics" subtitle="Usage history, daily readings, goals, budget and your efficiency score.">
        <Tabs value={view} onChange={setView} tabs={[{ id: 'monthly', label: 'Monthly' }, { id: 'daily', label: 'Daily & calendar' }, { id: 'goals', label: 'Goals & budget' }]} />
      </PageHeader>

      {view === 'monthly' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card chart view3d={barsSpec(monthly, { key: 'units', color: C.units, fmt: (v) => num(v), unit: 'kWh', avg: goal || undefined })} title="Monthly consumption" subtitle="kWh per billing month (dashed = your goal)">
            <div className="h-64"><ResponsiveContainer><BarChart data={monthly} margin={chartMargin}>
              <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} height={48} label={xLabel('Billing month')} /><YAxis {...yAxisProps} label={yLabel('kWh')} />
              <Tooltip content={<ChartTooltip fmt={{ units: (v) => `${num(v)} kWh` }} />} cursor={cursorStyle} />
              {goal > 0 && <ReferenceLine y={goal} stroke="#eb6834" strokeDasharray="5 4" label={{ value: 'Goal', fill: '#eb6834', fontSize: 11, position: 'insideTopRight' }} />}
              <Bar dataKey="units" name="Units" fill={C.units} shape={barShape} maxBarSize={34} />
            </BarChart></ResponsiveContainer></div>
          </Card>
          <Card chart view3d={barsSpec(monthly, { key: 'total', color: C.bill, fmt: (v) => inr(v), unit: '₹', avg: budget || undefined })} title="Electricity expense history" subtitle="Total payable (dashed = your budget)">
            <div className="h-64"><ResponsiveContainer><AreaChart data={monthly} margin={chartMargin}>
              <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} height={48} label={xLabel('Billing month')} /><YAxis {...yAxisProps} tickFormatter={(v) => `₹${v}`} label={yLabel('INR')} />
              <Tooltip content={<ChartTooltip fmt={{ total: inr }} />} />
              {budget > 0 && <ReferenceLine y={budget} stroke="#5b6b6a" strokeDasharray="5 4" label={{ value: 'Budget', fill: '#5b6b6a', fontSize: 11, position: 'insideTopRight' }} />}
              <Area type="monotone" dataKey="total" name="Bill" stroke={C.bill} fill={C.bill} fillOpacity={0.15} strokeWidth={3} dot={{ r: 4, stroke: '#fff', strokeWidth: 2.5 }} activeDot={{ r: 8, stroke: '#fff', strokeWidth: 3 }} />
            </AreaChart></ResponsiveContainer></div>
          </Card>
          <Card chart view3d={barsSpec(monthly, { key: 'perDay', color: C.energy, fmt: (v) => num(v, 1), unit: 'kWh/day' })} title="Average daily usage" subtitle="kWh per day in each billing period" className="lg:col-span-2">
            <div className="h-56"><ResponsiveContainer><BarChart data={monthly} margin={chartMargin}>
              <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} height={48} label={xLabel('Billing month')} /><YAxis {...yAxisProps} label={yLabel('kWh')} />
              <Tooltip content={<ChartTooltip fmt={{ perDay: (v) => `${v} kWh/day` }} />} cursor={cursorStyle} />
              <Bar dataKey="perDay" name="Per day" fill={C.energy} shape={barShape} maxBarSize={34} />
            </BarChart></ResponsiveContainer></div>
          </Card>
          <Card title="Estimated savings tracker" subtitle={`Compared with your average of earlier bills (${num(baseline)} kWh)`} className="lg:col-span-2" pad={false}>
            <Table head={['Month', 'Units', 'vs earlier average', 'Money effect (est.)']}>
              {[...saved].reverse().slice(0, 6).map((s) => (
                <tr key={s.id}><td className="td font-medium">{monthLabel(s.month)}</td><td className="td">{num(s.units)} kWh</td>
                  <td className="td"><Badge tone={s.vs >= 0 ? 'green' : 'red'}>{s.vs >= 0 ? `${num(s.vs)} kWh saved` : `${num(-s.vs)} kWh extra`}</Badge></td>
                  <td className="td">{s.vs >= 0 ? '+' : '−'}{inr(Math.abs(s.vs) * d.rate)}</td></tr>
              ))}
            </Table>
            <p className="px-4 py-3 text-xs text-muted">Total below-average usage across months: <b>{num(cumulativeSaved)} kWh</b> (≈ {inr(cumulativeSaved * d.rate)} at {inr(d.rate, 2)}/kWh). Estimate only.</p>
          </Card>
        </div>
      )}

      {view === 'daily' && (
        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-2" title="Consumption calendar" subtitle="Click a day to log or edit its reading"
            action={<div className="flex items-center gap-1"><Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => setCalMonth(addMonths(calMonth, -1))} aria-label="Previous month" /><span className="w-28 text-center text-sm font-semibold">{monthLong(calMonth)}</span><Button size="sm" variant="ghost" icon={ChevronRight} onClick={() => setCalMonth(addMonths(calMonth, 1))} aria-label="Next month" /></div>}>
            <Calendar month={calMonth} daily={daily} avg={avgDay} onPick={openDay} />
            <div className="mt-3 flex items-center justify-between text-sm"><span className="text-muted">{monthDaily.length} day(s) logged · avg {num(avgDay, 1)} kWh</span><Button size="sm" icon={Plus} onClick={() => openDay(`${calMonth}-01`, null)}>Log usage</Button></div>
          </Card>
          <div className="space-y-4 lg:col-span-3">
            <Card chart view3d={barsSpec(dailyData, { key: 'kwh', color: C.units, fmt: (v) => num(v, 1), unit: 'kWh' })} title="Daily usage" subtitle={monthLong(calMonth)}>
              {dailyData.length ? <div className="h-60"><ResponsiveContainer><BarChart data={dailyData} margin={chartMargin}>
                <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} interval={1} height={48} label={xLabel('Day of month')} /><YAxis {...yAxisProps} label={yLabel('kWh')} />
                <Tooltip content={<ChartTooltip fmt={{ kwh: (v) => `${num(v, 2)} kWh` }} />} cursor={cursorStyle} />
                <ReferenceLine y={avgDay} stroke="#5b6b6a" strokeDasharray="4 4" />
                <Bar dataKey="kwh" name="kWh" fill={C.units} shape={barShape} />
              </BarChart></ResponsiveContainer></div> : <p className="py-10 text-center text-sm text-muted">No daily readings for this month. Click a calendar day to log usage from your meter.</p>}
            </Card>
            <Card title="Logged readings" pad={false}>
              <div className="max-h-56 overflow-y-auto">
                <Table head={['Date', 'Usage', { label: '', right: true }]}>
                  {monthDaily.length === 0 && <tr><td className="td text-muted" colSpan={3}>Nothing logged for {monthLong(calMonth)}.</td></tr>}
                  {monthDaily.map((x) => (
                    <tr key={x.id}><td className="td">{dateLabel(x.date)} {x.sample && <Badge tone="amber">Sample</Badge>}</td><td className="td">{num(x.kwh, 2)} kWh</td>
                      <td className="td text-right"><Button size="sm" variant="ghost" icon={Trash2} onClick={() => deleteDaily(x.id)} aria-label="Delete reading" /></td></tr>
                  ))}
                </Table>
              </div>
            </Card>
          </div>
        </div>
      )}

      {view === 'goals' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Consumption goal" subtitle="Monthly units target">
            <Field label="Target units per month (kWh)"><Input type="number" min="0" value={household.monthlyUnitGoal} onChange={(e) => setHousehold({ monthlyUnitGoal: Math.max(0, +e.target.value) })} /></Field>
            {goal > 0 && latest && <div className="mt-4"><div className="mb-1 flex justify-between text-xs"><span className="text-muted">{monthLabel(latest.month)}</span><span className="font-semibold">{num(latest.units)} / {num(goal)} kWh</span></div>
              <ProgressBar value={latest.units} max={goal} tone={goalPct > 100 ? 'red' : goalPct > 85 ? 'amber' : 'brand'} />
              <p className="mt-2 text-xs text-muted">{goalPct > 100 ? `${num(latest.units - goal)} kWh over goal.` : `${num(goal - latest.units)} kWh under goal.`}</p></div>}
          </Card>
          <Card title="Monthly budget" subtitle="Maximum electricity spend">
            <Field label="Budget per month (₹)"><Input type="number" min="0" value={household.monthlyBudget} onChange={(e) => setHousehold({ monthlyBudget: Math.max(0, +e.target.value) })} /></Field>
            {budget > 0 && latest && <div className="mt-4"><div className="mb-1 flex justify-between text-xs"><span className="text-muted">{monthLabel(latest.month)}</span><span className="font-semibold">{inr(latest.total)} / {inr(budget)}</span></div>
              <ProgressBar value={latest.total} max={budget} tone={budgetPct > 100 ? 'red' : budgetPct > 85 ? 'amber' : 'brand'} />
              <p className="mt-2 text-xs text-muted">{budgetPct > 100 ? `${inr(latest.total - budget)} over budget.` : `${inr(budget - latest.total)} remaining.`}</p></div>}
          </Card>
          <Card title="Household performance score" subtitle="0–100 from trend, goal, budget and stability">
            {d.score && <>
              <div className="flex items-baseline gap-2"><span className="text-4xl font-bold text-brand-700">{d.score.score}</span><span className="text-sm text-muted">/ 100 · {d.score.grade}</span></div>
              <ul className="mt-3 space-y-2">{d.score.parts.map((p) => (
                <li key={p.name} className="text-xs"><div className="mb-0.5 flex justify-between"><span className="font-medium">{p.name}</span><span className="text-muted">{p.value}/25</span></div><ProgressBar value={p.value} max={25} /><div className="mt-0.5 text-muted">{p.note}</div></li>))}
              </ul></>}
          </Card>
          <Card className="lg:col-span-3" title="Budget tracking by month" pad={false}>
            <Table head={['Month', 'Units', 'Goal', 'Bill', 'Budget', 'Status']}>
              {[...sorted].reverse().slice(0, 8).map((b) => {
                const over = (goal && b.units > goal) || (budget && b.total > budget)
                return <tr key={b.id}><td className="td font-medium">{monthLabel(b.month)}</td><td className="td">{num(b.units)}</td><td className="td text-muted">{goal ? num(goal) : '—'}</td><td className="td">{inr(b.total)}</td><td className="td text-muted">{budget ? inr(budget) : '—'}</td>
                  <td className="td">{!goal && !budget ? <Badge>Not set</Badge> : <Badge tone={over ? 'red' : 'green'}>{over ? 'Over' : 'On track'}</Badge>}</td></tr>
              })}
            </Table>
          </Card>
          {appliances.length > 0 && <Notice className="lg:col-span-3">Your appliance inventory estimates {num(applianceTotal)} kWh/month against {latest ? num(latest.units) : '—'} kWh billed. Refine it in the Appliance Analyzer for better recommendations.</Notice>}
        </div>
      )}

      <Modal open={!!dlg} onClose={() => setDlg(null)} title="Log daily usage">
        <form onSubmit={submitDay} className="space-y-3" noValidate>
          <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Units used that day (kWh)" hint="Difference between two consecutive meter readings"><Input type="number" step="0.01" min="0" value={form.kwh} onChange={(e) => setForm({ ...form, kwh: e.target.value })} autoFocus /></Field>
          {err && <p className="text-sm font-medium text-red-600">{err}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" icon={Target}>Save</Button></div>
        </form>
      </Modal>
    </>
  )
}
