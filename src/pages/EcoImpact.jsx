import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Award, Car, Check, Download, Flame, Leaf, Lightbulb, Share2, Sprout, TreePine, UploadCloud, Zap } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { useAuth } from '../state/AuthContext'
import { Button, Card, CountUp, EmptyState, Notice, PageHeader, ProgressBar } from '../components/ui'
import { ChartTooltip, gridProps } from '../components/charts/theme'
import { barShape, barsSpec, chartMargin, cursorStyle, xAxisProps, yAxisProps, yLabel } from '../components/charts/Fancy'
import { ecoStats, scenario } from '../utils/eco'
import { ecoCertificate } from '../services/ecoCertificate'
import { confetti } from '../utils/confetti'
import { inr, num } from '../utils/format'
import Topic, { TAP_CLASS, TapHint, tappable } from '../components/explain/Glossary'

const EcoWorld = lazy(() => import('../components/eco/EcoWorld'))

const TIPS = [
  ['❄️', 'Set the AC to 24–26 °C', 'Every degree higher cuts cooling energy by roughly 6%.'],
  ['💡', 'Switch to LED lighting', 'LEDs use about 80% less electricity than old bulbs.'],
  ['🔌', 'Unplug idle devices', 'Standby power quietly adds up all month.'],
  ['☀️', 'Use daylight and fans first', 'Open curtains and use fans before AC or lights.'],
  ['🌡️', 'Lower the geyser setting', 'Water heating is one of the biggest single loads.'],
  ['🧺', 'Run full washing loads', 'Fewer, fuller loads save water and power.'],
]

export default function EcoImpact() {
  const state = useStore()
  const d = useDerived()
  const { user } = useAuth()
  const [pct, setPct] = useState(10)
  const [shared, setShared] = useState('')
  const [topic, setTopic] = useState(null)
  const stats = ecoStats(state, d)

  if (!stats) return (
    <>
      <PageHeader title="Eco Impact" subtitle="See your electricity as trees, clean air and a greener home." />
      <EmptyState icon={Leaf} title="Add a bill to grow your forest" text="Your carbon footprint and eco level are calculated from your electricity bills." action={<Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>} />
    </>
  )

  const sc = scenario(stats, state, d, pct)
  const needed = Math.max(0, Math.round(sc.neededMonth))
  const ghost = Math.max(0, Math.round(stats.treesMonth) - needed)
  const level = stats.kg > 0 ? Math.min(1, (stats.kg * (1 - pct / 100)) / Math.max(stats.kg, 1)) : 0.2
  const goalKg = stats.baseline * stats.factor
  const latest = d.latest
  const ctx = { stats, state, latest, pct, avgUnits: d.avgUnits, rate: d.rate }
  const open = (key) => () => setTopic({ key, ctx })

  const download = () => { ecoCertificate({ household: state.household, latest, stats, owner: user?.name }).save(`voltwise-eco-certificate-${latest.month}.pdf`); confetti({ count: 100 }) }
  const share = async () => {
    const text = `My household used ${num(latest.units)} kWh this month (≈ ${num(stats.kg)} kg CO₂). I'm a "${stats.level.name}" ${stats.level.emoji} with a ${stats.streak}-month green streak on VoltWise!`
    try {
      if (navigator.share) await navigator.share({ title: 'My VoltWise Eco Impact', text })
      else { await navigator.clipboard.writeText(text); setShared('Copied to clipboard!') }
      if (!navigator.share) setTimeout(() => setShared(''), 2200)
    } catch { /* user cancelled */ }
  }

  return (
    <>
      <PageHeader title="Eco Impact" subtitle="Your electricity as a forest: see the trees needed to absorb your CO₂ and what a small change would do.">
        <Button variant="secondary" icon={shared ? Check : Share2} onClick={share}>{shared || 'Share'}</Button>
        <Button icon={Download} onClick={download}>Eco certificate (PDF)</Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card chart-card relative overflow-hidden lg:col-span-3" style={{ background: 'linear-gradient(180deg,#bfe8ff 0%,#e9fbf0 70%)' }}>
          <div className="h-[390px]"><Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-muted">Growing your forest…</div>}><EcoWorld needed={needed} ghost={ghost} level={level} kgText={`${num(stats.kg * (1 - pct / 100))} kg CO₂ / month`} /></Suspense></div>
          <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-white/70 px-3 py-2 text-xs shadow backdrop-blur">
            <div className="font-semibold text-brand-800">{pct === 0 ? 'Your forest today' : `Your forest if you cut ${pct}%`}</div>
            <div className="text-muted">{pct > 0 && ghost > 0 ? `${ghost} faded tree${ghost > 1 ? 's' : ''} = no longer needed` : 'Move the slider below'}</div>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/30 px-3 py-1 text-[11px] text-white backdrop-blur">Smoke shrinks, trees fade as you save · move your mouse to tilt</div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card title="This month" subtitle={`${num(latest.units)} kWh × ${stats.factor} kg CO₂ per kWh`}>
            <div {...tappable(open('co2'))} className={`-m-1 rounded-xl p-1 ${TAP_CLASS}`}><div className="text-4xl font-bold tabular-nums text-emerald-700"><CountUp value={`${num(stats.kg)} kg`} /> <span className="text-base font-medium text-muted">CO₂</span></div><TapHint /></div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div {...tappable(open('trees'))} className={`rounded-xl bg-emerald-50 p-3 ${TAP_CLASS}`}><TreePine size={18} className="text-emerald-600" /><div className="mt-1 text-xl font-bold tabular-nums">{num(stats.treesMonth, 1)}</div><div className="text-[11px] text-muted">trees needed for a year</div><TapHint /></div>
              <div {...tappable(open('streak'))} className={`rounded-xl bg-amber-50 p-3 ${TAP_CLASS}`}><Flame size={18} className="text-amber-600" /><div className="mt-1 text-xl font-bold tabular-nums">{stats.streak}</div><div className="text-[11px] text-muted">month green streak</div><TapHint /></div>
            </div>
          </Card>
          <div {...tappable(open('level'))} className="cursor-pointer rounded-2xl transition hover:-translate-y-0.5 hover:shadow-md"><Card title={<span className="flex items-center gap-2"><Award size={16} className="text-amber-500" />Your eco level</span>}>
            <div className="flex items-center gap-3"><span className="text-4xl">{stats.level.emoji}</span><div><div className="text-lg font-bold">{stats.level.name}</div><div className="text-xs text-muted">{num(stats.savedKg)} kg CO₂ saved vs your {state.household.monthlyUnitGoal ? 'unit goal' : 'average'}</div></div></div>
            <div className="mt-3"><ProgressBar value={stats.progress * 100} max={100} /></div>
            <p className="mt-1.5 text-xs text-muted">{stats.next ? `${num(stats.toNext)} kg more to reach ${stats.next.emoji} ${stats.next.name}` : 'Top level reached — thank you for protecting the planet!'}</p>
            <TapHint />
          </Card></div>
        </div>
      </div>

      <Card className="mt-4" chart title={<span className="flex items-center gap-2"><Sprout size={16} className="text-emerald-600" />What if I cut my usage?</span>} subtitle="Drag the slider — the 3D island above updates live">
        <div className="flex items-center gap-4">
          <span className="w-20 text-2xl font-bold tabular-nums text-brand-700">{pct}%</span>
          <input type="range" min="0" max="40" step="1" value={pct} onChange={(e) => setPct(+e.target.value)} className="w-full accent-teal-700" aria-label="Reduction percentage" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[[Zap, `${num(sc.unitsYear)} kWh`, 'electricity saved per year', 'unitsSaved'], [Leaf, `${num(sc.kgYear)} kg`, 'CO₂ avoided per year', 'kgSaved'], [TreePine, num(sc.trees, 1), 'trees’ worth of absorption', 'treesWorth'], [Award, inr(sc.moneyYear), 'saved on bills per year', 'moneySaved']].map(([I, v, l, k]) => (
            <div key={l} {...tappable(open(k))} className={`rounded-xl border border-line bg-white p-3 ${TAP_CLASS}`}><I size={18} className="text-brand-600" /><div key={v} className="pop-in mt-1 text-xl font-bold tabular-nums">{v}</div><div className="text-[11px] text-muted">{l}</div><TapHint /></div>
          ))}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {[[Car, `${num(stats.carKm)} km`, 'of driving a petrol car', `≈ ${num(stats.kg)} kg CO₂ at about 170 g per km`], [Lightbulb, `${num(stats.ledYears, 1)} years`, 'of one 9 W LED bulb, non-stop', `${num(latest.units)} kWh = ${num((latest.units / 0.009))} bulb-hours`, 'led'], [TreePine, `${num(stats.treesYear)} trees`, 'to offset your whole year', `${num(stats.yearKg)} kg CO₂ per year at your average usage`, 'treesYear']].map(([I, v, l, sub, k], i) => (
          <div key={l} {...tappable(open(k))} className={`card lift step-in p-4 ${TAP_CLASS}`} style={{ animationDelay: `${0.1 + i * 0.12}s` }}><I size={22} className="text-emerald-600" /><div className="mt-2 text-2xl font-bold tabular-nums">{v}</div><div className="text-sm font-medium">{l}</div><div className="mt-1 text-[11px] text-muted">{sub}</div><TapHint /></div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" chart view3d={barsSpec(stats.monthly, { key: 'kg', color: '#1baf7a', fmt: (v) => num(v), unit: 'kg CO₂', avg: goalKg || undefined })} title="CO₂ from electricity, by month" subtitle={goalKg ? 'Dashed line = the footprint of your unit goal' : 'Estimated kg of CO₂ per bill'}>
          <div className="h-64"><ResponsiveContainer>
            <BarChart data={stats.monthly} margin={chartMargin}>
              <CartesianGrid {...gridProps} /><XAxis dataKey="label" {...xAxisProps} /><YAxis {...yAxisProps} label={yLabel('kg')} />
              <Tooltip content={<ChartTooltip fmt={{ kg: (v) => `${num(v)} kg CO₂` }} />} cursor={cursorStyle} />
              {goalKg > 0 && <ReferenceLine y={goalKg} stroke="#eb6834" strokeDasharray="5 4" />}
              <Bar dataKey="kg" name="CO₂" fill="#1baf7a" shape={barShape} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
        <Card className="lg:col-span-2" title="Easy green habits" subtitle="Small changes, real savings">
          <ul className="space-y-2.5">{TIPS.map(([e, t, s], i) => (
            <li key={t} className="step-in flex gap-3 text-sm" style={{ animationDelay: `${0.1 + i * 0.1}s` }}><span className="text-xl">{e}</span><div><div className="font-semibold">{t}</div><div className="text-xs text-muted">{s}</div></div></li>))}</ul>
        </Card>
      </div>
      <Notice className="mt-4">Estimates use {stats.factor} kg CO₂ per kWh (an approximate grid average — change it in <Link to="/settings" className="font-medium underline">Settings</Link>) and about 21 kg CO₂ absorbed per tree per year. They are indicative, not an official carbon audit.</Notice>
      <Topic topic={topic} onClose={() => setTopic(null)} />
    </>
  )
}
