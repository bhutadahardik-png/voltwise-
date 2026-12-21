export const inr = (n, d = 0) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })

export const num = (n, d = 0) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })

export const kwh = (n, d = 0) => `${num(n, d)} kWh`

export const pct = (n, d = 1) => `${n > 0 ? '+' : ''}${Number(n || 0).toFixed(d)}%`

export const round = (n, d = 2) => {
  const f = 10 ** d
  return Math.round((Number(n) || 0) * f) / f
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** '2026-04' -> 'Apr 2026' */
export const monthLabel = (ym, short = false) => {
  if (!ym) return '—'
  const [y, m] = ym.split('-')
  return short ? `${MONTHS[+m - 1]} ’${y.slice(2)}` : `${MONTHS[+m - 1]} ${y}`
}

export const monthLong = (ym) => {
  if (!ym) return '—'
  const [y, m] = ym.split('-')
  return `${MONTH_NAMES[+m - 1]} ${y}`
}

export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** '2026-04-15' -> '15 Apr 2026' */
export const dateLabel = (iso) => {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${+d} ${MONTHS[+m - 1]} ${y}`
}

export const daysInMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export const daysBetween = (a, b) => {
  if (!a || !b) return 0
  return Math.round((new Date(b) - new Date(a)) / 86400000) + 1
}

export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const changePct = (cur, prev) => (prev ? ((cur - prev) / prev) * 100 : 0)

export const sum = (arr, f = (x) => x) => arr.reduce((s, x, i) => s + (Number(f(x, i)) || 0), 0)
export const mean = (arr) => (arr.length ? sum(arr) / arr.length : 0)
export const stdev = (arr) => {
  if (arr.length < 2) return 0
  const m = mean(arr)
  return Math.sqrt(sum(arr, (x) => (x - m) ** 2) / (arr.length - 1))
}
