import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Home, Pencil, Plug, Plus, Trash2, User } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { Badge, Button, Card, Field, Input, Modal, Notice, PageHeader, SampleTag, Select, StatCard, Table } from '../components/ui'
import { inr, monthLabel, num } from '../utils/format'

const RELATIONS = ['Self', 'Spouse', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister', 'Grandparent', 'Tenant', 'Other']

export default function Household() {
  const { household, setHousehold, saveMember, deleteMember, tariffs, appliances } = useStore()
  const d = useDerived()
  const [p, setP] = useState({ name: household.name, address: household.address, city: household.city, provider: household.provider })
  const [saved, setSaved] = useState(false)
  const [errP, setErrP] = useState('')
  const [m, setM] = useState(null)
  const [errM, setErrM] = useState('')
  const members = household.members

  const saveProfile = (e) => {
    e.preventDefault()
    if (!p.name.trim()) return setErrP('Household name is required')
    setErrP(''); setHousehold({ ...p, name: p.name.trim() }); setSaved(true); setTimeout(() => setSaved(false), 1800)
  }
  const submitMember = (e) => {
    e.preventDefault()
    if (!m.name.trim()) return setErrM('Name is required')
    saveMember({ ...m, name: m.name.trim(), sample: false }); setM(null); setErrM('')
  }
  const perHead = members.length && d.latest ? d.latest.units / members.length : 0
  const spend12 = d.sorted.slice(-12)

  return (
    <>
      <PageHeader title="Household Management" subtitle="Profile, members, appliances and a combined electricity summary for your family." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={User} label="Household members" value={members.length} sub="stored locally on this device" />
        <StatCard icon={Plug} label="Appliances" value={appliances.length} sub={`${num(d.appliances.total)} kWh est./month`} accent="amber" />
        <StatCard label="Usage per member" value={members.length ? `${num(perHead, 1)} kWh` : '—'} sub={d.latest ? monthLabel(d.latest.month) : 'no bill yet'} accent="blue" />
        <StatCard label="Total spent" value={inr(d.totalSpend)} sub={`${d.sorted.length} bills · avg ${inr(d.avgBill)}`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Household profile" className="lg:col-span-1" action={<Home size={16} className="text-muted" />}>
          <form onSubmit={saveProfile} className="space-y-3" noValidate>
            <Field label="Household name" error={errP}><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} error={errP} /></Field>
            <Field label="Address"><Input value={p.address} onChange={(e) => setP({ ...p, address: e.target.value })} /></Field>
            <Field label="City / State"><Input value={p.city} onChange={(e) => setP({ ...p, city: e.target.value })} /></Field>
            <Field label="Electricity provider"><Input value={p.provider} onChange={(e) => setP({ ...p, provider: e.target.value })} list="hh-providers" /></Field>
            <datalist id="hh-providers">{tariffs.map((t) => <option key={t.id} value={t.provider} />)}</datalist>
            <Button type="submit" className="w-full">{saved ? 'Saved ✓' : 'Save profile'}</Button>
          </form>
        </Card>

        <Card title="Household members" className="lg:col-span-2" action={<Button size="sm" icon={Plus} onClick={() => { setM({ name: '', relation: 'Self', role: '' }); setErrM('') }}>Add member</Button>} pad={false}>
          {members.length === 0 ? <p className="p-6 text-center text-sm text-muted">No members yet. Add family members to see per-person usage.</p> : (
            <Table head={['Member', 'Relation', 'Role', { label: '', right: true }]}>
              {members.map((x) => (
                <tr key={x.id}>
                  <td className="td font-medium"><span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{x.name[0]?.toUpperCase()}</span>{x.name} {x.sample && <SampleTag />}</td>
                  <td className="td">{x.relation}</td><td className="td text-muted">{x.role || '—'}</td>
                  <td className="td"><div className="flex justify-end"><Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit" onClick={() => { setM(x); setErrM('') }} /><Button size="sm" variant="ghost" icon={Trash2} aria-label="Delete" className="hover:!text-red-600" onClick={() => { if (window.confirm(`Remove ${x.name}?`)) deleteMember(x.id) }} /></div></td>
                </tr>
              ))}
            </Table>
          )}
          <p className="px-4 py-3 text-xs text-muted">Members are for organisation only. VoltWise has no login or sync at this stage; everything lives in your browser.</p>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Appliance inventory" action={<Link to="/appliances" className="text-xs font-medium text-brand-600">Manage</Link>} pad={false}>
          <Table head={['Appliance', 'Qty', 'kWh / month']}>
            {d.appliances.items.slice(0, 8).map((a) => <tr key={a.id}><td className="td">{a.name}</td><td className="td">{a.quantity}</td><td className="td">{num(a.kwh, 1)}</td></tr>)}
            {!appliances.length && <tr><td className="td text-muted" colSpan={3}>No appliances yet.</td></tr>}
          </Table>
        </Card>
        <Card title="Monthly electricity expenses" action={<Link to="/reports" className="text-xs font-medium text-brand-600">Shared reports</Link>} pad={false}>
          <Table head={['Month', 'Units', 'Expense', 'Per member']}>
            {[...spend12].reverse().map((b) => <tr key={b.id}><td className="td">{monthLabel(b.month)}</td><td className="td">{num(b.units)} kWh</td><td className="td font-medium">{inr(b.total)}</td><td className="td text-muted">{members.length ? inr(b.total / members.length) : '—'}</td></tr>)}
            {!spend12.length && <tr><td className="td text-muted" colSpan={4}>No bills yet.</td></tr>}
          </Table>
        </Card>
      </div>
      <Notice className="mt-4">Shared reports: generate a PDF in <Link className="font-medium underline" to="/reports">Reports & Downloads</Link> and share the file with family members.</Notice>

      <Modal open={!!m} onClose={() => setM(null)} title={m?.id ? 'Edit member' : 'Add member'}>
        {m && (
          <form onSubmit={submitMember} className="space-y-3" noValidate>
            <Field label="Name" error={errM}><Input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} error={errM} autoFocus /></Field>
            <Field label="Relation"><Select value={m.relation} onChange={(e) => setM({ ...m, relation: e.target.value })}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</Select></Field>
            <Field label="Role (optional)"><Input value={m.role} onChange={(e) => setM({ ...m, role: e.target.value })} placeholder="e.g. Pays the bill" /></Field>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setM(null)}>Cancel</Button><Button type="submit">Save</Button></div>
          </form>
        )}
      </Modal>
    </>
  )
}
