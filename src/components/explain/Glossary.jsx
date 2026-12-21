import { useState } from 'react'
import { Info } from 'lucide-react'
import { Callout, Equation, Panel, Step } from './Primitives'
import { useRich, useT } from '../../i18n'
import { inr, num } from '../../utils/format'
import { KG_PER_CAR_KM, KG_PER_TREE_YEAR, LED_WATT, LEVELS } from '../../utils/eco'

/** Small "Tap to understand" line to put at the bottom of any clickable card. */
export const TapHint = () => {
  const t = useT()
  return <div className="explain-hint mt-2 flex items-center gap-1 text-[11px] font-semibold text-brand-600"><Info size={12} />{t('Tap to understand')}</div>
}

/** Props that make any div behave like a button that opens an explanation. */
export const tappable = (onClick) => ({
  onClick, role: 'button', tabIndex: 0,
  onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } },
})
export const TAP_CLASS = 'cursor-pointer select-none transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md'

/** Animated left-hand scene: a big floating emoji with others orbiting around it. */
function Scene({ emoji, orbit = [], headline, sub }) {
  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden">
      <div className="absolute h-56 w-56 rounded-full bg-white/10 blur-2xl" style={{ animation: 'glow 3.2s ease-in-out infinite' }} />
      {orbit.map((o, i) => (
        <div key={i} className="absolute left-1/2 top-1/2 h-0 w-0">
          <span className="orbit-emoji absolute text-3xl" style={{ animationDelay: `${-(i * 12) / orbit.length}s`, '--r': `${100 + (i % 2) * 28}px` }}>{o}</span>
        </div>
      ))}
      <div className="pop-in text-[92px] leading-none drop-shadow-[0_12px_24px_rgba(0,0,0,.35)]" style={{ animation: 'popIn .6s cubic-bezier(.2,1.5,.4,1) forwards, float 5s ease-in-out .6s infinite' }}>{emoji}</div>
      <div className="absolute left-3 top-3 rounded-xl bg-white/15 px-3 py-2 text-white backdrop-blur">
        <div className="text-[11px] uppercase tracking-wider text-white/70">{sub}</div>
        <div className="text-xl font-bold tabular-nums">{headline}</div>
      </div>
    </div>
  )
}

/* ---------- content ----------
   Each builder returns { title, subtitle, emoji, orbit, headline, sub, caption, steps }.
   A step is { title, text?, eq?, callout?: [icon, text, tone?], slider? }.
   ctx comes from the page; R renders **bold**; t translates. */
const BUILD = {
  // ----- Eco Impact -----
  co2: (c, R) => ({
    title: 'CO₂ from your electricity', subtitle: 'What your power use puts into the air',
    emoji: '🏭', orbit: ['💨', '☁️', '⚡', '🌍'], headline: `${num(c.stats.kg)} kg`, sub: 'CO₂ this month',
    caption: 'Every unit you use means a power station burns a little fuel',
    steps: [
      { title: 'What is CO₂?', text: 'CO₂ (carbon dioxide) is a gas. Most of India’s electricity is made by **burning coal**, and burning it releases CO₂ into the air. Too much CO₂ **traps heat** and warms the planet.' },
      { title: 'Why does my bill make CO₂?', text: 'You never burn anything at home — but the power station does it for you. **More units used = more fuel burned = more CO₂.** Using less electricity is the easiest way to cut your footprint.' },
      { title: 'How we worked out your number', eq: [{ v: `${num(c.latest.units)} kWh`, l: 'units this month' }, { op: '×' }, { v: `${c.stats.factor} kg`, l: 'CO₂ per unit' }, { op: '=' }, { v: `${num(c.stats.kg)} kg`, l: 'CO₂ this month', final: true }], callout: ['ℹ️', `The ${c.stats.factor} figure is an **average for the power grid**. You can change it in Settings.`, 'blue'] },
    ],
  }),
  trees: (c, R) => ({
    title: 'Trees needed', subtitle: 'How many trees it takes to clean up your CO₂',
    emoji: '🌳', orbit: ['🌲', '🍃', '🌿', '🐦'], headline: num(c.stats.treesMonth, 1), sub: 'trees for a year',
    caption: 'Trees are nature’s air cleaners',
    steps: [
      { title: 'Trees breathe in CO₂', text: `A grown tree soaks up about **${KG_PER_TREE_YEAR} kg of CO₂ in one whole year**. Think of each tree as a small air-cleaning machine that works for 12 months.` },
      { title: 'So how many trees clean your month?', eq: [{ v: `${num(c.stats.kg)} kg`, l: 'your CO₂ this month' }, { op: '÷' }, { v: `${KG_PER_TREE_YEAR} kg`, l: 'one tree, one year' }, { op: '=' }, { v: num(c.stats.treesMonth, 1), l: 'trees needed', final: true }] },
      { title: 'What it means', callout: ['🌱', `Just **one month** of your electricity needs about **${num(c.stats.treesMonth, 1)} trees working for a full year** to clean it. Use less, and fewer trees are needed — that is what the faded trees in the 3D forest show.`] },
    ],
  }),
  streak: (c, R) => ({
    title: 'Green streak', subtitle: 'Months in a row you stayed on target',
    emoji: '🔥', orbit: ['🌱', '⭐', '🏅', '🌿'], headline: `${c.stats.streak} month${c.stats.streak === 1 ? '' : 's'}`, sub: 'current streak',
    caption: 'Keep the flame alive — one good month at a time',
    steps: [
      { title: 'What counts as a “green” month?', text: `A month where you used **${num(c.stats.baseline)} units or fewer**. That target is ${c.state.household.monthlyUnitGoal ? 'the **monthly unit goal** you set' : 'your **own average** (set a unit goal in Household to choose it yourself)'}.` },
      { title: 'How the streak is counted', text: 'We start from your **latest bill** and count backwards. The moment we find a month above the target, the streak stops.', eq: [{ v: `${num(c.latest.units)}`, l: 'latest month' }, { op: c.latest.units <= c.stats.baseline ? '≤' : '>' }, { v: `${num(c.stats.baseline)}`, l: 'target', final: true }] },
      { title: 'Why it matters', callout: ['🔥', c.stats.streak > 0 ? `You are on a **${c.stats.streak}-month streak**. Beat the target again next month to keep it going!` : 'Your streak is **0** right now. Come in under the target next month and it starts again.', c.stats.streak > 0 ? 'teal' : 'amber'] },
    ],
  }),
  level: (c, R) => ({
    title: 'Your eco level', subtitle: 'A score for how much CO₂ you have saved',
    emoji: c.stats.level.emoji, orbit: LEVELS.map((l) => l.emoji), headline: c.stats.level.name, sub: `${num(c.stats.savedKg)} kg CO₂ saved`,
    caption: 'Save more CO₂ to grow from Seedling to Forest Guardian',
    steps: [
      { title: 'How you earn points', text: `Each month you use **less than your ${c.state.household.monthlyUnitGoal ? 'unit goal' : 'average'}**, the units you did not use are turned into **kg of CO₂ saved**. All months are added together.`, eq: [{ v: `${num(c.stats.savedKg)} kg`, l: 'CO₂ saved so far', final: true }] },
      { title: 'The four levels', text: 'Reach the points to move up:', levels: true },
      { title: 'What is next for you?', callout: ['🏆', c.stats.next ? `You need **${num(c.stats.toNext)} kg more** to reach ${c.stats.next.emoji} **${c.stats.next.name}**. A few low-usage months will get you there.` : 'You have reached the **top level**. Thank you for protecting the planet!'] },
    ],
  }),
  unitsSaved: (c, R) => scenarioTopic(c, 'unitsSaved'),
  kgSaved: (c, R) => scenarioTopic(c, 'kgSaved'),
  treesWorth: (c, R) => scenarioTopic(c, 'treesWorth'),
  moneySaved: (c, R) => scenarioTopic(c, 'moneySaved'),
  car: (c, R) => ({
    title: 'Your CO₂ as car driving', subtitle: 'Easier to picture than kilograms',
    emoji: '🚗', orbit: ['🛣️', '⛽', '💨', '🏙️'], headline: `${num(c.stats.carKm)} km`, sub: 'of petrol-car driving',
    caption: 'The same CO₂ as driving this far',
    steps: [
      { title: 'Turning CO₂ into something you can imagine', text: `A normal petrol car puts out about **${Math.round(KG_PER_CAR_KM * 1000)} grams of CO₂ for every km** it drives. So we ask: how far would a car drive to make as much CO₂ as your electricity?` },
      { title: 'The sum', eq: [{ v: `${num(c.stats.kg)} kg`, l: 'your CO₂' }, { op: '÷' }, { v: `${KG_PER_CAR_KM} kg`, l: 'CO₂ per km' }, { op: '=' }, { v: `${num(c.stats.carKm)} km`, l: 'driving', final: true }], callout: ['🚗', `Your month of electricity has the same CO₂ as driving about **${num(c.stats.carKm)} km**. That is roughly the distance of a long road trip!`] },
    ],
  }),
  led: (c, R) => ({
    title: 'Your power as LED bulb time', subtitle: 'How long one small bulb could shine on the same energy',
    emoji: '💡', orbit: ['✨', '🔆', '🌙', '⚡'], headline: `${num(c.stats.ledYears, 1)} years`, sub: 'of one LED bulb',
    caption: 'A bulb that never switches off',
    steps: [
      { title: 'A tiny bulb, a big bill', text: `An LED bulb uses only **${LED_WATT} watts** — very little. If it burned **24 hours a day, every day**, how long could your month of electricity keep it lit?` },
      { title: 'The sum', eq: [{ v: `${num(c.latest.units)} kWh`, l: 'units you used' }, { op: '÷' }, { v: `${LED_WATT / 1000} kW`, l: 'one LED bulb' }, { op: '=' }, { v: `${num(c.latest.units / (LED_WATT / 1000))} h`, l: 'bulb-hours' }, { op: '÷' }, { v: '8,760', l: 'hours in a year' }, { op: '=' }, { v: `${num(c.stats.ledYears, 1)} yrs`, l: 'of light', final: true }] },
      { title: 'The lesson', callout: ['💡', 'Big appliances like AC and geysers use **hundreds of times more** power than a bulb. That is why they matter most for your bill.'] },
    ],
  }),
  treesYear: (c, R) => ({
    title: 'Trees to offset a year', subtitle: 'Your whole-year footprint, as a small forest',
    emoji: '🏞️', orbit: ['🌳', '🌲', '🌴', '🦋'], headline: `${num(c.stats.treesYear)} trees`, sub: 'to offset one year',
    caption: 'A small forest to cancel a year of electricity',
    steps: [
      { title: 'From one month to a full year', text: 'We take your **average monthly units**, multiply by 12 months, then by the CO₂ per unit.', eq: [{ v: `${num(c.stats.yearKg)} kg`, l: 'CO₂ in a year', final: true }] },
      { title: 'Then count the trees', eq: [{ v: `${num(c.stats.yearKg)} kg`, l: 'CO₂ per year' }, { op: '÷' }, { v: `${KG_PER_TREE_YEAR} kg`, l: 'one tree, one year' }, { op: '=' }, { v: `${num(c.stats.treesYear)}`, l: 'trees', final: true }], callout: ['🌳', 'Planting that many trees would **cancel out** your year of electricity. Using less is cheaper — and faster — than planting!'] },
    ],
  }),

  // ----- Recommendations -----
  recCount: (c) => ({
    title: 'Recommendations', subtitle: 'Smart tips made from your own data',
    emoji: '💡', orbit: ['🔌', '❄️', '🧺', '🌡️'], headline: `${c.count}`, sub: 'tips for you',
    caption: 'Each tip is calculated, not copy-pasted',
    steps: [
      { title: 'What is a recommendation?', text: 'It is a **specific action** — like “raise the AC to 24 °C” — that VoltWise worked out by looking at the appliances you added, your bills and your goals.' },
      { title: 'Priorities', text: '**High** = saves the most money, do these first. **Medium** and **Low** = smaller wins that still add up.', callout: ['🎯', `You have **${c.high}** high-priority tip${c.high === 1 ? '' : 's'}. Start there.`] },
    ],
  }),
  recUnits: (c) => ({
    title: 'Potential units saved', subtitle: 'Electricity you could stop using every month',
    emoji: '⚡', orbit: ['🔋', '🌱', '💡', '📉'], headline: `${num(c.totalUnits, 1)} kWh`, sub: 'per month',
    caption: 'Units you never use are units you never pay for',
    steps: [
      { title: 'What is “energy saved”?', text: 'Energy saved means **units (kWh) you do not use**. If a change lets a device run less, or run more efficiently, the units it no longer needs are your saving.' },
      { title: 'How it adds up', text: 'We add the saving from **every tip** together:', eq: [{ v: `${num(c.totalUnits, 1)} kWh`, l: 'all tips combined', final: true }], callout: ['⚠️', 'Some tips overlap, so treat this as an **upper limit** — the real saving may be a bit smaller.', 'amber'] },
    ],
  }),
  recMoney: (c) => ({
    title: 'Potential monthly saving', subtitle: 'Rupees you could keep every month',
    emoji: '💰', orbit: ['🪙', '📈', '🏦', '✨'], headline: inr(c.totalMoney), sub: 'per month',
    caption: 'Units saved × the price of each unit',
    steps: [
      { title: 'From units to rupees', text: 'Every unit you save is a unit you do not pay for. We multiply by your **price per unit** (including fuel charge and duty).', eq: [{ v: `${num(c.totalUnits, 1)} kWh`, l: 'units saved' }, { op: '×' }, { v: inr(c.rate, 2), l: 'per unit' }, { op: '=' }, { v: inr(c.totalMoney), l: 'saved per month', final: true }] },
      { title: 'How big is that?', callout: ['📊', c.billTotal ? `That is about **${((c.totalMoney / c.billTotal) * 100).toFixed(0)}% of your latest bill**, and **${inr(c.totalMoney * 12)} in a year**.` : `That is about **${inr(c.totalMoney * 12)} in a year**.`] },
    ],
  }),
  recPlanned: (c) => ({
    title: 'Planned savings', subtitle: 'Savings from the tips you chose to try',
    emoji: '✅', orbit: ['📝', '🎯', '💪', '🌟'], headline: inr(c.plannedMoney), sub: `${c.plannedCount} tip${c.plannedCount === 1 ? '' : 's'} planned`,
    caption: 'Tick tips below to add them here',
    steps: [
      { title: 'Your own savings plan', text: 'Press **“Mark as planned”** on a tip when you decide to do it. This card adds up what **only your chosen tips** would save.', eq: [{ v: `${c.plannedCount}`, l: 'tips planned' }, { op: '→' }, { v: inr(c.plannedMoney), l: 'saved per month', final: true }] },
      { title: 'Why plan?', callout: ['🎯', c.plannedCount ? `Doing these ${c.plannedCount} would save about **${inr(c.plannedMoney * 12)} a year**.` : 'Pick even **one** high-priority tip and you will see your plan grow here.', c.plannedCount ? 'teal' : 'amber'] },
    ],
  }),
}

/** The "What if I cut my usage?" cards share one builder; a slider lets the user play. */
function scenarioTopic(c, kind) {
  const { stats, avgUnits, rate } = c
  const base = {
    unitsSaved: { title: 'Electricity saved per year', emoji: '⚡', orbit: ['🔋', '💡', '📉', '🌱'], sub: 'saved per year', caption: 'Drag the slider — see the saving grow', def: 'Energy saved means **units (kWh) you choose not to use**. Switch off, use less, or use smarter — and the meter simply runs slower.' },
    kgSaved: { title: 'CO₂ avoided per year', emoji: '🍃', orbit: ['💨', '🌍', '☁️', '🌱'], sub: 'not released per year', caption: 'Less electricity burned = cleaner air', def: 'Every unit you do not use is a unit the power station does not have to make — so its **CO₂ never reaches the sky**.' },
    treesWorth: { title: 'Trees’ worth of absorption', emoji: '🌳', orbit: ['🌲', '🍃', '🌿', '🐦'], sub: 'trees’ worth per year', caption: 'Saving power is like planting trees', def: 'This turns the CO₂ you avoid into trees. Saving that CO₂ does the **same job as that many trees** cleaning the air for a year.' },
    moneySaved: { title: 'Money saved on bills per year', emoji: '💰', orbit: ['🪙', '📈', '🏦', '✨'], sub: 'saved per year', caption: 'Less electricity = a smaller bill', def: 'This is the **rupees you keep** because you use fewer units. Saving power is saving money.' },
  }[kind]
  const calc = (pct) => {
    const unitsYear = avgUnits * 12 * (pct / 100), kgYear = unitsYear * stats.factor
    return { unitsYear, kgYear, trees: kgYear / KG_PER_TREE_YEAR, money: unitsYear * rate }
  }
  const out = (pct) => {
    const v = calc(pct)
    return { unitsSaved: `${num(v.unitsYear)} kWh`, kgSaved: `${num(v.kgYear)} kg`, treesWorth: num(v.trees, 1), moneySaved: inr(v.money) }[kind]
  }
  const chain = (pct) => {
    const v = calc(pct)
    const head = [{ v: `${num(avgUnits)} kWh`, l: 'avg units / month' }, { op: '× 12 ×' }, { v: `${pct}%`, l: 'you cut' }]
    if (kind === 'unitsSaved') return [...head, { op: '=' }, { v: out(pct), l: 'saved per year', final: true }]
    if (kind === 'kgSaved') return [{ v: `${num(v.unitsYear)} kWh`, l: 'units saved' }, { op: '×' }, { v: `${stats.factor} kg`, l: 'CO₂ per unit' }, { op: '=' }, { v: out(pct), l: 'CO₂ avoided', final: true }]
    if (kind === 'treesWorth') return [{ v: `${num(v.kgYear)} kg`, l: 'CO₂ avoided' }, { op: '÷' }, { v: `${KG_PER_TREE_YEAR} kg`, l: 'one tree / year' }, { op: '=' }, { v: out(pct), l: 'trees’ worth', final: true }]
    return [{ v: `${num(v.unitsYear)} kWh`, l: 'units saved' }, { op: '×' }, { v: inr(rate, 2), l: 'per unit' }, { op: '=' }, { v: out(pct), l: 'saved per year', final: true }]
  }
  return {
    title: base.title, subtitle: 'What would happen if you used a little less?', emoji: base.emoji, orbit: base.orbit,
    headline: out(c.pct), sub: base.sub, caption: base.caption, headlineFn: out,
    steps: [
      { title: 'What does this mean?', text: base.def },
      { title: 'Try it — how much could you cut?', slider: { init: c.pct || 10, chain, out } },
      { title: 'Easy ways to cut 10%', callout: ['💡', 'Set the AC to **24–26 °C**, switch to **LED** bulbs, and **unplug** devices you are not using. These three alone can often save 10% or more.'] },
    ],
  }
}

function Slider({ cfg }) {
  const t = useT()
  const [pct, setPct] = useState(cfg.init)
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="w-14 text-xl font-bold tabular-nums text-brand-700">{pct}%</span>
        <input type="range" min="0" max="40" step="1" value={pct} onChange={(e) => setPct(+e.target.value)} className="w-full accent-teal-700" aria-label={t('Reduction percentage')} />
      </div>
      <Equation key={pct} items={cfg.chain(pct)} />
    </>
  )
}

export default function Topic({ topic, onClose }) {
  const t = useT(), R = useRich()
  if (!topic) return null
  const b = BUILD[topic.key]?.(topic.ctx, R)
  if (!b) return null
  const scene = <Scene emoji={b.emoji} orbit={b.orbit} headline={b.headline} sub={t(b.sub)} />
  return (
    <Panel onClose={onClose} title={t(b.title)} subtitle={t(b.subtitle)} scene={scene} caption={t(b.caption)}>
      {b.steps.map((s, i) => (
        <Step key={i} n={i + 1} i={i} title={s.title}>
          {s.text && <p>{R(s.text)}</p>}
          {s.levels && (
            <ul className="space-y-1.5">{LEVELS.map((l) => (
              <li key={l.name} className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2 text-xs">
                <span className="text-base">{l.emoji} <b className="text-[13px]">{l.name}</b></span><span className="tabular-nums text-muted">{l.min}+ kg CO₂ saved</span>
              </li>))}
            </ul>
          )}
          {s.eq && <Equation items={s.eq} />}
          {s.slider && <Slider cfg={s.slider} />}
          {s.callout && <Callout tone={s.callout[2]} icon={s.callout[0]}>{R(s.callout[1])}</Callout>}
        </Step>
      ))}
    </Panel>
  )
}
