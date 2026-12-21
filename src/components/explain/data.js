export const COLORS = { fixed: '#eda100', energy: '#2a78d6', fuel: '#6250d6', duty: '#eb6834', other: '#1baf7a', prev: '#8b9a99' }

/** Cost parts of a bill, shared by the 2D explanation and the 3D pie. */
export function billParts(b) {
  return [
    { label: 'Fixed charges', value: b.fixedCharges, color: COLORS.fixed, text: 'Charged every month, even if you used nothing.' },
    { label: 'Energy charges', value: b.energyCharges, color: COLORS.energy, text: 'Units used × the price per unit (price rises in slabs).' },
    { label: 'Fuel adjustment', value: b.fuelCharges, color: COLORS.fuel, text: 'Extra cost of fuel used to make electricity.' },
    { label: 'Electricity duty', value: b.duty, color: COLORS.duty, text: 'A government tax on your electricity.' },
    { label: 'Other charges', value: b.otherCharges, color: COLORS.other, text: 'Any extra items on the bill.' },
    { label: 'Previous outstanding', value: b.previousOutstanding, color: COLORS.prev, text: 'Unpaid amount carried from earlier bills.' },
  ].filter((p) => p.value > 0)
}
