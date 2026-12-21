import { Link } from 'react-router-dom'
import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Banknote, LineChart as LineIcon, TrendingDown, TrendingUp, Minus, UploadCloud, Zap } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, EmptyState, Notice, PageHeader, StatCard, Table } from '../components/ui'
import { C, ChartTooltip, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, yAxisProps, yLabel } from '../components/charts/Fancy'
import { inr, monthLong, num } from '../utils/format'

export default function Prediction() {
  const { bills } = useStore()
  const { forecast: f, latest } = useDerived()

  if (!f) return (
    <>
      <PageHeader title="Bill Prediction" subtitle="Estimate next month’s units and bill from your history." />
      <EmptyState icon={LineIcon} title="No history to forecast from" text="Upload at least one bill. Three or more months give meaningful trends." action={<Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>} />
    </>
  )

  const prelim = f.n < 3
  const TIcon = f.trend === 'rising' ? TrendingUp : f.trend === 'falling' ? TrendingDown : Minus
  const chart = f.series.map((s, i, a) => ({
    ...s,
    v3d: s.actual ?? s.predicted,
    // connect the actual line to the prediction point
    pred: s.predicted != null ? s.predicted : i === a.length - 2 ? s.actual : null,
  }))
  const confTone = f.confidence === 'High' ? 'green' : f.confidence === 'Medium' ? 'amber' : 'red'
  const rows = [
    ['Fixed charges', f.bill.fixed, f.billLow.fixed, f.billHigh.fixed],
    ['Energy charges', f.bill.energy, f.billLow.energy, f.billHigh.energy],
    ['Fuel adjustment', f.bill.fuel, f.billLow.fuel, f.billHigh.fuel],
    ['Electricity duty', f.bill.duty, f.billLow.duty, f.billHigh.duty],
    ['Other charges', f.bill.other, f.billLow.other, f.billHigh.other],
    ['Total payable', f.bill.total, f.billLow.total, f.billHigh.total],
  ]

  return (
    <>
      <PageHeader title="Bill Prediction" subtitle={`Forecast for ${monthLong(f.month)}, calculated in your browser from your latest ${f.n} bill${f.n > 1 ? 's' : ''} (${bills.length} saved).`}>
        <Badge tone={confTone}>Reliability: {f.confidence}</Badge>
      </PageHeader>

      {prelim && <Notice tone="warn" className="mb-4"><b>Preliminary estimate.</b> {f.note}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Zap} label="Predicted units" value={`${num(f.units)} kWh`} sub={`likely ${num(f.low)}–${num(f.high)} kWh`} accent="blue" />
        <StatCard icon={Banknote} label="Predicted payable amount" value={inr(f.bill.total)} sub={`likely ${inr(f.billLow.total)}–${inr(f.billHigh.total)}`} accent="amber" />
        <StatCard icon={TIcon} label="Consumption trend" value={<span className="capitalize">{f.trend}</span>} sub={`${f.slope >= 0 ? '+' : ''}${f.slope} kWh per month`} />
        <StatCard label="Average monthly spending" value={inr(f.monthlySpendAvg)} sub={latest ? `latest ${inr(latest.total)}` : ''} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card chart view3d={barsSpec(chart, { key: 'v3d', color: (r) => (r.predicted != null ? C.pred : C.units), fmt: (v) => num(v), unit: 'kWh' })} className="lg:col-span-3" title="Historical vs predicted units" subtitle="Purple marks the forecast; the band is an approximate 80% range">
          <div className="h-72"><ResponsiveContainer><ComposedChart data={chart} margin={chartMargin}>
            <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} /><YAxis {...yAxisProps} domain={[0, 'auto']} />
            <Tooltip content={<ChartTooltip fmt={{ actual: (v) => `${num(v)} kWh`, predicted: (v) => `${num(v)} kWh (forecast)` }} />} />
            <Area dataKey="range" name="Range" stroke="none" fill={C.pred} fillOpacity={0.14} isAnimationActive={false} />
            <Bar dataKey="actual" name="Actual" fill={C.units} shape={barShape} maxBarSize={32} />
            <Line dataKey="pred" name="Forecast" stroke={C.pred} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 5, fill: C.pred, stroke: '#fff', strokeWidth: 2 }} connectNulls isAnimationActive={false} />
            <Bar dataKey="predicted" name="Predicted" fill={C.pred} shape={barShape} maxBarSize={32} />
          </ComposedChart></ResponsiveContainer></div>
        </Card>
        <Card className="lg:col-span-2" title={`Expected bill – ${monthLong(f.month)}`} pad={false}>
          <Table head={['Charge', 'Expected', { label: 'Range', right: true }]}>
            {rows.map(([n, v, lo, hi], i) => (
              <tr key={n} className={i === rows.length - 1 ? 'bg-[#f7fafa] font-semibold' : ''}><td className="td">{n}</td><td className="td">{inr(v)}</td><td className="td text-right text-xs text-muted">{inr(lo)}–{inr(hi)}</td></tr>
            ))}
          </Table>
          {f.tariffBill && <p className="border-t border-line px-4 py-3 text-xs text-muted">Cross-check: your household tariff <b>{f.tariffName}</b> (sample/configured rates) would give about <b>{inr(f.tariffBill.total)}</b> for {num(f.units)} kWh.</p>}
        </Card>
      </div>

      <Card className="mt-4" title="How this prediction works">
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li><b>Trend line:</b> a least-squares line through your last {Math.min(f.n, 6)} bills projects <b>{num(f.regression)} kWh</b>{f.n < 3 && ' (needs ≥ 3 bills, so the average is used instead)'}.</li>
          <li><b>Recent weighting:</b> a weighted average of the last three bills (newest counts most) gives <b>{num(f.wma)} kWh</b>.</li>
          <li><b>Blend:</b> the forecast is the average of the two = <b>{num(f.units)} kWh</b>. The range comes from how far past bills deviated from the trend line.</li>
          <li><b>Amount:</b> fixed charges, energy cost per unit, fuel-per-unit and duty ratio are averaged from your last three bills and applied to the predicted units.</li>
        </ol>
        <Notice className="mt-3">{f.note} This is an estimate, not your actual bill. Tariff revisions, weather, new appliances and billing-period length can all change the real result. Seasonal effects are not modelled separately.</Notice>
      </Card>
    </>
  )
}
