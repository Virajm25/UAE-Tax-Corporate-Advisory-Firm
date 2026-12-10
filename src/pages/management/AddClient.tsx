import { useState } from 'react'
import { Plus, X, UserPlus } from 'lucide-react'
import { Field, Modal } from '../../components/ui'
import { useStore } from '../../store/store'
import { Client, Person, clients, contacts, employees, groups, kyc, staffIds } from '../../data/seed'
import { TODAY, addDays, uid } from '../../lib/utils'

export const ENTITIES = ['Mainland LLC', 'Free Zone – DMCC', 'Free Zone – JAFZA', 'Free Zone – DIFC', 'Free Zone – ADGM', 'Free Zone – IFZA', 'Free Zone – RAKEZ', 'Branch of Foreign Co.', 'Sole Establishment', 'Civil Company']
const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain']
const INDUSTRIES = ['Trading', 'Technology', 'Real Estate', 'Hospitality', 'Healthcare', 'Logistics', 'Construction', 'Financial Services', 'Retail', 'Manufacturing', 'Education', 'Professional Services', 'Energy', 'Media & Marketing']
const AUTHORITIES = ['Dubai Department of Economy & Tourism (DET)', 'Abu Dhabi DED (ADDED)', 'DMCC', 'JAFZA', 'DIFC', 'ADGM', 'IFZA', 'RAKEZ', 'Sharjah SEDD', 'Other authority']
const SERVICES = ['VAT Compliance', 'Corporate Tax', 'Statutory Audit', 'Bookkeeping', 'Licence Renewal', 'UBO & Corporate Secretarial', 'AML / KYC Support', 'Payroll & WPS', 'Tax Advisory']
const SOURCES = ['Referral — existing client', 'Referral — partner / bank', 'Website enquiry', 'LinkedIn', 'Event / seminar', 'Walk-in', 'Existing group company']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const NATIONALITIES = ['Emirati', 'Indian', 'British', 'Pakistani', 'Egyptian', 'Jordanian', 'Lebanese', 'Russian', 'Italian', 'Chinese', 'Filipino', 'Other']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const SECTION = (title: string, hint?: string) => <div className="form-section">{title}{hint && <small>{hint}</small>}</div>

interface Owner { key: string; name: string; role: string; nationality: string; share: string; passportNo: string }
const blankOwner = (): Owner => ({ key: Math.random().toString(36).slice(2, 8), name: '', role: 'Director & Shareholder', nationality: 'Emirati', share: '', passportNo: '' })

export function AddClientModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useStore(s => s.toast)
  const log = useStore(s => s.log)
  const [f, setF] = useState({
    name: '', tradeName: '', group: groups[0].id, newGroup: '', entity: ENTITIES[0], emirate: 'Dubai', industry: INDUSTRIES[0], activity: '', incorporated: '',
    licenceNo: '', authority: AUTHORITIES[0], licenceExp: addDays(TODAY, 365),
    vatRegistered: true, trn: '', vatFreq: 'Quarterly', vatStagger: '1', ctRegistered: true, ctTrn: '', fyEnd: '12',
    contactName: '', contactTitle: '', email: '', phone: '', whatsapp: true, financeEmail: '', website: '', address: '',
    services: ['VAT Compliance', 'Corporate Tax'] as string[], fee: '', manager: staffIds[0], partner: 'e1', risk: 'Low', source: SOURCES[0], notes: '',
  })
  const [owners, setOwners] = useState<Owner[]>([blankOwner()])
  const [err, setErr] = useState<Record<string, string>>({})
  const set = (k: string, v: any) => { setF(x => ({ ...x, [k]: v })); setErr(e => ({ ...e, [k]: '' })) }
  const setOwner = (key: string, patch: Partial<Owner>) => { setOwners(os => os.map(o => o.key === key ? { ...o, ...patch } : o)); setErr(e => ({ ...e, owners: '' })) }
  const text = (k: keyof typeof f, props: { placeholder?: string; type?: string } = {}) => <input className={`input${err[k] ? ' invalid' : ''}`} value={f[k] as string} onChange={e => set(k, e.target.value)} {...props} />

  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Enter the company’s legal name.'
    if (f.group === '__new' && !f.newGroup.trim()) e.newGroup = 'Enter a name for the new client group.'
    if (!f.licenceNo.trim()) e.licenceNo = 'Enter the trade licence number.'
    if (!f.licenceExp) e.licenceExp = 'Enter the licence expiry date.'
    if (f.vatRegistered && f.trn && !/^\d{15}$/.test(f.trn.replace(/\s/g, ''))) e.trn = 'A VAT TRN has 15 digits.'
    if (f.ctRegistered && f.ctTrn && !/^\d{15}$/.test(f.ctTrn.replace(/\s/g, ''))) e.ctTrn = 'A Corporate Tax TRN has 15 digits.'
    if (!f.contactName.trim()) e.contactName = 'Enter the primary contact’s name.'
    if (!EMAIL_RE.test(f.email)) e.email = 'Enter a valid contact email address.'
    if (f.financeEmail && !EMAIL_RE.test(f.financeEmail)) e.financeEmail = 'Enter a valid email address.'
    if (!f.services.length) e.services = 'Select at least one service.'
    if (f.fee !== '' && !(+f.fee >= 0)) e.fee = 'Enter a valid annual fee.'
    const filled = owners.filter(o => o.name.trim())
    if (filled.some(o => o.share !== '' && !(+o.share >= 0 && +o.share <= 100))) e.owners = 'Shareholding must be between 0 and 100%.'
    else if (filled.reduce((a, o) => a + (+o.share || 0), 0) > 100) e.owners = 'Total shareholding can’t exceed 100%.'
    setErr(e)
    if (Object.keys(e).some(k => e[k])) { document.querySelector('.modal .invalid, .modal .err-text')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return }

    let groupId = f.group
    if (f.group === '__new') { groupId = uid('g'); groups.push({ id: groupId, name: f.newGroup.trim() }) }
    const people: Person[] = filled.map(o => ({ name: o.name.trim(), role: o.role, nationality: o.nationality, share: +o.share || 0, passportNo: o.passportNo.trim() || '—', passportExp: addDays(TODAY, 900), eidExp: addDays(TODAY, 600), ubo: (+o.share || 0) >= 25 }))
    const id = uid('c')
    const client: Client = {
      id, name: f.name.trim(), groupId, entity: f.entity, emirate: f.emirate, industry: f.industry, trn: f.vatRegistered ? (f.trn.replace(/\s/g, '') || 'Pending') : 'Not registered', ctTrn: f.ctRegistered ? (f.ctTrn.replace(/\s/g, '') || 'Pending') : 'Not registered',
      licenceNo: f.licenceNo.trim(), licenceExp: f.licenceExp, fyEndMonth: +f.fyEnd, vatFreq: f.vatFreq as Client['vatFreq'], vatStagger: +f.vatStagger as 1 | 2 | 3,
      status: 'Onboarding', risk: f.risk as Client['risk'], managerId: f.manager, partnerId: f.partner, fee: +f.fee || 0, since: TODAY, services: f.services,
      email: f.financeEmail.trim() || f.email.trim(), phone: f.phone.trim() || '—', people,
      tradeName: f.tradeName.trim() || undefined, address: f.address.trim() || undefined, incorporated: f.incorporated || undefined, website: f.website.trim() || undefined, source: f.source, notes: f.notes.trim() || undefined,
      vatRegistered: f.vatRegistered, ctRegistered: f.ctRegistered, licenceAuthority: f.authority, activity: f.activity.trim() || undefined,
    }
    clients.unshift(client)
    contacts.unshift({ id: uid('ct'), clientId: id, name: f.contactName.trim(), position: f.contactTitle.trim() || 'Primary contact', email: f.email.trim(), phone: f.phone.trim() || '—', whatsapp: f.whatsapp, birthday: '1985-01-01', primary: true })
    kyc.unshift({ clientId: id, score: f.risk === 'High' ? 78 : f.risk === 'Medium' ? 52 : 24, rating: f.risk as 'Low' | 'Medium' | 'High', pep: false, sanctions: 'Pending screening', uboVerified: false, lastReview: TODAY, nextReview: addDays(TODAY, f.risk === 'High' ? 180 : 365), docsComplete: false, cdd: f.risk === 'High' ? 'Enhanced' : 'Standard' })
    log('Created client', client.name)
    toast(`${client.name} added — KYC onboarding checklist created`)
    onDone(); onClose()
  }

  return (
    <Modal xl title="Add client" onClose={onClose} footer={<><div className="grow small muted hide-m">Fields marked * are required</div><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={submit}>Create client</button></>}>
      <div className="form-grid three">
        {SECTION('1 · Company details')}
        <Field className="span-2" label="Company legal name *" error={err.name}>{text('name', { placeholder: 'e.g. Sandstone Developers LLC' })}</Field>
        <Field label="Trade name (if different)">{text('tradeName', { placeholder: 'Brand / DBA name' })}</Field>
        <Field label="Client group *" error={err.newGroup}>
          <select className="input" value={f.group} onChange={e => set('group', e.target.value)}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}<option value="__new">+ Create a new group…</option></select>
          {f.group === '__new' && <input className={`input${err.newGroup ? ' invalid' : ''}`} style={{ marginTop: 8 }} placeholder="New group name" value={f.newGroup} onChange={e => set('newGroup', e.target.value)} />}
        </Field>
        <Field label="Legal form / jurisdiction *"><select className="input" value={f.entity} onChange={e => set('entity', e.target.value)}>{ENTITIES.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Emirate"><select className="input" value={f.emirate} onChange={e => set('emirate', e.target.value)}>{EMIRATES.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Industry"><select className="input" value={f.industry} onChange={e => set('industry', e.target.value)}>{INDUSTRIES.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Business activity">{text('activity', { placeholder: 'e.g. General trading of building materials' })}</Field>
        <Field label="Date of incorporation">{text('incorporated', { type: 'date' })}</Field>

        {SECTION('2 · Licence & tax registrations')}
        <Field label="Trade licence number *" error={err.licenceNo}>{text('licenceNo', { placeholder: 'e.g. 1234567' })}</Field>
        <Field label="Licensing authority"><select className="input" value={f.authority} onChange={e => set('authority', e.target.value)}>{AUTHORITIES.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Licence expiry *" error={err.licenceExp}>{text('licenceExp', { type: 'date' })}</Field>
        <Field label="VAT status"><label className="row" style={{ height: 42, cursor: 'pointer' }}><input type="checkbox" checked={f.vatRegistered} onChange={e => set('vatRegistered', e.target.checked)} />Registered for VAT</label></Field>
        <Field label="VAT TRN (15 digits)" error={err.trn}><input className={`input${err.trn ? ' invalid' : ''}`} disabled={!f.vatRegistered} value={f.trn} onChange={e => set('trn', e.target.value)} placeholder="100XXXXXXXXXXXX" inputMode="numeric" /></Field>
        <Field label="VAT filing frequency & stagger"><div className="row"><select className="input" disabled={!f.vatRegistered} value={f.vatFreq} onChange={e => set('vatFreq', e.target.value)}><option>Quarterly</option><option>Monthly</option></select><select className="input" disabled={!f.vatRegistered} value={f.vatStagger} onChange={e => set('vatStagger', e.target.value)}>{['1', '2', '3'].map(s => <option key={s} value={s}>Stagger {s}</option>)}</select></div></Field>
        <Field label="Corporate Tax status"><label className="row" style={{ height: 42, cursor: 'pointer' }}><input type="checkbox" checked={f.ctRegistered} onChange={e => set('ctRegistered', e.target.checked)} />Registered for Corporate Tax</label></Field>
        <Field label="Corporate Tax TRN (15 digits)" error={err.ctTrn}><input className={`input${err.ctTrn ? ' invalid' : ''}`} disabled={!f.ctRegistered} value={f.ctTrn} onChange={e => set('ctTrn', e.target.value)} placeholder="100XXXXXXXXXXXX" inputMode="numeric" /></Field>
        <Field label="Financial year ends"><select className="input" value={f.fyEnd} onChange={e => set('fyEnd', e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field>

        {SECTION('3 · Contact & address')}
        <Field label="Primary contact name *" error={err.contactName}>{text('contactName', { placeholder: 'Full name' })}</Field>
        <Field label="Designation">{text('contactTitle', { placeholder: 'e.g. Finance Director' })}</Field>
        <Field label="Contact email *" error={err.email}>{text('email', { placeholder: 'name@company.ae' })}</Field>
        <Field label="Phone / mobile">{text('phone', { placeholder: '+971 50 000 0000' })}</Field>
        <Field label="WhatsApp"><label className="row" style={{ height: 42, cursor: 'pointer' }}><input type="checkbox" checked={f.whatsapp} onChange={e => set('whatsapp', e.target.checked)} />Contact is reachable on WhatsApp</label></Field>
        <Field label="Finance / accounts email" error={err.financeEmail}>{text('financeEmail', { placeholder: 'finance@company.ae' })}</Field>
        <Field className="span-2" label="Registered office address">{text('address', { placeholder: 'Office no., building, area, emirate' })}</Field>
        <Field label="Website">{text('website', { placeholder: 'www.company.ae' })}</Field>

        {SECTION('4 · Owners, directors & UBOs', 'Holders of 25% or more are flagged as UBOs automatically')}
        <div className="full">
          <div className="table-wrap"><table className="line-table">
            <thead><tr><th style={{ minWidth: 170 }}>Full name</th><th style={{ minWidth: 150 }}>Role</th><th style={{ minWidth: 120 }}>Nationality</th><th style={{ width: 90 }}>Share %</th><th style={{ minWidth: 120 }}>Passport no.</th><th style={{ width: 36 }} /></tr></thead>
            <tbody>{owners.map(o => (
              <tr key={o.key}>
                <td><input className="input" value={o.name} onChange={e => setOwner(o.key, { name: e.target.value })} placeholder="Full name" /></td>
                <td><select className="input" value={o.role} onChange={e => setOwner(o.key, { role: e.target.value })}>{['Director & Shareholder', 'Director', 'Shareholder', 'Manager', 'Authorised signatory'].map(r => <option key={r}>{r}</option>)}</select></td>
                <td><select className="input" value={o.nationality} onChange={e => setOwner(o.key, { nationality: e.target.value })}>{NATIONALITIES.map(r => <option key={r}>{r}</option>)}</select></td>
                <td><input className="input" type="number" min="0" max="100" value={o.share} onChange={e => setOwner(o.key, { share: e.target.value })} placeholder="0" /></td>
                <td><input className="input" value={o.passportNo} onChange={e => setOwner(o.key, { passportNo: e.target.value })} placeholder="A1234567" /></td>
                <td>{owners.length > 1 && <button type="button" className="btn ghost xs" title="Remove" onClick={() => setOwners(os => os.filter(x => x.key !== o.key))}><X size={14} /></button>}</td>
              </tr>))}</tbody></table></div>
          {err.owners && <div className="err-text" style={{ marginTop: 6 }}>{err.owners}</div>}
          <button type="button" className="btn sm" style={{ marginTop: 10 }} onClick={() => setOwners(os => [...os, blankOwner()])}><UserPlus size={14} /> Add another owner / director</button>
        </div>

        {SECTION('5 · Engagement, team & risk')}
        <div className="field full"><label>Services required *</label>
          <div className="chip-pick">{SERVICES.map(s => <button type="button" key={s} className={`chip${f.services.includes(s) ? ' on' : ''}`} onClick={() => set('services', f.services.includes(s) ? f.services.filter(x => x !== s) : [...f.services, s])}>{s}</button>)}</div>
          {err.services && <div className="err-text">{err.services}</div>}
        </div>
        <Field label="Expected annual fee (AED)" error={err.fee} hint="Excl. VAT — can be updated after the quotation is accepted"><input className={`input${err.fee ? ' invalid' : ''}`} type="number" min="0" step="1000" value={f.fee} onChange={e => set('fee', e.target.value)} placeholder="0" /></Field>
        <Field label="Account manager"><select className="input" value={f.manager} onChange={e => set('manager', e.target.value)}>{employees.filter(e => staffIds.includes(e.id)).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="Responsible partner"><select className="input" value={f.partner} onChange={e => set('partner', e.target.value)}>{['e1', 'e2'].map(i => <option key={i} value={i}>{employees.find(e => e.id === i)!.name}</option>)}</select></Field>
        <Field label="Initial AML risk rating"><select className="input" value={f.risk} onChange={e => set('risk', e.target.value)}>{['Low', 'Medium', 'High'].map(r => <option key={r}>{r}</option>)}</select></Field>
        <Field label="How did they find us?"><select className="input" value={f.source} onChange={e => set('source', e.target.value)}>{SOURCES.map(r => <option key={r}>{r}</option>)}</select></Field>
        <Field className="full" label="Onboarding notes"><textarea className="input" rows={3} value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Anything the team should know — group structure, previous auditors, urgent deadlines…" /></Field>
      </div>
    </Modal>
  )
}

