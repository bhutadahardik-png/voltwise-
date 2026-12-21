import { round } from '../utils/format'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const PROVIDERS = [
  ['Adani Electricity', /adani/i], ['Tata Power', /tata\s*power/i], ['BEST', /\bB\.?E\.?S\.?T\.?\b|brihanmumbai\s*electric/i],
  ['MSEDCL', /msedcl|mahavitaran|m\.?s\.?e\.?b\b|maharashtra\s*state\s*electricity/i], ['BSES', /bses/i],
  ['Torrent Power', /torrent/i], ['Reliance Energy', /reliance\s*(?:energy|infra)/i], ['MGVCL / GUVNL', /mgvcl|ugvcl|dgvcl|pgvcl|guvnl/i],
  ['BESCOM', /bescom/i], ['TNEB / TANGEDCO', /tangedco|tneb/i], ['PSPCL', /pspcl/i], ['UPPCL', /uppcl|dvvnl|mvvnl|pvvnl/i],
]

const AMT = '(?:rs\\.?|inr|₹)?\\s*(-?\\d[\\d,]*(?:\\.\\d{1,2})?)'
const SKIP = '(?:\\([^)\\n]{0,40}\\))?[^\\d\\n]{0,40}?'

function amount(text, labels) {
  for (const label of labels) {
    const re = new RegExp(`(?:${label})${SKIP}${AMT}`, 'ig')
    for (const m of text.matchAll(re)) {
      if (/^\s*%/.test(text.slice(m.index + m[0].length, m.index + m[0].length + 3))) continue // a rate such as 16.00%, not rupees
      const v = parseFloat(m[1].replace(/,/g, ''))
      if (!Number.isNaN(v)) return v
    }
  }
  return null
}

/** "1.374.00", "₹1,155.00", "%1,155.00" -> number. OCR often swaps the thousands comma for a dot. */
function parseMoney(tok) {
  const t = tok.replace(/\s/g, '')
  const m = t.match(/^(.*?)[.,](\d{2})$/)
  if (!m) return NaN
  return parseFloat(`${m[1].replace(/[.,]/g, '')}.${m[2]}`)
}
const MONEY_TOK = /\d{1,3}(?:[.,]\d{3})*[.,]\d{2}(?!\d)|\d+[.,]\d{2}(?!\d)/g

/**
 * Summary row used by Tata Power style bills:
 *   Current Bill Amount + Net Other Charges + Past Dues = Total Amount Before Due Date
 * The four boxes are read as one block; the maths of the bill is used to repair OCR slips (e.g. 14.00 read as 214.00).
 */
function summaryRow(text) {
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (!/current\s*bill/i.test(lines[i])) continue
    const win = lines.slice(Math.max(0, i - 1), i + 6).join('\n')
    if (!/(?:before|due\s*date|past|dues)/i.test(win)) continue
    const toks = [...win.matchAll(MONEY_TOK)].map((m) => parseMoney(m[0])).filter((v) => !Number.isNaN(v) && v > 0)
    if (toks.length < 3) continue
    const total = Math.max(...toks)
    const rest = toks.filter((_, k) => k !== toks.indexOf(total))
    if (rest.length < 2) continue
    const [cur, other0, past0] = rest.length >= 3 ? rest : [rest[0], 0, rest[1]]
    const calc = round(total - cur - past0)
    const other = calc >= 0 && Math.abs(calc - other0) > 0.5 ? calc : other0
    return { cur, other, past: past0, total }
  }
  return null
}

/**
 * Summary table printed as a header row followed by one row of values, e.g.
 *   Bill Month | Units Consumed | Current Month Bill | Net Other Charges | Previous Outstanding
 *   JUL-26       191              1828.29              4.39Cr              8.52
 * "Cr" after a number means a credit (negative). Columns are matched by their header names, in printed order.
 */
const COLS = [
  ['units', /units\s*consumed|billed\s*units/i], ['energy', /current\s*(?:month\s*)?bill|energy\s*charges?/i],
  ['other', /net\s*other|other\s*charges?/i], ['prev', /previous\s*(?:outstanding|dues?|balance)|arrears?/i],
]
function tableRow(text) {
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (!/bill\s*month/i.test(lines[i]) || !/units\s*consumed|current\s*month|previous\s*outstanding/i.test(lines[i])) continue
    const cols = COLS.map(([k, re]) => [k, lines[i].search(re)]).filter(([, p]) => p >= 0).sort((a, b) => a[1] - b[1]).map(([k]) => k)
    if (cols.length < 2) continue
    for (let j = i; j <= i + 2 && j < lines.length; j++) {
      const mm = lines[j].match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\s\/.]*(\d{2,4})\b/i)
      if (!mm) continue
      const after = lines[j].slice(mm.index + mm[0].length)
      const vals = [...after.matchAll(/(-?\d[\d,]*(?:\.\d+)?)\s*(cr|dr)?\b/gi)].map((m) => (parseFloat(m[1].replace(/,/g, '')) || 0) * (/^cr$/i.test(m[2] || '') ? -1 : 1))
      if (vals.length < cols.length) continue
      const r = { month: `${+mm[2] < 100 ? 2000 + +mm[2] : mm[2]}-${pad(MONTHS.indexOf(mm[1].toLowerCase()) + 1)}` }
      cols.forEach((k, n) => { r[k] = vals[n] })
      return r
    }
  }
  return null
}

function pad(n) { return String(n).padStart(2, '0') }

function toIso(d, mo, y) {
  let year = +y
  if (year < 100) year += 2000
  const month = typeof mo === 'string' && isNaN(+mo) ? MONTHS.indexOf(mo.slice(0, 3).toLowerCase()) + 1 : +mo
  const day = +d
  if (!month || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

const DATE_RE = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})|(\d{1,2})[\s\-]([A-Za-z]{3,9})[\s\-,.]*(\d{2,4})/g

function datesIn(str) {
  const out = []
  for (const m of str.matchAll(DATE_RE)) {
    const iso = m[1] ? toIso(m[1], m[2], m[3]) : toIso(m[4], m[5], m[6])
    if (iso) out.push(iso)
  }
  return out
}

function dateAfter(text, labels, count = 1, span = 70) {
  for (const label of labels) {
    const m = text.match(new RegExp(`(?:${label})([^\\n]{0,${span}}(?:\\n[^\\n]{0,40})?)`, 'i'))
    if (m) {
      const ds = datesIn(m[1])
      if (ds.length >= count) return ds
    }
  }
  return []
}

function monthFrom(text) {
  const m = text.match(/(?:bill(?:ing)?\s*month|month\s*of\s*bill|bill\s*for(?:\s*the)?\s*month)[^A-Za-z0-9\n]{0,6}([A-Za-z]{3,9})[\s\-,\/.]*(\d{4}|\d{2})\b/i)
  if (m) {
    const idx = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase())
    if (idx >= 0) return `${+m[2] < 100 ? 2000 + +m[2] : m[2]}-${pad(idx + 1)}`
  }
  const n = text.match(/(?:bill(?:ing)?\s*month)[^0-9\n]{0,6}(\d{1,2})[\/\-](\d{4})/i)
  if (n && +n[1] >= 1 && +n[1] <= 12) return `${n[2]}-${pad(n[1])}`
  return null
}

function clean(s) { return s.replace(/\s{2,}.*/, '').replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim() }

function nameFrom(text) {
  const m = text.match(/(?:consumer|customer)\s*name\s*[:\-]?\s*([^\n]+)/i) || text.match(/name\s*of\s*(?:the\s*)?(?:consumer|customer)\s*[:\-]?\s*([^\n]+)/i) || text.match(/^\s*name\s*[:\-]\s*([^\n]+)/im)
  if (!m) return ''
  const cut = clean(m[1]).replace(/\b(cons\w*|customer|bill|account|address|whatsapp|toll|email|mobile|phone|ca\s*no)\b.*$/i, '').replace(/[^A-Za-z .'-]/g, ' ')
  // drop stray OCR fragments (1-2 letter lowercase bits) hanging off the end of the name
  const words = cut.split(/\s+/).filter(Boolean)
  while (words.length > 1 && /^(?:[a-z]{1,2}|[.\-']+)$/.test(words[words.length - 1])) words.pop()
  return words.join(' ').trim()
}

function consumerNo(text) {
  const m = text.match(/(?:consumer|customer|account|service|con\.?)\s*(?:no\.?|number|id|#)\s*(?:\([^)\n]{0,12}\))?\s*[:\-.]?\s*([0-9A-Z][A-Z0-9 \-/]{4,20})/i) || text.match(/\bk\s*number\s*[:\-]?\s*([0-9 ]{6,})/i) || text.match(/\b[CR][AG]\s*(?:no\.?|number)\s*[:\-.]?\s*(\d[\d ]{5,14})/i)
  if (!m) return ''
  let tok = m[1].trim().split(/\s{2,}|\n/)[0]
  if (/^\d/.test(tok)) tok = tok.match(/^[\d ]+/)[0] // a number that starts with digits ends where the digits end
  return tok.replace(/\s+/g, '').slice(0, 18)
}

/**
 * Convert raw OCR / PDF text into structured bill fields.
 * Returns { fields, found } where found[field] tells the UI which values were actually detected.
 */
export function parseBillText(raw) {
  const text = raw.replace(/(\d{1,2})[.:;,\-\/](\d{1,2})[:;,.\-\/](\d{4})/g, '$1-$2-$3').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/[“”]/g, '"')
  const f = {}
  const found = {}

  f.consumerName = nameFrom(text)
  f.consumerNumber = consumerNo(text)
  const prov = PROVIDERS.find(([, re]) => re.test(text))
  f.provider = prov ? prov[0] : (text.match(/^.*(?:electric|power|vitaran|discom)[^\n]*$/im)?.[0] || '').trim().slice(0, 50)

  // dates
  let period = dateAfter(text, ['billing\\s*period', 'bill\\s*period', 'period\\s*of\\s*(?:bill|supply)', 'reading\\s*period'], 2)
  if (period.length < 2) {
    const m = text.match(/from\s*[:\-]?\s*([^\n]{6,14}?)\s*(?:to|till|-)\s*([^\n]{6,14})/i)
    if (m) { const ds = datesIn(`${m[1]} ${m[2]}`); if (ds.length >= 2) period = ds }
  }
  if (period.length < 2) {
    const m = text.match(/(\d{1,2}[./-]\d{1,2}[./-]\d{4})\s*(?:to|till|-|–)\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/i)
    if (m) { const ds = datesIn(`${m[1]} ${m[2]}`); if (ds.length >= 2) period = ds }
  }
  f.periodStart = period[0] || ''
  f.periodEnd = period[1] || ''
  f.dueDate = dateAfter(text, ['due\\s*date', 'pay(?:ment)?\\s*by', 'last\\s*date(?:\\s*of\\s*payment)?', 'pay\\s*before'], 1)[0] || ''
  const billDate = dateAfter(text, ['bill\\s*date', 'date\\s*of\\s*(?:bill|issue)', 'issue\\s*date'], 1)[0]
  f.month = monthFrom(text) || (f.periodEnd ? f.periodEnd.slice(0, 7) : billDate ? billDate.slice(0, 7) : '')

  // readings & units
  f.prevReading = amount(text, ['previous\\s*(?:meter\\s*)?reading', 'prev\\.?\\s*(?:meter\\s*)?reading', 'opening\\s*reading', 'last\\s*reading', 'old\\s*reading'])
  f.currReading = amount(text, ['current\\s*(?:meter\\s*)?reading', 'present\\s*(?:meter\\s*)?reading', 'closing\\s*reading', 'curr\\.?\\s*(?:meter\\s*)?reading', 'new\\s*reading'])
  f.units = amount(text, ['b[il1]{2,3}[e3]d\\s*un[il1]ts?', 'total\\s*units\\s*consumed', 'units\\s*consumed', 'total\\s*(?:billed\\s*)?units', 'net\\s*units', 'units\\s*billed', 'energy\\s*consumed', 'consumption\\s*\\(?\\s*kwh\\s*\\)?', 'consumption', 'metered\\s*units'])

  // charges
  f.fixedCharges = amount(text, ['fixed\\s*(?:/\\s*demand\\s*)?charges?', 'demand\\s*charges?', 'fixed\\s*charge'])
  f.energyCharges = amount(text, ['energy\\s*charges?', 'variable\\s*charges?', 'consumption\\s*charges?', 'current\\s*bill\\s*amount'])
  f.fuelCharges = amount(text, ['fuel\\s*adjustment(?:\\s*charges?)?', 'fuel\\s*(?:adj\\.?|surcharge|cost)(?:\\s*charges?)?', 'fppca', '\\bfac\\b'])
  f.duty = amount(text, ['electricity\\s*duty', 'e\\.?\\s*duty', 'duty'])
  f.otherCharges = amount(text, ['other\\s*charges?', 'misc(?:ellaneous)?\\s*charges?', 'additional\\s*charges?', 'tax\\s*on\\s*sale', 'surcharge', 'net\\s*other\\s*charges?'])
  f.previousOutstanding = amount(text, ['previous\\s*(?:outstanding|arrears?|balance|dues?)', 'arrears?', 'outstanding'])
  f.total = amount(text, ['total\\s*amount\\s*payable', 'total\\s*payable(?:\\s*amount)?', 'net\\s*(?:amount\\s*)?payable', 'amount\\s*payable', 'total\\s*bill\\s*amount', 'net\\s*bill\\s*amount', 'total\\s*amount\\s*due', 'amount\\s*due', 'total\\s*amount'])

  const tab = tableRow(text)
  if (tab) {
    if (!f.month) f.month = tab.month
    if (tab.units != null) f.units = tab.units
    if (tab.energy != null) f.energyCharges = tab.energy
    if (tab.other != null) f.otherCharges = tab.other
    if (tab.prev != null) f.previousOutstanding = tab.prev
    // the bill's own arithmetic: current + other + previous
    if (tab.energy != null) f.total = round(tab.energy + (tab.other || 0) + (tab.prev || 0))
  }
  const row = tab ? null : summaryRow(text)
  if (row) {
    f.energyCharges = row.cur; f.otherCharges = row.other; f.previousOutstanding = row.past; f.total = row.total
  }

  Object.keys(f).forEach((k) => { found[k] = f[k] !== null && f[k] !== '' && f[k] !== undefined })

  // sensible inferences
  if (f.units == null && f.prevReading != null && f.currReading != null && f.currReading >= f.prevReading) {
    f.units = round(f.currReading - f.prevReading); found.units = true; found.unitsInferred = true
  }
  if (f.total == null) {
    const parts = [f.fixedCharges, f.energyCharges, f.fuelCharges, f.duty, f.otherCharges, f.previousOutstanding]
    if (parts.some((p) => p != null)) { f.total = round(parts.reduce((s, p) => s + (p || 0), 0)); found.total = true; found.totalInferred = true }
  }
  return { fields: f, found }
}

/** Number of key fields detected (used for the extraction quality indicator). */
export const KEY_FIELDS = ['consumerNumber', 'provider', 'month', 'units', 'energyCharges', 'total']
export function extractionScore(found) {
  return Math.round((KEY_FIELDS.filter((k) => found[k]).length / KEY_FIELDS.length) * 100)
}
