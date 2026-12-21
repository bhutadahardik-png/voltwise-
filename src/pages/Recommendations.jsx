import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Lightbulb, Plug } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Button, Card, EmptyState, PageHeader, StatCard } from '../components/ui'
import Topic from '../components/explain/Glossary'
import { inr, num, sum } from '../utils/format'

const SHOW = 5 // keep the page short: only the tips that save the most

export default function Recommendations() {
  const { appliances, bills } = useStore()
  const { recommendations: recs, latest, rate } = useDerived()
  const [topic, setTopic] = useState(null)

  if (!appliances.length && !bills.length) return (
    <>
      <PageHeader title="Saving Tips" subtitle="Simple ways to cut your electricity bill." />
      <EmptyState icon={Lightbulb} title="Nothing to analyse yet" text="Add your appliances and bills — tips are worked out from your own data." action={<Link to="/appliances"><Button icon={Plug}>Add appliances</Button></Link>} />
    </>
  )

  const tips = recs.filter((r) => r.money > 0 && r.id !== 'tariff') // only things to do at home (plan comparison lives on the Tariff page).sort((a, b) => b.money - a.money).slice(0, SHOW)
  const totalUnits = sum(tips, (r) => r.units)
  const totalMoney = sum(tips, (r) => r.money)
  const ctx = { count: tips.length, high: 0, totalUnits, totalMoney, plannedMoney: 0, plannedCount: 0, rate, billTotal: latest?.total }
  const open = (key) => () => setTopic({ key, ctx })

  return (
    <>
      <PageHeader title="Saving Tips" subtitle="Simple things you can do at home to pay less every month." />

      {tips.length === 0 ? (
        <EmptyState icon={Lightbulb} title="No tips yet" text="Add the appliances you use and how long they run — we’ll show how to save." action={<Link to="/appliances"><Button icon={Plug}>Add appliances</Button></Link>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard onClick={open('recUnits')} label="Electricity you can save" value={`${num(totalUnits, 0)} units`} sub="every month (1 unit = 1 kWh)" accent="blue" />
            <StatCard onClick={open('recMoney')} icon={Lightbulb} label="Money you can save" value={inr(totalMoney)} sub={latest ? `${((totalMoney / latest.total) * 100).toFixed(0)}% of your latest bill` : 'every month'} accent="amber" />
          </div>

          <div className="mt-5 flex items-end justify-between">
            <div><h2 className="text-lg font-bold">What you can do</h2><p className="text-sm text-muted">Start with number 1 — it saves you the most.</p></div>
          </div>
          <div className="mt-3 space-y-4">
            {tips.map((r, i) => (
              <div key={r.id} className="card step-in p-5" style={{ animationDelay: `${0.1 + i * 0.12}s` }}>
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-3xl">{r.emoji || '💡'}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-brand-600">Tip {i + 1}</div>
                    <h3 className="text-base font-bold leading-snug">{r.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{r.why}</p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-emerald-50 px-3 py-2 text-center">
                    <div className="text-lg font-bold leading-none text-emerald-700">{inr(r.money)}</div>
                    <div className="mt-1 text-[11px] text-emerald-800/80">saved every month</div>
                  </div>
                </div>
                {r.how && (
                  <div className="mt-4 rounded-xl bg-[#f3f7f7] p-3.5">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted">How to do it</div>
                    <ul className="mt-2 space-y-1.5">
                      {r.how.map((h) => <li key={h} className="flex gap-2 text-sm"><span className="mt-0.5 text-emerald-600">✔</span><span>{h}</span></li>)}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <Topic topic={topic} onClose={() => setTopic(null)} />
    </>
  )
}
