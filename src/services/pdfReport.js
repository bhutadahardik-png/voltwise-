import { jsPDF } from 'jspdf'
import { dateLabel, monthLong, monthLabel } from '../utils/format'

// jsPDF's built-in fonts have no ₹ glyph, so the PDF uses "Rs." instead.
const rs = (n, d = 2) => 'Rs. ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })
const nm = (n, d = 0) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })

const BRAND = [15, 118, 110]
const INK = [15, 31, 30]
const MUTED = [91, 107, 106]
const LINE = [227, 234, 233]

class Doc {
  constructor() {
    this.pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    this.y = 18
    this.w = 210
    this.m = 15
  }
  ensure(h) { if (this.y + h > 280) { this.pdf.addPage(); this.y = 18 } }
  text(t, x, y, o = {}) {
    const p = this.pdf
    p.setFont('helvetica', o.bold ? 'bold' : 'normal').setFontSize(o.size || 10).setTextColor(...(o.color || INK))
    p.text(String(t), x, y, o.align ? { align: o.align } : undefined)
  }
  header(title, subtitle) {
    const p = this.pdf
    p.setFillColor(...BRAND).rect(0, 0, this.w, 30, 'F')
    this.text('VoltWise', this.m, 13, { bold: true, size: 18, color: [255, 255, 255] })
    this.text(title, this.m, 21, { size: 11, color: [255, 255, 255] })
    this.text(subtitle, this.w - this.m, 21, { size: 9, color: [211, 243, 238], align: 'right' })
    this.y = 40
  }
  section(title, tag) {
    this.ensure(14)
    this.pdf.setDrawColor(...BRAND).setLineWidth(0.5).line(this.m, this.y, this.w - this.m, this.y)
    this.text(title, this.m, this.y + 6, { bold: true, size: 11, color: BRAND })
    if (tag) this.text(tag, this.w - this.m, this.y + 6, { size: 8, color: MUTED, align: 'right' })
    this.y += 11
  }
  kv(pairs, cols = 2) {
    const colW = (this.w - 2 * this.m) / cols
    const rows = Math.ceil(pairs.length / cols)
    this.ensure(rows * 6 + 2)
    pairs.forEach(([k, v], i) => {
      const x = this.m + (i % cols) * colW
      const y = this.y + Math.floor(i / cols) * 6
      this.text(k, x, y, { size: 8.5, color: MUTED })
      this.text(v || '—', x + colW * 0.42, y, { size: 9.5, bold: true })
    })
    this.y += rows * 6 + 3
  }
  table(head, rows, widths, opts = {}) {
    const p = this.pdf
    const total = this.w - 2 * this.m
    const cw = widths.map((w) => (w / widths.reduce((a, b) => a + b, 0)) * total)
    const draw = (cells, isHead, bold) => {
      let x = this.m
      if (isHead) p.setFillColor(238, 243, 242).rect(this.m, this.y - 4.5, total, 6.5, 'F')
      cells.forEach((c, i) => {
        const right = i > 0 && opts.rightFrom != null && i >= opts.rightFrom
        const s = String(c ?? '')
        const fit = p.splitTextToSize(s, cw[i] - 3)[0]
        this.text(fit, right ? x + cw[i] - 1.5 : x + 1.5, this.y, { size: 8.5, bold: isHead || bold, color: isHead ? MUTED : INK, align: right ? 'right' : undefined })
        x += cw[i]
      })
      p.setDrawColor(...LINE).setLineWidth(0.2).line(this.m, this.y + 2, this.m + total, this.y + 2)
      this.y += 6.5
    }
    this.ensure(14)
    draw(head, true)
    rows.forEach((r, i) => {
      this.ensure(8)
      draw(r.cells || r, false, r.bold)
    })
    this.y += 3
  }
  para(t, o = {}) {
    const lines = this.pdf.splitTextToSize(t, this.w - 2 * this.m - (o.indent || 0))
    this.ensure(lines.length * 4.6 + 2)
    lines.forEach((l, i) => this.text(l, this.m + (o.indent || 0), this.y + i * 4.6, { size: o.size || 9.5, color: o.color, bold: o.bold }))
    this.y += lines.length * 4.6 + 2
  }
  note(t) {
    const lines = this.pdf.splitTextToSize(t, this.w - 2 * this.m - 6)
    const h = lines.length * 4.2 + 4
    this.ensure(h + 2)
    this.pdf.setFillColor(255, 247, 224).roundedRect(this.m, this.y - 3, this.w - 2 * this.m, h, 1.5, 1.5, 'F')
    lines.forEach((l, i) => this.text(l, this.m + 3, this.y + 1 + i * 4.2, { size: 8.5, color: [120, 80, 0] }))
    this.y += h + 2
  }
  footer(label) {
    const n = this.pdf.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      this.pdf.setPage(i)
      this.text(label, this.m, 290, { size: 7.5, color: MUTED })
      this.text(`Page ${i} of ${n}`, this.w - this.m, 290, { size: 7.5, color: MUTED, align: 'right' })
    }
  }
}

const NOT_OFFICIAL = 'This document is a VoltWise-generated summary prepared from user-provided bill data. It is NOT an official electricity bill and must not be used for payment or legal purposes.'
const ESTIMATE_NOTE = 'Appliance figures, comparisons, predictions and recommendations below are VoltWise estimates calculated from user-entered data. They are not measured values.'

function statement(d, D) {
  const { bill: b, household: h } = d
  D.section('1. Household & consumer details', 'From uploaded bill / your profile')
  D.kv([['Household', h.name], ['Consumer name', b.consumerName], ['Consumer no.', b.consumerNumber], ['Provider', b.provider || h.provider], ['Address', h.address], ['City', h.city]])
  D.section('2. Billing period', 'From original bill')
  D.kv([['Bill month', monthLong(b.month)], ['Days', `${d.days}`], ['Period start', dateLabel(b.periodStart)], ['Period end', dateLabel(b.periodEnd)], ['Due date', dateLabel(b.dueDate)], ['Status', b.status === 'paid' ? 'Paid' : 'Unpaid']])
  D.section('3. Meter reading information', 'From original bill')
  D.kv([['Previous reading', nm(b.prevReading)], ['Current reading', nm(b.currReading)], ['Units consumed', `${nm(b.units)} kWh`], ['Avg. per day', `${nm(d.dailyAvg, 1)} kWh`]])
  D.section('4-7. Charges & total payable', 'From original bill')
  D.table(['Description', 'Amount'], [
    ['Fixed charges', rs(b.fixedCharges)], ['Energy charges', rs(b.energyCharges)], ['Fuel adjustment charges', rs(b.fuelCharges)], ['Electricity duty', rs(b.duty)],
    ['Other charges', rs(b.otherCharges)], ['Previous outstanding', rs(b.previousOutstanding)], { cells: ['TOTAL PAYABLE', rs(b.total)], bold: true },
  ], [3, 1.4], { rightFrom: 1 })
}

function analysis(d, D) {
  const { bill: b } = d
  D.section('8. Appliance-wise estimated consumption', 'VoltWise estimate')
  if (d.appliances.items.length) {
    D.table(['Appliance', 'Qty', 'Watts', 'kWh / month', 'Share', 'Est. cost'], d.appliances.items.slice(0, 12).map((a) => [a.name, a.quantity, a.watts, nm(a.kwh, 1), `${a.share.toFixed(1)}%`, rs(a.cost, 0)]), [3.2, 0.7, 0.9, 1.2, 0.9, 1.2], { rightFrom: 1 })
    D.para(`Inventory total: ${nm(d.appliances.total, 1)} kWh/month (bill shows ${nm(b.units)} kWh). Costs use ${rs(d.rate)} per kWh.`, { size: 8.5, color: MUTED })
  } else D.para('No appliances recorded.')
  D.section('9. Monthly comparison', 'VoltWise analysis')
  D.table(['Month', 'Units (kWh)', 'Energy', 'Total'], d.history.map((x) => ({ cells: [monthLabel(x.month), nm(x.units), rs(x.energyCharges, 0), rs(x.total, 0)], bold: x.id === b.id })), [1.4, 1.2, 1.2, 1.2], { rightFrom: 1 })
  d.explanation.forEach((t) => D.para('• ' + t, { size: 9, indent: 2 }))
  D.section('10. Consumption analysis', 'VoltWise analysis')
  D.kv([['This bill', `${nm(b.units)} kWh`], ['Your average', `${nm(d.avgUnits)} kWh`], ['Avg. monthly bill', rs(d.avgBill, 0)], ['Efficiency score', d.score ? `${d.score.score}/100 (${d.score.grade})` : '—']])
  if (d.anomalies.length) d.anomalies.forEach((a) => D.para(`[${a.severity.toUpperCase()}] ${a.title}. ${a.explanation}`, { size: 8.8, indent: 2 }))
  else D.para('No unusual consumption detected.', { size: 9 })
  D.section('11. Saving recommendations', 'VoltWise estimate')
  if (d.recommendations.length) D.table(['Priority', 'Recommended action', 'kWh saved', 'Saving / mo'], d.recommendations.map((r) => [r.priority, r.action, nm(r.units, 1), rs(r.money, 0)]), [0.9, 4.6, 0.9, 1.1], { rightFrom: 2 })
  else D.para('No recommendations available.')
}

export function generateReportPdf(d, kind = 'full') {
  const D = new Doc()
  const title = kind === 'statement' ? 'Electricity Bill Statement' : kind === 'analysis' ? 'Electricity Analysis Report' : 'Electricity Bill & Analysis Report'
  D.header(title, `${monthLong(d.bill.month)} · generated ${dateLabel(d.generatedAt.slice(0, 10))}`)
  D.note(NOT_OFFICIAL)
  if (kind !== 'analysis') statement(d, D)
  if (kind !== 'statement') {
    if (kind === 'full') D.y += 2
    D.note(ESTIMATE_NOTE)
    analysis(d, D)
  }
  D.footer(`VoltWise · ${d.household.name} · ${title}`)
  return D.pdf
}

export const reportFileName = (d, kind) => `voltwise-${kind}-${d.bill.month}.pdf`
