import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Database, Download, FileJson, FileSpreadsheet, FileText, Printer, UploadCloud } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { Button, Card, EmptyState, Field, PageHeader, Select, Tabs } from '../components/ui'
import ReportPreview from '../components/reports/ReportPreview'
import { buildReportData } from '../utils/reportData'
import { generateReportPdf, reportFileName } from '../services/pdfReport'
import { sortBills } from '../utils/analytics'
import { BILL_COLUMNS, download, toCsv } from '../utils/exporters'
import { applianceKwh } from '../utils/analytics'
import { inr, monthLabel } from '../utils/format'

export default function Reports() {
  const state = useStore()
  const sorted = useMemo(() => sortBills(state.bills), [state.bills])
  const [billId, setBillId] = useState('')
  const [kind, setKind] = useState('full')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { if (sorted.length && !sorted.some((b) => b.id === billId)) setBillId(sorted[sorted.length - 1].id) }, [sorted, billId])
  const data = useMemo(() => (billId ? buildReportData(state, billId) : null), [state, billId])

  const pdf = () => {
    setBusy(true); setError('')
    try { generateReportPdf(data, kind).save(reportFileName(data, kind)) } catch (e) { console.error(e); setError('Could not generate the PDF: ' + e.message) } finally { setBusy(false) }
  }

  const exportAll = () => download('voltwise-backup.json', JSON.stringify({ app: 'voltwise', exportedAt: new Date().toISOString(), bills: state.bills, appliances: state.appliances, daily: state.daily, tariffs: state.tariffs, household: state.household }, null, 2), 'application/json')

  return (
    <>
      <PageHeader title="Reports & Downloads" subtitle="Generate a bill statement or an analysis report, then download, print or export your data." />
      {!data ? (
        <EmptyState icon={FileText} title="No bills to report on" text="Save a bill first and a report will be generated from it." action={<Link to="/upload"><Button icon={UploadCloud}>Upload bill</Button></Link>} />
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-60"><Field label="Bill"><Select value={billId} onChange={(e) => setBillId(e.target.value)}>{[...sorted].reverse().map((b) => <option key={b.id} value={b.id}>{monthLabel(b.month)} – {inr(b.total)}</option>)}</Select></Field></div>
              <div><div className="label">Report type</div><Tabs value={kind} onChange={setKind} tabs={[{ id: 'full', label: 'Bill + analysis' }, { id: 'statement', label: 'Bill statement' }, { id: 'analysis', label: 'Analysis only' }]} /></div>
              <div className="ml-auto flex gap-2">
                <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
                <Button icon={Download} onClick={pdf} disabled={busy}>{busy ? 'Generating…' : 'Download PDF'}</Button>
              </div>
            </div>
            {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
          </Card>
          <div className="mt-4"><ReportPreview d={data} kind={kind} /></div>
        </>
      )}

      <Card className="mt-6" title="Export your data" subtitle="Everything stays on your device; exports are files you download.">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={FileSpreadsheet} disabled={!state.bills.length} onClick={() => download('voltwise-bills.csv', toCsv(sortBills(state.bills), BILL_COLUMNS), 'text/csv')}>Bills (CSV)</Button>
          <Button variant="secondary" icon={FileSpreadsheet} disabled={!state.appliances.length} onClick={() => download('voltwise-appliances.csv', toCsv(state.appliances, [{ label: 'Name', value: 'name' }, { label: 'Category', value: 'category' }, { label: 'Quantity', value: 'quantity' }, { label: 'Watts', value: 'watts' }, { label: 'Hours/day', value: 'hours' }, { label: 'Days/month', value: 'days' }, { label: 'kWh/month', value: (a) => applianceKwh(a).toFixed(2) }]), 'text/csv')}>Appliances (CSV)</Button>
          <Button variant="secondary" icon={FileJson} onClick={exportAll}>Full backup (JSON)</Button>
          <Link to="/settings"><Button variant="secondary" icon={Database}>Import / reset data</Button></Link>
        </div>
      </Card>
    </>
  )
}
