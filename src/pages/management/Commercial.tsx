import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Send, Check, PenLine, FileSignature, Download, CreditCard } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Callout, Card, DataTable, Field, FilterSelect, Kpi, Modal, PageHeader, Tabs, Progress, Col } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { Invoice, Letter, Quotation, clientName, clients, empName, groupName, invoiceStatus, packages, revenueFor } from '../../data/seed'
import { TODAY, addDays, daysFromToday, fmtAED, fmtDate, fmtK, sum } from '../../lib/utils'

export const quoteTotal = (q: Quotation) => sum(q.lines.map(l => l.fee))
export const quoteParty = (q: Quotation) => (q.clientId ? clientName(q.clientId) : q.party)

/* ------------------------------------------------------------ Quotations */
export function QuotationsPage() {
  const quotes = useStore(s => s.quotations)
  const setStatus = useStore(s => s.setQuoteStatus)
  const addQuote = useStore(s => s.addQuote)
  const session = useStore(s => s.session)!
  const [sp, setSp] = useSearchParams()
  const [creating, setCreating] = useState(sp.get('new') === '1')
  const [sel, setSel] = useState<string | null>(null)
  const [status, setStatusF] = useState('')
  const [f, setF] = useState({ client: clients[0].id, title: 'Annual compliance package', picks: ['p1'] as string[] })
  useEffect(() => { if (sp.get('new')) setSp({}, { replace: true }) }, [])
  const q = quotes.find(x => x.id === sel)
  const isMgmt = session.role === 'management'
  const rows = quotes.filter(x => !status || x.status === status)
  const picked = packages.filter(p => f.picks.includes(p.id))
  return (
    <>
      <PageHeader title="Quotations" sub="Generate fee proposals from service packages and route them through partner approval">
        <button className="btn primary sm" onClick={() => setCreating(true)}><Plus size={14} /> New quotation</button>
      </PageHeader>
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => setStatusF('Pending Approval')} label="Pending approval" value={quotes.filter(x => x.status === 'Pending Approval').length} sub="Needs partner sign-off" />
        <Kpi onClick={() => setStatusF('Sent')} label="Sent to clients" value={quotes.filter(x => x.status === 'Sent').length} sub={fmtAED(sum(quotes.filter(x => x.status === 'Sent').map(quoteTotal)))} />
        <Kpi onClick={() => setStatusF('Accepted')} label="Accepted (30 days)" value={quotes.filter(x => x.status === 'Accepted').length} sub={fmtAED(sum(quotes.filter(x => x.status === 'Accepted').map(quoteTotal)))} />
        <Kpi onClick={() => setStatusF('')} label="Win rate" value="62%" sub="Last 90 days" />
      </div>
      <Card flush>
        <DataTable rows={rows} rowKey={x => x.id} pageSize={10} onRow={x => setSel(x.id)} searchText={x => `${x.id} ${quoteParty(x)} ${x.title}`}
          filters={<FilterSelect label="All statuses" value={status} onChange={setStatusF} options={['Draft', 'Pending Approval', 'Approved', 'Sent', 'Accepted', 'Rejected']} />}
          cols={[
            { key: 'id', header: 'Quote', sort: x => x.id, render: x => <div><div className="cell-main">{x.id}</div><div className="cell-sub">{x.title}</div></div> },
            { key: 'p', header: 'Client / prospect', render: x => quoteParty(x) },
            { key: 'a', header: 'Amount (excl. VAT)', align: 'right', sort: x => quoteTotal(x), render: x => fmtAED(quoteTotal(x)) },
            { key: 'by', header: 'Prepared by', render: x => empName(x.createdBy) },
            { key: 'v', header: 'Valid until', render: x => fmtDate(x.validUntil) },
            { key: 's', header: 'Status', render: x => <Badge>{x.status}</Badge> },
          ]} />
      </Card>
      {q && (
        <Modal wide title={`${q.id} — ${quoteParty(q)}`} onClose={() => setSel(null)} footer={<>
          {q.status === 'Draft' && <button className="btn primary" onClick={() => setStatus(q.id, 'Pending Approval')}>Submit for approval</button>}
          {q.status === 'Pending Approval' && isMgmt && <><button className="btn danger" onClick={() => setStatus(q.id, 'Rejected')}>Reject</button><button className="btn primary" onClick={() => setStatus(q.id, 'Approved')}><Check size={14} /> Approve</button></>}
          {q.status === 'Pending Approval' && !isMgmt && <span className="muted">Waiting for partner approval</span>}
          {q.status === 'Approved' && <button className="btn gold" onClick={() => setStatus(q.id, 'Sent')}><Send size={14} /> Email to client</button>}
          {q.status === 'Sent' && <button className="btn primary" onClick={() => setStatus(q.id, 'Accepted')}>Mark accepted</button>}
          {q.status === 'Accepted' && <span className="badge green">Accepted — create engagement letter next</span>}
        </>}>
          <div className="row between" style={{ marginBottom: 14 }}><div><div className="muted small">{q.title}</div><div className="small muted">Created {fmtDate(q.createdAt)} · valid until {fmtDate(q.validUntil)}</div></div><Badge>{q.status}</Badge></div>
          <table className="t"><thead><tr><th>Service</th><th className="right">Fee (AED)</th></tr></thead><tbody>
            {q.lines.map(l => <tr key={l.name}><td>{l.name}</td><td className="right mono">{l.fee.toLocaleString()}</td></tr>)}
            <tr><td className="right muted">Subtotal</td><td className="right mono">{quoteTotal(q).toLocaleString()}</td></tr>
            <tr><td className="right muted">VAT 5%</td><td className="right mono">{Math.round(quoteTotal(q) * 0.05).toLocaleString()}</td></tr>
            <tr><td className="right bold">Total</td><td className="right mono bold">{Math.round(quoteTotal(q) * 1.05).toLocaleString()}</td></tr>
          </tbody></table>
        </Modal>
      )}
      {creating && (
        <Modal wide title="New quotation" onClose={() => setCreating(false)} footer={<><button className="btn" onClick={() => setCreating(false)}>Cancel</button><button className="btn primary" disabled={!picked.length} onClick={() => {
          addQuote({ party: clientName(f.client), clientId: f.client, title: f.title, lines: picked.map(p => ({ name: p.name, fee: p.fee })), status: 'Pending Approval', createdBy: session.userId, createdAt: TODAY, validUntil: addDays(TODAY, 30) }); setCreating(false)
        }}>Generate & submit for approval</button></>}>
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <Field label="Client"><select className="input" value={f.client} onChange={e => setF({ ...f, client: e.target.value })}>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Proposal title"><input className="input" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field>
          </div>
          <div className="small muted" style={{ marginBottom: 8 }}>Service packages</div>
          {packages.map(p => (
            <label key={p.id} className="list-item" style={{ padding: '9px 0', cursor: 'pointer' }}>
              <input type="checkbox" checked={f.picks.includes(p.id)} onChange={e => setF({ ...f, picks: e.target.checked ? [...f.picks, p.id] : f.picks.filter(x => x !== p.id) })} />
              <div className="grow"><div className="t" style={{ fontSize: 13 }}>{p.name}</div><div className="s">{p.unit}</div></div><span className="mono bold">{fmtAED(p.fee)}</span>
            </label>))}
          <div className="row between" style={{ marginTop: 14, padding: 12, background: '#f6eedb', borderRadius: 10 }}><b>Total (excl. VAT)</b><b className="mono">{fmtAED(sum(picked.map(p => p.fee)))}</b></div>
        </Modal>
      )}
    </>
  )
}

/* ------------------------------------------------------------ Engagement letters */
const TEMPLATES = ['Tax Compliance Services', 'Statutory Audit (ISA 210)', 'Corporate Secretarial', 'AML / KYC Advisory', 'Bookkeeping & Accounting']
export function LettersPage() {
  const letters = useStore(s => s.letters)
  const setStatus = useStore(s => s.setLetterStatus)
  const addLetter = useStore(s => s.addLetter)
  const role = useStore(s => s.session!.role)
  const [sel, setSel] = useState<string | null>(null)
  const [sp] = useSearchParams()
  const [creating, setCreating] = useState(sp.get('new') === '1')
  const [f, setF] = useState({ client: clients[0].id, template: TEMPLATES[0] })
  const l = letters.find(x => x.id === sel)
  return (
    <>
      <PageHeader title="Engagement Letters" sub="Auto-prepared from client data and templates, approved by a partner and signed electronically">
        <button className="btn primary sm" onClick={() => setCreating(true)}><Plus size={14} /> Prepare letter</button>
      </PageHeader>
      <Card flush>
        <DataTable rows={letters} rowKey={x => x.id} onRow={x => setSel(x.id)} cols={[
          { key: 'id', header: 'Letter', render: x => <div><div className="cell-main">{x.title}</div><div className="cell-sub">{x.id} · {x.template}</div></div> },
          { key: 'c', header: 'Client', render: x => clientName(x.clientId) },
          { key: 'sg', header: 'Signatory', render: x => x.signatory },
          { key: 'd', header: 'Prepared', sort: x => x.date, render: x => fmtDate(x.date) },
          { key: 's', header: 'Status', render: x => <Badge>{x.status}</Badge> },
          { key: 'sd', header: 'Signed', render: x => x.signedAt ? fmtDate(x.signedAt) : '—' },
        ]} />
      </Card>
      {l && <LetterModal l={l} onClose={() => setSel(null)} canApprove={role === 'management'} setStatus={setStatus} />}
      {creating && (
        <Modal title="Prepare engagement letter" onClose={() => setCreating(false)} footer={<><button className="btn" onClick={() => setCreating(false)}>Cancel</button><button className="btn primary" onClick={() => {
          const c = clients.find(x => x.id === f.client)!
          addLetter({ clientId: c.id, title: `${f.template} engagement letter`, template: f.template, status: 'Draft', date: TODAY, signatory: c.people[0]?.name ?? 'Authorised signatory' }); setCreating(false)
        }}>Generate from template</button></>}>
          <div className="stack">
            <Field label="Client"><select className="input" value={f.client} onChange={e => setF({ ...f, client: e.target.value })}>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Template"><select className="input" value={f.template} onChange={e => setF({ ...f, template: e.target.value })}>{TEMPLATES.map(t => <option key={t}>{t}</option>)}</select></Field>
            <Callout tone="blue">Client legal name, licence number, TRN, signatory, scope of services and fee are merged from the client record automatically.</Callout>
          </div>
        </Modal>
      )}
    </>
  )
}
export function LetterModal({ l, onClose, canApprove, setStatus, clientSide }: { l: Letter; onClose: () => void; canApprove?: boolean; setStatus: (id: string, s: Letter['status']) => void; clientSide?: boolean }) {
  const c = clients.find(x => x.id === l.clientId)!
  const [sig, setSig] = useState('')
  return (
    <Modal wide title={l.title} onClose={onClose} footer={<>
      {l.status === 'Draft' && !clientSide && <button className="btn primary" onClick={() => setStatus(l.id, 'Pending Partner Approval')}>Submit for partner approval</button>}
      {l.status === 'Pending Partner Approval' && canApprove && <button className="btn primary" onClick={() => setStatus(l.id, 'Sent for Signature')}><Send size={14} /> Approve & send for e-signature</button>}
      {l.status === 'Sent for Signature' && <button className="btn gold" disabled={sig.length < 3} onClick={() => { setStatus(l.id, 'Signed'); onClose() }}><PenLine size={14} /> Sign electronically</button>}
      {l.status === 'Signed' && <button className="btn" onClick={onClose}><Download size={14} /> Download signed PDF</button>}
    </>}>
      <div className="card" style={{ padding: 28, background: '#fffdf8', fontSize: 13.5, lineHeight: 1.7 }}>
        <div className="eyebrow">Engagement letter · {l.id}</div>
        <p><b>To:</b> The Board of Directors, {c.name} ({c.entity}, Licence {c.licenceNo}, TRN {c.trn})</p>
        <p>We are pleased to confirm the terms on which Al Safwa Advisory Group will provide <b>{l.template.toLowerCase()}</b> services to {c.name}. Our services cover: {c.services.slice(0, 3).join(', ')}.</p>
        <p>Our professional fees will be <b>{fmtAED(c.fee)}</b> per annum plus 5% VAT, invoiced in accordance with the agreed billing schedule. Our work will comply with applicable UAE Corporate Tax, VAT and AML/CFT requirements, and records will be retained for the period required by the Federal Tax Authority.</p>
        <p>Client information is processed in accordance with the UAE Personal Data Protection Law (PDPL).</p>
        <hr style={{ border: 0, borderTop: '1px solid #e8e0cc', margin: '18px 0' }} />
        <div className="row between"><div><div className="small muted">For the Client</div><div className="bold">{l.signatory}</div>{l.status === 'Signed' ? <div style={{ fontFamily: 'cursive', fontSize: 22, color: '#264269' }}>{l.signatory}</div> : l.status === 'Sent for Signature' ? <input className="input" style={{ width: 240, marginTop: 6 }} placeholder="Type full name to sign" value={sig} onChange={e => setSig(e.target.value)} /> : <div className="muted small">Awaiting signature</div>}</div>
          <div><div className="small muted">For the Firm</div><div className="bold">{empName(c.partnerId)}</div><div className="small muted">{l.status === 'Signed' ? `E-signed ${fmtDate(l.signedAt)}` : 'Partner'}</div></div></div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------ Billing */
export function BillingPage() {
  const inScope = useScope()
  const fy = useStore(s => s.fy)
  const inv = useStore(s => s.invoices).filter(i => inScope(i.clientId))
  const pay = useStore(s => s.recordPayment)
  const toast = useStore(s => s.toast)
  const [tab, setTab] = useState('inv')
  const [status, setStatus] = useState('')
  const [paying, setPaying] = useState<Invoice | null>(null)
  const [inv1, setInv1] = useState<Invoice | null>(null)
  const nav = useNavigate()
  const billed = sum(inv.map(i => i.amount)), collected = sum(inv.map(i => i.paid)), out = billed - collected
  const overdue = inv.filter(i => invoiceStatus(i) === 'Overdue')
  const aging = useMemo(() => {
    const b = [['Current', 0], ['1–30 days', 0], ['31–60 days', 0], ['61–90 days', 0], ['90+ days', 0]] as [string, number][]
    inv.filter(i => i.amount > i.paid).forEach(i => { const o = -daysFromToday(i.due); const idx = o <= 0 ? 0 : o <= 30 ? 1 : o <= 60 ? 2 : o <= 90 ? 3 : 4; b[idx][1] += i.amount - i.paid })
    return b
  }, [inv])
  const byClient = useMemo(() => { const m = new Map<string, { billed: number; paid: number }>(); inv.forEach(i => { const x = m.get(i.clientId) ?? { billed: 0, paid: 0 }; x.billed += i.amount; x.paid += i.paid; m.set(i.clientId, x) }); return [...m].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.billed - a.billed) }, [inv])
  const cols: Col<Invoice>[] = [
    { key: 'id', header: 'Invoice', sort: i => i.id, render: i => <div><div className="cell-main">{i.id}</div><div className="cell-sub">{i.desc}</div></div> },
    { key: 'c', header: 'Client', render: i => clientName(i.clientId) },
    { key: 'i', header: 'Issued / due', sort: i => i.due, render: i => <div>{fmtDate(i.issued)}<div className="cell-sub">due {fmtDate(i.due)}</div></div> },
    { key: 'a', header: 'Amount (incl. VAT)', align: 'right', sort: i => i.amount, render: i => fmtAED(i.amount) },
    { key: 'b', header: 'Balance', align: 'right', sort: i => i.amount - i.paid, render: i => fmtAED(i.amount - i.paid) },
    { key: 'e', header: 'E-invoice', render: i => <Badge tone={i.einvoice === 'Submitted' ? 'green' : i.einvoice === 'Pending' ? 'amber' : 'red'} dot={false}>{i.einvoice}</Badge> },
    { key: 's', header: 'Status', render: i => <Badge>{invoiceStatus(i)}</Badge> },
    { key: 'x', header: '', align: 'right', render: i => i.paid < i.amount ? <button className="btn xs" onClick={e => { e.stopPropagation(); setPaying(i) }}><CreditCard size={12} /> Record</button> : null },
  ]
  return (
    <>
      <PageHeader title="Billing & Collection" sub="Invoicing, payment tracking, ageing and client-wise revenue — UAE e-invoicing status tracked per invoice">
        <button className="btn sm" onClick={() => toast('Statement of account exported')}><Download size={14} /> Export</button>
        <button className="btn primary sm" onClick={() => toast('Invoice draft created from completed engagements')}><Plus size={14} /> New invoice</button>
      </PageHeader>
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => { setTab('inv'); setStatus('') }} label="Billed (2026)" value={fmtK(billed)} sub={`${inv.length} invoices`} />
        <Kpi onClick={() => { setTab('inv'); setStatus('Paid') }} label="Collected" value={fmtK(collected)} sub={`${Math.round((collected / billed) * 100)}% collection rate`} />
        <Kpi onClick={() => setTab('age')} label="Outstanding" value={fmtK(out)} sub={`${inv.filter(i => i.amount > i.paid).length} open invoices`} />
        <Kpi onClick={() => { setTab('inv'); setStatus('Overdue') }} label="Overdue" value={fmtK(sum(overdue.map(i => i.amount - i.paid)))} sub={`${overdue.length} invoices past due`} warn />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'inv', label: 'Invoices' }, { id: 'age', label: 'Outstanding & ageing' }, { id: 'rev', label: 'Revenue by client' }]} />
      {tab === 'inv' && <Card flush><DataTable rows={inv} cols={cols} rowKey={i => i.id} pageSize={12} onRow={setInv1} initialSort={{ key: 'i', dir: 'desc' }} searchText={i => `${i.id} ${clientName(i.clientId)} ${i.desc}`} filters={<FilterSelect label="All statuses" value={status} onChange={setStatus} options={['Paid', 'Partially Paid', 'Unpaid', 'Overdue']} />} /></Card>}
      {tab === 'age' && (
        <div className="grid g-main">
          <Card title="Receivables ageing" sub="AED thousands">
            <div style={{ height: 260 }}><ResponsiveContainer><BarChart data={aging.map(([n, v]) => ({ n, v: Math.round(v / 1000) }))}><CartesianGrid vertical={false} stroke="#eef0f5" /><XAxis dataKey="n" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} width={36} /><Tooltip formatter={(v: number) => `AED ${v}K`} /><Bar dataKey="v" fill="#264269" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div>
          </Card>
          <Card title="Top overdue clients" flush>
            {overdue.sort((a, b) => (b.amount - b.paid) - (a.amount - a.paid)).slice(0, 6).map(i => <div className="list-item" key={i.id} style={{ cursor: 'pointer' }} onClick={() => setInv1(i)}><div className="grow"><div className="t" style={{ fontSize: 13 }}>{clientName(i.clientId)}</div><div className="s">{i.id} · {-daysFromToday(i.due)} days overdue</div></div><b className="mono">{fmtAED(i.amount - i.paid)}</b><button className="btn xs" onClick={e => { e.stopPropagation(); toast('Payment reminder sent') }}>Remind</button></div>)}
          </Card>
        </div>
      )}
      {tab === 'rev' && (
        <div className="grid g-main">
          <Card title="Monthly billing vs collection" sub={`FY ${fy}${fy > 2026 ? ' projection' : ''} · AED thousands`}><div style={{ height: 300 }}><ResponsiveContainer><BarChart data={revenueFor(fy)}><CartesianGrid vertical={false} stroke="#eef0f5" /><XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} width={36} /><Tooltip formatter={(v: number) => `AED ${v}K`} /><Legend iconType="circle" /><Bar dataKey="billed" name="Billed" fill="#264269" radius={[4, 4, 0, 0]} /><Bar dataKey="collected" name="Collected" fill="#c4a468" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
          <Card title="Top clients by revenue" flush>{byClient.slice(0, 8).map((r, i) => <div className="list-item" key={r.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/clients/${r.id}`)}><span className="faint bold" style={{ width: 18 }}>{i + 1}</span><div className="grow"><div className="t" style={{ fontSize: 13 }}>{clientName(r.id)}</div><Progress value={(r.paid / r.billed) * 100} tone="gold" /></div><b className="mono">{fmtK(r.billed)}</b></div>)}</Card>
        </div>
      )}
      {inv1 && (
        <Modal title={`${inv1.id} — ${clientName(inv1.clientId)}`} onClose={() => setInv1(null)} footer={<><button className="btn" onClick={() => toast(`Invoice ${inv1.id} downloaded (PDF)`)}><Download size={14} /> Download</button><button className="btn" onClick={() => toast('Reminder sent to client finance contact')}>Send reminder</button>{inv1.paid < inv1.amount && <button className="btn primary" onClick={() => { setPaying(inv1); setInv1(null) }}><CreditCard size={14} /> Record payment</button>}</>}>
          <dl className="kv"><dt>Description</dt><dd>{inv1.desc}</dd><dt>Issued / due</dt><dd>{fmtDate(inv1.issued)} → {fmtDate(inv1.due)}</dd><dt>Amount (incl. 5% VAT)</dt><dd>{fmtAED(inv1.amount)}</dd><dt>Paid</dt><dd>{fmtAED(inv1.paid)}</dd><dt>Balance</dt><dd className="bold">{fmtAED(inv1.amount - inv1.paid)}</dd><dt>Status</dt><dd><Badge>{invoiceStatus(inv1)}</Badge></dd><dt>E-invoice (UAE)</dt><dd><Badge tone={inv1.einvoice === 'Submitted' ? 'green' : inv1.einvoice === 'Pending' ? 'amber' : 'red'} dot={false}>{inv1.einvoice}</Badge></dd></dl>
        </Modal>
      )}
      {paying && (
        <Modal title={`Record payment — ${paying.id}`} onClose={() => setPaying(null)} footer={<><button className="btn" onClick={() => setPaying(null)}>Cancel</button><button className="btn primary" onClick={() => { pay(paying.id, paying.amount - paying.paid); setPaying(null) }}>Record full balance</button></>}>
          <dl className="kv"><dt>Client</dt><dd>{clientName(paying.clientId)}</dd><dt>Invoice total</dt><dd>{fmtAED(paying.amount)}</dd><dt>Balance due</dt><dd className="bold">{fmtAED(paying.amount - paying.paid)}</dd></dl>
        </Modal>
      )}
    </>
  )
}
