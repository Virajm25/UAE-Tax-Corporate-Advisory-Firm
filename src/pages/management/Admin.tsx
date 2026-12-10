import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileText, Download, RotateCcw, Plug, ShieldCheck, Database, Lock } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Callout, Card, DataTable, Field, Modal, PageHeader, Switch, Tabs, Kpi } from '../../components/ui'
import { useStore } from '../../store/store'
import { clients, employees, revenueSeries, staffIds, empName } from '../../data/seed'
import { Rules, defaultRules } from '../../lib/compliance'
import { daysFromToday, fmtK, sum } from '../../lib/utils'

const COLORS = ['#264269', '#c4a468', '#3b7a8c', '#8c6a3b', '#7a8bb0']

export function ReportsPage() {
  const eng = useStore(s => s.engagements)
  const inv = useStore(s => s.invoices)
  const toast = useStore(s => s.toast)
  const byType = Object.entries(eng.filter(e => e.status !== 'Completed').reduce<Record<string, number>>((m, e) => ((m[e.type] = (m[e.type] || 0) + 1), m), {})).map(([name, value]) => ({ name, value }))
  const perf = staffIds.map(id => ({ name: empName(id).split(' ')[0], done: eng.filter(e => e.assigneeId === id && e.status === 'Completed').length, open: eng.filter(e => e.assigneeId === id && e.status !== 'Completed').length }))
  const reports = [
    ['Daily management report', 'Overdue items, deadlines in 7 days, pending approvals, collections', 'Every day · 07:00', 'Rashid, Fatima'],
    ['Monthly management report', 'Revenue, collections, utilisation, filing performance, new clients', '1st of month · 08:00', 'All partners'],
    ['Weekly compliance digest', 'Upcoming CT / VAT / licence deadlines by client and owner', 'Mondays · 08:00', 'Managers'],
    ['KYC / AML review report', 'Overdue reviews, risk distribution, PEP matches', 'Monthly', 'MLRO'],
  ]
  return (
    <>
      <PageHeader title="Reports" sub="Scheduled daily and monthly management reports, plus live analytics" />
      <div className="grid g3">
        <Card title="Open work by service line"><div style={{ height: 250 }}><ResponsiveContainer><PieChart><Pie data={byType} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>{byType.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer></div></Card>
        <Card title="Team delivery" sub="Completed vs open engagements"><div style={{ height: 250 }}><ResponsiveContainer><BarChart data={perf}><CartesianGrid vertical={false} stroke="#eef0f5" /><XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} /><YAxis fontSize={12} tickLine={false} axisLine={false} width={28} /><Tooltip /><Legend iconType="circle" /><Bar dataKey="done" name="Completed" stackId="a" fill="#264269" /><Bar dataKey="open" name="Open" stackId="a" fill="#c4a468" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card title="Collections trend" sub="AED thousands"><div style={{ height: 250 }}><ResponsiveContainer><LineChart data={revenueSeries}><CartesianGrid vertical={false} stroke="#eef0f5" /><XAxis dataKey="m" fontSize={12} tickLine={false} axisLine={false} /><YAxis fontSize={12} tickLine={false} axisLine={false} width={34} /><Tooltip /><Line dataKey="billed" stroke="#264269" strokeWidth={2.5} dot={false} /><Line dataKey="collected" stroke="#c4a468" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div></Card>
      </div>
      <Card title="Scheduled reports" className="mt" flush>
        {reports.map(([t, s, when, to]) => (
          <div className="list-item" key={t}><div className="avatar" style={{ background: '#264269', borderRadius: 10 }}><FileText size={15} /></div><div className="grow"><div className="t">{t}</div><div className="s">{s}</div></div>
            <div className="small muted hide-m right">{when}<br />To: {to}</div><button className="btn xs" onClick={() => toast(`${t} generated — PDF ready`)}><Download size={12} /> Generate now</button></div>))}
      </Card>
    </>
  )
}

const RULE_META: { key: keyof Rules; label: string; unit: string; basis: string }[] = [
  { key: 'ctMonthsAfterFy', label: 'Corporate Tax return due', unit: 'months after FY end', basis: 'Federal Decree-Law No. 47 of 2022' },
  { key: 'vatDaysAfterPeriod', label: 'VAT return due', unit: 'days after tax period end', basis: 'Federal Decree-Law No. 8 of 2017' },
  { key: 'auditMonthsAfterFy', label: 'Audited financial statements', unit: 'months after FY end', basis: 'Free zone / contractual requirement' },
  { key: 'licenceLeadDays', label: 'Licence renewal lead time', unit: 'days before expiry', basis: 'Internal policy' },
  { key: 'uboAnnualMonths', label: 'UBO register confirmation', unit: 'month cycle', basis: 'Cabinet Decision No. 58 of 2020' },
  { key: 'autoAssignDays', label: 'Auto-create assignment', unit: 'days before deadline', basis: 'Internal policy' },
  { key: 'escalateAfterDays', label: 'Escalate overdue to management', unit: 'days after due', basis: 'Internal policy' },
  { key: 'amlHigh', label: 'AML review — high risk', unit: 'months', basis: 'Risk-based approach (AML/CFT)' },
  { key: 'amlMedium', label: 'AML review — medium risk', unit: 'months', basis: 'Risk-based approach (AML/CFT)' },
  { key: 'amlLow', label: 'AML review — low risk', unit: 'months', basis: 'Risk-based approach (AML/CFT)' },
]
const INTEGRATIONS = [
  ['Email (Microsoft 365 / Google)', 'Send reminders from firm domain', true], ['WhatsApp Business API', 'Templates for reminders & greetings', true], ['E-signature (DocuSign / Adobe Sign)', 'Engagement letters, UAE-compliant', true],
  ['Accounting (Zoho Books / QuickBooks / Xero)', 'Sync invoices and payments', true], ['OCR & AI document reader', 'Passport, EID, licence extraction', true], ['UAE e-invoicing (PINT-AE / ASP)', 'Peppol-based invoice submission', false], ['FTA EmaraTax', 'Read-only status check (planned)', false],
] as const

export function SettingsPage() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'rules'
  const rules = useStore(s => s.rules)
  const setRules = useStore(s => s.setRules)
  const reset = useStore(s => s.resetRules)
  const audit = useStore(s => s.audit)
  const [au, setAu] = useState<any>(null)
  const [int, setInt] = useState<Record<string, boolean>>(Object.fromEntries(INTEGRATIONS.map(i => [i[0], i[2]])))
  const changed = (Object.keys(defaultRules) as (keyof Rules)[]).some(k => JSON.stringify(rules[k]) !== JSON.stringify(defaultRules[k]))
  return (
    <>
      <PageHeader title="Settings & Audit" sub="Regulatory rules, roles, integrations, security and the complete activity log" />
      <Tabs value={tab} onChange={t => setSp({ tab: t })} tabs={[{ id: 'rules', label: 'Regulatory rules' }, { id: 'roles', label: 'Roles & access' }, { id: 'int', label: 'Integrations' }, { id: 'sec', label: 'Security & data' }, { id: 'audit', label: 'Audit log', count: audit.length }]} />
      {tab === 'rules' && (
        <Card title="Configurable regulatory deadlines" sub="Edit when legislation changes — the compliance calendar, reminders and auto-assignments recalculate instantly" action={changed && <button className="btn sm" onClick={reset}><RotateCcw size={13} /> Reset to UAE defaults</button>}>
          <div className="grid g2">
            {RULE_META.map(r => (
              <div key={r.key} className="row between" style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 10 }}>
                <div><div className="bold">{r.label}</div><div className="small muted">{r.unit} · {r.basis}</div></div>
                <input className="input" style={{ width: 80, textAlign: 'center', fontWeight: 700 }} type="number" min={0} value={rules[r.key] as number} onChange={e => setRules({ [r.key]: +e.target.value } as Partial<Rules>)} />
              </div>))}
          </div>
          <div className="small muted" style={{ marginTop: 14 }}>Document-expiry reminders fire at <b>{rules.docReminderDays.join(', ')}</b> days before passport, Emirates ID and trade licence expiry.</div>
        </Card>
      )}
      {tab === 'roles' && (
        <Card title="Role-based access control" sub="Three separate login interfaces with least-privilege permissions" flush>
          <table className="t"><thead><tr><th>Capability</th><th>Management</th><th>Employee</th><th>Client</th></tr></thead><tbody>
            {[['View all clients & engagements', '✓', 'Assigned only', '—'], ['Approve quotations & letters', '✓', '—', 'View & accept'], ['Credential vault', '✓ (audited)', 'Authorised clients', '—'], ['Revenue & billing', '✓', '—', 'Own invoices'], ['HR records', '✓', 'Own only', '—'], ['Upload / download documents', '✓', 'Authorised clients', 'Own company'], ['Compliance calendar', 'Firm-wide', 'Assigned clients', 'Own deadlines'], ['Audit log', '✓', '—', '—']].map(r => <tr key={r[0]}><td className="cell-main">{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>)}
          </tbody></table>
        </Card>
      )}
      {tab === 'int' && <Card title="Integrations" sub="Connectors are mocked in this demo build" flush>{INTEGRATIONS.map(i => <div className="list-item" key={i[0]}><div className="avatar" style={{ background: '#264269', borderRadius: 10 }}><Plug size={15} /></div><div className="grow"><div className="t">{i[0]}</div><div className="s">{i[1]}</div></div><Badge tone={int[i[0]] ? 'green' : 'gray'}>{int[i[0]] ? 'Connected' : 'Not connected'}</Badge><Switch on={int[i[0]]} onChange={() => setInt(s => ({ ...s, [i[0]]: !s[i[0]] }))} /></div>)}</Card>}
      {tab === 'sec' && (
        <div className="grid g2">
          {[[ShieldCheck, 'Multi-factor authentication', 'Enforced for all roles (TOTP / passkey)'], [Lock, 'Encryption', 'AES-256 at rest · TLS 1.3 in transit · per-client keys'], [Database, 'Backups', 'Automated daily, 35-day retention, UAE-region storage'], [FileText, 'Record retention', 'Tax records retained 5 years (FTA); configurable per document class']].map(([I, t, s]: any) => (
            <Card key={t}><div className="row"><div className="avatar" style={{ background: '#264269', borderRadius: 10 }}><I size={16} /></div><div><div className="bold">{t}</div><div className="small muted">{s}</div></div></div></Card>))}
          <Card className="g2"><div className="small muted">Data protection</div><div style={{ marginTop: 4 }}>Processing aligned with the UAE Personal Data Protection Law (Federal Decree-Law No. 45 of 2021). Data residency, consent records and subject-access exports are supported.</div></Card>
        </div>
      )}
      {au && <Modal title="Audit entry" onClose={() => setAu(null)} footer={<button className="btn primary" onClick={() => setAu(null)}>Close</button>}><dl className="kv"><dt>When</dt><dd>{au.when}</dd><dt>User</dt><dd>{au.who}</dd><dt>Action</dt><dd>{au.action}</dd><dt>Entity</dt><dd>{au.entity}</dd><dt>IP address</dt><dd>{au.ip}</dd><dt>Integrity</dt><dd>Tamper-evident · retained 5 years</dd></dl></Modal>}
      {tab === 'audit' && (
        <Card flush><DataTable rows={audit} rowKey={a => a.id} pageSize={14} onRow={setAu} searchText={a => `${a.who} ${a.action} ${a.entity}`} cols={[
          { key: 'w', header: 'When', render: a => a.when },
          { key: 'u', header: 'User', render: a => <span className="cell-main">{a.who}</span> },
          { key: 'a', header: 'Action', render: a => a.action },
          { key: 'e', header: 'Entity', render: a => a.entity },
          { key: 'ip', header: 'IP', render: a => <span className="muted">{a.ip}</span> },
        ]} /></Card>
      )}
    </>
  )
}
