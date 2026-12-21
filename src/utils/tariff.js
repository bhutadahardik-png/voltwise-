import { round } from './format'

/**
 * Tariff model (all values user-configurable):
 * { id, name, provider, sample, fixedCharge, slabs:[{upTo:number|null, rate}], fuelPerUnit, dutyPercent, otherFlat }
 * Electricity duty is applied as a % of (fixed + energy + fuel).
 */
export function calcTariff(tariff, units) {
  const u = Math.max(0, Number(units) || 0)
  let remaining = u
  let prevCap = 0
  let energy = 0
  const slabs = []
  for (const s of tariff.slabs) {
    if (remaining <= 0) break
    const cap = s.upTo == null ? Infinity : Number(s.upTo)
    const width = cap - prevCap
    const used = Math.min(remaining, width)
    if (used > 0) {
      slabs.push({ from: prevCap, to: s.upTo == null ? null : prevCap + used, units: used, rate: Number(s.rate), amount: used * Number(s.rate) })
      energy += used * Number(s.rate)
    }
    remaining -= used
    prevCap = cap
  }
  const fixed = Number(tariff.fixedCharge) || 0
  const fuel = u * (Number(tariff.fuelPerUnit) || 0)
  const duty = ((fixed + energy + fuel) * (Number(tariff.dutyPercent) || 0)) / 100
  const other = Number(tariff.otherFlat) || 0
  const total = fixed + energy + fuel + duty + other
  return {
    units: u,
    fixed: round(fixed),
    energy: round(energy),
    fuel: round(fuel),
    duty: round(duty),
    other: round(other),
    total: round(total),
    slabs,
    effectiveRate: u ? round(total / u) : 0,
    marginalRate: marginalRate(tariff, u),
  }
}

/** Rate applicable to the next unit consumed (incl. fuel + duty). */
export function marginalRate(tariff, units) {
  let prevCap = 0
  let rate = Number(tariff.slabs[tariff.slabs.length - 1]?.rate) || 0
  for (const s of tariff.slabs) {
    const cap = s.upTo == null ? Infinity : Number(s.upTo)
    if (units < cap) { rate = Number(s.rate); break }
    prevCap = cap
  }
  const base = rate + (Number(tariff.fuelPerUnit) || 0)
  return round(base * (1 + (Number(tariff.dutyPercent) || 0) / 100), 3)
}
