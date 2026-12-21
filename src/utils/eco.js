import { mean, monthLabel, sum } from './format'

// Indicative assumptions (also stated in the UI): grid factor is editable in Settings.
export const KG_PER_TREE_YEAR = 21
export const KG_PER_CAR_KM = 0.17 // average petrol car, approx.
export const LED_WATT = 9

export const co2Factor = (settings) => Number(settings?.co2Factor) || 0.82

export const LEVELS = [
  { name: 'Seedling', min: 0, emoji: '🌱' },
  { name: 'Sapling', min: 50, emoji: '🌿' },
  { name: 'Green Tree', min: 150, emoji: '🌳' },
  { name: 'Forest Guardian', min: 400, emoji: '🏞️' },
]

/** All numbers on the Eco Impact page come from here so the page, 3D scene and certificate agree. */
export function ecoStats(state, d) {
  const latest = d.latest
  if (!latest) return null
  const factor = co2Factor(state.settings)
  const goal = Number(state.household.monthlyUnitGoal) || 0
  const baseline = goal || d.avgUnits
  const monthly = d.sorted.map((b) => ({ month: b.month, label: monthLabel(b.month, true), units: b.units, kg: b.units * factor }))

  const savedKg = sum(d.sorted, (b) => Math.max(0, baseline - b.units)) * factor
  let streak = 0
  for (let i = d.sorted.length - 1; i >= 0; i--) { if (d.sorted[i].units <= baseline) streak++; else break }

  const kg = latest.units * factor
  const yearKg = mean(d.sorted.map((b) => b.units)) * 12 * factor
  const level = [...LEVELS].reverse().find((l) => savedKg >= l.min) || LEVELS[0]
  const next = LEVELS[LEVELS.indexOf(level) + 1] || null

  return {
    factor, goal, baseline, monthly, kg, yearKg, savedKg, streak, level, next,
    toNext: next ? Math.max(0, next.min - savedKg) : 0,
    progress: next ? (savedKg - level.min) / (next.min - level.min) : 1,
    treesMonth: kg / KG_PER_TREE_YEAR,
    treesYear: yearKg / KG_PER_TREE_YEAR,
    carKm: kg / KG_PER_CAR_KM,
    ledYears: latest.units / (LED_WATT / 1000) / 8760,
  }
}

/** What a reduction of `pct` % would change. */
export function scenario(stats, state, d, pct) {
  const r = pct / 100
  const unitsYear = mean(d.sorted.map((b) => b.units)) * 12 * r
  return {
    unitsYear,
    kgYear: unitsYear * stats.factor,
    moneyYear: unitsYear * d.rate,
    trees: (unitsYear * stats.factor) / KG_PER_TREE_YEAR,
    neededMonth: (stats.kg * (1 - r)) / KG_PER_TREE_YEAR,
    removedMonth: (stats.kg * r) / KG_PER_TREE_YEAR,
  }
}
