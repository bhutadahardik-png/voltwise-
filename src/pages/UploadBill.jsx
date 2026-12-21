import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, FileImage, Loader2, PencilLine, RotateCcw, ScanText, UploadCloud, Wand2, Download } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { Badge, Button, Card, Notice, PageHeader, ProgressBar } from '../components/ui'
import BillForm from '../components/BillForm'
import { extractText, pdfPreview, validateFile } from '../services/ocr'
import { extractionScore, parseBillText } from '../services/billParser'
import { billTotals } from '../utils/analytics'
import { confetti } from '../utils/confetti'
import { addMonths, monthLabel } from '../utils/format'

export default function UploadBill() {
  const { bills, saveBill, household } = useStore()
  const nav = useNavigate()
  const inputRef = useRef(null)
  const [drag, setDrag] = useState(false)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState({ stage: '', progress: 0 })
  const [error, setError] = useState('')
  const [result, setResult] = useState(null) // { fields, found, text, method, confidence }
  const [manual, setManual] = useState(false)
  const [showRaw, setShowRaw] = useState(false)

  const reset = () => { setFile(null); setPreview(null); setResult(null); setError(''); setManual(false); setBusy(false); setProg({ stage: '', progress: 0 }) }

  const process = useCallback(async (f) => {
    reset()
    const err = validateFile(f)
    if (err) { setError(err); return }
    setFile(f)
    setBusy(true)
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) setPreview(await pdfPreview(f).catch(() => null))
      else setPreview(URL.createObjectURL(f))
      const r = await extractText(f, setProg, (t) => extractionScore(parseBillText(t).found) >= 100)
      if (!r.text || r.text.replace(/\s/g, '').length < 20) throw new Error('No readable text was found in this file. Try a clearer, higher-resolution image, or enter the details manually.')
      const parsed = parseBillText(r.text)
      setResult({ ...parsed, text: r.text, method: r.method, confidence: r.confidence })
    } catch (e) {
      console.error(e)
      setError(e?.message || 'Could not read this file.')
    } finally { setBusy(false) }
  }, [])

  const onDrop = (e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) process(f) }

  const nextMonth = (() => { const { latest } = billTotals(bills); return latest ? addMonths(latest.month, 1) : '2027-01' })()

  const save = (b) => {
    const dup = bills.find((x) => x.month === b.month)
    if (dup && !window.confirm(`A bill for ${monthLabel(b.month)} already exists. Replace it with this one?`)) return
    saveBill({ ...b, id: dup?.id, source: manual ? 'manual' : 'ocr', sample: false, fileName: file?.name || null, createdAt: new Date().toISOString() })
    confetti()
    nav('/bills')
  }

  const q = result ? extractionScore(result.found) : 0
  const showForm = manual || result

  return (
    <>
      <PageHeader title="Upload Electricity Bill" subtitle="Drop a PDF or photo of your bill. VoltWise reads it in your browser — nothing is uploaded to any server." />

      {!showForm && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
              onClick={() => !busy && inputRef.current?.click()} role="button" tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
              className={`flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white px-6 py-10 text-center transition-colors ${drag ? 'border-brand-500 bg-brand-50' : 'border-[#b9cbc9] hover:border-brand-500'}`}
            >
              <input ref={inputRef} type="file" hidden accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) process(f) }} />
              {busy ? (
                <div className="w-full max-w-sm">
                  <Loader2 className="mx-auto mb-3 animate-spin text-brand-600" size={32} />
                  <p className="text-sm font-semibold">{prog.stage || 'Working…'}</p>
                  <p className="mb-3 text-xs text-muted">{file?.name}.</p>
                  <ProgressBar value={Math.round((prog.progress || 0) * 100)} />
                </div>
              ) : (
                <>
                  <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600"><UploadCloud size={28} /></span>
                  <h3 className="text-lg font-semibold">Drag & drop your electricity bill</h3>
                  <p className="mt-1 text-sm text-muted">or click to browse · PDF, JPG, JPEG, PNG · up to 15 MB</p>
                </>
              )}
            </div>
            {error && <Notice tone="error" className="mt-3">{error}</Notice>}
            {preview && busy && <img src={preview} alt="Bill preview" className="mx-auto mt-4 max-h-72 rounded-lg border border-line" />}
            <div className="mt-3 text-right"><Button variant="ghost" icon={PencilLine} onClick={() => { reset(); setManual(true) }}>Enter bill details manually</Button></div>
          </div>

          <div className="space-y-4">
            <Card title="How it works">
              <ol className="space-y-2.5 text-sm">
                {[[UploadCloud, 'Upload a bill file'], [ScanText, 'PDF.js / Tesseract.js read the text'], [Wand2, 'Fields are detected automatically'], [PencilLine, 'You verify and correct, then save']].map(([I, t], i) => (
                  <li key={i} className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-50 text-brand-600"><I size={15} /></span>{t}</li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      )}

      {showForm && (
        <div className="grid gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:order-2">
            <Card title={result ? 'Extraction summary' : 'Manual entry'}>
              {result ? (
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between"><span className="text-muted">Method</span><span className="text-right font-medium">{result.method}</span></div>
                  <div className="flex items-center justify-between"><span className="text-muted">Key fields detected</span><Badge tone={q >= 80 ? 'green' : q >= 50 ? 'amber' : 'red'}>{q}%</Badge></div>
                  {result.confidence != null && <div className="flex items-center justify-between"><span className="text-muted">OCR confidence</span><span className="font-medium">{Math.round(result.confidence)}%</span></div>}
                  {result.found.unitsInferred && <Notice tone="info">Units were calculated from the meter readings.</Notice>}
                  {result.found.totalInferred && <Notice tone="warn">Total was summed from the charges — please verify it against the bill.</Notice>}
                  {q < 80 && <Notice tone="warn">Some fields were not detected. Amber fields need your input.</Notice>}
                  <button className="text-xs font-medium text-brand-600" onClick={() => setShowRaw((s) => !s)}>{showRaw ? 'Hide' : 'Show'} raw extracted text</button>
                  {showRaw && <pre className="max-h-64 overflow-auto rounded-lg bg-[#f3f7f7] p-3 text-[11px] leading-relaxed whitespace-pre-wrap">{result.text}</pre>}
                </div>
              ) : <p className="text-sm text-muted">Fill in the details from your paper bill. All fields stay on this device.</p>}
              <Button className="mt-4 w-full" variant="secondary" icon={RotateCcw} onClick={reset}>Start over</Button>
            </Card>
            {preview && <Card title="Uploaded bill" pad={false}><img src={preview} alt="Uploaded bill" className="max-h-[420px] w-full rounded-b-[14px] object-contain" /></Card>}
          </div>
          <div className="xl:col-span-2 xl:order-1">
            <Card title="Verify bill details" subtitle="Check every value against your bill. Correct any OCR mistakes before saving.">
              <BillForm
                initial={result
                  ? Object.fromEntries(Object.entries(result.fields).filter(([, v]) => v != null))
                  : { consumerName: household.members[0]?.name || '', provider: household.provider }}
                found={result?.found} submitLabel="Save bill" onSubmit={save} onCancel={reset}
              />
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
