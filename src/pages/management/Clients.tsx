import { useState } from 'react'
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom'
import { Plus, Download, Building2, Mail, Phone, MessageCircle, ArrowLeft, Network } from 'lucide-react'
import { Badge, Card, DataTable, FilterSelect, Kpi, Modal, PageHeader, Person, Progress, Tabs, Field, Col } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { Client, Contact, clients, contacts, docStatus, empName, groups, groupName, invoiceStatus, kyc, Lead, employees } from '../../data/seed'
import { fmtAED, fmtDate, relDue, daysFromToday, sum, uid, TODAY } from '../../lib/utils'

const ENTITIES = ['Mainland LLC', 'Free Zone – DMCC', 'Free Zone – JAFZA', 'Free Zone – DIFC', 'Free Zone – ADGM', 'Free Zone – IFZA', 'Branch of Foreign Co.']

export function ClientsPage() {
  const nav = useNavigate()
  const session = useStore(s => s.session)!
  const eng = useStore(s => s.engagements)
  const toast = useStore(s => s.toast)
  const [status, setStatus] = useState(''); const [risk, setRisk] = useState(''); const [entity, setEntity] = useState('')
  const [sp, setSp] = useSearchParams()
  const [adding, setAdding] = useState(sp.get('new') === '1')
  const inScope = useScope()
  const [, bump] = useState(0)
  const [form, setForm] = useState({ name: '', group: groups[0].id, entity: ENTITIES[0], email: '' })
  const isStaff = session.role === 'employee'
  const mineIds = new Set(eng.filter(e => e.assigneeId === session.userId || e.reviewerId === session.userId).map(e => e.clientId))
  const rows = clients.filter(c => inScope(c.id) && (!isStaff || mineIds.has(c.id) || c.managerId === session.userId) && (!status || c.status === status) && (!risk || c.risk === risk) && (!entity || c.entity === entity))

  const cols: Col<Client>[] = [
    { key: 'name', header: 'Client', sort: c => c.name, render: c => <div><div className="cell-main">{c.name}</div><div className="cell-sub">{groupName(c.groupId)} · {c.industry}</div></div> },
    { key: 'entity', header: 'Entity', sort: c => c.entity, render: c => <div><div>{c.entity}</div><div className="cell-sub">{c.emirate}</div></div> },
    { key: 'status', header: 'Status', render: c => <Badge>{c.status}</Badge> },
    { key: 'risk', header: 'AML risk', sort: c => c.risk, render: c => <Badge>{c.risk}</Badge> },
    { key: 'mgr', header: 'Account manager', render: c => <Person name={empName(c.managerId)} /> },
    { key: 'lic', header: 'Licence expiry', sort: c => c.licenceExp, render: c => { const s = docStatus(c.licenceExp); return <div>{fmtDate(c.licenceExp)}<div><Badge>{s}</Badge></div></div> } },
    ...(session.role === 'management' ? [{ key: 'fee', header: 'Annual fee', align: 'right' as const, sort: (c: Client) => c.fee, render: (c: Client) => fmtAED(c.fee) }] : []),
  ]
  return (
    <>
      <PageHeader title={isStaff ? 'Assigned Clients' : 'Clients'} sub={`${rows.length} clients${isStaff ? ' you work on' : ' across all groups'} · multiple companies roll up into client groups`}>
        <button className="btn sm" onClick={() => toast('Client list exported (CSV) — action logged')}><Download size={14} /> Export</button>
        {session.role === 'management' && <button className="btn primary sm" onClick={() => setAdding(true)}><Plus size={14} /> Add client</button>}
      </PageHeader>
      <Card flush>
        <DataTable rows={rows} cols={cols} rowKey={c => c.id} pageSize={12} onRow={c => nav(`/clients/${c.id}`)} searchText={c => `${c.name} ${c.trn} ${c.licenceNo} ${groupName(c.groupId)}`}
          filters={<><FilterSelect label="All statuses" value={status} onChange={setStatus} options={['Active', 'Onboarding', 'Dormant']} /><FilterSelect label="All risk" value={risk} onChange={setRisk} options={['Low', 'Medium', 'High']} /><FilterSelect label="All entities" value={entity} onChange={setEntity} options={ENTITIES} /></>} />
      </Card>
      {adding && (
        <Modal title="Add client" onClose={() => setAdding(false)} footer={<><button className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn primary" disabled={!form.name} onClick={() => {
          const base = clients[0]
          clients.unshift({ ...base, id: uid('c'), name: form.name, groupId: form.group, entity: form.entity, email: form.email || 'info@example.ae', status: 'Onboarding', people: [], services: ['VAT Compliance'], since: TODAY, trn: '—', ctTrn: '—', licenceNo: '—', fee: 0 })
          setAdding(false); bump(n => n + 1); toast(`${form.name} added — KYC onboarding checklist created`)
        }}>Create client</button></>}>
          <div className="form-grid">
            <Field label="Company name"><input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sandstone Developers LLC" /></Field>
            <Field label="Client group"><select className="input" value={form.group} onChange={e => setForm({ ...form, group: e.target.value })}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
            <Field label="Legal form / jurisdiction"><select className="input" value={form.entity} onChange={e => setForm({ ...form, entity: e.target.value })}>{ENTITIES.map(e => <option key={e}>{e}</option>)}</select></Field>
            <Field label="Finance contact email"><input className="input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="finance@company.ae" /></Field>
          </div>
        </Modal>
      )}
    </>
  )
}

export function ClientDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const c = clients.find(x => x.id === id)
  const eng = useStore(s => s.engagements)
  const docs = useStore(s => s.docs)
  const inv = useStore(s => s.invoices)
  const role = useStore(s => s.session!.role)
  const toast = useStore(s => s.toast)
  const [tab, setTab] = useState('overview')
  if (!c) return <div className="empty">Client not found. <Link className="link" to="/clients">Back to clients</Link></div>
  const k = kyc.find(x => x.clientId === c.id)!
  const myEng = eng.filter(e => e.clientId === c.id)
  const myDocs = docs.filter(d => d.clientId === c.id && !d.requested)
  const myInv = inv.filter(i => i.clientId === c.id)
  const siblings = clients.filter(x => x.groupId === c.groupId)
  const out = sum(myInv.map(i => i.amount - i.paid))
  const cts = contacts.filter(x => x.clientId === c.id)
  return (
    <>
      <button className="btn ghost sm" style={{ marginBottom: 8, marginLeft: -10 }} onClick={() => nav(-1)}><ArrowLeft size={14} /> Back</button>
      <PageHeader eyebrow={groupName(c.groupId)} title={<span className="row" style={{ gap: 12 }}>{c.name}<Badge>{c.status}</Badge></span>} sub={`${c.entity} · ${c.emirate} · ${c.industry}`}>
        <button className="btn sm" onClick={() => toast(`Email to ${cts[0]?.name ?? 'primary contact'} opened`)}><Mail size={14} /> Email contact</button>
        <button className="btn primary sm" onClick={() => nav('/engagements?new=1&client=' + c.id)}><Plus size={14} /> New engagement</button>
      </PageHeader>
      <div className="grid g4" style={{ marginBottom: 20 }}>
        <Kpi label="Open engagements" value={myEng.filter(e => e.status !== 'Completed').length} sub={`${myEng.length} total this year`} onClick={() => setTab('eng')} />
        <Kpi onClick={() => setTab(role === 'management' ? 'bill' : 'eng')} label="Outstanding fees" value={fmtAED(out)} sub={`${myInv.filter(i => invoiceStatus(i) === 'Overdue').length} overdue invoices`} warn={out > 0 && myInv.some(i => invoiceStatus(i) === 'Overdue')} />
        <Kpi onClick={() => nav('/kyc')} label="AML risk" value={k.rating} sub={`Score ${k.score}/100 · next review ${fmtDate(k.nextReview)}`} />
        <Kpi onClick={() => setTab('docs')} label="Licence expiry" value={fmtDate(c.licenceExp)} sub={relDue(c.licenceExp)} warn={daysFromToday(c.licenceExp) < 30} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'overview', label: 'Overview' }, { id: 'structure', label: 'Group & people', count: c.people.length }, { id: 'contacts', label: 'Contacts', count: cts.length }, { id: 'docs', label: 'Documents', count: myDocs.length }, { id: 'eng', label: 'Engagements', count: myEng.length }, ...(role === 'management' ? [{ id: 'bill', label: 'Billing', count: myInv.length }] : [])]} />

      {tab === 'overview' && (
        <div className="grid g2">
          <Card title="Company profile"><dl className="kv">
            <dt>Legal form</dt><dd>{c.entity}</dd><dt>Licence no.</dt><dd>{c.licenceNo}</dd><dt>VAT TRN</dt><dd className="mono">{c.trn}</dd><dt>CT TRN</dt><dd className="mono">{c.ctTrn}</dd>
            <dt>Financial year end</dt><dd>{['', 'Jan', 'Feb', '31 Mar', '', '', '30 Jun', '', '', '', '', '', '31 Dec'][c.fyEndMonth] || c.fyEndMonth}</dd><dt>VAT filing</dt><dd>{c.vatFreq} (stagger {c.vatStagger})</dd>
            <dt>Client since</dt><dd>{fmtDate(c.since)}</dd><dt>Email / phone</dt><dd>{c.email}<br />{c.phone}</dd>
          </dl></Card>
          <Card title="Service team & scope"><dl className="kv"><dt>Account manager</dt><dd><Person name={empName(c.managerId)} /></dd><dt>Partner</dt><dd><Person name={empName(c.partnerId)} /></dd><dt>Services</dt><dd>{c.services.map(s => <span className="tag" key={s}>{s}</span>)}</dd>{role === 'management' && <><dt>Annual fee</dt><dd>{fmtAED(c.fee)}</dd></>}</dl></Card>
        </div>
      )}

      {tab === 'structure' && (
        <div className="stack">
          <Card title="Companies in this group" sub={`${groupName(c.groupId)} — ${siblings.length} entities managed together`} flush>
            {siblings.map(s => <div key={s.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => { nav(`/clients/${s.id}`); setTab('overview') }}><Building2 size={18} color="#264269" /><div className="grow"><div className="t">{s.name}{s.id === c.id && <span className="badge gold nodot" style={{ marginLeft: 8 }}>Viewing</span>}</div><div className="s">{s.entity} · TRN {s.trn}</div></div><Badge>{s.status}</Badge></div>)}
          </Card>
          <Card title="Directors, shareholders & beneficial owners" flush>
            <table className="t"><thead><tr><th>Name</th><th>Role</th><th>Nationality</th><th>Share</th><th>UBO</th><th>Passport</th><th>Emirates ID</th></tr></thead><tbody>
              {c.people.map(p => <tr key={p.name}><td className="cell-main">{p.name}</td><td>{p.role}</td><td>{p.nationality}</td><td className="mono">{p.share}%</td><td>{p.ubo ? <Badge tone="gold">UBO ≥25%</Badge> : <span className="muted">—</span>}</td>
                <td><div>{p.passportNo}</div><div className="cell-sub">{fmtDate(p.passportExp)} <Badge>{docStatus(p.passportExp)}</Badge></div></td><td><div>{fmtDate(p.eidExp)}</div><Badge>{docStatus(p.eidExp)}</Badge></td></tr>)}
            </tbody></table>
          </Card>
        </div>
      )}

      {tab === 'contacts' && <Card flush><ContactsTable rows={cts} /></Card>}
      {tab === 'docs' && <Card flush><table className="t"><thead><tr><th>Document</th><th>Category</th><th>Expiry</th><th>Status</th><th>Uploaded</th></tr></thead><tbody>{myDocs.slice(0, 20).map(d => <tr key={d.id} className="click" onClick={() => nav('/documents')}><td className="cell-main">{d.name}</td><td>{d.category}</td><td>{fmtDate(d.expiry)}</td><td><Badge>{docStatus(d.expiry)}</Badge></td><td>{fmtDate(d.uploadedAt)} · {d.uploadedBy}</td></tr>)}</tbody></table></Card>}
      {tab === 'eng' && <Card flush><table className="t"><thead><tr><th>Engagement</th><th>Assignee</th><th>Due</th><th>Status</th><th>Progress</th></tr></thead><tbody>{myEng.map(e => <tr key={e.id} className="click" onClick={() => nav('/engagements')}><td><div className="cell-main">{e.title.split(' — ')[0]}</div><div className="cell-sub">{e.id}</div></td><td>{empName(e.assigneeId)}</td><td>{fmtDate(e.due)}<div className="cell-sub">{e.status === 'Completed' ? '' : relDue(e.due)}</div></td><td><Badge>{daysFromToday(e.due) < 0 && e.status !== 'Completed' ? 'Overdue' : e.status}</Badge></td><td style={{ width: 150 }}><Progress value={e.progress} /></td></tr>)}</tbody></table></Card>}
      {tab === 'bill' && <Card flush><table className="t"><thead><tr><th>Invoice</th><th>Description</th><th>Issued</th><th>Due</th><th className="right">Amount</th><th>Status</th></tr></thead><tbody>{myInv.map(i => <tr key={i.id} className="click" onClick={() => nav('/billing')}><td className="cell-main">{i.id}</td><td>{i.desc}</td><td>{fmtDate(i.issued)}</td><td>{fmtDate(i.due)}</td><td className="right mono">{fmtAED(i.amount)}</td><td><Badge>{invoiceStatus(i)}</Badge></td></tr>)}</tbody></table></Card>}
    </>
  )
}

function ContactsTable({ rows }: { rows: Contact[] }) {
  const nav = useNavigate()
  return (
    <DataTable rows={rows} rowKey={c => c.id} pageSize={12} onRow={c => nav(`/clients/${c.clientId}`)} searchText={c => `${c.name} ${c.email} ${c.position}`} cols={[
      { key: 'n', header: 'Contact', sort: c => c.name, render: c => <Person name={c.name} sub={c.position} /> },
      { key: 'c', header: 'Client', render: c => <Link className="link" onClick={e => e.stopPropagation()} to={`/clients/${c.clientId}`}>{clients.find(x => x.id === c.clientId)?.name}</Link> },
      { key: 'e', header: 'Email', render: c => <span className="row" style={{ gap: 6 }}><Mail size={13} className="faint" />{c.email}</span> },
      { key: 'p', header: 'Phone', render: c => <span className="row" style={{ gap: 6 }}><Phone size={13} className="faint" />{c.phone}{c.whatsapp && <MessageCircle size={13} color="#238a5e" />}</span> },
      { key: 'b', header: 'Birthday', render: c => fmtDate(c.birthday).slice(0, 6) },
      { key: 'pr', header: '', render: c => c.primary ? <Badge tone="gold" dot={false}>Primary</Badge> : null },
    ]} />
  )
}
export function ContactsPage() {
  const inScope = useScope()
  return <><PageHeader title="Contacts" sub="Directors, finance contacts and signatories — used for reminders, greetings and the client portal" /><Card flush><ContactsTable rows={contacts.filter(c => inScope(c.clientId))} /></Card></>
}

export function GroupsPage() {
  const nav = useNavigate()
  const inv = useStore(s => s.invoices)
  const [open, setOpen] = useState<string | null>('g01')
  return (
    <>
      <PageHeader title="Client Groups" sub="Manage multiple companies under one group — one portal login, one consolidated view" />
      <div className="stack">
        {groups.map(g => {
          const cs = clients.filter(c => c.groupId === g.id)
          const out = sum(inv.filter(i => cs.some(c => c.id === i.clientId)).map(i => i.amount - i.paid))
          return (
            <Card key={g.id} flush>
              <div className="list-item" style={{ cursor: 'pointer' }} onClick={() => setOpen(open === g.id ? null : g.id)}>
                <div className="avatar" style={{ background: '#264269', borderRadius: 10 }}><Network size={16} /></div>
                <div className="grow"><div className="t">{g.name}</div><div className="s">{cs.length} companies · {sum(cs.map(c => c.fee)) / 1000}K annual fees</div></div>
                <div className="right"><div className="small muted">Outstanding</div><div className="bold mono">{fmtAED(out)}</div></div>
              </div>
              {open === g.id && cs.map(c => <div key={c.id} className="list-item" style={{ paddingLeft: 70, background: '#fafbfd', cursor: 'pointer' }} onClick={() => nav(`/clients/${c.id}`)}><div className="grow"><div className="t" style={{ fontSize: 13 }}>{c.name}</div><div className="s">{c.entity} · {c.people.length} directors/shareholders</div></div><Badge>{c.status}</Badge><Badge>{c.risk}</Badge></div>)}
            </Card>
          )
        })}
      </div>
    </>
  )
}

const STAGES: Lead['stage'][] = ['New', 'Contacted', 'Proposal', 'Negotiation', 'Won']
export function LeadsPage() {
  const leads = useStore(s => s.leads)
  const setStage = useStore(s => s.setLeadStage)
  const addLead = useStore(s => s.addLead)
  const nav = useNavigate()
  const [sp2] = useSearchParams()
  const [adding, setAdding] = useState(sp2.get('new') === '1')
  const [selLead, setSelLead] = useState<Lead | null>(null)
  const [f, setF] = useState({ name: '', contact: '', value: '30000', service: 'VAT & Corporate Tax' })
  const pipeline = sum(leads.filter(l => l.stage !== 'Won').map(l => l.value))
  return (
    <>
      <PageHeader title="Leads & Opportunities" sub={`Pipeline value ${fmtAED(pipeline)} · ${leads.length} opportunities`}>
        <button className="btn gold sm" onClick={() => nav('/quotations?new=1')}>Generate quotation</button>
        <button className="btn primary sm" onClick={() => setAdding(true)}><Plus size={14} /> New lead</button>
      </PageHeader>
      <div className="kanban">
        {STAGES.map(s => {
          const items = leads.filter(l => l.stage === s)
          return (
            <div className="kcol" key={s}>
              <h4><span>{s}</span><span>{items.length} · {fmtAED(sum(items.map(i => i.value))).replace('AED ', '')}</span></h4>
              {items.map(l => (
                <div className="kcard" key={l.id} style={{ cursor: 'pointer' }} onClick={() => setSelLead(l)}>
                  <div className="bold">{l.name}</div><div className="small muted">{l.contact} · {l.source}</div>
                  <div className="row between" style={{ margin: '10px 0' }}><span className="mono bold">{fmtAED(l.value)}</span><span className="tag">{l.service}</span></div>
                  <div className="row between"><Person name={empName(l.ownerId)} /><select className="input sm" style={{ height: 28, fontSize: 12, padding: '0 6px' }} onClick={e => e.stopPropagation()} value={l.stage} onChange={e => setStage(l.id, e.target.value as Lead['stage'])}>{STAGES.map(x => <option key={x}>{x}</option>)}</select></div>
                  <div className="small faint" style={{ marginTop: 8 }}>Next follow-up {fmtDate(l.next)}</div>
                </div>))}
            </div>
          )
        })}
      </div>
      {selLead && (
        <Modal title={selLead.name} onClose={() => setSelLead(null)} footer={<><button className="btn" onClick={() => setSelLead(null)}>Close</button><button className="btn gold" onClick={() => nav('/quotations?new=1')}>Generate quotation</button></>}>
          <dl className="kv"><dt>Contact</dt><dd>{selLead.contact}</dd><dt>Source</dt><dd>{selLead.source}</dd><dt>Service interest</dt><dd>{selLead.service}</dd><dt>Estimated value</dt><dd>{fmtAED(selLead.value)}</dd><dt>Owner</dt><dd>{empName(selLead.ownerId)}</dd><dt>Next follow-up</dt><dd>{fmtDate(selLead.next)}</dd><dt>Stage</dt><dd><select className="input sm" value={selLead.stage} onChange={e => { setStage(selLead.id, e.target.value as Lead['stage']); setSelLead({ ...selLead, stage: e.target.value as Lead['stage'] }) }}>{STAGES.map(x => <option key={x}>{x}</option>)}</select></dd></dl>
        </Modal>
      )}
      {adding && <Modal title="New lead" onClose={() => setAdding(false)} footer={<><button className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn primary" disabled={!f.name} onClick={() => { addLead({ name: f.name, contact: f.contact || '—', source: 'Direct', stage: 'New', value: +f.value || 0, ownerId: 'e2', service: f.service, next: TODAY }); setAdding(false) }}>Add lead</button></>}>
        <div className="form-grid"><Field label="Company"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field><Field label="Contact person"><input className="input" value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })} /></Field><Field label="Estimated value (AED)"><input className="input" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} /></Field><Field label="Service interest"><input className="input" value={f.service} onChange={e => setF({ ...f, service: e.target.value })} /></Field></div>
      </Modal>}
    </>
  )
}
