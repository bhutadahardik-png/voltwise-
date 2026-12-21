import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Download, Eye, FileText, Pencil, Search, Trash2, UploadCloud, Undo2 } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, SampleTag, Select, Table } from '../components/ui'
import BillForm from '../components/BillForm'
import { inr, monthLabel, num, dateLabel } from '../utils/format'
import { BILL_COLUMNS, download, toCsv } from '../utils/exporters'

export default function MyBills() {
  const { bills, saveBill, deleteBill, deleteBills } = useStore()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [provider, setProvider] = useState('all')
  const [year, setYear] = useState('all')
  const [sort, setSort] = useState('month-desc')
  const [sel, setSel] = useState([])
  const [edit, setEdit] = useState(null)
  const [view, setView] = useState(null)

  const providers = [...new Set(bills.map((b) => b.provider).filter(Boolean))]
  const years = [...new Set(bills.map((b) => b.month.slice(0, 4)))].sort().reverse()

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const list = bills.filter((b) =>
      (status === 'all' || b.status === status) && (provider === 'all' || b.provider === provider) && (year === 'all' || b.month.startsWith(year)) &&
      (!t || [b.consumerName, b.consumerNumber, b.provider, b.month, monthLabel(b.month), b.fileName].some((x) => (x || '').toLowerCase().includes(t))))
    const [k, dir] = sort.split('-')
    const val = { month: (b) => b.month, total: (b) => b.total, units: (b) => b.units }[k]
    return list.sort((a, b) => (val(a) > val(b) ? 1 : -1) * (dir === 'asc' ? 1 : -1))
  }, [bills, q, status, provider, year, sort])

  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const allSel = rows.length > 0 && rows.every((r) => sel.includes(r.id))

  if (!bills.length) return (
    <>
      <PageHeader title="My Bills" subtitle="Your electricity bill history and documents." />
      <EmptyState icon={FileText} title="No bills saved" text="Upload a bill or enter one manually to start building your history." action={<Link to="/upload"><Button icon={UploadCloud}>Add a bill</Button></Link>} />
    </>
  )

  return (
    <>
      <PageHeader title="My Bills" subtitle={`${bills.length} bills in your history. Search, filter, edit or export them.`}>
        <Button variant="secondary" icon={Download} onClick={() => download('voltwise-bills.csv', toCsv(rows, BILL_COLUMNS), 'text/csv')}>Export CSV</Button>
        <Link to="/upload"><Button icon={UploadCloud}>Add bill</Button></Link>
      </PageHeader>

      <Card pad={false}>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input className="!pl-10" placeholder="Search month, consumer, provider, file…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bills" />
          </div>
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All status</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option></Select>
          <Select className="!w-auto" value={provider} onChange={(e) => setProvider(e.target.value)}><option value="all">All providers</option>{providers.map((p) => <option key={p}>{p}</option>)}</Select>
          <Select className="!w-auto" value={year} onChange={(e) => setYear(e.target.value)}><option value="all">All years</option>{years.map((y) => <option key={y}>{y}</option>)}</Select>
          <Select className="!w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="month-desc">Newest first</option><option value="month-asc">Oldest first</option><option value="total-desc">Highest bill</option><option value="units-desc">Highest units</option><option value="total-asc">Lowest bill</option>
          </Select>
          {sel.length > 0 && <Button variant="danger" icon={Trash2} onClick={() => { if (window.confirm(`Delete ${sel.length} selected bill(s)?`)) { deleteBills(sel); setSel([]) } }}>Delete {sel.length}</Button>}
        </div>

        {rows.length === 0 ? <div className="p-8 text-center text-sm text-muted">No bills match your filters.</div> : (
          <Table head={[<input key="c" type="checkbox" checked={allSel} onChange={() => setSel(allSel ? [] : rows.map((r) => r.id))} aria-label="Select all" />, 'Month', 'Provider', 'Units', 'Total', 'Due', 'Status', 'Source', { label: 'Actions', right: true }]}>
            {rows.map((b) => (
              <tr key={b.id} className="hover:bg-[#f7fafa]">
                <td className="td"><input type="checkbox" checked={sel.includes(b.id)} onChange={() => toggle(b.id)} aria-label={`Select ${b.month}`} /></td>
                <td className="td font-medium"><div className="flex items-center gap-1.5">{monthLabel(b.month)} {b.sample && <SampleTag />}</div><div className="text-xs text-muted">{b.consumerName}</div></td>
                <td className="td">{b.provider || '—'}</td>
                <td className="td">{num(b.units)} kWh</td>
                <td className="td font-semibold">{inr(b.total)}</td>
                <td className="td">{dateLabel(b.dueDate)}</td>
                <td className="td"><Badge tone={b.status === 'paid' ? 'green' : 'amber'}>{b.status === 'paid' ? 'Paid' : 'Unpaid'}</Badge></td>
                <td className="td text-xs text-muted">{b.source === 'ocr' ? 'OCR upload' : b.source === 'manual' ? 'Manual' : 'Sample'}{b.fileName && <div className="max-w-[140px] truncate">{b.fileName}</div>}</td>
                <td className="td">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" icon={Eye} onClick={() => setView(b)} aria-label="View" title="View" />
                    <Button size="sm" variant="ghost" icon={b.status === 'paid' ? Undo2 : CheckCircle2} onClick={() => saveBill({ ...b, status: b.status === 'paid' ? 'unpaid' : 'paid' })} title={b.status === 'paid' ? 'Mark unpaid' : 'Mark paid'} aria-label="Toggle paid" />
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(b)} title="Edit" aria-label="Edit" />
                    <Button size="sm" variant="ghost" icon={Trash2} className="hover:!text-red-600" onClick={() => { if (window.confirm(`Delete the ${monthLabel(b.month)} bill?`)) deleteBill(b.id) }} title="Delete" aria-label="Delete" />
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={`Edit bill – ${edit ? monthLabel(edit.month) : ''}`} wide>
        {edit && <BillForm initial={edit} submitLabel="Update bill" onCancel={() => setEdit(null)} onSubmit={(b) => { saveBill({ ...edit, ...b, sample: false }); setEdit(null) }} />}
      </Modal>

      <Modal open={!!view} onClose={() => setView(null)} title={view ? `${monthLabel(view.month)} bill` : ''}>
        {view && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {[['Consumer', view.consumerName], ['Consumer no.', view.consumerNumber], ['Provider', view.provider], ['Period', `${dateLabel(view.periodStart)} – ${dateLabel(view.periodEnd)}`],
              ['Previous reading', view.prevReading], ['Current reading', view.currReading], ['Units', `${num(view.units)} kWh`], ['Fixed charges', inr(view.fixedCharges, 2)],
              ['Energy charges', inr(view.energyCharges, 2)], ['Fuel adjustment', inr(view.fuelCharges, 2)], ['Electricity duty', inr(view.duty, 2)], ['Other charges', inr(view.otherCharges, 2)],
              ['Previous outstanding', inr(view.previousOutstanding, 2)], ['Total payable', inr(view.total, 2)], ['Due date', dateLabel(view.dueDate)], ['File', view.fileName || '—']].map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="font-medium">{v || '—'}</dd></div>
            ))}
          </dl>
        )}
      </Modal>
    </>
  )
}
