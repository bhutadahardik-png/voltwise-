import { applianceStats, billDays, billTotals, buildRecommendations, detectAnomalies, efficiencyScore, explainChange, pricingRate, sortBills } from './analytics'
import { changePct } from './format'

/** Everything a report needs, computed once so the on-screen preview and the PDF always agree. */
export function buildReportData(state, billId) {
  const sorted = sortBills(state.bills)
  const idx = Math.max(0, sorted.findIndex((b) => b.id === billId))
  const bill = sorted[idx] || sorted[sorted.length - 1]
  if (!bill) return null
  const prev = sorted[idx - 1] || null
  const rate = pricingRate(state)
  const stats = applianceStats(state.appliances, rate)
  const history = sorted.slice(Math.max(0, idx - 5), idx + 1)
  const scoped = { ...state, bills: sorted.slice(0, idx + 1) } // analysis as of the selected bill
  const totals = billTotals(scoped.bills)
  return {
    generatedAt: new Date().toISOString(),
    household: state.household,
    bill, prev, history, rate,
    days: billDays(bill),
    dailyAvg: bill.units / billDays(bill),
    unitsChange: prev ? changePct(bill.units, prev.units) : null,
    totalChange: prev ? changePct(bill.total, prev.total) : null,
    explanation: explainChange(bill, prev),
    appliances: stats,
    recommendations: buildRecommendations(scoped).slice(0, 8),
    anomalies: detectAnomalies(scoped).filter((a) => a.severity !== 'low' || a.month === bill.month).slice(0, 5),
    score: efficiencyScore(scoped),
    avgUnits: totals.avgUnits,
    avgBill: totals.avgBill,
  }
}
