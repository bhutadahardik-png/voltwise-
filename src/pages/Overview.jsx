import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Banknote, LineChart as LineIcon, Wallet, ShieldAlert, Zap, UploadCloud, ArrowRight, Lightbulb } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useAuth } from '../state/AuthContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, CountUp, EmptyState, PageHeader, ProgressBar, SampleTag, StatCard, sevTone } from '../components/ui'

const HeroScene = lazy(() => import('../components/Hero3D'))
import { C, ChartTooltip, SERIES, axisProps, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, xLabel, yAxisProps, yLabel } from '../components/charts/Fancy'
import { categoryBreakdown } from '../utils/analytics'
import Explainer from '../components/explain/Explainer'
import { inr, monthLabel, num, dateLabel } from '../utils/format'
import { useT } from '../i18n'
import PlainSummary from '../components/PlainSummary'
import HomeExtras from '../components/HomeExtras'
import { SpeakText } from '../i18n/Listen'
import { StackBar } from '../components/explain/Primitives'
import { billParts } from '../components/explain/data'

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }

export default function Overview() {
  const t = useT()
  const store = useStore()
  const { bills, appliances, household } = store
  const { user } = useAuth()
  const d = useDerived()
  const [explain, setExplain] = useState(null)

  if (!bills.length) {
    return (
      <>
        <PageHeader title={`${t(greeting())}, ${user.name.split(' ')[0]}`} subtitle="Your household electricity at a glance." />
        <EmptyState icon={UploadCloud} title="No electricity bills yet" text="Upload your first bill (PDF or photo) and VoltWise will read it, analyse it and fill this dashboard." action={<div className="flex flex-wrap justify-center gap-2"><Link to="/upload"><Button icon={UploadCloud}>Upload a bill</Button></Link></div>} />
      </>
    )
  }

  const { latest, prev, forecast, sorted } = d
  const trend = sorted.slice(-9).map((b) => ({ label: monthLabel(b.month, true), units: b.units, bill: b.total, energy: b.energyCharges }))
  const cats = categoryBreakdown(appliances)
  const pieData = cats.length > 6 ? [...cats.slice(0, 5), { name: 'Others', kwh: cats.slice(5).reduce((s, c) => s + c.kwh, 0) }] : cats
  const top = d.appliances.items[0]
  const budget = Number(household.monthlyBudget)

  return (
    <>
      <PageHeader title={`${t(greeting())}, ${user.name.split(' ')[0]}`} subtitle={`${household.name} · latest bill ${monthLabel(latest.month)}`}>
        <SpeakText text={`${t(greeting())}, ${user.name.split(' ')[0]}. ${t('Your bill in simple words')}.`} />
        <Button variant="secondary" icon={Lightbulb} onClick={() => setExplain('basics')}>New to electricity? Learn the basics</Button>
        <Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>
      </PageHeader>

      {(() => {
        const goal = Number(household.monthlyUnitGoal) || 0
        const over = goal > 0 && latest.units > goal
        const level = goal ? latest.units / goal : 0.6
        const gap = goal ? Math.abs(((latest.units - goal) / goal) * 100).toFixed(0) : 0
        const status = !goal ? 'Set a monthly unit goal in Analytics to see how you are doing.' : over ? `That is ${gap}% above your ${num(goal)}-unit goal. Trimming AC hours is the quickest win.` : `That is ${gap}% under your ${num(goal)}-unit goal. Keep it up!`
        return (
          <div className="hero-card relative mb-4 overflow-hidden rounded-2xl text-white shadow-lg">
            <div className="grid items-center md:grid-cols-[1.15fr_1fr]">
              <div className="relative z-10 p-6">
                <div className="text-xs font-semibold uppercase tracking-wider text-brand-200">{monthLabel(latest.month)} at a glance</div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
                  <span className="text-4xl font-bold tracking-tight tabular-nums"><CountUp value={num(latest.units)} /> <span className="text-lg font-medium text-brand-100">{t('units')}</span></span>
                  <span className="text-2xl font-semibold tabular-nums text-amber-300"><CountUp value={inr(latest.total)} /></span>
                </div>
                <p className="mt-2 max-w-md text-sm text-brand-100">{status}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {prev && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{d.unitsChange > 0 ? '▲' : '▼'} {Math.abs(d.unitsChange).toFixed(1)}% vs {monthLabel(prev.month, true)}</span>}
                  {d.score && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">Score {d.score.score}/100</span>}
                </div>
              </div>
              <div className="relative h-[230px] md:h-[260px]"><Suspense fallback={null}><HeroScene level={level} over={over} /></Suspense>
                <span className="pointer-events-none absolute bottom-2 right-3 rounded-full bg-black/25 px-2.5 py-1 text-[10px] text-white/80 backdrop-blur">{t('Windows light up with your usage')}</span></div>
            </div>
          </div>
        )
      })()}

      <HomeExtras d={d} />

      <PlainSummary d={d} latest={latest} prev={prev} top={top} />

      {d.anomalies.length > 0 && (
        <Link to="/anomalies" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 transition hover:bg-amber-100">
          <ShieldAlert size={18} className="shrink-0 text-amber-600" />
          <span className="flex-1">{t('Heads-up: {n} unusual thing(s) found in your usage', { n: d.anomalies.length })}</span><ArrowRight size={15} />
        </Link>
      )}

      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={Banknote} label={t('Current bill ({month})', { month: monthLabel(latest.month) })} onClick={() => setExplain('bill')} value={inr(latest.total)} delta={prev ? d.billChange : null} sub={prev ? t('vs {amount}', { amount: inr(prev.total) }) : t('first bill')} />
        <StatCard icon={Zap} label="Units consumed" onClick={() => setExplain('units')} value={`${num(latest.units)} kWh`} delta={prev ? d.unitsChange : null} sub={prev ? t('prev {units} kWh', { units: num(prev.units) }) : ''} accent="blue" />
        <StatCard icon={Wallet} label="Cost per unit" onClick={() => setExplain('bill')} value={`${inr(latest.total / (latest.units || 1), 2)}`} sub={t('all charges included')} accent="amber" />
      </div>

      <Link to="/game" className="mt-4 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-500 p-4 text-white shadow transition hover:brightness-105">
        <span className="text-4xl">🎮</span>
        <span className="flex-1"><span className="block font-bold">{t('Play Power Brain')}</span><span className="text-sm text-brand-100">{t('Brain games that teach you to save power')}</span></span>
        <ArrowRight size={20} />
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-4">
        <Card chart view3d={barsSpec(trend, { key: 'units', color: C.units, fmt: (v) => num(v), unit: 'kWh' })} title="Monthly electricity consumption" subtitle="Units (kWh) per billing month">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={trend} margin={chartMargin}>
                <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} height={48} label={xLabel('Billing month')} /><YAxis {...yAxisProps} label={yLabel('kWh')} />
                <Tooltip content={<ChartTooltip fmt={{ units: (v) => `${num(v)} kWh` }} />} cursor={cursorStyle} />
                <Bar dataKey="units" name="Units" fill={C.units} shape={barShape} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Recent bills" className="lg:col-span-1" action={<Link to="/bills" className="text-xs font-medium text-brand-600">View all</Link>}>
          <ul className="divide-y divide-[#eef3f2]">
            {[...sorted].reverse().slice(0, 5).map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div className="flex items-center gap-1.5 font-medium">{monthLabel(b.month)} {b.sample && <SampleTag />}</div>
                  <div className="text-xs text-muted">{num(b.units)} kWh · due {dateLabel(b.dueDate)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{inr(b.total)}</div>
                  <Badge tone={b.status === 'paid' ? 'green' : 'amber'}>{b.status === 'paid' ? 'Paid' : 'Unpaid'}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Where your money goes" subtitle="Your latest bill, part by part">
          <StackBar parts={billParts(latest)} />
        </Card>
      </div>
      <Explainer kind={explain} onClose={() => setExplain(null)} />
    </>
  )
}
