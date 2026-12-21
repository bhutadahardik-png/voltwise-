export { SUGGESTIONS, co2Factor, answerQuestion } from './assistantEngine'

export const ACHIEVEMENTS = (state, d) => {
  const { latest } = d
  const goal = Number(state.household.monthlyUnitGoal)
  const budget = Number(state.household.monthlyBudget)
  const earlier = d.sorted.slice(0, -1)
  const earlierAvg = earlier.length ? earlier.reduce((s, b) => s + b.units, 0) / earlier.length : 0
  return [
    { id: 'first', icon: '🧾', name: 'First bill', hint: 'Save your first bill', done: state.bills.length >= 1 },
    { id: 'tracker', icon: '📅', name: 'Bill tracker', hint: 'Save 6 bills', done: state.bills.length >= 6 },
    { id: 'mapper', icon: '🔌', name: 'Appliance mapper', hint: 'Add 5 appliances', done: state.appliances.length >= 5 },
    { id: 'goal', icon: '🎯', name: 'On target', hint: 'Stay within your unit goal', done: !!(goal && latest && latest.units <= goal) },
    { id: 'budget', icon: '💰', name: 'Budget keeper', hint: 'Stay within your budget', done: !!(budget && latest && latest.total <= budget) },
    { id: 'saver', icon: '🌱', name: 'Energy saver', hint: 'Use less than your average', done: !!(earlierAvg && latest && latest.units < earlierAvg) },
    { id: 'calm', icon: '🧘', name: 'Steady usage', hint: 'No high-severity alerts', done: !!latest && !d.anomalies.some((a) => a.severity === 'high') },
  ]
}
