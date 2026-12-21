import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Check, Copy, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, Field, Input, Modal, Notice, PageHeader, SampleTag, Table } from '../components/ui'
import { C, ChartTooltip, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, yAxisProps, yLabel } from '../components/charts/Fancy'
import { SAMPLE_TARIFFS } from '../data/tariffs'
import { calcTariff } from '../utils/tariff'
import { inr, monthLabel, num, uid } from '../utils/format'

const blank = () => ({ name: '', provider: '', fixedCharge: '100', fuelPerUnit: '0', dutyPercent: '0', otherFlat: '0', slabs: [{ upTo: '100', rate: '4' }, { upTo: '', rate: '8' }] })
const toForm = (t) => ({ ...t, fixedCharge: String(t.fixedCharge), fuelPerUnit: String(t.fuelPerUnit), dutyPercent: String(t.dutyPercent), otherFlat: String(t.otherFlat), slabs: t.slabs.map((s) => ({ upTo: s.upTo == null ? '' : String(s.upTo), rate: String(s.rate) })) })

function validate(f) {
  const e = {}
  if (!f.name.trim()) e.name = 'Name is required'
  ;['fixedCharge', 'fuelPerUnit', 'dutyPercent', 'otherFlat'].forEach((k) => { if (f[k] === '' || isNaN(+f[k]) || +f[k] < 0) e[k] = 'Enter a number ≥ 0' })
  let prev = 0
  f.slabs.forEach((s, i) => {
    const last = i === f.slabs.length - 1
    if (s.rate === '' || isNaN(+s.rate) || +s.rate < 0) e[`rate${i}`] = 'Invalid rate'
    if (!last) { if (s.upTo === '' || isNaN(+s.upTo) || +s.upTo <= prev) e[`upTo${i}`] = `Must be > ${prev}`; else prev = +s.upTo }
  })
  return e
}

export default function Tariffs() {
  const { tariffs, saveTariff, deleteTariff, household, setHousehold, importData } = useStore()
  const { latest } = useDerived()
  const [units, setUnits] = useState(String(latest?.units || 300))
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const u = Math.max(0, +units || 0)

  const results = useMemo(() => tariffs.map((t) => ({ t, r: calcTariff(t, u) })).sort((a, b) => a.r.total - b.r.total), [tariffs, u])
  const cheapest = results[0]
  const current = results.find((x) => x.t.id === household.tariffId)
  const chart = results.map(({ t, r }) => ({ name: t.provider || t.name, Fixed: r.fixed, Energy: r.energy, Fuel: r.fuel, Duty: r.duty, Other: r.other }))

  const open = (t) => { setForm(t ? toForm(t) : blank()); setErrors({}) }
  const setSlab = (i, k, v) => setForm((f) => ({ ...f, slabs: f.slabs.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }))
  const submit = (e) => {
    e.preventDefault()
    const errs = validate(form); setErrors(errs)
    if (Object.keys(errs).length) return
    saveTariff({
      id: form.id, name: form.name.trim(), provider: form.provider.trim() || form.name.trim(), sample: false,
      fixedCharge: +form.fixedCharge, fuelPerUnit: +form.fuelPerUnit, dutyPercent: +form.dutyPercent, otherFlat: +form.otherFlat,
      slabs: form.slabs.map((s, i) => ({ upTo: i === form.slabs.length - 1 ? null : +s.upTo, rate: +s.rate })),
    })
    setForm(null)
  }

  return (
    <>
      <PageHeader title="Tariff Comparison" subtitle="See how the same consumption would be billed under different slab-based tariffs.">
        <Button variant="secondary" icon={RotateCcw} onClick={() => { if (window.confirm('Restore the four sample tariffs and remove custom ones?')) importData({ tariffs: SAMPLE_TARIFFS }) }}>Restore samples</Button>
        <Button icon={Plus} onClick={() => open(null)}>Add tariff</Button>
      </PageHeader>
      <Notice tone="warn" className="mb-4"><b>Sample rates only.</b> The tariffs below are illustrative placeholders, not official current rates of any provider. Edit them to match the rates printed on your own bill for meaningful results.</Notice>

      <Card title="Consumption to simulate" subtitle="Defaults to your latest bill">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44"><Field label="Units (kWh)"><Input type="number" min="0" value={units} onChange={(e) => setUnits(e.target.value)} /></Field></div>
          {latest && <Button variant="secondary" onClick={() => setUnits(String(latest.units))}>Use {monthLabel(latest.month)} ({num(latest.units)} kWh)</Button>}
          <input type="range" min="0" max="800" value={u} onChange={(e) => setUnits(e.target.value)} className="min-w-[160px] flex-1 accent-teal-700" aria-label="Units slider" />
        </div>
        {latest && Math.abs(latest.units - u) < 0.5 && <p className="mt-3 text-sm">Your actual {monthLabel(latest.month)} bill: <b>{inr(latest.total, 2)}</b>{current && <> · model for <b>{current.t.name}</b>: <b>{inr(current.r.total, 2)}</b> ({current.r.total - latest.total >= 0 ? '+' : '−'}{inr(Math.abs(current.r.total - latest.total), 2)})</>}</p>}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Estimated monthly bill by tariff" pad={false}>
          <Table head={['Tariff', 'Fixed', 'Energy', 'Fuel', 'Duty', 'Total', 'vs cheapest']}>
            {results.map(({ t, r }) => (
              <tr key={t.id} className={t.id === household.tariffId ? 'bg-brand-50/60' : ''}>
                <td className="td font-medium">{t.name} {t.sample && <SampleTag />}{t.id === household.tariffId && <Badge tone="teal" className="ml-1">My tariff</Badge>}</td>
                <td className="td">{inr(r.fixed)}</td><td className="td">{inr(r.energy)}</td><td className="td">{inr(r.fuel)}</td><td className="td">{inr(r.duty)}</td>
                <td className="td font-semibold">{inr(r.total)}</td>
                <td className="td">{r === cheapest.r ? <Badge tone="green">Cheapest</Badge> : <span className="text-red-600">+{inr(r.total - cheapest.r.total)}</span>}</td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card className="lg:col-span-2" title="Charge composition">
          <div className="h-64"><ResponsiveContainer><BarChart data={chart} margin={chartMargin}>
            <CartesianGrid {...gridProps} /><XAxis dataKey="name" {...xAxisProps} interval={0} /><YAxis {...yAxisProps} tickFormatter={(v) => `₹${v}`} />
            <Tooltip content={<ChartTooltip fmt={{ Fixed: inr, Energy: inr, Fuel: inr, Duty: inr, Other: inr }} />} cursor={cursorStyle} />
            <Legend verticalAlign="top" height={30} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
            {[['Fixed', C.fixed], ['Energy', C.units], ['Fuel', C.other], ['Duty', C.bill], ['Other', C.energy]].map(([k, c]) => <Bar key={k} dataKey={k} stackId="a" fill={c} maxBarSize={44} stroke="#fff" strokeWidth={1} />)}
          </BarChart></ResponsiveContainer></div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {tariffs.map((t) => (
          <Card key={t.id} title={<span className="flex items-center gap-2">{t.name} {t.sample && <SampleTag />}</span>}
            action={<div className="flex gap-1">
              <Button size="sm" variant="ghost" icon={Copy} title="Duplicate" aria-label="Duplicate" onClick={() => saveTariff({ ...t, id: uid('tar'), name: `${t.name} copy`, sample: false })} />
              <Button size="sm" variant="ghost" icon={Pencil} title="Edit" aria-label="Edit" onClick={() => open(t)} />
              <Button size="sm" variant="ghost" icon={Trash2} className="hover:!text-red-600" title="Delete" aria-label="Delete" disabled={tariffs.length <= 1} onClick={() => { if (window.confirm(`Delete ${t.name}?`)) { deleteTariff(t.id); if (household.tariffId === t.id) setHousehold({ tariffId: tariffs.find((x) => x.id !== t.id).id }) } }} />
            </div>}>
            <div className="text-xs text-muted">Fixed {inr(t.fixedCharge)} · fuel {inr(t.fuelPerUnit, 2)}/kWh · duty {t.dutyPercent}%</div>
            <ul className="mt-2 space-y-1 text-sm">
              {t.slabs.map((s, i) => { const from = i ? t.slabs[i - 1].upTo + 1 : 0; return <li key={i} className="flex justify-between"><span>{s.upTo == null ? `${from}+ units` : `${from}–${s.upTo} units`}</span><b>{inr(s.rate, 2)}/kWh</b></li> })}
            </ul>
            <Button size="sm" variant={t.id === household.tariffId ? 'primary' : 'secondary'} icon={Check} className="mt-3" onClick={() => setHousehold({ tariffId: t.id, provider: t.provider })}>{t.id === household.tariffId ? 'Household tariff' : 'Use for my household'}</Button>
          </Card>
        ))}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit tariff' : 'New tariff'} wide>
        {form && (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tariff name" error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} /></Field>
              <Field label="Provider"><Input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} /></Field>
              <Field label="Fixed charge (₹/month)" error={errors.fixedCharge}><Input type="number" min="0" value={form.fixedCharge} onChange={(e) => setForm({ ...form, fixedCharge: e.target.value })} error={errors.fixedCharge} /></Field>
              <Field label="Fuel adjustment (₹/kWh)" error={errors.fuelPerUnit}><Input type="number" step="0.01" min="0" value={form.fuelPerUnit} onChange={(e) => setForm({ ...form, fuelPerUnit: e.target.value })} error={errors.fuelPerUnit} /></Field>
              <Field label="Electricity duty (%)" hint="Applied on fixed + energy + fuel" error={errors.dutyPercent}><Input type="number" step="0.1" min="0" value={form.dutyPercent} onChange={(e) => setForm({ ...form, dutyPercent: e.target.value })} error={errors.dutyPercent} /></Field>
              <Field label="Other flat charges (₹)" error={errors.otherFlat}><Input type="number" min="0" value={form.otherFlat} onChange={(e) => setForm({ ...form, otherFlat: e.target.value })} error={errors.otherFlat} /></Field>
            </div>
            <div>
              <div className="label">Energy charge slabs</div>
              <div className="space-y-2">
                {form.slabs.map((s, i) => {
                  const last = i === form.slabs.length - 1
                  return (
                    <div key={i} className="flex items-start gap-2">
                      <div className="w-1/2"><Input type="number" disabled={last} placeholder={last ? 'Above previous slab' : 'Up to units'} value={last ? '' : s.upTo} onChange={(e) => setSlab(i, 'upTo', e.target.value)} error={errors[`upTo${i}`]} aria-label="Slab upper limit" />{errors[`upTo${i}`] && <p className="mt-0.5 text-[11px] text-red-600">{errors[`upTo${i}`]}</p>}</div>
                      <div className="w-1/2"><Input type="number" step="0.01" placeholder="₹ per kWh" value={s.rate} onChange={(e) => setSlab(i, 'rate', e.target.value)} error={errors[`rate${i}`]} aria-label="Slab rate" /></div>
                      <Button type="button" size="sm" variant="ghost" icon={X} disabled={form.slabs.length <= 1} aria-label="Remove slab" onClick={() => setForm((f) => ({ ...f, slabs: f.slabs.filter((_, j) => j !== i) }))} />
                    </div>
                  )
                })}
              </div>
              <Button type="button" size="sm" variant="secondary" icon={Plus} className="mt-2" onClick={() => setForm((f) => ({ ...f, slabs: [...f.slabs.slice(0, -1), { upTo: '', rate: '' }, f.slabs[f.slabs.length - 1]] }))}>Add slab</Button>
              <p className="mt-1 text-[11px] text-muted">The last slab applies to all remaining units.</p>
            </div>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button type="submit">Save tariff</Button></div>
          </form>
        )}
      </Modal>
    </>
  )
}
