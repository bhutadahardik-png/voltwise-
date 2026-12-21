import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, GitCompareArrows, Minus, UploadCloud } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { Button, Card, EmptyState, Field, Notice, PageHeader, Select, Table, Tabs, cx } from '../components/ui'
import { C, ChartTooltip, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, yAxisProps, yLabel } from '../components/charts/Fancy'
import { billDays, billOtherCharges, explainChange, sortBills } from '../utils/analytics'
import { changePct, inr, monthLabel, num } from '../utils/format'

const ROWS = [
  ['Units consumed (kWh)', (b) => b.units, (v) => num(v), true],
  ['Average daily units', (b) => b.units / billDays(b), (v) => num(v, 1), true],
  ['Total payable', (b) => b.total, (v) => inr(v, 2), true],
  ['Energy charges', (b) => b.energyCharges, (v) => inr(v, 2), true],
  ['Fixed charges', (b) => b.fixedCharges, (v) => inr(v, 2), true],
  ['Fuel, duty & other charges', (b) => billOtherCharges(b), (v) => inr(v, 2), true],
  ['Previous outstanding', (b) => b.previousOutstanding, (v) => inr(v, 2), true],
  ['Energy cost per unit', (b) => (b.units ? b.energyCharges / b.units : 0), (v) => inr(v, 2), true],
  ['All-in cost per unit', (b) => (b.units ? b.total / b.units : 0), (v) => inr(v, 2), true],
]

function Delta({ cur, prev }) {
  const d = cur - prev
  const p = changePct(cur, prev)
  if (Math.abs(p) < 0.05 || !isFinite(p)) return <span className="inline-flex items-center gap-1 text-muted"><Minus size={13} />0%</span>
  const up = d > 0
  return <span className={cx('inline-flex items-center gap-0.5 font-semibold', up ? 'text-red-600' : 'text-emerald-600')}>{up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{Math.abs(p).toFixed(1)}%</span>
}

export default function BillComparison() {
  const { bills } = useStore()
  const sorted = useMemo(() => sortBills(bills), [bills])
  const [a, setA] = useState('') // current
  const [b, setB] = useState('') // baseline
  const [picked, setPicked] = useState(null)
  const [metric, setMetric] = useState('units')

  useEffect(() => {
    if (!sorted.length) return
    const ids = sorted.map((x) => x.id)
    if (!ids.includes(a)) setA(ids[ids.length - 1])
    if (!ids.includes(b)) setB(ids[ids.length - 2] || ids[ids.length - 1])
  }, [sorted]) // eslint-disable-line react-hooks/exhaustive-deps

  if (sorted.length < 2) return (
    <>
      <PageHeader title="Bill Comparison" subtitle="Compare months side by side and understand why your bill changed." />
      <EmptyState icon={GitCompareArrows} title="At least two bills are needed" text="Upload another bill to compare months." action={<Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>} />
    </>
  )

  const cur = sorted.find((x) => x.id === a) || sorted[sorted.length - 1]
  const base = sorted.find((x) => x.id === b) || sorted[sorted.length - 2]
  const sel = picked || sorted.slice(-6).map((x) => x.id)
  const history = sorted.filter((x) => sel.includes(x.id))
  const hist = history.map((x) => ({ label: monthLabel(x.month, true), units: x.units, total: x.total, energy: x.energyCharges, fixed: x.fixedCharges, other: billOtherCharges(x) }))
  const pair = [
    { name: 'Energy', [cur.month]: cur.energyCharges, [base.month]: base.energyCharges },
    { name: 'Fixed', [cur.month]: cur.fixedCharges, [base.month]: base.fixedCharges },
    { name: 'Fuel/duty/other', [cur.month]: billOtherCharges(cur), [base.month]: billOtherCharges(base) },
    { name: 'Total', [cur.month]: cur.total, [base.month]: base.total },
  ]
  const opts = [...sorted].reverse().map((x) => <option key={x.id} value={x.id}>{monthLabel(x.month)} – {inr(x.total)}</option>)
  const toggle = (id) => setPicked((s) => { const c = s || sel; return c.includes(id) ? (c.length > 1 ? c.filter((x) => x !== id) : c) : [...c, id] })

  return (
    <>
      <PageHeader title="Bill Comparison" subtitle="Compare any two bills in detail, and review your history across months." />

      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Current bill"><Select value={a} onChange={(e) => setA(e.target.value)}>{opts}</Select></Field>
          <Field label="Compare with"><Select value={b} onChange={(e) => setB(e.target.value)}>{opts}</Select></Field>
        </div>
        {cur.id === base.id && <Notice tone="warn" className="mt-3">You selected the same bill twice — pick two different months.</Notice>}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" title={`${monthLabel(cur.month)} vs ${monthLabel(base.month)}`} pad={false}>
          <Table head={['Metric', monthLabel(cur.month), monthLabel(base.month), { label: 'Change', right: true }, { label: '%', right: true }]}>
            {ROWS.map(([label, get, fmt]) => {
              const cv = get(cur), bv = get(base)
              return (
                <tr key={label}>
                  <td className="td font-medium">{label}</td><td className="td">{fmt(cv)}</td><td className="td text-muted">{fmt(bv)}</td>
                  <td className="td text-right">{cv - bv >= 0 ? '+' : '−'}{fmt(Math.abs(cv - bv))}</td>
                  <td className="td text-right"><Delta cur={cv} prev={bv} /></td>
                </tr>
              )
            })}
          </Table>
        </Card>
        <Card className="lg:col-span-2" title="Why did it change?" subtitle="Generated from the two selected bills">
          <ul className="space-y-2.5 text-sm leading-relaxed">
            {explainChange(cur, base).map((t, i) => <li key={i} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />{t}</li>)}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card chart title="Charge breakdown" subtitle="Selected two bills">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={pair} margin={chartMargin}>
                <CartesianGrid {...gridProps} /><XAxis dataKey="name" {...xAxisProps} /><YAxis {...yAxisProps} tickFormatter={(v) => `₹${v}`} />
                <Tooltip content={<ChartTooltip fmt={{ [cur.month]: inr, [base.month]: inr }} />} cursor={cursorStyle} />
                <Legend iconType="circle" iconSize={8} formatter={(v) => monthLabel(v)} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey={base.month} name={monthLabel(base.month)} fill="#9ec3ee" shape={barShape} maxBarSize={30} />
                <Bar dataKey={cur.month} name={monthLabel(cur.month)} fill={C.units} shape={barShape} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card chart view3d={barsSpec(hist, { key: metric, color: { units: C.units, total: C.bill, energy: C.energy }[metric], fmt: (v) => (metric === 'units' ? num(v) : inr(v)), unit: metric === 'units' ? 'kWh' : '₹' })} title="Monthly history" subtitle="Months chosen in the table below" action={<Tabs value={metric} onChange={setMetric} tabs={[{ id: 'units', label: 'Units' }, { id: 'total', label: 'Total bill' }, { id: 'energy', label: 'Energy charges' }]} />}>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={hist} margin={chartMargin}>
                <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} />
                <YAxis {...yAxisProps} tickFormatter={(v) => (metric === 'units' ? v : `₹${v}`)} />
                <Tooltip content={<ChartTooltip fmt={{ units: (v) => `${num(v)} kWh`, total: inr, energy: inr }} />} />
                <Line type="monotone" dataKey={metric} name={{ units: 'Units', total: 'Total bill', energy: 'Energy charges' }[metric]} stroke={{ units: C.units, total: C.bill, energy: C.energy }[metric]} strokeWidth={3} dot={{ r: 4.5, stroke: '#fff', strokeWidth: 2.5 }} activeDot={{ r: 8, stroke: '#fff', strokeWidth: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-4" title="Month-by-month table" subtitle="Choose which months appear in the chart and table">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {sorted.map((x) => (
            <button key={x.id} onClick={() => toggle(x.id)} className={cx('rounded-full border px-3 py-1 text-xs font-medium', sel.includes(x.id) ? 'border-brand-600 bg-brand-600 text-white' : 'border-[#cfdad9] bg-white text-muted hover:text-ink')}>{monthLabel(x.month, true)}</button>
          ))}
        </div>
        <Table head={['Month', 'Units', 'Energy', 'Fixed', 'Other', 'Total', 'vs previous']}>
          {history.map((x) => {
            const i = sorted.findIndex((s) => s.id === x.id)
            const p = sorted[i - 1]
            return (
              <tr key={x.id}>
                <td className="td font-medium">{monthLabel(x.month)}</td><td className="td">{num(x.units)} kWh</td><td className="td">{inr(x.energyCharges)}</td>
                <td className="td">{inr(x.fixedCharges)}</td><td className="td">{inr(billOtherCharges(x))}</td><td className="td font-semibold">{inr(x.total)}</td>
                <td className="td">{p ? <Delta cur={x.total} prev={p.total} /> : <span className="text-muted">—</span>}</td>
              </tr>
            )
          })}
        </Table>
      </Card>
    </>
  )
}
