import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, Download, FileText, FileSignature, CheckCircle2, Clock, ChevronDown } from 'lucide-react'
import { Badge, Card, Kpi, Modal, PageHeader, Progress, Callout, Tabs, Dot, Seg } from '../../components/ui'
import { useStore } from '../../store/store'
import { clients, groupName, empName, docStatus, invoiceStatus } from '../../data/seed'
import { ComplianceCalendar } from '../management/Compliance'
import { LetterModal, quoteTotal, quoteParty } from '../management/Commercial'
import { buildEvents, kindLabel } from '../../lib/compliance'
import { TODAY, daysFromToday, fmtAED, fmtDate, greeting, longDate, relDue, sum } from '../../lib/utils'

function usePortal() {
  const s = useStore(x => x.session)!
  const mine = clients.filter(c => c.groupId === s.groupId)
  const sel = useStore(x => x.portalCo)
  const setSel = useStore(x => x.setPortalCo)
  const ids = sel === 'all' ? mine.map(c => c.id) : [sel]
  const picker = (
    <div className="row"><select className="input sm" value={sel} onChange={e => setSel(e.target.value)} style={{ minWidth: 220 }}><option value="all">All companies in {groupName(s.groupId!)}</option>{mine.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
  )
  return { session: s, mine, ids, picker }
}

export function PortalHome() {
  const { session, ids, picker } = usePortal()
  const nav = useNavigate()
  const eng = useStore(s => s.engagements).filter(e => ids.includes(e.clientId))
  const docs = useStore(s => s.docs).filter(d => ids.includes(d.clientId))
  const inv = useStore(s => s.invoices).filter(i => ids.includes(i.clientId))
  const rules = useStore(s => s.rules)
  const events = useMemo(() => buildEvents(clients.filter(c => ids.includes(c.id)), rules, TODAY, '2027-03-31').slice(0, 5), [ids.join(), rules])
  const requested = docs.filter(d => d.requested)
  const out = sum(inv.map(i => i.amount - i.paid))
  const open = eng.filter(e => e.status !== 'Completed')
  return (
    <>
      <PageHeader title={`${greeting()}, ${session.name.split(' ')[0]}`} sub={`Your compliance at a glance · ${longDate(TODAY)}`}>{picker}</PageHeader>
      {requested.length > 0 && <div style={{ marginBottom: 18 }}><Callout icon={<Upload size={18} />}><b>{requested.length} documents</b> are needed to keep your filings on schedule. <span className="link" onClick={() => nav('/portal/documents')}>Upload now →</span></Callout></div>}
      <div className="grid g4">
        <Kpi label="Work in progress" value={open.length} sub={`${eng.filter(e => e.status === 'Completed').length} completed this year`} onClick={() => nav('/portal/work')} />
        <Kpi label="Next deadline" value={events[0] ? fmtDate(events[0].due).slice(0, 6) : '—'} sub={events[0] ? kindLabel(events[0].kind) : ''} onClick={() => nav('/portal/deadlines')} />
        <Kpi label="Documents requested" value={requested.length} warn={requested.length > 0} sub="Awaiting your upload" onClick={() => nav('/portal/documents')} />
        <Kpi label="Outstanding fees" value={fmtAED(out)} sub={`${inv.filter(i => invoiceStatus(i) === 'Overdue').length} overdue`} onClick={() => nav('/portal/invoices')} />
      </div>
      <div className="grid g-main mt">
        <Card title="Assignment progress" sub="Live status from your advisory team" flush action={<button className="btn sm" onClick={() => nav('/portal/work')}>View all</button>}>
          {open.slice(0, 5).map(e => <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => nav('/portal/work')}><div className="grow"><div className="t">{e.title}</div><div className="s">Led by {empName(e.assigneeId)} · due {fmtDate(e.due)}</div><div style={{ marginTop: 8 }}><Progress value={e.progress} tone="gold" /></div></div><Badge>{e.status}</Badge></div>)}
        </Card>
        <Card title="Upcoming deadlines" flush action={<button className="btn sm" onClick={() => nav('/portal/deadlines')}>Calendar</button>}>
          {events.map(e => <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => nav('/portal/deadlines')}><Dot tone={daysFromToday(e.due) <= 14 ? 'amber' : 'blue'} /><div className="grow"><div className="t" style={{ fontSize: 13 }}>{kindLabel(e.kind)}</div><div className="s">{clients.find(c => c.id === e.clientId)?.name}</div></div><div className="right small"><b>{fmtDate(e.due).slice(0, 6)}</b><div className="muted">{relDue(e.due)}</div></div></div>)}
        </Card>
      </div>
    </>
  )
}

export function PortalWork() {
  const { ids, picker } = usePortal()
  const eng = useStore(s => s.engagements).filter(e => ids.includes(e.clientId))
  const [tab, setTab] = useState('open')
  const nav = useNavigate()
  const [sel, setSel] = useState<string | null>(null)
  const se = eng.find(e => e.id === sel)
  const rows = eng.filter(e => tab === 'open' ? e.status !== 'Completed' : e.status === 'Completed')
  const steps = ['Not Started', 'In Progress', 'Waiting for Client', 'In Review', 'Completed']
  return (
    <>
      <PageHeader title="Work Progress" sub="Track every assignment your advisory team is handling for you">{picker}</PageHeader>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'open', label: 'In progress', count: eng.filter(e => e.status !== 'Completed').length }, { id: 'done', label: 'Completed', count: eng.filter(e => e.status === 'Completed').length }]} />
      <div className="stack">{rows.map(e => (
        <Card key={e.id} className="clk">
          <div className="row between wrap" style={{ cursor: 'pointer' }} onClick={() => setSel(e.id)}><div><div className="bold" style={{ fontSize: 15 }}>{e.title.split(' — ')[0]}</div><div className="small muted">{clients.find(c => c.id === e.clientId)?.name} · {e.id} · {empName(e.assigneeId)}</div></div><div className="right"><Badge>{e.status}</Badge><div className="small muted" style={{ marginTop: 4 }}>{e.status === 'Completed' ? 'Completed' : relDue(e.due)}</div></div></div>
          <div className="row" style={{ margin: '16px 0 4px', gap: 0 }}>{steps.map((s, i) => { const cur = steps.indexOf(e.status); return <div key={s} style={{ flex: 1, textAlign: 'center' }}><div style={{ height: 4, background: i <= cur ? 'var(--gold)' : '#e9ecf2', margin: '0 2px' }} /><div className="small" style={{ marginTop: 6, color: i <= cur ? 'var(--text)' : 'var(--faint)', fontWeight: i === cur ? 700 : 500 }}>{s}</div></div> })}</div>
          {e.docsPending > 0 && <Callout>{e.docsPending} documents needed from you to continue.</Callout>}
        </Card>))}
        {rows.length === 0 && <div className="empty">Nothing here.</div>}</div>
      {se && (
        <Modal title={se.title} onClose={() => setSel(null)} footer={<>{se.docsPending > 0 && <button className="btn primary" onClick={() => nav('/portal/documents')}>Upload documents</button>}<button className="btn" onClick={() => setSel(null)}>Close</button></>}>
          <dl className="kv"><dt>Reference</dt><dd>{se.id}</dd><dt>Status</dt><dd><Badge>{se.status}</Badge></dd><dt>Due</dt><dd>{fmtDate(se.due)} · {relDue(se.due)}</dd><dt>Lead adviser</dt><dd>{empName(se.assigneeId)}</dd><dt>Reviewer</dt><dd>{empName(se.reviewerId)}</dd><dt>Partner</dt><dd>{empName(se.partnerId)}</dd><dt>Progress</dt><dd><Progress value={se.progress} tone="gold" /></dd></dl>
        </Modal>
      )}
    </>
  )
}

export function PortalDeadlines() {
  const { ids, picker } = usePortal()
  return (<><PageHeader title="Compliance Deadlines" sub="Corporate Tax, VAT, licence, audit and UBO dates for your companies — tracked for you">{picker}</PageHeader><ComplianceCalendar clientIds={ids} portal /></>)
}

export function PortalDocuments() {
  const { ids, picker, session } = usePortal()
  const docs = useStore(s => s.docs).filter(d => ids.includes(d.clientId))
  const addDoc = useStore(s => s.addDoc)
  const fulfil = useStore(s => s.fulfilRequest)
  const toast = useStore(s => s.toast)
  const files = docs.filter(d => !d.requested)
  const req = docs.filter(d => d.requested)
  const [view, setView] = useState<(typeof docs)[number] | null>(null)
  return (
    <>
      <PageHeader title="Documents" sub="Upload what we request and download your completed reports — everything is encrypted and access-logged">{picker}
        <label className="btn primary sm" style={{ cursor: 'pointer' }}><Upload size={14} /> Upload<input hidden type="file" onChange={e => { const f = e.target.files?.[0]; if (f) addDoc({ clientId: ids[0], name: f.name, category: 'Client upload', uploadedBy: session.name, uploadedAt: TODAY, sizeKb: Math.round(f.size / 1024) || 300, ocr: true }) }} /></label>
      </PageHeader>
      {req.length > 0 && (
        <Card title={`Requested from you (${req.length})`} sub="Upload these so we can keep your filings on time" className="" flush>
          {req.map(d => <div className="list-item" key={d.id}><Clock size={18} color="#c9801a" /><div className="grow"><div className="t">{d.name}</div><div className="s">{clients.find(c => c.id === d.clientId)?.name} · needed by {fmtDate(d.expiry)}</div></div>
            <label className="btn sm primary" style={{ cursor: 'pointer' }}><Upload size={13} /> Upload<input hidden type="file" onChange={e => { const f = e.target.files?.[0]; if (f) fulfil(d.id, f.name) }} /></label></div>)}
        </Card>
      )}
      <Card title="Your documents" className="mt" flush>
        <table className="t"><thead><tr><th>Document</th><th>Company</th><th>Expiry</th><th>Status</th><th /></tr></thead><tbody>
          {files.slice(0, 40).map(d => <tr key={d.id} className="click" onClick={() => setView(d)}><td><div className="row"><FileText size={15} color="#264269" /><div><div className="cell-main">{d.name}</div><div className="cell-sub">{d.category} · {fmtDate(d.uploadedAt)}</div></div></div></td><td>{clients.find(c => c.id === d.clientId)?.name}</td><td>{fmtDate(d.expiry)}</td><td><Badge>{docStatus(d.expiry)}</Badge></td><td className="right"><button className="btn xs" onClick={e => { e.stopPropagation(); toast(`Downloading “${d.name}”`) }}><Download size={12} /></button></td></tr>)}
        </tbody></table>
      </Card>
      {view && (
        <Modal title={view.name} onClose={() => setView(null)} footer={<><button className="btn primary" onClick={() => { toast(`Downloading “${view.name}”`); setView(null) }}><Download size={14} /> Download</button></>}>
          <dl className="kv"><dt>Company</dt><dd>{clients.find(c => c.id === view.clientId)?.name}</dd><dt>Category</dt><dd>{view.category}</dd><dt>Expiry</dt><dd>{fmtDate(view.expiry)} <Badge>{docStatus(view.expiry)}</Badge></dd><dt>Uploaded</dt><dd>{fmtDate(view.uploadedAt)} by {view.uploadedBy}</dd></dl>
        </Modal>
      )}
    </>
  )
}

export function PortalAgreements() {
  const { ids, picker } = usePortal()
  const quotes = useStore(s => s.quotations).filter(q => q.clientId && ids.includes(q.clientId) && q.status !== 'Draft' && q.status !== 'Pending Approval')
  const letters = useStore(s => s.letters).filter(l => ids.includes(l.clientId))
  const setQ = useStore(s => s.setQuoteStatus)
  const setL = useStore(s => s.setLetterStatus)
  const [sel, setSel] = useState<string | null>(null)
  const l = letters.find(x => x.id === sel)
  const [qsel, setQsel] = useState<string | null>(null)
  const qq = quotes.find(x => x.id === qsel)
  return (
    <>
      <PageHeader title="Quotations & Engagement Letters" sub="Review proposals, accept them and sign engagement letters electronically">{picker}</PageHeader>
      <div className="grid g2">
        <Card title="Quotations" flush>{quotes.length === 0 && <div className="empty">No quotations yet.</div>}{quotes.map(q => <div className="list-item" key={q.id} style={{ cursor: 'pointer' }} onClick={() => setQsel(q.id)}><div className="grow"><div className="t">{q.title}</div><div className="s">{q.id} · {fmtAED(Math.round(quoteTotal(q) * 1.05))} incl. VAT · valid to {fmtDate(q.validUntil)}</div></div>{q.status === 'Sent' ? <button className="btn sm primary" onClick={e => { e.stopPropagation(); setQ(q.id, 'Accepted') }}>Accept</button> : <Badge>{q.status}</Badge>}</div>)}</Card>
        <Card title="Engagement letters" flush>{letters.length === 0 && <div className="empty">No letters yet.</div>}{letters.map(x => <div className="list-item" key={x.id} style={{ cursor: 'pointer' }} onClick={() => setSel(x.id)}><FileSignature size={18} color="#264269" /><div className="grow"><div className="t">{x.title}</div><div className="s">{x.id} · {fmtDate(x.date)}</div></div>{x.status === 'Sent for Signature' ? <button className="btn sm gold" onClick={() => setSel(x.id)}>Review & sign</button> : <button className="btn xs" onClick={() => setSel(x.id)}><Badge>{x.status}</Badge></button>}</div>)}</Card>
      </div>
      {qq && (
        <Modal title={`${qq.id} — ${qq.title}`} onClose={() => setQsel(null)} footer={qq.status === 'Sent' ? <button className="btn primary" onClick={() => { setQ(qq.id, 'Accepted'); setQsel(null) }}>Accept quotation</button> : <button className="btn" onClick={() => setQsel(null)}>Close</button>}>
          <table className="t"><tbody>{qq.lines.map(x => <tr key={x.name}><td>{x.name}</td><td className="right mono">{fmtAED(x.fee)}</td></tr>)}<tr><td className="right bold">Total incl. 5% VAT</td><td className="right mono bold">{fmtAED(Math.round(quoteTotal(qq) * 1.05))}</td></tr></tbody></table>
        </Modal>
      )}
      {l && <LetterModal l={l} clientSide onClose={() => setSel(null)} setStatus={setL} />}
    </>
  )
}

export function PortalInvoices() {
  const { ids, picker } = usePortal()
  const inv = useStore(s => s.invoices).filter(i => ids.includes(i.clientId))
  const pay = useStore(s => s.recordPayment)
  const toast = useStore(s => s.toast)
  const out = sum(inv.map(i => i.amount - i.paid))
  const [sel, setSel] = useState<string | null>(null)
  const si = inv.find(i => i.id === sel)
  return (
    <>
      <PageHeader title="Invoices & Payments" sub="Fees, VAT invoices and payment status">{picker}</PageHeader>
      <div className="grid g3" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => window.scrollTo({ top: 400, behavior: 'smooth' })} label="Total invoiced" value={fmtAED(sum(inv.map(i => i.amount)))} /><Kpi label="Paid" value={fmtAED(sum(inv.map(i => i.paid)))} /><Kpi label="Outstanding" value={fmtAED(out)} warn={out > 0} />
      </div>
      <Card flush><table className="t"><thead><tr><th>Invoice</th><th>Company</th><th>Due</th><th className="right">Amount</th><th>Status</th><th /></tr></thead><tbody>
        {inv.map(i => <tr key={i.id} className="click" onClick={() => setSel(i.id)}><td><div className="cell-main">{i.id}</div><div className="cell-sub">{i.desc}</div></td><td>{clients.find(c => c.id === i.clientId)?.name}</td><td>{fmtDate(i.due)}</td><td className="right mono">{fmtAED(i.amount)}</td><td><Badge>{invoiceStatus(i)}</Badge></td>
          <td className="right"><button className="btn xs" onClick={e => { e.stopPropagation(); toast(`Tax invoice ${i.id} downloaded`) }}><Download size={12} /></button>{i.paid < i.amount && <button className="btn xs primary" style={{ marginLeft: 6 }} onClick={e => { e.stopPropagation(); pay(i.id, i.amount - i.paid) }}>Pay now</button>}</td></tr>)}
      </tbody></table></Card>
      {si && (
        <Modal title={`${si.id}`} onClose={() => setSel(null)} footer={<><button className="btn" onClick={() => toast(`Tax invoice ${si.id} downloaded`)}><Download size={14} /> Download</button>{si.paid < si.amount && <button className="btn primary" onClick={() => { pay(si.id, si.amount - si.paid); setSel(null) }}>Pay now</button>}</>}>
          <dl className="kv"><dt>Company</dt><dd>{clients.find(c => c.id === si.clientId)?.name}</dd><dt>Description</dt><dd>{si.desc}</dd><dt>Issued / due</dt><dd>{fmtDate(si.issued)} → {fmtDate(si.due)}</dd><dt>Amount</dt><dd>{fmtAED(si.amount)} incl. 5% VAT</dd><dt>Balance</dt><dd className="bold">{fmtAED(si.amount - si.paid)}</dd><dt>Status</dt><dd><Badge>{invoiceStatus(si)}</Badge></dd></dl>
        </Modal>
      )}
    </>
  )
}
