export function download(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const esc = (v) => {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows, columns) {
  const head = columns.map((c) => esc(c.label)).join(',')
  const body = rows.map((r) => columns.map((c) => esc(typeof c.value === 'function' ? c.value(r) : r[c.value])).join(','))
  return [head, ...body].join('\n')
}

export const BILL_COLUMNS = [
  { label: 'Month', value: 'month' }, { label: 'Consumer', value: 'consumerName' }, { label: 'Consumer No', value: 'consumerNumber' },
  { label: 'Provider', value: 'provider' }, { label: 'Period Start', value: 'periodStart' }, { label: 'Period End', value: 'periodEnd' },
  { label: 'Prev Reading', value: 'prevReading' }, { label: 'Curr Reading', value: 'currReading' }, { label: 'Units (kWh)', value: 'units' },
  { label: 'Fixed', value: 'fixedCharges' }, { label: 'Energy', value: 'energyCharges' }, { label: 'Fuel Adj', value: 'fuelCharges' },
  { label: 'Duty', value: 'duty' }, { label: 'Other', value: 'otherCharges' }, { label: 'Prev Outstanding', value: 'previousOutstanding' },
  { label: 'Total', value: 'total' }, { label: 'Due Date', value: 'dueDate' }, { label: 'Status', value: 'status' },
]
