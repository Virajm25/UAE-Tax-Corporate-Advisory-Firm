import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Upload, FileText, ScanLine, Lock, Eye, Copy, Send, ShieldAlert, Sparkles } from 'lucide-react'
import { Badge, Callout, Card, DataTable, Field, FilterSelect, Kpi, Modal, PageHeader, Person, Col } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { Doc, Credential, clients, clientName, credentials, docStatus, empName } from '../../data/seed'
import { TODAY, daysFromToday, fmtDate } from '../../lib/utils'

const CATS = ['Passport', 'Emirates ID', 'Trade Licence', 'Audit Report', 'Corporate Tax', 'VAT', 'MOA', 'AOA', 'Other']

export function DocumentsPage() {
  const docs = useStore(s => s.docs)
  const session = useStore(s => s.session)!
  const eng = useStore(s => s.engagements)
  const addDoc = useStore(s => s.addDoc)
  const toast = useStore(s => s.toast)
  const [cat, setCat] = useState(''); const [st, setSt] = useState('')
  const [sp] = useSearchParams()
  const [up, setUp] = useState(sp.get('new') === '1')
  const inScope0 = useScope()
  const [view, setView] = useState<Doc | null>(null)
  const nav = useNavigate()
  const [tab, setTab] = useState<'all' | 'pending'>('all')
  const [f, setF] = useState({ client: clients[0].id, cat: 'Passport', name: '', expiry: '', ocr: false })
  const scope = session.role === 'employee' ? new Set(eng.filter(e => e.assigneeId === session.userId || e.reviewerId === session.userId).map(e => e.clientId)) : null
  const inScope = (d: Doc) => inScope0(d.clientId) && (!scope || scope.has(d.clientId))
  const files = docs.filter(d => !d.requested && inScope(d))
  const pending = docs.filter(d => d.requested && inScope(d))
  const rows = files.filter(d => (!cat || d.category === cat) && (!st || docStatus(d.expiry) === st))
  const expired = files.filter(d => docStatus(d.expiry) === 'Expired').length
  const expiring = files.filter(d => docStatus(d.expiry) === 'Expiring').length

  const cols: Col<Doc>[] = [
    { key: 'n', header: 'Document', sort: d => d.name, render: d => <div className="row"><FileText size={16} color="#264269" /><div><div className="cell-main">{d.name}</div><div className="cell-sub">{d.category}{d.confidential && ' · Restricted'}</div></div></div> },
    { key: 'c', header: 'Client', sort: d => clientName(d.clientId), render: d => clientName(d.clientId) },
    { key: 'e', header: 'Expiry', sort: d => d.expiry ?? '9999', render: d => d.expiry ? <div>{fmtDate(d.expiry)}<div className="cell-sub">{daysFromToday(d.expiry) < 0 ? `Expired ${-daysFromToday(d.expiry)}d ago` : `in ${daysFromToday(d.expiry)} days`}</div></div> : <span className="muted">—</span> },
    { key: 's', header: 'Status', render: d => <Badge>{docStatus(d.expiry)}</Badge> },
    { key: 'u', header: 'Uploaded', render: d => <div>{fmtDate(d.uploadedAt)}<div className="cell-sub">{d.uploadedBy}</div></div> },
    { key: 'o', header: 'AI / OCR', render: d => d.ocr ? <Badge tone="blue" dot={false}><ScanLine size={11} /> Read</Badge> : <span className="muted">—</span> },
  ]
  return (
    <>
      <PageHeader title="Document Library" sub="Central, encrypted repository with expiry tracking, OCR and automatic client reminders">
        <button className="btn primary sm" onClick={() => setUp(true)}><Upload size={14} /> Upload document</button>
      </PageHeader>
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => { setSt(''); setCat(''); setTab('all') }} label="Documents stored" value={files.length.toLocaleString()} sub="AES-256 encrypted at rest" />
        <Kpi label="Expired" value={expired} sub="Renewal requested" warn onClick={() => { setSt('Expired'); setTab('all') }} />
        <Kpi label="Expiring ≤ 60 days" value={expiring} sub="Reminders scheduled" onClick={() => { setSt('Expiring'); setTab('all') }} />
        <Kpi label="Requested from clients" value={pending.length} sub="Awaiting upload" onClick={() => setTab('pending')} />
      </div>
      <div className="seg" style={{ marginBottom: 14 }}>{(['all', 'pending'] as const).map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t === 'all' ? 'All documents' : `Pending from clients (${pending.length})`}</button>)}</div>
      <Card flush>
        {tab === 'all' ? (
          <DataTable rows={rows} cols={cols} rowKey={d => d.id} pageSize={12} onRow={setView} searchText={d => `${d.name} ${clientName(d.clientId)} ${d.category}`} initialSort={{ key: 'e', dir: 'asc' }}
            filters={<><FilterSelect label="All categories" value={cat} onChange={setCat} options={CATS} /><FilterSelect label="Any status" value={st} onChange={setSt} options={['Valid', 'Expiring', 'Expired']} /></>} />
        ) : (
          <DataTable rows={pending} rowKey={d => d.id} pageSize={12} onRow={d => nav(`/clients/${d.clientId}`)} cols={[
            { key: 'n', header: 'Requested document', render: d => <span className="cell-main">{d.name}</span> },
            { key: 'c', header: 'Client', render: d => clientName(d.clientId) },
            { key: 'd', header: 'Needed by', render: d => fmtDate(d.expiry) },
            { key: 'a', header: '', align: 'right', render: () => <button className="btn xs" onClick={e => { e.stopPropagation(); toast('Reminder sent by email & WhatsApp') }}><Send size={12} /> Remind</button> },
          ]} />
        )}
      </Card>
      {view && (
        <Modal title={view.name} onClose={() => setView(null)} footer={<><button className="btn" onClick={() => { toast(`Downloading “${view.name}”`) }}>Download</button><button className="btn" onClick={() => { setView(null); nav(`/clients/${view.clientId}`) }}>Open client</button><button className="btn primary" onClick={() => { toast('Renewal request sent to client'); setView(null) }}>Request renewal</button></>}>
          <div className="card" style={{ background: '#fafbfd', padding: 26, textAlign: 'center', marginBottom: 16 }}><FileText size={34} color="#264269" /><div className="small muted" style={{ marginTop: 6 }}>Secure preview · {Math.round(view.sizeKb / 100) / 10} MB</div></div>
          <dl className="kv"><dt>Client</dt><dd>{clientName(view.clientId)}</dd><dt>Category</dt><dd>{view.category}</dd>{view.owner && <><dt>Belongs to</dt><dd>{view.owner}</dd></>}<dt>Expiry</dt><dd>{fmtDate(view.expiry)} <Badge>{docStatus(view.expiry)}</Badge></dd><dt>Uploaded</dt><dd>{fmtDate(view.uploadedAt)} by {view.uploadedBy}</dd><dt>AI / OCR</dt><dd>{view.ocr ? 'Fields extracted and verified' : 'Not processed'}</dd></dl>
        </Modal>
      )}
      {up && (
        <Modal title="Upload document" onClose={() => setUp(false)} footer={<><button className="btn" onClick={() => setUp(false)}>Cancel</button><button className="btn primary" disabled={!f.name} onClick={() => { addDoc({ clientId: f.client, name: f.name, category: f.cat, expiry: f.expiry || undefined, uploadedBy: session.name, uploadedAt: TODAY, sizeKb: 840, ocr: true }); setUp(false); setF({ ...f, name: '', expiry: '', ocr: false }) }}>Save to vault</button></>}>
          <div className="stack" style={{ gap: 14 }}>
            <label className="card" style={{ borderStyle: 'dashed', padding: 22, textAlign: 'center', cursor: 'pointer', background: '#fafbfd' }}>
              <Upload size={22} color="#9c7c3f" /><div className="bold" style={{ marginTop: 6 }}>{f.name || 'Choose a file or drop it here'}</div><div className="small muted">PDF, JPG, PNG up to 25 MB</div>
              <input type="file" hidden onChange={e => { const file = e.target.files?.[0]; if (file) setF({ ...f, name: file.name, ocr: true, expiry: f.cat === 'Passport' || f.cat === 'Emirates ID' || f.cat === 'Trade Licence' ? '2029-03-14' : '' }) }} />
            </label>
            {f.ocr && <Callout tone="blue" icon={<Sparkles size={16} />}>AI/OCR read this document: type <b>{f.cat}</b>{f.expiry && <>, expiry date <b>{fmtDate(f.expiry)}</b></>} detected and pre-filled below. Please verify.</Callout>}
            <div className="form-grid">
              <Field label="Client"><select className="input" value={f.client} onChange={e => setF({ ...f, client: e.target.value })}>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Category"><select className="input" value={f.cat} onChange={e => setF({ ...f, cat: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Document name"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="Expiry date"><input className="input" type="date" value={f.expiry} onChange={e => setF({ ...f, expiry: e.target.value })} /></Field>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

const fakePw = (id: string) => 'Fz#' + id.slice(2).padStart(4, '0') + 'kQ!9x'

export function CredentialsPage() {
  const session = useStore(s => s.session)!
  const log = useStore(s => s.log)
  const toast = useStore(s => s.toast)
  const [reveal, setReveal] = useState<Credential | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const canSee = (c: Credential) => session.role === 'management' || c.access.includes(session.userId)
  return (
    <>
      <PageHeader title="Credential Vault" sub="Authorised client portal logins — access is restricted by client assignment, MFA-gated and fully audit-logged" />
      <Callout icon={<ShieldAlert size={18} />}><b>Restricted data.</b> Only staff assigned to a client can reveal its credentials. Every reveal is recorded with user, time and IP. Secrets are stored encrypted (envelope encryption, per-client keys) — values below are demo placeholders.</Callout>
      <Card flush className="mt">
        <DataTable rows={credentials} rowKey={c => c.id} pageSize={12} onRow={c => { if (canSee(c)) { setReveal(c); setShown(null) } else toast('Restricted — you are not authorised for this client') }} searchText={c => `${clientName(c.clientId)} ${c.portal} ${c.username}`} cols={[
          { key: 'c', header: 'Client', sort: c => clientName(c.clientId), render: c => <span className="cell-main">{clientName(c.clientId)}</span> },
          { key: 'p', header: 'Portal', sort: c => c.portal, render: c => c.portal },
          { key: 'u', header: 'Username', render: c => c.username },
          { key: 's', header: 'Secret', render: c => <span className="mono muted">{c.secret}</span> },
          { key: 'm', header: 'MFA held by', render: c => <Badge tone="gray" dot={false}>{c.mfaOwner}</Badge> },
          { key: 'a', header: 'Authorised staff', render: c => <div className="row" style={{ gap: 4 }}>{c.access.slice(0, 3).map(i => <span className="tag" key={i}>{empName(i).split(' ')[0]}</span>)}</div> },
          { key: 'up', header: 'Updated', sort: c => c.updated, render: c => fmtDate(c.updated) },
          { key: 'x', header: '', align: 'right', render: c => canSee(c) ? <button className="btn xs" onClick={e => { e.stopPropagation(); setReveal(c); setShown(null) }}><Eye size={12} /> Reveal</button> : <span className="small muted row" style={{ justifyContent: 'flex-end' }}><Lock size={12} /> Restricted</span> },
        ]} />
      </Card>
      {reveal && (
        <Modal title={`${reveal.portal} — ${clientName(reveal.clientId)}`} onClose={() => setReveal(null)} footer={<button className="btn primary" onClick={() => setReveal(null)}>Close</button>}>
          {!shown ? (
            <div className="stack">
              <Callout>Revealing this credential will be recorded in the audit log under <b>{session.name}</b>. The value auto-hides after 30 seconds.</Callout>
              <button className="btn primary" onClick={() => { setShown(fakePw(reveal.id)); log('Viewed credentials', `${reveal.portal} — ${clientName(reveal.clientId)}`); setTimeout(() => setShown(null), 30000) }}><Eye size={14} /> I understand — reveal</button>
            </div>
          ) : (
            <dl className="kv"><dt>Username</dt><dd>{reveal.username}</dd><dt>Password</dt><dd className="row"><span className="mono bold">{shown}</span><button className="btn xs" onClick={() => toast('Copied to clipboard (clears in 30s)')}><Copy size={12} /> Copy</button></dd><dt>MFA</dt><dd>{reveal.mfaOwner}</dd></dl>
          )}
        </Modal>
      )}
    </>
  )
}
