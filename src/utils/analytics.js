import { changePct, daysBetween, mean, monthLabel, round, stdev, sum, addMonths, dateLabel, inr, num } from './format'
import { calcTariff, marginalRate } from './tariff'
import { categoryLabel } from '../data/applianceCatalog'

/* ------------------------------------------------------------------ bills */

export const sortBills = (bills) => [...bills].sort((a, b) => (a.month || '').localeCompare(b.month || ''))

export const billOtherCharges = (b) => (Number(b.fuelCharges) || 0) + (Number(b.duty) || 0) + (Number(b.otherCharges) || 0)

export const billDays = (b) => {
  const d = daysBetween(b.periodStart, b.periodEnd)
  return d > 0 && d < 100 ? d : 30
}

export const billTotals = (bills) => {
  const s = sortBills(bills)
  const latest = s[s.length - 1] || null
  const prev = s[s.length - 2] || null
  return {
    sorted: s,
    latest,
    prev,
    avgUnits: mean(s.map((b) => b.units)),
    avgBill: mean(s.map((b) => b.total)),
    totalSpend: sum(s, (b) => b.total),
    avgDaily: latest ? latest.units / billDays(latest) : 0,
    unitsChange: latest && prev ? changePct(latest.units, prev.units) : 0,
    billChange: latest && prev ? changePct(latest.total, prev.total) : 0,
  }
}

export const getHouseholdTariff = (state) =>
  state.tariffs.find((t) => t.id === state.household.tariffId) || state.tariffs[0]

/** Rate (₹/kWh incl. taxes) used to price saved units. Prefers the household tariff's marginal rate. */
export function pricingRate(state) {
  const { latest } = billTotals(state.bills)
  const tariff = getHouseholdTariff(state)
  if (tariff && latest) return marginalRate(tariff, latest.units)
  if (latest && latest.units) return round(latest.total / latest.units, 2)
  return Number(state.settings.defaultRate) || 8
}

/** Plain-language explanation of why a bill moved between two periods. */
export function explainChange(cur, prev) {
  if (!cur || !prev) return ['Add at least two bills to see a month-over-month explanation.']
  const out = []
  const u = changePct(cur.units, prev.units)
  const t = changePct(cur.total, prev.total)
  const dir = (v) => (v > 0 ? 'increased' : 'decreased')
  if (Math.abs(u) < 1) out.push(`Your electricity consumption was almost unchanged compared with ${monthLabel(prev.month)} (${num(cur.units)} kWh vs ${num(prev.units)} kWh).`)
  else out.push(`Your electricity consumption ${dir(u)} by ${Math.abs(u).toFixed(1)}% compared with ${monthLabel(prev.month)} (${num(prev.units)} → ${num(cur.units)} kWh).`)

  const e = changePct(cur.energyCharges, prev.energyCharges)
  if (Math.abs(e) >= 1) out.push(`Your energy charges ${dir(e)} by ${Math.abs(e).toFixed(1)}% (${inr(prev.energyCharges)} → ${inr(cur.energyCharges)}).`)

  const curRate = cur.units ? cur.energyCharges / cur.units : 0
  const prevRate = prev.units ? prev.energyCharges / prev.units : 0
  if (prevRate && Math.abs(changePct(curRate, prevRate)) >= 3) {
    out.push(`Your average energy rate per unit ${dir(curRate - prevRate)} from ${inr(prevRate, 2)} to ${inr(curRate, 2)}. ${curRate > prevRate ? 'With slab-based tariffs, higher consumption pushes more units into costlier slabs.' : 'Lower consumption keeps more units in cheaper slabs.'}`)
  }
  if (Math.abs((cur.fixedCharges || 0) - (prev.fixedCharges || 0)) >= 1) {
    out.push(`Fixed charges ${dir(cur.fixedCharges - prev.fixedCharges)} by ${inr(Math.abs(cur.fixedCharges - prev.fixedCharges))}.`)
  }
  const oc = billOtherCharges(cur) - billOtherCharges(prev)
  if (Math.abs(oc) >= 1) out.push(`Fuel adjustment, duty and other charges ${dir(oc)} by ${inr(Math.abs(oc))} combined.`)
  if (Number(cur.previousOutstanding) > 0) out.push(`The bill includes a previous outstanding amount of ${inr(cur.previousOutstanding)}.`)
  const dc = billDays(cur) - billDays(prev)
  if (dc !== 0) out.push(`The billing period was ${Math.abs(dc)} day${Math.abs(dc) > 1 ? 's' : ''} ${dc > 0 ? 'longer' : 'shorter'}, which also affects units billed.`)
  out.push(`Overall, the payable amount ${dir(t)} by ${Math.abs(t).toFixed(1)}% (${inr(prev.total)} → ${inr(cur.total)}).`)
  return out
}

/* -------------------------------------------------------------- appliances */

export const applianceKwh = (a) => ((Number(a.watts) || 0) * (Number(a.quantity) || 0) * (Number(a.hours) || 0) * (Number(a.days) || 0)) / 1000

export function applianceStats(appliances, rate) {
  const items = appliances.map((a) => ({ ...a, kwh: applianceKwh(a) }))
  const total = sum(items, (a) => a.kwh)
  return {
    total,
    totalCost: total * rate,
    items: items
      .map((a) => ({ ...a, cost: a.kwh * rate, share: total ? (a.kwh / total) * 100 : 0, label: categoryLabel(a.category) }))
      .sort((a, b) => b.kwh - a.kwh)
      .map((a, i) => ({ ...a, rank: i + 1 })),
  }
}

export function categoryBreakdown(appliances) {
  const map = {}
  appliances.forEach((a) => { map[a.category] = (map[a.category] || 0) + applianceKwh(a) })
  return Object.entries(map).map(([id, kwh]) => ({ id, name: categoryLabel(id), kwh })).sort((a, b) => b.kwh - a.kwh)
}

/* --------------------------------------------------------------- anomalies */

export function detectAnomalies(state) {
  const { sorted, latest } = billTotals(state.bills)
  const list = []
  const rate = pricingRate(state)

  // 1) month-over-month jumps (last 6 transitions)
  for (let i = Math.max(1, sorted.length - 6); i < sorted.length; i++) {
    const cur = sorted[i], prev = sorted[i - 1]
    const ch = changePct(cur.units, prev.units)
    const diff = cur.units - prev.units
    if (ch >= 15) {
      list.push({
        id: `mom:${cur.month}`, month: cur.month, type: 'Sudden increase',
        severity: ch >= 30 ? 'high' : 'medium', change: `${ch.toFixed(1)}% (+${num(diff)} kWh)`,
        title: `Consumption rose ${ch.toFixed(0)}% in ${monthLabel(cur.month)}`,
        explanation: `Units went from ${num(prev.units)} to ${num(cur.units)} kWh. Common causes: more cooling/heating hours, a new appliance, guests, or a longer billing period${billDays(cur) > billDays(prev) ? ' (this period was longer)' : ''}.`,
        action: `Review which appliances ran longer than usual. The extra ${num(diff)} kWh cost roughly ${inr(diff * rate)}.`,
      })
    } else if (ch <= -30) {
      list.push({
        id: `mom:${cur.month}`, month: cur.month, type: 'Unexpected drop',
        severity: 'low', change: `${ch.toFixed(1)}% (${num(diff)} kWh)`,
        title: `Consumption fell ${Math.abs(ch).toFixed(0)}% in ${monthLabel(cur.month)}`,
        explanation: `Units dropped from ${num(prev.units)} to ${num(cur.units)} kWh. This may be due to travel, seasonal change, or an estimated/low meter reading.`,
        action: 'Confirm the meter reading was actual rather than estimated, so a catch-up charge does not follow.',
      })
    }
  }

  // 2) deviation from household history
  if (sorted.length >= 4 && latest) {
    const hist = sorted.slice(0, -1).map((b) => b.units)
    const m = mean(hist), sd = stdev(hist)
    const z = sd ? (latest.units - m) / sd : 0
    const dev = changePct(latest.units, m)
    if (z >= 1.5 || dev >= 25) {
      list.push({
        id: `hist:${latest.month}`, month: latest.month, type: 'Above historical average',
        severity: z >= 2 || dev >= 40 ? 'high' : 'medium', change: `${dev.toFixed(1)}% above average`,
        title: `${monthLabel(latest.month)} is well above your normal usage`,
        explanation: `Your previous ${hist.length}-month average is ${num(m)} kWh (std. dev. ${num(sd, 1)}). This bill is ${z.toFixed(1)} standard deviations above it.`,
        action: 'Compare with the same season in earlier months and check appliances with long running hours.',
      })
    }
  }

  // 3) unusually high daily usage (latest month with at least 7 daily logs)
  const byMonth = {}
  state.daily.forEach((d) => { (byMonth[d.date.slice(0, 7)] ||= []).push(d) })
  const months = Object.keys(byMonth).filter((k) => byMonth[k].length >= 7).sort()
  const dm = months[months.length - 1]
  if (dm) {
    const days = byMonth[dm]
    const vals = days.map((d) => d.kwh)
    const m = mean(vals), sd = stdev(vals)
    days.forEach((d) => {
      if (d.kwh > m + 2 * sd || d.kwh > 1.6 * m) {
        list.push({
          id: `day:${d.date}`, month: dm, type: 'High daily usage',
          severity: d.kwh > 1.8 * m ? 'high' : 'medium', change: `${num(d.kwh, 1)} kWh vs ${num(m, 1)} avg`,
          title: `Unusually high usage on ${dateLabel(d.date)}`,
          explanation: `That day used ${((d.kwh / m - 1) * 100).toFixed(0)}% more than the ${monthLabel(dm)} daily average.`,
          action: 'Think about what was different that day (AC, geyser, guests, laundry, pump left on).',
        })
      }
    })
  }

  // 4) appliance-level inefficiency
  const stats = applianceStats(state.appliances, rate)
  if (stats.items.length) {
    const top = stats.items[0]
    if (top.share >= 40 && stats.items.length > 2) {
      list.push({
        id: `app-share:${top.id}`, month: latest?.month, type: 'Inefficient appliance usage',
        severity: top.share >= 55 ? 'high' : 'medium', change: `${top.share.toFixed(0)}% of estimated usage`,
        title: `${top.name} dominates your consumption`,
        explanation: `${top.name} is estimated at ${num(top.kwh, 1)} kWh/month (${top.share.toFixed(0)}% of the inventory total).`,
        action: 'Shorten run time, raise AC set-point to 24–26 °C, or service/replace the unit if it is old.',
      })
    }
    stats.items.filter((a) => a.category === 'ac' && Number(a.hours) > 8).forEach((a) => list.push({
      id: `ac-hours:${a.id}`, month: latest?.month, type: 'Inefficient appliance usage', severity: 'medium',
      change: `${a.hours} h/day`, title: `${a.name} runs ${a.hours} hours a day`,
      explanation: 'Very long daily AC operation is a leading cause of high summer bills.',
      action: 'Use a sleep timer or the 24–26 °C set-point and keep doors/windows closed while cooling.',
    }))
    if (latest) {
      const ratio = stats.total / latest.units
      if (ratio > 1.35 || ratio < 0.6) {
        list.push({
          id: `mismatch:${latest.month}`, month: latest.month, type: 'Data mismatch', severity: 'low',
          change: `${num(stats.total)} est. vs ${num(latest.units)} billed kWh`,
          title: 'Appliance inventory does not match your latest bill',
          explanation: `Estimated appliance usage is ${num(stats.total)} kWh but the latest bill shows ${num(latest.units)} kWh${ratio > 1 ? ' — some hours/days may be overstated' : ' — some appliances may be missing'}.`,
          action: 'Update appliance wattage, hours or the list of appliances so estimates become reliable.',
        })
      }
    }
  }

  const order = { high: 0, medium: 1, low: 2 }
  return list.sort((a, b) => order[a.severity] - order[b.severity] || (b.month || '').localeCompare(a.month || ''))
}

/* ---------------------------------------------------------------- forecast */

export function forecastNext(state) {
  const { sorted, latest } = billTotals(state.bills)
  if (!latest) return null
  const pts = sorted.slice(-6)
  const n = pts.length
  const ys = pts.map((b) => b.units)
  const xs = pts.map((_, i) => i)
  const my = mean(ys), mx = mean(xs)
  let slope = 0
  if (n >= 3) {
    const den = sum(xs, (x) => (x - mx) ** 2)
    slope = den ? sum(xs, (x, i) => (x - mx) * (ys[i] - my)) / den : 0
  }
  const intercept = my - slope * mx
  const regression = intercept + slope * n
  const last3 = ys.slice(-3)
  const w = last3.map((_, i) => i + 1)
  const wma = sum(last3, (y, i) => y * w[i]) / sum(w)
  const units = n >= 3 ? 0.5 * regression + 0.5 * wma : n === 2 ? mean(ys) : ys[0]
  const resid = n >= 3 ? Math.sqrt(sum(ys, (y, i) => (y - (intercept + slope * i)) ** 2) / (n - 2)) : my * 0.15
  const margin = 1.28 * Math.max(resid, my * 0.04)
  const cv = my ? stdev(ys) / my : 0

  let confidence = 'Low', note
  if (n >= 6 && cv < 0.2) confidence = 'High'
  else if (n >= 4) confidence = 'Medium'
  if (n < 3) note = 'Preliminary: fewer than 3 bills are available, so this is a rough estimate based on limited history.'
  else if (n < 6) note = `Based on ${n} bills. Accuracy improves with 6 or more months of history.`
  else note = `Based on the last ${n} bills.${cv >= 0.2 ? ' Your usage varies a lot month to month, so the range is wide.' : ''}`

  // bill amount, derived from your own recent bills
  const rec = sorted.slice(-3)
  const energyRate = mean(rec.map((b) => (b.units ? b.energyCharges / b.units : 0)))
  const fixed = mean(rec.map((b) => b.fixedCharges))
  const fuelRate = mean(rec.map((b) => (b.units ? b.fuelCharges / b.units : 0)))
  const dutyRatio = mean(rec.map((b) => { const base = b.fixedCharges + b.energyCharges + b.fuelCharges; return base ? b.duty / base : 0 }))
  const other = mean(rec.map((b) => b.otherCharges))
  const bill = (u) => {
    const energy = u * energyRate
    const fuel = u * fuelRate
    const duty = (fixed + energy + fuel) * dutyRatio
    return { units: u, energy: round(energy), fixed: round(fixed), fuel: round(fuel), duty: round(duty), other: round(other), total: round(fixed + energy + fuel + duty + other) }
  }
  const u = Math.max(0, Math.round(units))
  const tariff = getHouseholdTariff(state)
  const month = addMonths(latest.month, 1)
  return {
    month, n, confidence, note, regression: round(regression, 1), wma: round(wma, 1), slope: round(slope, 1),
    units: u, low: Math.max(0, Math.round(units - margin)), high: Math.round(units + margin),
    bill: bill(u), billLow: bill(Math.max(0, Math.round(units - margin))), billHigh: bill(Math.round(units + margin)),
    tariffBill: tariff ? calcTariff(tariff, u) : null, tariffName: tariff?.name,
    trend: slope > 3 ? 'rising' : slope < -3 ? 'falling' : 'stable',
    monthlySpendAvg: mean(sorted.map((b) => b.total)),
    series: [
      ...sorted.slice(-9).map((b) => ({ month: b.month, label: monthLabel(b.month, true), actual: b.units })),
      { month, label: monthLabel(month, true), predicted: u, range: [Math.max(0, Math.round(units - margin)), Math.round(units + margin)] },
    ],
  }
}

/* ---------------------------------------------------------- recommendations */

const STANDBY_W = 3 // assumption: typical standby draw per device

export function buildRecommendations(state) {
  const rate = pricingRate(state)
  const { latest } = billTotals(state.bills)
  const refBill = latest ? latest.total : 0
  const recs = []
  const push = (r) => {
    const units = round(r.units, 1)
    if (units <= 0.4) return
    const money = round(units * rate, 0)
    const share = refBill ? (money / refBill) * 100 : 0
    recs.push({ ...r, units, money, priority: share >= 8 || money >= 400 ? 'High' : share >= 3 || money >= 150 ? 'Medium' : 'Low' })
  }

  // Every tip: emoji + short title + why (about THIS home) + 3 simple steps. `problem`/`action` kept for other screens.
  const hrs = (h) => `${num(h, h % 1 ? 1 : 0)} hour${h === 1 ? '' : 's'}`
  state.appliances.forEach((a) => {
    const kwh = applianceKwh(a)
    const q = Number(a.quantity) || 1, w = Number(a.watts) || 0, h = Number(a.hours) || 0, d = Number(a.days) || 0
    const name = a.name
    if (a.category === 'ac') {
      if (h >= 2) push({ id: `ac-hrs-${a.id}`, appliance: name, emoji: '😴', title: 'Run your AC 1 hour less every day',
        why: `${name} runs about ${hrs(h)} a day. Just one hour less every day adds up to real money by the end of the month.`,
        how: ['Use the sleep timer, so the AC switches itself off at night.', 'Put the ceiling fan on for the last hour instead.', 'Switch the AC off when you leave the room.'],
        problem: `${name} runs about ${h} h/day.`, action: 'Run the AC 1 hour less every day.', units: (w * q * 1 * d) / 1000 })
      push({ id: `ac-temp-${a.id}`, appliance: name, emoji: '❄️', title: 'Set your AC to 24–26 °C',
        why: 'A very cold setting makes the AC work non-stop. Every 1 °C warmer saves roughly 6 out of every 100 units the AC uses — and 24–26 °C still feels cool.',
        how: ['Set the temperature to 24 °C (or 26 °C) instead of 18–22 °C.', 'Keep the fan speed on “Auto”.', 'Keep doors and windows closed while it runs.'],
        problem: 'Low thermostat settings.', action: 'Set the AC to 24–26 °C.', units: kwh * 0.06 })
    }
    if (a.category === 'heater' && kwh >= 10) push({ id: `heater-${a.id}`, appliance: name, emoji: '🚿', title: 'Use your geyser smartly',
      why: `Heating water takes a lot of power — ${name} uses about ${num(kwh, 0)} units a month. Heating only when you need it saves about 1 unit in every 5.`,
      how: ['Switch it on only 15–20 minutes before you need hot water.', 'Switch it off straight after — the water stays hot for hours.', 'Set the temperature to medium, not the highest.'],
      problem: 'Water heating uses a lot.', action: 'Use a timer and switch off after heating.', units: kwh * 0.2 })
    if (a.category === 'lighting' && w >= 18) push({ id: `light-${a.id}`, appliance: name, emoji: '💡', title: 'Change old bulbs to LED',
      why: `${name}: rated ${w} watts each. An LED bulb gives the same light with only 9 watts, and lasts much longer.`,
      how: [`Replace ${q > 1 ? `your ${q} bulbs` : 'the bulb'} with 9-watt LED bulbs.`, 'Start with the lights that stay on the longest.', 'An LED costs a little more but pays back in a few months.'],
      problem: `Lights rated ${w} W each.`, action: 'Replace with 9 W LED bulbs.', units: ((w - 9) * q * h * d) / 1000 })
    if (a.category === 'fan' && w >= 65) push({ id: `fan-${a.id}`, appliance: name, emoji: '🌀', title: 'Switch to energy-saving fans',
      why: `${name}: rated ${w} watts each. A modern 5-star (BLDC) fan gives the same breeze with only about 35 watts.`,
      how: ['Replace the fans you use the most hours first.', 'Look for a “5-star BLDC” fan when buying.', 'Clean the blades often — a dusty fan works harder.'],
      problem: `Fans rated ${w} W each.`, action: 'Switch to 5-star BLDC fans.', units: ((w - 35) * q * h * d) / 1000 })
    if (a.category === 'refrigerator') push({ id: `fridge-${a.id}`, appliance: name, emoji: '🧊', title: 'Take care of your fridge',
      why: 'The fridge runs day and night, so a small problem costs you every single hour. A well-kept fridge uses about 1 unit in 10 less.',
      how: ['Check the rubber door seal — if it is loose or cracked, cold air leaks out.', 'Keep a gap of about 5 cm behind the fridge, and defrost when ice builds up.', 'Keep it on the middle setting and let hot food cool before putting it in.'],
      problem: 'Fridge works harder than needed.', action: 'Check door seal, keep a gap, defrost.', units: kwh * 0.1 })
    if (a.category === 'pump' && kwh >= 5) push({ id: `pump-${a.id}`, appliance: name, emoji: '💧', title: 'Don’t let the water pump run too long',
      why: `${name} uses about ${num(kwh, 0)} units a month. Stopping it as soon as the tank is full saves about 1 unit in every 5.`,
      how: ['Switch it off as soon as the tank is full.', 'Use a timer or an automatic float switch so it stops by itself.', 'Fix any leaking tap or pipe, so the pump does not restart again and again.'],
      problem: 'Pump may run longer than needed.', action: 'Use a float switch or timer.', units: kwh * 0.2 })
  })

  const standbyCats = ['tv', 'desktop', 'microwave', 'washing', 'laptop']
  const sb = state.appliances.filter((a) => standbyCats.includes(a.category))
  if (sb.length) {
    const units = sum(sb, (a) => (STANDBY_W * (Number(a.quantity) || 1) * Math.max(0, 24 - (Number(a.hours) || 0)) * 30) / 1000)
    push({ id: 'standby', appliance: 'Standby devices', emoji: '🔌', title: 'Switch off devices at the plug',
      why: 'A TV, computer or microwave that is “off” but plugged in still uses a little power all day and night. It looks small, but it never stops.',
      how: ['Plug your TV, set-top box and computer into one switch board.', 'Turn that switch off at night and when you go out.', 'Pull out phone chargers when you are not charging.'],
      problem: 'Devices on standby.', action: 'Switch off at the plug.', units })
  }

  const stats = applianceStats(state.appliances, rate)
  const coveredCats = new Set(['ac', 'heater', 'lighting', 'fan', 'refrigerator', 'pump'])
  const top = stats.items.find((a) => !coveredCats.has(a.category))
  if (top && top.share >= 8) push({ id: `top-${top.id}`, appliance: top.name, emoji: '⭐', title: `Use your ${top.name} a little less`,
    why: `${top.name} uses about ${top.share.toFixed(0)} out of every 100 units your appliances use. Even a small cut here makes a difference.`,
    how: ['Use it about 10% less — for example, 1 hour less out of every 10.', 'Use its “eco” or energy-saving mode if it has one.', 'Switch it off when nobody is using it.'],
    problem: `${top.name} is a major consumer.`, action: 'Use it about 10% less.', units: top.kwh * 0.1 })

  const goal = Number(state.household.monthlyUnitGoal)
  if (latest && goal && latest.units > goal) push({ id: 'goal', appliance: 'Household', emoji: '🎯', title: 'Come back to your monthly goal',
    why: `Your last bill was ${num(latest.units)} units, but your goal is ${num(goal)} units. You need to use about ${num(latest.units - goal)} units less to reach it.`,
    how: ['Try the tips above for one month.', 'Check your usage in the middle of the month on the Home page.', 'Celebrate when you come in under the goal!'],
    problem: 'Above unit goal.', action: `Use ${num(latest.units - goal)} units less.`, units: latest.units - goal })

  // cheaper tariff
  if (latest) {
    const cur = calcTariff(getHouseholdTariff(state), latest.units).total
    const best = state.tariffs.map((t) => ({ t, total: calcTariff(t, latest.units).total })).sort((a, b) => a.total - b.total)[0]
    if (best && best.total < cur * 0.95) recs.push({ id: 'tariff', appliance: 'Tariff', emoji: '💰', title: 'Check if a cheaper plan exists',
      why: `For the same ${num(latest.units)} units, the ${best.t.name} rates would cost ${inr(best.total)} instead of ${inr(cur)}.`,
      how: ['Open “Tariff Comparison” in VoltWise to compare the plans.', 'Ask your electricity company if a cheaper category or plan applies to your home.', 'You can only switch if your company allows it.'],
      problem: `${best.t.name} would cost ${inr(best.total)} vs ${inr(cur)}.`, action: 'Compare plans on the Tariff page.', units: 0, money: round(cur - best.total, 0), priority: 'Low' })
  }

  const o = { High: 0, Medium: 1, Low: 2 }
  return recs.sort((a, b) => o[a.priority] - o[b.priority] || b.money - a.money)
}

/* -------------------------------------------------------------------- score */

export function efficiencyScore(state) {
  const { latest, prev } = billTotals(state.bills)
  if (!latest) return null
  const clamp = (v) => Math.max(0, Math.min(25, v))
  const scale = (over) => clamp(25 - (Math.max(0, over) / 30) * 25) // 0% over => 25, 30%+ over => 0

  const trendChange = prev ? changePct(latest.units, prev.units) : 0
  const trend = scale(trendChange)
  const goal = Number(state.household.monthlyUnitGoal)
  const budget = Number(state.household.monthlyBudget)
  const goalPts = goal ? scale(changePct(latest.units, goal)) : 15
  const budgetPts = budget ? scale(changePct(latest.total, budget)) : 15
  const an = detectAnomalies(state)
  const stability = clamp(25 - 8 * an.filter((a) => a.severity === 'high').length - 4 * an.filter((a) => a.severity === 'medium').length)
  const score = Math.round(trend + goalPts + budgetPts + stability)
  return {
    score,
    grade: score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Needs attention' : 'Poor',
    parts: [
      { name: 'Month-over-month trend', value: Math.round(trend), note: prev ? `${trendChange.toFixed(1)}% vs last month` : 'Needs 2 bills' },
      { name: 'Unit goal', value: Math.round(goalPts), note: goal ? `${num(latest.units)} of ${num(goal)} kWh goal` : 'No goal set (neutral)' },
      { name: 'Budget', value: Math.round(budgetPts), note: budget ? `${inr(latest.total)} of ${inr(budget)}` : 'No budget set (neutral)' },
      { name: 'Usage stability', value: Math.round(stability), note: `${an.length} alert(s) detected` },
    ],
  }
}

/* ----------------------------------------------------------- notifications */

export function buildNotifications(state) {
  const out = []
  const { latest } = billTotals(state.bills)
  const today = new Date().toISOString().slice(0, 10)
  state.bills.filter((b) => b.status !== 'paid' && b.dueDate).forEach((b) => {
    const diff = Math.round((new Date(b.dueDate) - new Date(today)) / 86400000)
    if (diff < 0) out.push({ id: `due:${b.id}`, level: 'high', title: `${monthLabel(b.month)} bill is overdue`, text: `${inr(b.total)} was due on ${dateLabel(b.dueDate)}.`, link: '/bills' })
    else if (diff <= 7) out.push({ id: `due:${b.id}`, level: 'medium', title: `${monthLabel(b.month)} bill due in ${diff} day${diff === 1 ? '' : 's'}`, text: `${inr(b.total)} is due on ${dateLabel(b.dueDate)}.`, link: '/bills' })
  })
  const budget = Number(state.household.monthlyBudget)
  if (latest && budget && latest.total > budget) out.push({ id: `budget:${latest.month}`, level: 'medium', title: 'Monthly budget exceeded', text: `${monthLabel(latest.month)} bill ${inr(latest.total)} is ${inr(latest.total - budget)} above your ${inr(budget)} budget.`, link: '/analytics' })
  const goal = Number(state.household.monthlyUnitGoal)
  if (latest && goal && latest.units > goal) out.push({ id: `goal:${latest.month}`, level: 'medium', title: 'Consumption goal exceeded', text: `${num(latest.units)} kWh used against a ${num(goal)} kWh goal.`, link: '/analytics' })
  detectAnomalies(state).filter((a) => a.severity !== 'low').slice(0, 4).forEach((a) => out.push({ id: `an:${a.id}`, level: a.severity, title: a.title, text: a.explanation, link: '/anomalies' }))
  return out
}
