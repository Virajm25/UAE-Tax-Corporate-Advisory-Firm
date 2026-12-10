import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Send, Check, PenLine, Download, CreditCard, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Callout, Card, DataTable, Field, FilterSelect, Kpi, Modal, PageHeader, Tabs, Progress, Col } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { Invoice, Letter, Quotation, clientName, clients, empName, groupName, invoiceStatus, packages, revenueFor } from '../../data/seed'
import { TODAY, addDays, daysFromToday, fmtAED, fmtDate, fmtK, sum } from '../../lib/utils'
import { SignatureImg, SignaturePicker } from './Signatures'

export const quoteSubtotal = (q: Quotation) => sum(q.lines.map(l => l.fee))
export const quoteTotal = (q: Quotation) => Math.max(0, quoteSubtotal(q) - (q.discount ?? 0))
export const quoteVat = (q: Quotation) => (q.vat === false ? 0 : Math.round(quoteTotal(q) * 0.05))
export const quoteParty = (q: Quotation) => (q.clientId ? clientName(q.clientId) : q.party)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const SECTION = (title: string, hint?: string) => <div className="form-section">{title}{hint && <small>{hint}</small>}</div>
const PAYMENT_TERMS = ['100% advance', '50% advance, 50% on completion', 'Quarterly in advance', 'Monthly in arrears', 'Net 15 days', 'Net 30 days', 'Milestone based']
const BILLING = ['One-time', 'Monthly', 'Quarterly', 'Half-yearly', 'Annually']
const CATEGORIES = ['Tax & compliance', 'Audit & assurance', 'Accounting & bookkeeping', 'Company formation & licensing', 'AML / KYC & governance', 'Advisory & restructuring', 'Mixed / multi-service']
const PERIODS = ['12 months', '6 months', '3 months', 'One-off assignment', 'Until completion']
interface Line { key: string; name: string; unit: string; qty: string; rate: string }
const lineOf = (p: (typeof packages)[number]): Line => ({ key: p.id + Math.random().toString(36).slice(2, 6), name: p.name, unit: p.unit, qty: p.unit === 'per month' ? '12' : '1', rate: String(p.fee) })

/* ------------------------------------------------------------ Quotations */
export function QuotationsPage() {
  const quotes = useStore(s => s.quotations)
  const setStatus = useStore(s => s.setQuoteStatus)
  const [sp, setSp] = useSearchParams()
  const [creating, setCreating] = useState(sp.get('new') === '1')
  const [sel, setSel] = useState<string | null>(null)
  const [status, setStatusF] = useState('')
  const session = useStore(s => s.session)!
  useEffect(() => { if (sp.get('new')) setSp({}, { replace: true }) }, [])
  const q = quotes.find(x => x.id === sel)
  const sigs = useStore(s => s.signatures)
  const isMgmt = session.role === 'management'
  const rows = quotes.filter(x => !status || x.status === status)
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
          <div className="row between" style={{ marginBottom: 14 }}><div><div className="muted small">{q.title}{q.ref ? ` · Ref ${q.ref}` : ''}</div><div className="small muted">Created {fmtDate(q.createdAt)} · valid until {fmtDate(q.validUntil)}</div></div><Badge>{q.status}</Badge></div>
          {(q.contactName || q.category || q.paymentTerms) && (
            <dl className="kv" style={{ marginBottom: 14 }}>
              {q.contactName && <><dt>Attention</dt><dd>{q.contactName}{q.contactEmail ? ` · ${q.contactEmail}` : ''}{q.contactPhone ? ` · ${q.contactPhone}` : ''}</dd></>}
              {q.category && <><dt>Service category</dt><dd>{q.category}{q.period ? ` · ${q.period}` : ''}</dd></>}
              {q.paymentTerms && <><dt>Payment terms</dt><dd>{q.paymentTerms}{q.billing ? ` · billed ${q.billing.toLowerCase()}` : ''}</dd></>}
              {q.approverId && <><dt>Partner approver</dt><dd>{empName(q.approverId)}</dd></>}
            </dl>
          )}
          <div className="table-wrap"><table className="t"><thead><tr><th>Service</th><th className="right">Qty</th><th className="right">Rate</th><th className="right">Fee ({q.currency ?? 'AED'})</th></tr></thead><tbody>
            {q.lines.map(l => <tr key={l.name}><td>{l.name}{l.unit ? <div className="cell-sub">{l.unit}</div> : null}</td><td className="right mono">{l.qty ?? 1}</td><td className="right mono">{(l.rate ?? l.fee).toLocaleString()}</td><td className="right mono">{l.fee.toLocaleString()}</td></tr>)}
            <tr><td colSpan={3} className="right muted">Subtotal</td><td className="right mono">{quoteSubtotal(q).toLocaleString()}</td></tr>
            {!!q.discount && <tr><td colSpan={3} className="right muted">Discount</td><td className="right mono">− {q.discount.toLocaleString()}</td></tr>}
            <tr><td colSpan={3} className="right muted">VAT 5%{q.vat === false ? ' (not applied)' : ''}</td><td className="right mono">{quoteVat(q).toLocaleString()}</td></tr>
            <tr><td colSpan={3} className="right bold">Total</td><td className="right mono bold">{(quoteTotal(q) + quoteVat(q)).toLocaleString()}</td></tr>
          </tbody></table></div>
          {q.scope && <div style={{ marginTop: 14 }}><div className="small muted">Scope & assumptions</div><div style={{ whiteSpace: 'pre-wrap', fontSize: 13, marginTop: 4 }}>{q.scope}</div></div>}
          {q.notes && <div style={{ marginTop: 12 }}><div className="small muted">Notes to client</div><div style={{ whiteSpace: 'pre-wrap', fontSize: 13, marginTop: 4 }}>{q.notes}</div></div>}
          {q.signatureId && (() => { const s = sigs.find(x => x.id === q.signatureId); return s ? <div style={{ marginTop: 16 }}><div className="small muted">Authorised by</div><SignatureImg src={s.image} alt={s.name} height={48} /><div className="bold" style={{ fontSize: 13 }}>{s.name}</div><div className="small muted">{s.title}</div></div> : null })()}
        </Modal>
      )}
      {creating && <NewQuotationModal onClose={() => setCreating(false)} />}
    </>
  )
}

function NewQuotationModal({ onClose }: { onClose: () => void }) {
  const addQuote = useStore(s => s.addQuote)
  const session = useStore(s => s.session)!
  const [kind, setKind] = useState<'client' | 'prospect'>('client')
  const [f, setF] = useState({
    client: clients[0].id, prospect: '', contactName: '', contactEmail: '', contactPhone: '',
    title: 'Annual compliance package', ref: '', category: CATEGORIES[0], validDays: '30', period: PERIODS[0], approver: 'e1', currency: 'AED',
    discount: '', vat: true, paymentTerms: PAYMENT_TERMS[1], billing: BILLING[0],
    scope: 'Services will be delivered in line with UAE Federal Tax Authority requirements. Fees exclude government/regulator fees, translation and attestation costs, and are valid for the period stated above.',
    notes: '', internal: '', sig: [] as string[],
  })
  const [lines, setLines] = useState<Line[]>([lineOf(packages[0])])
  const [add, setAdd] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const set = (k: string, v: any) => { setF(x => ({ ...x, [k]: v })); setErr(e => ({ ...e, [k]: '' })) }
  const upd = (key: string, patch: Partial<Line>) => { setLines(ls => ls.map(l => l.key === key ? { ...l, ...patch } : l)); setErr(e => ({ ...e, lines: '' })) }
  const amount = (l: Line) => Math.max(0, (+l.qty || 0) * (+l.rate || 0))
  const subtotal = sum(lines.map(amount)); const discount = Math.min(subtotal, Math.max(0, +f.discount || 0))
  const net = subtotal - discount; const vat = f.vat ? Math.round(net * 0.05) : 0
  const client = clients.find(c => c.id === f.client)

  const validate = () => {
    const e: Record<string, string> = {}
    if (kind === 'prospect' && !f.prospect.trim()) e.prospect = 'Enter the prospect’s company name.'
    if (!f.title.trim()) e.title = 'Give the proposal a title.'
    if (f.contactEmail && !EMAIL_RE.test(f.contactEmail)) e.contactEmail = 'Enter a valid email address.'
    if (kind === 'prospect' && !f.contactName.trim()) e.contactName = 'Enter a contact person for the prospect.'
    if (!lines.length) e.lines = 'Add at least one service line.'
    else if (lines.some(l => !l.name.trim() || !(+l.qty > 0) || !(+l.rate >= 0) || l.rate === '')) e.lines = 'Every line needs a service name, a quantity above 0 and a rate.'
    if (!(+f.discount >= 0)) e.discount = 'Discount can’t be negative.'
    else if (+f.discount > subtotal) e.discount = 'Discount can’t exceed the subtotal.'
    setErr(e); return !Object.values(e).some(Boolean)
  }
  const submit = (status: 'Draft' | 'Pending Approval') => {
    if (!validate()) return
    addQuote({
      party: kind === 'client' ? client!.name : f.prospect.trim() + ' (Lead)', clientId: kind === 'client' ? f.client : undefined, title: f.title.trim(),
      lines: lines.map(l => ({ name: l.name.trim(), unit: l.unit, qty: +l.qty, rate: +l.rate, fee: amount(l) })), status, createdBy: session.userId, createdAt: TODAY, validUntil: addDays(TODAY, +f.validDays),
      contactName: f.contactName.trim() || (kind === 'client' ? client?.people[0]?.name : undefined), contactEmail: f.contactEmail.trim() || (kind === 'client' ? client?.email : undefined), contactPhone: f.contactPhone.trim() || undefined,
      ref: f.ref.trim() || undefined, category: f.category, period: f.period, paymentTerms: f.paymentTerms, billing: f.billing, discount: discount || undefined, vat: f.vat, scope: f.scope.trim() || undefined,
      notes: f.notes.trim() || undefined, approverId: f.approver, signatureId: f.sig[0], currency: f.currency,
    })
    onClose()
  }
  const cat = packages.filter(p => !lines.some(l => l.name === p.name))
  return (
    <Modal xl title="New quotation" onClose={onClose} footer={<>
      <div className="grow small muted hide-m">Total <b className="mono" style={{ color: 'var(--text)' }}>{fmtAED(net + vat)}</b> incl. VAT</div>
      <button className="btn" onClick={onClose}>Cancel</button><button className="btn" onClick={() => submit('Draft')}>Save as draft</button><button className="btn primary" onClick={() => submit('Pending Approval')}>Generate & submit for approval</button></>}>
      <div className="form-grid">
        {SECTION('1 · Recipient', 'Who is this proposal for?')}
        <div className="span-2"><div className="seg"><button className={kind === 'client' ? 'active' : ''} onClick={() => setKind('client')}>Existing client</button><button className={kind === 'prospect' ? 'active' : ''} onClick={() => setKind('prospect')}>New prospect / lead</button></div></div>
        {kind === 'client'
          ? <Field label="Client *" hint={client ? `${client.entity} · ${client.emirate} · TRN ${client.trn}` : undefined}><select className="input" value={f.client} onChange={e => set('client', e.target.value)}>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          : <Field label="Prospect company name *" error={err.prospect}><input className={`input${err.prospect ? ' invalid' : ''}`} value={f.prospect} onChange={e => set('prospect', e.target.value)} placeholder="e.g. Bluewave Marine FZE" /></Field>}
        <Field label={kind === 'client' ? 'Attention (contact person)' : 'Contact person *'} error={err.contactName}><input className={`input${err.contactName ? ' invalid' : ''}`} value={f.contactName} onChange={e => set('contactName', e.target.value)} placeholder={kind === 'client' ? client?.people[0]?.name ?? 'Name' : 'Full name'} /></Field>
        <Field label="Contact email" error={err.contactEmail}><input className={`input${err.contactEmail ? ' invalid' : ''}`} value={f.contactEmail} onChange={e => set('contactEmail', e.target.value)} placeholder={kind === 'client' ? client?.email : 'name@company.ae'} /></Field>
        <Field label="Contact phone / WhatsApp"><input className="input" value={f.contactPhone} onChange={e => set('contactPhone', e.target.value)} placeholder="+971 50 000 0000" /></Field>

        {SECTION('2 · Proposal details')}
        <Field label="Proposal title *" error={err.title}><input className={`input${err.title ? ' invalid' : ''}`} value={f.title} onChange={e => set('title', e.target.value)} /></Field>
        <Field label="Reference / RFQ number"><input className="input" value={f.ref} onChange={e => set('ref', e.target.value)} placeholder="Client’s reference, if any" /></Field>
        <Field label="Service category"><select className="input" value={f.category} onChange={e => set('category', e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Engagement period"><select className="input" value={f.period} onChange={e => set('period', e.target.value)}>{PERIODS.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Quote valid for"><select className="input" value={f.validDays} onChange={e => set('validDays', e.target.value)}>{['15', '30', '45', '60', '90'].map(d => <option key={d} value={d}>{d} days — until {fmtDate(addDays(TODAY, +d))}</option>)}</select></Field>
        <Field label="Partner approver"><select className="input" value={f.approver} onChange={e => set('approver', e.target.value)}>{['e1', 'e2'].map(i => <option key={i} value={i}>{empName(i)}</option>)}</select></Field>
        <Field label="Prepared by"><input className="input" value={empName(session.userId)} readOnly /></Field>
        <Field label="Currency"><select className="input" value={f.currency} onChange={e => set('currency', e.target.value)}><option>AED</option></select></Field>

        {SECTION('3 · Services & fees', 'Pick from the catalogue or add a custom line — rates and quantities are editable')}
        <div className="span-2">
          <div className="table-wrap"><table className="line-table">
            <thead><tr><th style={{ minWidth: 200 }}>Service</th><th style={{ width: 110 }}>Unit</th><th style={{ width: 80 }}>Qty</th><th style={{ width: 120 }}>Rate (AED)</th><th className="right" style={{ width: 120, textAlign: 'right' }}>Amount</th><th style={{ width: 36 }} /></tr></thead>
            <tbody>{lines.map(l => (
              <tr key={l.key}>
                <td><input className="input" value={l.name} onChange={e => upd(l.key, { name: e.target.value })} placeholder="Service description" /></td>
                <td><input className="input" value={l.unit} onChange={e => upd(l.key, { unit: e.target.value })} placeholder="per year" /></td>
                <td><input className="input" type="number" min="0" step="1" value={l.qty} onChange={e => upd(l.key, { qty: e.target.value })} /></td>
                <td><input className="input" type="number" min="0" step="100" value={l.rate} onChange={e => upd(l.key, { rate: e.target.value })} /></td>
                <td className="right mono bold" style={{ textAlign: 'right' }}>{amount(l).toLocaleString()}</td>
                <td><button type="button" className="btn ghost xs" title="Remove line" onClick={() => setLines(ls => ls.filter(x => x.key !== l.key))}><X size={14} /></button></td>
              </tr>))}
            </tbody></table></div>
          {err.lines && <div className="err-text" style={{ marginTop: 6 }}>{err.lines}</div>}
          <div className="row wrap" style={{ marginTop: 10 }}>
            <select className="input" style={{ maxWidth: 340 }} value={add} onChange={e => { const p = packages.find(x => x.id === e.target.value); if (p) { setLines(ls => [...ls, lineOf(p)]); setErr(x => ({ ...x, lines: '' })) } setAdd('') }}>
              <option value="">+ Add from service catalogue…</option>{cat.map(p => <option key={p.id} value={p.id}>{p.name} — {fmtAED(p.fee)} {p.unit}</option>)}
            </select>
            <button type="button" className="btn sm" onClick={() => setLines(ls => [...ls, { key: 'x' + Math.random().toString(36).slice(2, 7), name: '', unit: 'one-off', qty: '1', rate: '' }])}><Plus size={14} /> Custom line</button>
          </div>
        </div>
        <Field label="Discount (AED)" error={err.discount} hint="Optional — applied before VAT"><input className={`input${err.discount ? ' invalid' : ''}`} type="number" min="0" step="100" value={f.discount} onChange={e => set('discount', e.target.value)} placeholder="0" /></Field>
        <Field label="VAT"><label className="row" style={{ height: 42, cursor: 'pointer' }}><input type="checkbox" checked={f.vat} onChange={e => set('vat', e.target.checked)} />Apply 5% UAE VAT to this quotation</label></Field>
        <div className="span-2 totals">
          <div><span className="muted">Subtotal</span><span className="mono">{fmtAED(subtotal)}</span></div>
          {discount > 0 && <div><span className="muted">Discount</span><span className="mono">− {fmtAED(discount)}</span></div>}
          <div><span className="muted">VAT 5%{f.vat ? '' : ' (not applied)'}</span><span className="mono">{fmtAED(vat)}</span></div>
          <div className="grand"><span>Total</span><span className="mono">{fmtAED(net + vat)}</span></div>
        </div>

        {SECTION('4 · Terms & authorisation')}
        <Field label="Payment terms"><select className="input" value={f.paymentTerms} onChange={e => set('paymentTerms', e.target.value)}>{PAYMENT_TERMS.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Billing frequency"><select className="input" value={f.billing} onChange={e => set('billing', e.target.value)}>{BILLING.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field className="span-2" label="Scope & assumptions"><textarea className="input" rows={3} value={f.scope} onChange={e => set('scope', e.target.value)} /></Field>
        <Field className="span-2" label="Notes to client"><textarea className="input" rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Anything the client should know — shown on the proposal" /></Field>
        <Field className="span-2" label="Internal notes" hint="Only visible to the firm"><textarea className="input" rows={2} value={f.internal} onChange={e => set('internal', e.target.value)} placeholder="Negotiation context, referral source, special pricing reason…" /></Field>
        <div className="span-2 field"><label>Authorised signatory (optional)</label><SignaturePicker multi={false} value={f.sig} onChange={v => set('sig', v)} /></div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------ Engagement letters */
const TEMPLATES = ['Tax Compliance Services', 'Statutory Audit (ISA 210)', 'Corporate Secretarial', 'AML / KYC Advisory', 'Bookkeeping & Accounting']
const SERVICES = ['VAT Compliance', 'Corporate Tax', 'Statutory Audit', 'Bookkeeping', 'Licence Renewal', 'UBO & Corporate Secretarial', 'AML / KYC Support', 'Payroll & WPS', 'Tax Advisory']
export function LettersPage() {
  const letters = useStore(s => s.letters)
  const sigs = useStore(s => s.signatures)
  const setStatus = useStore(s => s.setLetterStatus)
  const role = useStore(s => s.session!.role)
  const [sel, setSel] = useState<string | null>(null)
  const [sp, setSp] = useSearchParams()
  const [creating, setCreating] = useState(sp.get('new') === '1')
  useEffect(() => { if (sp.get('new')) setSp({}, { replace: true }) }, [])
  const l = letters.find(x => x.id === sel)
  return (
    <>
      <PageHeader title="Engagement Letters" sub="Auto-prepared from client data and templates, approved by a partner and signed electronically">
        <button className="btn primary sm" onClick={() => setCreating(true)}><Plus size={14} /> Prepare letter</button>
      </PageHeader>
      <Card flush>
        <DataTable rows={letters} rowKey={x => x.id} onRow={x => setSel(x.id)} searchText={x => `${x.id} ${x.title} ${clientName(x.clientId)}`} cols={[
          { key: 'id', header: 'Letter', render: x => <div><div className="cell-main">{x.title}</div><div className="cell-sub">{x.id} · {x.template}</div></div> },
          { key: 'c', header: 'Client', render: x => clientName(x.clientId) },
          { key: 'sg', header: 'Client signatory', render: x => x.signatory },
          { key: 'fs', header: 'Firm signature', render: x => { const att = (x.signatureIds ?? []).map(id => sigs.find(s => s.id === id)).filter(Boolean); return att.length ? <div className="row" style={{ gap: 8 }}>{att.map(s => <span key={s!.id} title={s!.name} style={{ background: '#fffdf8', border: '1px solid var(--border)', borderRadius: 6, padding: '1px 6px' }}><SignatureImg src={s!.image} alt={s!.name} height={24} /></span>)}</div> : <span className="faint small">Not attached</span> } },
          { key: 'd', header: 'Prepared', sort: x => x.date, render: x => fmtDate(x.date) },
          { key: 's', header: 'Status', render: x => <Badge>{x.status}</Badge> },
          { key: 'sd', header: 'Signed', render: x => x.signedAt ? fmtDate(x.signedAt) : '—' },
        ]} />
      </Card>
      {l && <LetterModal l={l} onClose={() => setSel(null)} canApprove={role === 'management'} setStatus={setStatus} />}
      {creating && <NewLetterModal onClose={() => setCreating(false)} />}
    </>
  )
}

function NewLetterModal({ onClose }: { onClose: () => void }) {
  const addLetter = useStore(s => s.addLetter)
  const sigs = useStore(s => s.signatures)
  const first = clients[0]
  const [f, setF] = useState({
    client: first.id, template: TEMPLATES[0], title: '', date: TODAY, from: TODAY, to: addDays(TODAY, 364), fee: String(first.fee), billing: 'Quarterly in advance',
    signatory: first.people[0]?.name ?? '', signatoryTitle: 'Director', signatoryEmail: first.email, notes: '',
    scope: first.services.slice(0, 4), sig: sigs.slice(0, 1).map(s => s.id),
  })
  const [err, setErr] = useState<Record<string, string>>({})
  const set = (k: string, v: any) => { setF(x => ({ ...x, [k]: v })); setErr(e => ({ ...e, [k]: '' })) }
  const pickClient = (id: string) => { const c = clients.find(x => x.id === id)!; setF(x => ({ ...x, client: id, fee: String(c.fee), signatory: c.people[0]?.name ?? '', signatoryEmail: c.email, scope: c.services.slice(0, 4) })); setErr({}) }
  const c = clients.find(x => x.id === f.client)!
  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.signatory.trim()) e.signatory = 'Enter the client’s authorised signatory.'
    if (!EMAIL_RE.test(f.signatoryEmail)) e.signatoryEmail = 'Enter a valid email — the signing link is sent here.'
    if (!(+f.fee > 0)) e.fee = 'Enter the professional fee.'
    if (!f.scope.length) e.scope = 'Select at least one service in scope.'
    if (f.to <= f.from) e.to = 'The end date must be after the start date.'
    setErr(e); if (Object.values(e).some(Boolean)) return
    addLetter({ clientId: c.id, title: f.title.trim() || `${f.template} engagement letter`, template: f.template, status: 'Draft', date: f.date, signatory: f.signatory.trim(), signatoryTitle: f.signatoryTitle.trim() || undefined, fee: +f.fee, scope: f.scope, periodFrom: f.from, periodTo: f.to, billing: f.billing, notes: f.notes.trim() || undefined, signatureIds: f.sig })
    onClose()
  }
  return (
    <Modal xl title="Prepare engagement letter" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={submit}>Generate from template</button></>}>
      <div className="form-grid">
        {SECTION('1 · Client & template')}
        <Field label="Client *" hint={`${c.entity} · Licence ${c.licenceNo} · TRN ${c.trn}`}><select className="input" value={f.client} onChange={e => pickClient(e.target.value)}>{clients.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="Letter template"><select className="input" value={f.template} onChange={e => set('template', e.target.value)}>{TEMPLATES.map(t => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Letter title" hint="Leave blank to use the template name"><input className="input" value={f.title} onChange={e => set('title', e.target.value)} placeholder={`${f.template} engagement letter`} /></Field>
        <Field label="Letter date"><input className="input" type="date" value={f.date} onChange={e => set('date', e.target.value)} /></Field>

        {SECTION('2 · Scope, period & fees')}
        <div className="span-2 field"><label>Services in scope *</label>
          <div className="chip-pick">{SERVICES.map(s => <button type="button" key={s} className={`chip${f.scope.includes(s) ? ' on' : ''}`} onClick={() => set('scope', f.scope.includes(s) ? f.scope.filter(x => x !== s) : [...f.scope, s])}>{s}</button>)}</div>
          {err.scope && <div className="err-text">{err.scope}</div>}
        </div>
        <Field label="Engagement period — from"><input className="input" type="date" value={f.from} onChange={e => set('from', e.target.value)} /></Field>
        <Field label="Engagement period — to" error={err.to}><input className={`input${err.to ? ' invalid' : ''}`} type="date" value={f.to} onChange={e => set('to', e.target.value)} /></Field>
        <Field label="Professional fee (AED, per annum, excl. VAT) *" error={err.fee}><input className={`input${err.fee ? ' invalid' : ''}`} type="number" min="0" step="500" value={f.fee} onChange={e => set('fee', e.target.value)} /></Field>
        <Field label="Billing schedule"><select className="input" value={f.billing} onChange={e => set('billing', e.target.value)}>{['100% advance', 'Quarterly in advance', 'Monthly in arrears', 'Milestone based', 'On completion'].map(b => <option key={b}>{b}</option>)}</select></Field>

        {SECTION('3 · Client signatory')}
        <Field label="Authorised signatory *" error={err.signatory}><input className={`input${err.signatory ? ' invalid' : ''}`} value={f.signatory} onChange={e => set('signatory', e.target.value)} placeholder="Full name" /></Field>
        <Field label="Designation"><input className="input" value={f.signatoryTitle} onChange={e => set('signatoryTitle', e.target.value)} placeholder="e.g. Director" /></Field>
        <Field className="span-2" label="E-signature link will be sent to *" error={err.signatoryEmail}><input className={`input${err.signatoryEmail ? ' invalid' : ''}`} value={f.signatoryEmail} onChange={e => set('signatoryEmail', e.target.value)} /></Field>

        {SECTION('4 · Firm signatures', 'Attach the partners who sign on behalf of Sanghavi & Bafana')}
        <div className="span-2 field"><SignaturePicker value={f.sig} onChange={v => set('sig', v)} /></div>

        {SECTION('5 · Special terms')}
        <Field className="span-2" label="Additional terms / notes"><textarea className="input" rows={3} value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Anything specific to this client — scope exclusions, reporting deadlines, fee escalation clause…" /></Field>
        <div className="span-2"><Callout tone="blue">Client legal name, licence number, TRN, entity type and standard terms are merged from the client record automatically.</Callout></div>
      </div>
    </Modal>
  )
}

export function LetterModal({ l, onClose, canApprove, setStatus, clientSide }: { l: Letter; onClose: () => void; canApprove?: boolean; setStatus: (id: string, s: Letter['status']) => void; clientSide?: boolean }) {
  const c = clients.find(x => x.id === l.clientId)!
  const sigs = useStore(s => s.signatures)
  const setSigs = useStore(s => s.setLetterSignatures)
  const [sig, setSig] = useState('')
  const attached = (l.signatureIds ?? []).map(id => sigs.find(s => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s)
  const scope = l.scope?.length ? l.scope : c.services.slice(0, 3)
  const fee = l.fee ?? c.fee
  const editable = !clientSide && canApprove && l.status !== 'Signed'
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
        <p>We are pleased to confirm the terms on which Sanghavi & Bafana Consultants will provide <b>{l.template.toLowerCase()}</b> services to {c.name}. Our services cover: {scope.join(', ')}.</p>
        {(l.periodFrom || l.billing) && <p>This engagement runs from <b>{fmtDate(l.periodFrom ?? l.date)}</b>{l.periodTo ? <> to <b>{fmtDate(l.periodTo)}</b></> : null}{l.billing ? <>, billed <b>{l.billing.toLowerCase()}</b></> : null}.</p>}
        <p>Our professional fees will be <b>{fmtAED(fee)}</b> per annum plus 5% VAT, invoiced in accordance with the agreed billing schedule. Our work will comply with applicable UAE Corporate Tax, VAT and AML/CFT requirements, and records will be retained for the period required by the Federal Tax Authority.</p>
        <p>Client information is processed in accordance with the UAE Personal Data Protection Law (PDPL).</p>
        {l.notes && <p><b>Additional terms:</b> {l.notes}</p>}
        <hr style={{ border: 0, borderTop: '1px solid #e8e0cc', margin: '18px 0' }} />
        <div className="row between" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 24 }}>
          <div><div className="small muted">For the Client</div><div className="bold">{l.signatory}</div>{l.signatoryTitle && <div className="small muted">{l.signatoryTitle}</div>}{l.status === 'Signed' ? <div style={{ fontFamily: 'cursive', fontSize: 22, color: '#264269' }}>{l.signatory}</div> : l.status === 'Sent for Signature' ? <input className="input" style={{ width: 240, marginTop: 6 }} placeholder="Type full name to sign" value={sig} onChange={e => setSig(e.target.value)} /> : <div className="muted small">Awaiting signature</div>}</div>
          <div>
            <div className="small muted">For the Firm — Sanghavi & Bafana Consultants</div>
            {attached.length ? (
              <div className="row" style={{ gap: 22, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 4 }}>{attached.map(s => <div key={s.id}><SignatureImg src={s.image} alt={`Signature of ${s.name}`} height={52} /><div style={{ borderTop: '1px solid #cfc3a0', marginTop: 2, paddingTop: 2 }} className="bold">{s.name}</div><div className="small muted">{s.title}</div></div>)}</div>
            ) : <><div className="bold">{empName(c.partnerId)}</div><div className="small muted">Partner — signature not attached</div></>}
            {l.status === 'Signed' && <div className="small muted" style={{ marginTop: 4 }}>E-signed {fmtDate(l.signedAt)}</div>}
          </div>
        </div>
      </div>
      {editable && (
        <div style={{ marginTop: 18 }}>
          <div className="small muted" style={{ marginBottom: 8 }}>Attach firm signatures to this letter</div>
          <SignaturePicker value={l.signatureIds ?? []} onChange={ids => setSigs(l.id, ids)} />
        </div>
      )}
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
