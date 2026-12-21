import { useState } from 'react'
import { Calculator, Save } from 'lucide-react'
import { Button, Field, Input, Select, cx } from './ui'
import { round } from '../utils/format'

export const EMPTY_BILL = {
  consumerName: '', consumerNumber: '', provider: '', month: '', periodStart: '', periodEnd: '',
  prevReading: '', currReading: '', units: '', fixedCharges: '', energyCharges: '', fuelCharges: '',
  duty: '', otherCharges: '', previousOutstanding: '', total: '', dueDate: '', status: 'unpaid',
}

const NUMS = ['prevReading', 'currReading', 'units', 'fixedCharges', 'energyCharges', 'fuelCharges', 'duty', 'otherCharges', 'previousOutstanding', 'total']

export function toFormValues(b) {
  const o = { ...EMPTY_BILL, ...b }
  NUMS.forEach((k) => { o[k] = o[k] == null ? '' : String(o[k]) })
  return o
}

export function validateBill(v) {
  const e = {}
  if (!v.consumerName.trim()) e.consumerName = 'Required'
  if (!v.month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(v.month)) e.month = 'Pick the billing month'
  NUMS.forEach((k) => {
    if (v[k] !== '' && (isNaN(Number(v[k])) || (Number(v[k]) < 0 && k !== 'otherCharges'))) e[k] = k === 'otherCharges' ? 'Enter a valid number' : 'Enter a valid non-negative number' // other charges can be a credit
  })
  if (v.units === '' || isNaN(Number(v.units))) e.units = 'Units consumed is required'
  else if (Number(v.units) <= 0) e.units = 'Must be greater than 0'
  if (v.total === '' || isNaN(Number(v.total))) e.total = 'Total payable is required'
  else if (Number(v.total) <= 0) e.total = 'Must be greater than 0'
  if (v.prevReading !== '' && v.currReading !== '' && Number(v.currReading) < Number(v.prevReading)) e.currReading = 'Cannot be less than previous reading'
  if (v.periodStart && v.periodEnd && v.periodEnd < v.periodStart) e.periodEnd = 'End is before start'
  return e
}

export function formToBill(v, extra = {}) {
  const b = { ...v, ...extra }
  NUMS.forEach((k) => { b[k] = v[k] === '' ? 0 : round(Number(v[k])) })
  b.consumerName = v.consumerName.trim()
  b.consumerNumber = v.consumerNumber.trim()
  b.provider = v.provider.trim()
  return b
}

// Defined at module level: a component declared inside BillForm is re-created on every keystroke, which remounts the inputs and drops focus.
const Group = ({ title, children }) => (
  <fieldset className="rounded-xl border border-line p-4">
    <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">{title}</legend>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
  </fieldset>
)

/**
 * Bill verification / edit form. `found` marks fields the extractor detected;
 * undetected fields are highlighted so users know what to double-check.
 */
export default function BillForm({ initial, found, submitLabel = 'Save bill', onSubmit, onCancel }) {
  const [v, setV] = useState(() => toFormValues(initial || EMPTY_BILL))
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }))
  const warn = (k) => found && !found[k] && (v[k] === '' || v[k] == null)

  const field = (k, label, props = {}) => (
    <Field label={label} error={errors[k]} hint={warn(k) ? 'Not detected – please fill in' : props.hint}>
      <Input value={v[k]} onChange={set(k)} error={errors[k]} className={cx(warn(k) && !errors[k] && 'border-amber-400 bg-amber-50/50')} {...props} hint={undefined} />
    </Field>
  )

  const autoCalc = () => {
    setV((s) => {
      const n = { ...s }
      if (s.prevReading !== '' && s.currReading !== '' && Number(s.currReading) >= Number(s.prevReading)) n.units = String(round(Number(s.currReading) - Number(s.prevReading)))
      const t = ['fixedCharges', 'energyCharges', 'fuelCharges', 'duty', 'otherCharges', 'previousOutstanding'].reduce((a, k) => a + (Number(s[k]) || 0), 0)
      if (t > 0) n.total = String(round(t))
      return n
    })
  }

  const submit = (e) => {
    e.preventDefault()
    const errs = validateBill(v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSubmit(formToBill(v))
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Group title="Consumer & provider">
        {field('consumerName', 'Consumer name')}
        {field('consumerNumber', 'Consumer number')}
        {field('provider', 'Electricity provider', { list: 'providers' })}
        <datalist id="providers">{['Adani Electricity', 'Tata Power', 'BEST', 'MSEDCL', 'BSES', 'Torrent Power'].map((p) => <option key={p} value={p} />)}</datalist>
      </Group>
      <Group title="Billing period">
        {field('month', 'Billing month', { type: 'month' })}
        {field('periodStart', 'Period start', { type: 'date' })}
        {field('periodEnd', 'Period end', { type: 'date' })}
        {field('dueDate', 'Due date', { type: 'date' })}
        <Field label="Payment status">
          <Select value={v.status} onChange={set('status')}><option value="unpaid">Unpaid</option><option value="paid">Paid</option></Select>
        </Field>
      </Group>
      <Group title="Meter & consumption">
        {field('prevReading', 'Previous reading', { inputMode: 'decimal' })}
        {field('currReading', 'Current reading', { inputMode: 'decimal' })}
        {field('units', 'Units consumed (kWh)', { inputMode: 'decimal' })}
      </Group>
      <Group title="Charges (₹)">
        {field('fixedCharges', 'Fixed charges', { inputMode: 'decimal' })}
        {field('energyCharges', 'Energy charges', { inputMode: 'decimal' })}
        {field('fuelCharges', 'Fuel adjustment charges', { inputMode: 'decimal' })}
        {field('duty', 'Electricity duty', { inputMode: 'decimal' })}
        {field('otherCharges', 'Other charges', { inputMode: 'decimal' })}
        {field('previousOutstanding', 'Previous outstanding', { inputMode: 'decimal' })}
        {field('total', 'Total payable amount', { inputMode: 'decimal' })}
      </Group>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="secondary" icon={Calculator} onClick={autoCalc}>Auto-calculate units & total</Button>
        <div className="flex gap-2">
          {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>}
          <Button type="submit" icon={Save}>{submitLabel}</Button>
        </div>
      </div>
      {Object.keys(errors).length > 0 && <p className="text-sm font-medium text-red-600">Please fix the highlighted fields.</p>}
    </form>
  )
}
