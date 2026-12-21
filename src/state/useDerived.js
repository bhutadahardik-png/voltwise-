import { useMemo } from 'react'
import { useStore } from './StoreContext'
import { applianceStats, billTotals, buildRecommendations, detectAnomalies, efficiencyScore, forecastNext, getHouseholdTariff, pricingRate } from '../utils/analytics'

/** Derived, memoised values shared by all pages so every module reads the same numbers. */
export function useDerived() {
  const state = useStore()
  return useMemo(() => {
    const totals = billTotals(state.bills)
    const rate = pricingRate(state)
    return {
      ...totals,
      rate,
      tariff: getHouseholdTariff(state),
      appliances: applianceStats(state.appliances, rate),
      anomalies: detectAnomalies(state),
      forecast: forecastNext(state),
      recommendations: buildRecommendations(state),
      score: efficiencyScore(state),
    }
  }, [state])
}
