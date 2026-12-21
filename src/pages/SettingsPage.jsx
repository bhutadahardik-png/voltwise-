import { useRef, useState } from 'react'
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { Button, Card, Field, Input, Notice, PageHeader } from '../components/ui'
import { download } from '../utils/exporters'
import { setEco, useEcoMode } from '../utils/ecoMode'
import { num } from '../utils/format'
import { LANGS, useLang, useT } from '../i18n'

export default function SettingsPage() {
  const t = useT()
  const { lang, setLang } = useLang()
  const s = useStore()
  const file = useRef(null)
  const [msg, setMsg] = useState(null)
  const eco = useEcoMode()
  const [rate, setRate] = useState(String(s.settings.defaultRate))
  const [co2, setCo2] = useState(String(s.settings.co2Factor ?? 0.82))

  const importFile = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const j = JSON.parse(await f.text())
      if (j.app !== 'voltwise' || !Array.isArray(j.bills)) throw new Error(t('This is not a VoltWise backup file.'))
      s.importData({ bills: j.bills, appliances: j.appliances || [], daily: j.daily || [], tariffs: j.tariffs?.length ? j.tariffs : s.tariffs, household: j.household || s.household, usingSample: false })
      setMsg({ tone: 'ok', text: t('Imported {n} bills.', { n: j.bills.length }) })
    } catch (err) { setMsg({ tone: 'error', text: err.message || t('Could not read file.') }) }
  }
  const saveRate = () => { const n = +rate; if (isNaN(n) || n <= 0 || n > 100) return setMsg({ tone: 'error', text: t('Enter a rate between 0 and 100.') }); s.setSettings({ defaultRate: n }); setMsg({ tone: 'ok', text: t('Default rate saved.') }) }

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage app data stored in your browser." />
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Language" subtitle="Choose the language used across the app.">
          <div className="flex flex-wrap gap-2">
            {LANGS.map((l) => <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code} className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${lang === l.code ? 'border-brand-600 bg-brand-600 text-white' : 'border-[#cfdad9] bg-white hover:bg-[#f3f7f7]'}`}>{l.native}</button>)}
          </div>
          <p className="mt-3 text-xs text-muted">{t('Tap the speaker to hear the page read aloud in your chosen language. Useful if reading is difficult.')}</p>
        </Card>
        <Card title="Eco mode (battery saver)" subtitle="Pauses 3D scenes and decorative animation to use less power">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="text-sm">{eco ? t('Eco mode is ON') : t('Eco mode is OFF')}<span className="block text-xs text-muted">{t('Charts, calculations and all features keep working. It also switches on automatically once if your battery is low and not charging.')}</span></span>
            <input type="checkbox" role="switch" checked={eco} onChange={(e) => setEco(e.target.checked)} className="h-5 w-10 accent-emerald-600" aria-label="Eco mode" />
          </label>
        </Card>
        <Card title="Stored data" subtitle="Saved in this browser’s LocalStorage. Clearing browser data erases it.">
          <ul className="space-y-1 text-sm"><li>{t('Bills:')} <b>{s.bills.length}</b></li><li>{t('Daily readings:')} <b>{s.daily.length}</b></li><li>{t('Tariffs:')} <b>{s.tariffs.length}</b></li><li>{t('Members:')} <b>{s.household.members.length}</b></li></ul>
          <p className="mt-2 text-xs text-muted">{t('Approx. size:')} {num(new Blob([JSON.stringify(s.bills) + JSON.stringify(s.appliances) + JSON.stringify(s.daily)]).size / 1024, 1)} KB</p>
        </Card>
        <Card title="Backup & restore">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Download} onClick={() => download('voltwise-backup.json', JSON.stringify({ app: 'voltwise', exportedAt: new Date().toISOString(), bills: s.bills, appliances: s.appliances, daily: s.daily, tariffs: s.tariffs, household: s.household }, null, 2), 'application/json')}>Export backup</Button>
            <Button variant="secondary" icon={Upload} onClick={() => file.current?.click()}>Import backup</Button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={importFile} />
          </div>
        </Card>
        <Card title="Reset" subtitle="These actions cannot be undone.">
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" icon={Trash2} onClick={() => { if (window.confirm(t('Delete ALL bills, appliances and readings? This cannot be undone.'))) { s.clearAll(); setMsg({ tone: 'ok', text: t('All data cleared. You can start fresh by uploading a bill.') }) } }}>Clear all data</Button>
          </div>
        </Card>
      </div>
      <p className="mt-6 text-xs text-muted">{t('VoltWise runs entirely in your browser. No data is sent to any server; OCR runs from files bundled with the app.')}</p>
    </>
  )
}
