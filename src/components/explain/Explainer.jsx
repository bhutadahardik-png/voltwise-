import { Suspense, lazy, useState, Component } from 'react'
import { useStore } from '../../state/StoreContext'
import { useDerived } from '../../state/useDerived'
import { Callout, Equation, Odometer, Panel, StackBar, Step, WattDemo } from './Primitives'
import { COLORS, billParts } from './data'

const Scene3D = lazy(() => import('./Scenes'))

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <div className="flex h-full items-center justify-center p-6 text-center text-sm text-white/80">{this.props.msg}</div> : this.props.children
  }
}
import { useRich, useT } from '../../i18n'
import { calcTariff } from '../../utils/tariff'
import { billDays } from '../../utils/analytics'
import { inr, monthLabel, monthLong, num } from '../../utils/format'

function Basics({ d, state, onDemo }) {
  const t = useT(), R = useRich()
  return (
    <>
      <Step n={1} i={0} title="A watt (W) tells you how fast a device uses electricity">
        <p>{R('Think of a water tap. A bigger tap lets water out **faster**. In the same way a bigger-watt device pulls electricity faster.')}</p>
      </Step>
      <Step n={2} i={1} title="A unit (kWh) is how much electricity you used in total">
        <p>{R('**1 unit = 1 kilowatt-hour = 1,000 watts running for 1 hour.** Your electricity company counts units and charges you for them.')}</p>
        <Equation items={[{ v: '100 W', l: 'a TV' }, { op: '×' }, { v: '10 hours', l: 'switched on' }, { op: '=' }, { v: '1 unit', l: 'used', final: true }]} />
        <Callout icon="💡">{R('Watts = **speed** of use (like km/h). Units = **total** used (like km travelled). You pay for the total.')}</Callout>
      </Step>
      <Step n={3} i={2} title="Try it yourself">
        <WattDemo appliances={state.appliances} rate={d.rate} onChange={onDemo} />
      </Step>
    </>
  )
}

function Units({ d, state, onDemo }) {
  const t = useT(), R = useRich()
  const { latest, prev } = d
  const days = billDays(latest)
  const more = prev ? latest.units - prev.units : 0
  const hasReadings = latest.currReading > 0 && latest.currReading >= latest.prevReading
  return (
    <>
      <Step n={1} i={0} title="What is a “unit”?">
        <p>{R('One unit means **1 kWh** (kilowatt-hour) — a 1,000-watt device (like a small heater) running for one hour. Your bill counts how many units your home used.')}</p>
        <Equation items={[{ v: 'Watts', l: 'power of device' }, { op: '×' }, { v: 'Hours', l: 'time it ran' }, { op: '÷' }, { v: '1000', l: 'to get kilo' }, { op: '=' }, { v: 'Units', l: 'kWh', final: true }]} />
      </Step>
      {hasReadings && (
        <Step n={2} i={1} title="How your meter counted your units">
          <p>{R('The meter on your wall keeps a running total, like a car’s odometer. Your units are just **today’s reading minus the last reading**.')}</p>
          <Odometer value={latest.currReading} label={t('Meter reading at end of {month}', { month: monthLabel(latest.month) })} />
          <Equation items={[{ v: num(latest.currReading), l: 'current reading' }, { op: '−' }, { v: num(latest.prevReading), l: 'previous reading' }, { op: '=' }, { v: num(latest.currReading - latest.prevReading), l: 'units used', final: true }]} />
        </Step>
      )}
      <Step n={hasReadings ? 3 : 2} i={2} title="Compared with last month">
        {prev ? <Callout tone={more > 0 ? 'amber' : 'teal'} icon={more > 0 ? '📈' : '📉'}>{R(more > 0 ? 'You used **{n} more units** than {month} ({a} → {b}). That is about **{h} extra hours** of AC, or roughly **{m}** more on your bill.' : 'You used **{n} fewer units** than {month} ({a} → {b}). That is about **{h} fewer hours** of AC, or roughly **{m}** less on your bill.', { n: num(Math.abs(more)), month: monthLabel(prev.month), a: num(prev.units), b: num(latest.units), h: num(Math.abs(more) / 1.5, 0), m: inr(Math.abs(more) * d.rate) })}</Callout> : <p>{t('Add another month’s bill to compare.')}</p>}
        <p className="text-xs text-muted">{R('This bill covered {days} days, so you used about **{n} units per day**.', { days, n: num(latest.units / days, 1) })}</p>
      </Step>
      <Step n={hasReadings ? 4 : 3} i={3} title="Try the watt calculator"><WattDemo appliances={state.appliances} rate={d.rate} onChange={onDemo} /></Step>
    </>
  )
}

function Bill({ d }) {
  const t = useT(), R = useRich()
  const b = d.latest
  const parts = billParts(b)
  const model = d.tariff ? calcTariff(d.tariff, b.units) : null
  const showSlabs = model && b.energyCharges && Math.abs(model.energy - b.energyCharges) / b.energyCharges < 0.02
  const perUnit = b.units ? b.total / b.units : 0
  const rupee = (v) => ((v / b.total) * 100).toFixed(0)
  return (
    <>
      <Step n={1} i={0} title="Your bill is a sum of a few parts">
        <Equation items={parts.flatMap((p, i) => [...(i ? [{ op: '+' }] : []), { v: inr(p.value), l: p.label.split(' ')[0] }]).concat([{ op: '=' }, { v: inr(b.total), l: 'you pay', final: true }])} />
      </Step>
      <Step n={2} i={1} title="Where your money goes"><StackBar parts={parts} /></Step>
      {showSlabs && (
        <Step n={3} i={2} title="How the energy charge is worked out">
          <p>{R('The price per unit goes **up as you use more** (slabs). Each block of units is charged at its own rate:')}</p>
          <ul className="space-y-1.5">
            {model.slabs.map((s, i) => (
              <li key={i} className="step-in flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2 text-xs" style={{ animationDelay: `${0.6 + i * 0.25}s` }}>
                <span>{num(s.units)} {t('units')} <span className="text-muted">({s.to == null ? `${s.from}+` : `${s.from}–${s.to}`}) × {inr(s.rate, 2)}</span></span><b className="tabular-nums">{inr(s.amount, 2)}</b>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted">{t('Uses your household tariff “{name}”. Edit rates in Tariff Comparison.', { name: d.tariff.name })}</p>
        </Step>
      )}
      <Step n={showSlabs ? 4 : 3} i={3} title="What each unit really costs you">
        <Callout icon="🧮">{R('{total} ÷ {units} units = **{pu} per unit** all-in. So running a 1,000 W device for an hour costs about **{pu}**.', { total: inr(b.total), units: num(b.units), pu: inr(perUnit, 2) })}</Callout>
        <div className="flex h-8 overflow-hidden rounded-lg text-[11px] font-semibold text-white">
          {parts.slice(0, 4).map((p) => <div key={p.label} className="flex items-center justify-center" style={{ width: `${(p.value / b.total) * 100}%`, background: p.color }}>{rupee(p.value)}%</div>)}
        </div>
        <p className="text-xs text-muted">{t('Out of every ₹100 you pay, the colours above show how much goes to each part.')}</p>
      </Step>
    </>
  )
}

function Next({ d }) {
  const t = useT()
  const f = d.forecast
  if (!f) return <p>{t('Add a bill first.')}</p>
  return (
    <>
      <Step n={1} i={0} title="We look at your past bills"><p>{t(f.n > 1 ? 'VoltWise uses your last {n} bills to see which way your usage is moving.' : 'VoltWise uses your last {n} bill to see which way your usage is moving.', { n: f.n })}</p>
        <div className="flex h-16 items-end gap-1.5">{f.series.map((s, i) => (
          <div key={i} className="grow-up flex-1 rounded-t" style={{ height: `${((s.actual ?? s.predicted) / Math.max(...f.series.map((x) => x.actual ?? x.predicted))) * 100}%`, background: s.predicted ? '#6250d6' : '#2a78d6', animationDelay: `${0.3 + i * 0.1}s` }} title={`${s.label}: ${num(s.actual ?? s.predicted)} kWh`} />
        ))}</div><p className="text-[11px] text-muted">{t('Blue = past months · Purple = prediction')}</p></Step>
      <Step n={2} i={1} title="Two simple estimates are averaged">
        <Equation items={[{ v: `${num(f.regression)}`, l: 'trend line' }, { op: '+' }, { v: `${num(f.wma)}`, l: 'recent weighted avg' }, { op: '÷' }, { v: '2' }, { op: '=' }, { v: `${num(f.units)} ${t('units')}`, l: 'predicted', final: true }]} />
      </Step>
      <Step n={3} i={2} title="Units are turned into rupees"><p>{t('Using the fixed charge and the per-unit cost from your last 3 bills, we price those units:')}</p>
        <Equation items={[{ v: inr(f.bill.fixed), l: 'fixed' }, { op: '+' }, { v: inr(f.bill.energy), l: 'energy' }, { op: '+' }, { v: inr(f.bill.fuel + f.bill.duty + f.bill.other), l: 'fuel, duty, other' }, { op: '=' }, { v: inr(f.bill.total), l: 'estimated bill', final: true }]} />
        <Callout tone="amber" icon="⚠️">{t('This is an estimate, not your real bill. Likely range: {a}–{b}.', { a: inr(f.billLow.total), b: inr(f.billHigh.total) })}</Callout></Step>
    </>
  )
}

function Daily({ d }) {
  const t = useT(), R = useRich()
  const b = d.latest, days = billDays(b), perDay = b.units / days
  return (
    <>
      <Step n={1} i={0} title="Units used each day, on average"><Equation items={[{ v: num(b.units), l: 'units this bill' }, { op: '÷' }, { v: `${days}`, l: 'days' }, { op: '=' }, { v: `${num(perDay, 1)} ${t('units/day')}`, l: 'daily average', final: true }]} /></Step>
      <Step n={2} i={1} title="What that means"><Callout icon="🔥">{R('It is like leaving a **1,000 W heater** on for **{h} hours** every single day.', { h: num(perDay, 1) })}</Callout>
        <p>{R('On an average day you spend about **{m}** on electricity.', { m: inr(b.total / days, 0) })}</p></Step>
      <Step n={3} i={2} title="Spot the days that cost extra"><p>{R('Log your daily meter reading in **Consumption Analytics → Daily & calendar**. VoltWise will highlight days far above this average.')}</p></Step>
    </>
  )
}

function Average({ d, metric }) {
  const t = useT()
  const rows = d.sorted, isBill = metric === 'bill'
  const vals = rows.map((b) => (isBill ? b.total : b.units)), total = vals.reduce((s, v) => s + v, 0), max = Math.max(...vals)
  const f = (v) => (isBill ? inr(v) : `${num(v)} kWh`)
  return (
    <>
      <Step n={1} i={0} title="Add up every month, then divide"><Equation items={[{ v: f(total), l: t('{n} months added', { n: rows.length }) }, { op: '÷' }, { v: `${rows.length}`, l: 'months' }, { op: '=' }, { v: f(total / rows.length), l: 'average per month', final: true }]} /></Step>
      <Step n={2} i={1} title="Your months compared with the average">
        <ul className="space-y-1.5">
          {rows.slice(-9).map((b, i) => { const v = isBill ? b.total : b.units; return (
            <li key={b.id} className="flex items-center gap-2 text-xs"><span className="w-14 text-muted">{monthLabel(b.month, true)}</span>
              <div className="relative h-4 flex-1 rounded bg-[#e9f0ef]"><div className="grow-right h-full rounded" style={{ width: `${(v / max) * 100}%`, background: v > total / rows.length ? '#eb6834' : '#2a78d6', animationDelay: `${0.2 + i * 0.08}s` }} />
                <span className="absolute top-[-2px] h-5 border-l-2 border-dashed border-ink/60" style={{ left: `${(total / rows.length / max) * 100}%` }} /></div>
              <span className="w-20 text-right tabular-nums">{f(v)}</span></li>) })}
        </ul><p className="text-[11px] text-muted">{t('Dashed line = average · orange = above average')}</p></Step>
    </>
  )
}

function Appliance({ d, state, onDemo }) {
  const t = useT(), R = useRich()
  const items = d.appliances.items.slice(0, 5)
  if (!items.length) return <p>{t('Add appliances in the Appliance Analyzer first.')}</p>
  const a = items[0]
  return (
    <>
      <Step n={1} i={0} title="How we estimate each appliance"><p>{t('We use the details you entered — how strong it is (watts), how long it runs and how many days:')}</p>
        <Equation items={[{ v: `${num(a.watts)} W`, l: 'rating' }, { op: '×' }, { v: `${a.quantity}`, l: 'quantity' }, { op: '×' }, { v: `${a.hours} h`, l: 'per day' }, { op: '×' }, { v: `${a.days}`, l: 'days' }, { op: '÷' }, { v: '1000' }, { op: '=' }, { v: `${num(a.kwh, 1)} ${t('units')}`, l: a.name, final: true }]} /></Step>
      <Step n={2} i={1} title="Top appliances in your home">
        <ul className="space-y-2">{items.map((x, i) => (
          <li key={x.id} className="text-xs"><div className="flex justify-between"><span className="font-semibold">{x.rank}. {x.name}</span><span className="tabular-nums">{num(x.kwh, 1)} {t('units')} · {inr(x.cost)}</span></div>
            <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-[#e9f0ef]"><div className="grow-right h-full rounded-full bg-brand-500" style={{ width: `${x.share}%`, animationDelay: `${0.3 + i * 0.12}s` }} /></div></li>))}</ul></Step>
      <Callout tone="amber" icon="ℹ️">{R('These are **estimates** from the numbers you typed in — not measured. Only a smart meter can measure each device exactly.')}</Callout>
      <Step n={3} i={2} title="Play with it"><WattDemo appliances={state.appliances} rate={d.rate} onChange={onDemo} /></Step>
    </>
  )
}

function Score({ d }) {
  const t = useT()
  const s = d.score
  if (!s) return <p>{t('Add a bill first.')}</p>
  const tips = { 'Month-over-month trend': 'Did you use less than last month?', 'Unit goal': 'Are you inside your monthly unit goal?', Budget: 'Is your bill inside your budget?', 'Usage stability': 'Is your usage steady, without sudden spikes?' }
  return (
    <>
      <Step n={1} i={0} title="Four things, 25 points each"><Equation items={s.parts.flatMap((p, i) => [...(i ? [{ op: '+' }] : []), { v: `${p.value}`, l: p.name.split(' ')[0] }]).concat([{ op: '=' }, { v: `${s.score}/100`, l: t(s.grade), final: true }])} /></Step>
      <Step n={2} i={1} title="What each part checks"><ul className="space-y-2.5">{s.parts.map((p, i) => (
        <li key={p.name} className="text-xs"><div className="flex justify-between"><b>{t(p.name)}</b><span>{p.value}/25</span></div><div className="text-muted">{t(tips[p.name])}</div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#e9f0ef]"><div className="grow-right h-full rounded-full bg-brand-500" style={{ width: `${(p.value / 25) * 100}%`, animationDelay: `${0.3 + i * 0.12}s` }} /></div></li>))}</ul></Step>
    </>
  )
}

export default function Explainer({ kind, onClose }) {
  const t = useT()
  const state = useStore()
  const d = useDerived()
  const [demo, setDemo] = useState({ watts: 9, hours: 3, kwh: 0.027 })
  if (!kind || !d.latest) return null
  const map = {
    basics: ['Electricity basics', 'Watts, units and your bill — no jargon', <Basics key="b" d={d} state={state} onDemo={setDemo} />, 'Change the device below — the bulb and tank react live'],
    units: ['Units consumed', t('{n} kWh in {month}', { n: num(d.latest.units), month: monthLong(d.latest.month) }), <Units key="u" d={d} state={state} onDemo={setDemo} />, 'Your meter, rolling to its latest reading'],
    bill: ['Your current bill', t('{amount} for {month}', { amount: inr(d.latest.total, 2), month: monthLong(d.latest.month) }), <Bill key="bi" d={d} />, 'Each slice is a part of your bill — bigger slice, bigger share'],
    next: ['Estimated next bill', 'How VoltWise predicts it', <Next key="n" d={d} />, 'Blue = your past months · purple = predicted next month'],
    daily: ['Average daily usage', 'Units you use in a typical day', <Daily key="d" d={d} />, 'Average units per day in each recent bill (latest in orange)'],
    avgBill: ['Average monthly expense', 'Your typical electricity spend', <Average key="ab" d={d} metric="bill" />, 'The white plane is your average — orange towers are above it'],
    avgUnits: ['Average monthly units', 'Your typical consumption', <Average key="au" d={d} metric="units" />, 'The white plane is your average — orange towers are above it'],
    appliance: ['Highest-consuming appliance', 'How each appliance is estimated', <Appliance key="a" d={d} state={state} onDemo={setDemo} />, 'Estimated monthly units for your biggest appliances'],
    score: ['Efficiency score', 'How your household is doing', <Score key="s" d={d} />, 'The ring lights up to your score out of 100'],
  }
  const [title, subtitle, body, caption] = map[kind] || map.basics
  const tt = (x) => t(x)
  const scene = (
    <SceneBoundary msg={t('3D view is not supported on this device. The explanation on the right still works.')}>
      <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-white/70">{t('Loading 3D…')}</div>}>
        <Scene3D kind={kind} d={d} demo={demo} />
      </Suspense>
    </SceneBoundary>
  )
  return <Panel onClose={onClose} title={tt(title)} subtitle={tt(subtitle)} scene={scene} caption={tt(caption)}>{body}</Panel>
}
