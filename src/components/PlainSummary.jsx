import { Lightbulb, MessageSquareText } from 'lucide-react'
import { useT } from '../i18n'
import { SpeakText } from '../i18n/Listen'
import { inr, monthLabel, num } from '../utils/format'

const TIPS = [
  'Set your AC to 24–26 °C. A very low setting makes the AC run longer and use more electricity.',
  'Switch off TV, set-top box and chargers at the plug at night. Standby power quietly adds up.',
  'Replace old bulbs with 9 W LED bulbs. They give the same light for a fraction of the power.',
  'Clean the fridge door seal and keep the fridge a little away from the wall so it works less.',
  'Run the washing machine only with a full load, and use cold water when you can.',
  'Use a timer or float switch for the water pump so it never runs longer than needed.',
  'Open windows and use fans in the evening before switching the AC on.',
]

/** Plain-language summary + tip of the day. Every sentence can be read aloud in the chosen language. */
export default function PlainSummary({ d, latest, prev, top }) {
  const t = useT()
  const lines = [
    t('Your latest bill for {month} is {amount} for {units} units.', { month: monthLabel(latest.month), amount: inr(latest.total), units: num(latest.units) }),
  ]
  if (prev && Math.abs(d.billChange) >= 0.5) {
    lines.push(t(d.billChange > 0 ? 'That is {pct} percent more than last month.' : 'That is {pct} percent less than last month.', { pct: Math.abs(d.billChange).toFixed(0) }))
  }
  const tip = TIPS[Math.floor(Date.now() / 86400000) % TIPS.length]
  const saving = ''

  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-2">
      <section className="card p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold"><MessageSquareText size={17} className="text-brand-600" />{t('Your bill in simple words')}</h2>
          <SpeakText text={lines.join(' ')} />
        </div>
        <ul className="mt-3 space-y-1.5 text-sm leading-relaxed">{lines.map((l) => <li key={l} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />{l}</li>)}</ul>
      </section>
      <section className="card border-amber-200 bg-amber-50/60 p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-amber-900"><Lightbulb size={17} className="text-amber-600" />{t('Tip of the day')}</h2>
          <SpeakText text={`${t(tip)} ${saving}`} />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-amber-950">{t(tip)}</p>
        {saving && <p className="mt-2 text-sm font-semibold text-emerald-700">{saving}</p>}
      </section>
    </div>
  )
}
