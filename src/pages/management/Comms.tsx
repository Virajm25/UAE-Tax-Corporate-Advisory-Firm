import { useMemo, useState } from 'react'
import { Mail, MessageCircle, Send, Gift, Cake } from 'lucide-react'
import { Badge, Card, DataTable, Kpi, Modal, PageHeader, Switch, Tabs } from '../../components/ui'
import { useStore } from '../../store/store'
import { Automation, Outbox, automations, clientName, clients, contacts, employees, outbox } from '../../data/seed'
import { TODAY, d, daysFromToday, diffDays, fmtDate, iso, sum } from '../../lib/utils'
import { BRAND } from '../../components/Layout'

const TEMPLATE: Record<string, { subject: string; body: string }> = {
  Documents: { subject: 'Action required: documents for your upcoming filing', body: 'Dear {{contact_name}},\n\nTo complete the {{engagement}} for {{company}} on time, please upload the following to your client portal by {{needed_by}}:\n\n• Bank statements\n• Purchase & sales ledgers\n\nUpload securely at {{portal_link}}. Our team is happy to help.\n\nKind regards,\n{{account_manager}}' },
  Deadlines: { subject: '{{obligation}} due on {{due_date}} — {{company}}', body: 'Dear {{contact_name}},\n\nA reminder that the {{obligation}} for {{company}} is due on {{due_date}} ({{days_left}} days). We are on track and will confirm as soon as it is filed.\n\nYou can follow progress live in your client portal.\n\nKind regards,\n{{account_manager}}' },
  Escalation: { subject: 'Escalation: {{engagement}} is overdue', body: 'Hello {{partner_name}},\n\n{{engagement}} for {{company}} is {{days_overdue}} day(s) past its internal due date. Assigned to {{assignee}}; reviewer {{reviewer}}.\n\nPlease reallocate or intervene.' },
  Completion: { subject: 'Your {{engagement}} is complete', body: 'Dear {{contact_name}},\n\nGood news — the {{engagement}} for {{company}} has been completed and filed. The final report and filing acknowledgement are now available to download from your portal.\n\nThank you for your trust.\n{{account_manager}}' },
  Greetings: { subject: 'Warm wishes from {{firm_name}}', body: 'Dear {{contact_name}},\n\nOn behalf of everyone at {{firm_name}}, we wish you and your team a wonderful {{occasion}}.\n\nWith best regards,\n{{partner_name}}' },
}

export function AutomationPage() {
  const list = useStore(s => s.automations)
  const toggle = useStore(s => s.toggleAutomation)
  const toast = useStore(s => s.toast)
  const [tab, setTab] = useState('rules')
  const [prev, setPrev] = useState<Automation | null>(null)
  const [msg, setMsg] = useState<Outbox | null>(null)
  return (
    <>
      <PageHeader title="Email & WhatsApp Automation" sub="Reminders, document requests, follow-ups, escalations and completion notices — triggered by events, never forgotten" />
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => setTab('rules')} label="Active automations" value={list.filter(a => a.active).length} sub={`of ${list.length} rules`} />
        <Kpi onClick={() => setTab('outbox')} label="Messages sent (2026)" value={sum(list.map(a => a.sent)).toLocaleString()} sub="Email + WhatsApp" />
        <Kpi onClick={() => setTab('outbox')} label="Sent today" value={outbox.length} sub="Delivery rate 96%" />
        <Kpi onClick={() => setTab('rules')} label="Hours saved / month" value="≈ 120" sub="vs manual follow-ups" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'rules', label: 'Automation rules', count: list.length }, { id: 'outbox', label: 'Outbox & delivery', count: outbox.length }]} />
      {tab === 'rules' ? (
        <Card flush>{list.map(a => (
          <div className="list-item" key={a.id} style={{ cursor: 'pointer' }} onClick={() => setPrev(a)}>
            <div className="avatar" style={{ background: a.channel === 'Email' ? '#264269' : '#238a5e', borderRadius: 10 }}>{a.channel === 'Email' ? <Mail size={15} /> : <MessageCircle size={15} />}</div>
            <div className="grow"><div className="t">{a.name} <Badge tone="gray" dot={false}>{a.category}</Badge></div><div className="s">{a.trigger} · to {a.audience}</div></div>
            <div className="right hide-m" style={{ minWidth: 90 }}><div className="bold mono">{a.sent.toLocaleString()}</div><div className="small muted">sent</div></div>
            <Badge tone="blue" dot={false}>{a.channel}</Badge>
            <button className="btn xs" onClick={e => { e.stopPropagation(); setPrev(a) }}>Template</button>
            <span onClick={e => e.stopPropagation()}><Switch on={a.active} onChange={() => toggle(a.id)} /></span>
          </div>))}</Card>
      ) : (
        <Card flush><DataTable rows={outbox} rowKey={m => m.id} pageSize={12} onRow={setMsg} cols={[
          { key: 'w', header: 'Sent', render: m => m.when.slice(5) },
          { key: 'to', header: 'Recipient', render: m => m.to },
          { key: 's', header: 'Subject', render: m => <span className="cell-main">{m.subject}</span> },
          { key: 'r', header: 'Rule', render: m => automations.find(a => a.id === m.ruleId)?.name },
          { key: 'c', header: 'Channel', render: m => m.channel },
          { key: 'st', header: 'Status', render: m => <Badge>{m.status}</Badge> },
        ]} /></Card>
      )}
      {msg && (
        <Modal title={msg.subject} onClose={() => setMsg(null)} footer={<><button className="btn" onClick={() => { toast('Message re-sent'); setMsg(null) }}><Send size={14} /> Resend</button><button className="btn primary" onClick={() => setMsg(null)}>Close</button></>}>
          <dl className="kv"><dt>To</dt><dd>{msg.to}</dd><dt>Sent</dt><dd>{msg.when}</dd><dt>Channel</dt><dd>{msg.channel}</dd><dt>Rule</dt><dd>{automations.find(a => a.id === msg.ruleId)?.name}</dd><dt>Status</dt><dd><Badge>{msg.status}</Badge></dd></dl>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', background: '#fafbfd', border: '1px solid var(--border)', borderRadius: 10, padding: 14, marginTop: 14 }}>{TEMPLATE[automations.find(a => a.id === msg.ruleId)?.category ?? 'Documents'].body}</pre>
        </Modal>
      )}
      {prev && (
        <Modal wide title={prev.name} onClose={() => setPrev(null)} footer={<><button className="btn" onClick={() => { toast('Test message sent to your inbox'); }}><Send size={14} /> Send test</button><button className="btn primary" onClick={() => setPrev(null)}>Close</button></>}>
          <div className="small muted">Subject</div><div className="bold" style={{ marginBottom: 12 }}>{TEMPLATE[prev.category].subject}</div>
          <div className="small muted">Message</div><pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', background: '#fafbfd', border: '1px solid var(--border)', borderRadius: 10, padding: 16, margin: '4px 0 0' }}>{TEMPLATE[prev.category].body}</pre>
          <p className="small muted">Merge fields are filled automatically from client, contact and engagement records. Bilingual (English / Arabic) templates can be added.</p>
        </Modal>
      )}
    </>
  )
}

const nextOcc = (birthday: string) => { const b = d(birthday); const y = d(TODAY).getFullYear(); let x = new Date(y, b.getMonth(), b.getDate()); if (iso(x) < TODAY) x = new Date(y + 1, b.getMonth(), b.getDate()); return iso(x) }

export function GreetingsPage() {
  const festivals = useStore(s => s.festivals)
  const toggle = useStore(s => s.toggleFestival)
  const toast = useStore(s => s.toast)
  const bdays = useMemo(() => [
    ...contacts.map(c => ({ id: c.id, name: c.name, org: clientName(c.clientId), kind: 'Client contact', date: nextOcc(c.birthday) })),
    ...employees.map(e => ({ id: e.id, name: e.name, org: 'Team', kind: 'Employee', date: nextOcc(e.birthday) })),
  ].filter(b => diffDays(b.date, TODAY) <= 45).sort((a, b) => a.date.localeCompare(b.date)), [])
  const next = [...festivals].filter(f => f.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date))[0]
  return (
    <>
      <PageHeader title="Birthdays & Festival Greetings" sub="Personal touches that keep clients close — sent automatically at 09:00 GST from the partner's signature" />
      <div className="grid g-main">
        <div className="stack">
          <Card title="Festival calendar" sub="Toggle which occasions are greeted. Dates are configurable each year (Hijri dates shift)." flush>
            {festivals.map(f => (
              <div className="list-item" key={f.id}>
                <div className="avatar" style={{ background: 'linear-gradient(135deg,#e0cb98,#bf9d5e)', color: '#1a2a44', borderRadius: 10 }}><Gift size={15} /></div>
                <div className="grow"><div className="t">{f.name}</div><div className="s">{fmtDate(f.date)} · {f.audience}</div></div>
                <span className="small muted hide-m">{daysFromToday(f.date) >= 0 ? `in ${daysFromToday(f.date)} days` : 'passed'}</span>
                <Switch on={f.active} onChange={() => toggle(f.id)} />
              </div>))}
          </Card>
          <Card title="Upcoming birthdays" sub="Next 45 days" flush>
            {bdays.length === 0 && <div className="empty">No birthdays in the next 45 days.</div>}
            {bdays.slice(0, 8).map(b => (
              <div className="list-item" key={b.id} style={{ cursor: 'pointer' }} onClick={() => toast(`Birthday wishes scheduled for ${b.name}`)}><Cake size={18} color="#9c7c3f" /><div className="grow"><div className="t">{b.name}</div><div className="s">{b.org} · {b.kind}</div></div><Badge tone={b.date === TODAY ? 'gold' : 'gray'} dot={false}>{b.date === TODAY ? 'Today' : fmtDate(b.date).slice(0, 6)}</Badge><button className="btn xs">Preview</button></div>))}
          </Card>
        </div>
        <Card title="Greeting preview" sub={next ? `Next: ${next.name} · ${fmtDate(next.date)}` : ''}>
          <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)' }}>
            <div style={{ background: 'linear-gradient(160deg,#0f2038,#1d4068)', color: '#fff', padding: '34px 28px', textAlign: 'center', position: 'relative' }}>
              <div className="brand-mark" style={{ margin: '0 auto 14px' }}>M</div>
              <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-.02em', background: 'linear-gradient(90deg,#e4d1a1,#c8a766)', WebkitBackgroundClip: 'text', color: 'transparent' }}>{next?.name ?? 'Season’s Greetings'}</div>
              <div style={{ color: '#cbd5e4', marginTop: 6 }}>Warm wishes from the team at {BRAND.firm}</div>
            </div>
            <div style={{ padding: 20, fontSize: 13.5, lineHeight: 1.7 }}>Dear {contacts[0].name.split(' ')[0]},<br />Wishing you and your team a wonderful {next?.name}. Thank you for your trust and partnership this year.<br /><br /><i>Hitesh Bafana &amp; Ankit Sanghavi, Partners</i></div>
          </div>
          <button className="btn gold" style={{ width: '100%', marginTop: 14 }} onClick={() => toast(`Greeting queued for ${clients.length} clients on ${fmtDate(next?.date)}`)}><Send size={14} /> Schedule to all active clients</button>
        </Card>
      </div>
    </>
  )
}
