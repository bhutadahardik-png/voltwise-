import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Pencil, Plug, Plus, Trash2, Trophy } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Notice, PageHeader, ProgressBar, SampleTag, Select, StatCard, Table } from '../components/ui'
import { C, ChartTooltip, SERIES, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, yAxisProps, yLabel } from '../components/charts/Fancy'
import { APPLIANCE_CATEGORIES } from '../data/applianceCatalog'
import { applianceKwh } from '../utils/analytics'
import { inr, num } from '../utils/format'
import WhatIf from '../components/WhatIf'

const BLANK = { name: '', category: 'ac', quantity: '1', watts: '1500', hours: '6', days: '25' }

function validate(v) {
  const e = {}
  if (!v.name.trim()) e.name = 'Give the appliance a name'
  const chk = (k, min, max, label) => {
    const n = Number(v[k])
    if (v[k] === '' || isNaN(n)) e[k] = `${label} is required`
    else if (n < min || n > max) e[k] = `${label} must be ${min}–${max}`
  }
  chk('quantity', 1, 100, 'Quantity')
  chk('watts', 1, 20000, 'Wattage')
  chk('hours', 0.01, 24, 'Hours/day')
  chk('days', 1, 31, 'Days/month')
  return e
}

export default function ApplianceAnalyzer() {
  const { appliances, saveAppliance, deleteAppliance, bills } = useStore()
  const d = useDerived()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(BLANK)
  const [errors, setErrors] = useState({})
  const { items, total, totalCost } = d.appliances

  const start = (a) => {
    setForm(a ? { id: a.id, name: a.name, category: a.category, quantity: String(a.quantity), watts: String(a.watts), hours: String(a.hours), days: String(a.days) } : BLANK)
    setErrors({}); setOpen(true)
  }
  const pickCategory = (id) => {
    const c = APPLIANCE_CATEGORIES.find((x) => x.id === id)
    setForm((f) => ({ ...f, category: id, watts: String(c.watts), hours: String(c.hours), days: String(c.days), name: f.name || c.label }))
  }
  const submit = (e) => {
    e.preventDefault()
    const errs = validate(form); setErrors(errs)
    if (Object.keys(errs).length) return
    saveAppliance({ id: form.id, name: form.name.trim(), category: form.category, quantity: +form.quantity, watts: +form.watts, hours: +form.hours, days: +form.days, sample: false })
    setOpen(false)
  }
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const preview = (+form.watts * +form.quantity * +form.hours * +form.days) / 1000
  const top = items[0]
  const chart = items.slice(0, 10).map((a) => ({ name: a.name.length > 22 ? a.name.slice(0, 21) + '…' : a.name, kwh: +a.kwh.toFixed(1), cost: Math.round(a.cost) }))
  const pie = items.length > 6 ? [...items.slice(0, 5).map((a) => ({ name: a.name, kwh: a.kwh })), { name: 'Others', kwh: items.slice(5).reduce((s, a) => s + a.kwh, 0) }] : items.map((a) => ({ name: a.name, kwh: a.kwh }))
  const latest = d.latest

  return (
    <>
      <PageHeader title="Appliance Analyzer" subtitle="Estimate where your electricity goes, appliance by appliance.">
        <Button icon={Plus} onClick={() => start(null)}>Add appliance</Button>
      </PageHeader>
      <Notice className="mb-4">Appliance-level figures are <b>estimates</b> calculated from the wattage and usage you enter: <i>kWh = Wattage × Quantity × Hours/day × Days/month ÷ 1000</i>. They are not measured values — that would need smart meters or sensors.</Notice>

      {items.length === 0 ? (
        <EmptyState icon={Plug} title="No appliances added" text="Add your AC, fridge, fans and other appliances to see how each contributes to your bill." action={<Button icon={Plus} onClick={() => start(null)}>Add appliance</Button>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Plug} label="Appliances tracked" value={items.length} sub={`${items.reduce((s, a) => s + a.quantity, 0)} units in total`} />
            <StatCard icon={Trophy} label="Top consumer" value={top.name} sub={`${num(top.kwh, 1)} kWh · ${top.share.toFixed(0)}%`} accent="amber" />
            <StatCard label="Estimated monthly usage" value={`${num(total, 1)} kWh`} sub={latest ? `latest bill: ${num(latest.units)} kWh` : ''} accent="blue" />
            <StatCard label="Estimated monthly cost" value={inr(totalCost)} sub={`at ${inr(d.rate, 2)}/kWh (marginal rate)`} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <Card chart view3d={barsSpec(chart.map((c) => ({ ...c, label: c.name.slice(0, 9) })), { key: 'kwh', color: (r) => SERIES[chart.findIndex((c) => c.name === r.name) % SERIES.length], fmt: (v) => num(v, 1), unit: 'kWh' })} className="lg:col-span-3" title="Appliance consumption ranking" subtitle="Estimated kWh per month">
              <div style={{ height: Math.max(220, chart.length * 34 + 30) }}>
                <ResponsiveContainer><BarChart data={chart} layout="vertical" margin={{ left: 4, right: 24, top: 10, bottom: 4 }}>
                  <CartesianGrid {...gridProps} horizontal={false} vertical /><XAxis type="number" {...xAxisProps} /><YAxis type="category" dataKey="name" width={140} {...axisProps} />
                  <Tooltip content={<ChartTooltip fmt={{ kwh: (v) => `${num(v, 1)} kWh`, cost: inr }} />} cursor={cursorStyle} />
                  <Bar dataKey="kwh" name="Usage" fill={C.units} shape={barShape} maxBarSize={20} />
                </BarChart></ResponsiveContainer>
              </div>
            </Card>
            <Card chart view3d={{ type: 'pie', fmt: (v) => `${num(v, 1)} kWh`, parts: pie.map((p, i) => ({ label: p.name, value: p.kwh, color: SERIES[i % SERIES.length] })) }} className="lg:col-span-2" title="Share of estimated usage">
              <div className="h-72"><ResponsiveContainer><PieChart>
                <Pie data={pie} dataKey="kwh" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2} stroke="#fff" strokeWidth={2}>{pie.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}</Pie>
                <Tooltip content={<ChartTooltip fmt={{ kwh: (v) => `${num(v, 1)} kWh` }} />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              </PieChart></ResponsiveContainer></div>
            </Card>
          </div>

          <Card className="mt-4" title="Appliance inventory" pad={false}>
            <Table head={['#', 'Appliance', 'Qty', 'Rating', 'Usage', 'kWh / month', 'Est. cost', 'Contribution', { label: '', right: true }]}>
              {items.map((a) => (
                <tr key={a.id} className="hover:bg-[#f7fafa]">
                  <td className="td text-muted">{a.rank}</td>
                  <td className="td font-medium"><div className="flex items-center gap-1.5">{a.name}{a.sample && <SampleTag />}</div><div className="text-xs text-muted">{a.label}</div></td>
                  <td className="td">{a.quantity}</td><td className="td">{num(a.watts)} W</td><td className="td text-xs">{a.hours} h/day × {a.days} d</td>
                  <td className="td font-semibold">{num(a.kwh, 1)}</td><td className="td">{inr(a.cost)}</td>
                  <td className="td min-w-[130px]"><div className="flex items-center gap-2"><div className="w-20"><ProgressBar value={a.share} tone={a.share >= 40 ? 'red' : a.share >= 20 ? 'amber' : 'brand'} /></div><span className="text-xs">{a.share.toFixed(1)}%</span></div></td>
                  <td className="td"><div className="flex justify-end"><Button size="sm" variant="ghost" icon={Pencil} onClick={() => start(a)} aria-label="Edit" /><Button size="sm" variant="ghost" icon={Trash2} className="hover:!text-red-600" aria-label="Delete" onClick={() => { if (window.confirm(`Remove ${a.name}?`)) deleteAppliance(a.id) }} /></div></td>
                </tr>
              ))}
            </Table>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Appliance efficiency comparison" subtitle="Running cost per hour of use (all units of the appliance)" pad={false}>
              <Table head={['Appliance', 'Load', 'Cost / hour', 'Cost / month']}>
                {[...items].sort((a, b) => b.watts * b.quantity - a.watts * a.quantity).slice(0, 8).map((a) => (
                  <tr key={a.id}><td className="td font-medium">{a.name}</td><td className="td">{num((a.watts * a.quantity) / 1000, 2)} kW</td><td className="td">{inr(((a.watts * a.quantity) / 1000) * d.rate, 2)}</td><td className="td">{inr(a.cost)}</td></tr>
                ))}
              </Table>
            </Card>
            <Card title="Inventory vs latest bill" subtitle="Monthly appliance comparison">
              {latest ? (() => {
                const diff = total - latest.units
                const pctDiff = latest.units ? (diff / latest.units) * 100 : 0
                return (
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-muted">Appliance estimate</span><b>{num(total, 1)} kWh</b></div>
                    <div className="flex justify-between"><span className="text-muted">Billed ({bills.length ? latest.month : ''})</span><b>{num(latest.units)} kWh</b></div>
                    <div className="flex justify-between"><span className="text-muted">Difference</span><Badge tone={Math.abs(pctDiff) <= 15 ? 'green' : 'amber'}>{diff >= 0 ? '+' : ''}{num(diff, 1)} kWh ({pctDiff.toFixed(0)}%)</Badge></div>
                    <p className="text-xs text-muted">{Math.abs(pctDiff) <= 15 ? 'Your inventory is a good match for the billed consumption.' : diff > 0 ? 'The inventory estimates more than you were billed — check hours/days or wattage ratings.' : 'The inventory explains less than you were billed — you may be missing appliances or underestimating hours.'}</p>
                  </div>
                )
              })() : <p className="text-sm text-muted">Upload a bill to compare.</p>}
            </Card>
          </div>
        </>
      )}

      <WhatIf />

      <Modal open={open} onClose={() => setOpen(false)} title={form.id ? 'Edit appliance' : 'Add appliance'}>
        <form onSubmit={submit} className="space-y-3" noValidate>
          <Field label="Category"><Select value={form.category} onChange={(e) => pickCategory(e.target.value)}>{APPLIANCE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
          <Field label="Name" error={errors.name}><Input value={form.name} onChange={f('name')} error={errors.name} placeholder="e.g. Bedroom AC" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity" error={errors.quantity}><Input type="number" min="1" value={form.quantity} onChange={f('quantity')} error={errors.quantity} /></Field>
            <Field label="Rated wattage (W)" error={errors.watts} hint="Printed on the appliance label"><Input type="number" min="1" value={form.watts} onChange={f('watts')} error={errors.watts} /></Field>
            <Field label="Avg. hours per day" error={errors.hours}><Input type="number" step="0.05" min="0" value={form.hours} onChange={f('hours')} error={errors.hours} /></Field>
            <Field label="Operating days per month" error={errors.days}><Input type="number" min="1" max="31" value={form.days} onChange={f('days')} error={errors.days} /></Field>
          </div>
          {!isNaN(preview) && preview > 0 && <Notice tone="ok">Estimated: <b>{num(preview, 1)} kWh/month</b> ≈ {inr(preview * d.rate)}</Notice>}
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">{form.id ? 'Update' : 'Add'} appliance</Button></div>
        </form>
      </Modal>
    </>
  )
}
