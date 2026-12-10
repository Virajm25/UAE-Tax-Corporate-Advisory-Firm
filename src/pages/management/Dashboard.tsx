import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, Plus, Building2, ClipboardList, Quote, Target, Upload, FileSignature, UserRound } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { Card, Kpi, PageHeader, Dot, Badge, Menu, MenuItem } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { activityFeed, clients as allClients, clientName, empName, invoiceStatus, revenueFor, staffIds } from '../../data/seed'
import { buildEvents, kindLabel } from '../../lib/compliance'
import { TODAY, daysFromToday, fmtK, fmtShort, greeting, longDate, relDue, sum } from '../../lib/utils'

export default function Dashboard() {
  const nav = useNavigate()
  const session = useStore(s => s.session)!
  const eng = useStore(s => s.engagements)
  const tasks = useStore(s => s.tasks)
  const rules = useStore(s => s.rules)
  const toast = useStore(s => s.toast)
  const allInv = useStore(s => s.invoices)
  const fy = useStore(s => s.fy)
  const office = useStore(s => s.office)
  const inScope = useScope()
  const clients = allClients.filter(c => inScope(c.id))
  const inv = allInv.filter(i => inScope(i.clientId))

  const open = eng.filter(e => e.status !== 'Completed' && inScope(e.clientId))
  const overdue = open.filter(e => daysFromToday(e.due) < 0)
  const waiting = open.filter(e => e.status === 'Waiting for Client')
  const review = open.filter(e => e.status === 'In Review')
  const outstanding = sum(inv.map(i => i.amount - i.paid))
  const overdueAmt = sum(inv.filter(i => invoiceStatus(i) === 'Overdue').map(i => i.amount - i.paid))
  const dueWeek = open.filter(e => { const n = daysFromToday(e.due); return n >= 0 && n <= 7 }).length

  const attention = useMemo(() => {
    const feat = ['ENG-2026-0001', 'ENG-2026-0002', 'ENG-2026-0003', 'ENG-2026-0004']
    const rank = (e: typeof open[number]) => feat.includes(e.id) ? -1000 + feat.indexOf(e.id) : daysFromToday(e.due)
    return [...open].filter(e => feat.includes(e.id) || daysFromToday(e.due) < 0 || e.status === 'In Review').sort((a, b) => rank(a) - rank(b)).slice(0, 4)
  }, [eng, office])

  const workload = useMemo(() => staffIds.map(id => {
    const mine = open.filter(e => e.assigneeId === id)
    return { id, name: empName(id), open: mine.length, today: tasks.filter(t => t.assigneeId === id && t.due === TODAY && t.status !== 'Done').length, overdue: mine.filter(e => daysFromToday(e.due) < 0).length }
  }).sort((a, b) => b.open - a.open).slice(0, 5), [eng, tasks, office])

  const upcoming = useMemo(() => buildEvents(clients, rules, TODAY, '2027-03-31').slice(0, 60).filter((e, i, a) => a.findIndex(x => x.kind === e.kind && x.due === e.due) === i).slice(0, 5), [rules])
  const spark = revenueFor(fy)

  return (
    <>
      <PageHeader eyebrow="Command Center · Live" title={`${greeting()}, ${session.name.split(' ')[0]}`} sub={`Here is your organization's operational overview${office === 'all' ? '' : ' · ' + office} · ${longDate(TODAY)}`}>
        <button className="btn sm" onClick={() => toast('Dashboard refreshed')}><RefreshCw size={14} /> Refresh</button>
        <Menu width={250} trigger={() => <button className="btn primary sm"><Plus size={14} /> Quick Create</button>}>
          {close => <>{([[Building2, 'New client', '/clients?new=1'], [ClipboardList, 'New engagement', '/engagements?new=1'], [Quote, 'New quotation', '/quotations?new=1'], [FileSignature, 'Engagement letter', '/letters?new=1'], [Target, 'New lead', '/leads?new=1'], [Upload, 'Upload document', '/documents?new=1'], [UserRound, 'Leave request', '/hr?new=1']] as const).map(([I, l, to]) => <MenuItem key={l} icon={<I size={15} />} onClick={() => { close(); nav(to) }}>{l}</MenuItem>)}</>}
        </Menu>
      </PageHeader>

      <div className="grid g6">
        <Kpi label="Active Clients" value={clients.filter(c => c.status === 'Active').length} sub="+8 this quarter" onClick={() => nav('/clients')} />
        <Kpi label="Open Engagements" value={open.length} sub={`${dueWeek} due this week`} onClick={() => nav('/engagements')} />
        <Kpi label="Overdue" value={overdue.length} sub="Needs attention" warn onClick={() => nav('/engagements?f=overdue')} />
        <Kpi label="Waiting for Client" value={waiting.length} sub={`${waiting.filter(e => e.priority === 'High').length} critical`} onClick={() => nav('/engagements?f=waiting')} />
        <Kpi label="Pending Review" value={review.length} sub={`${review.filter(e => e.priority === 'High').length} high priority`} onClick={() => nav('/reviews')} />
        <Kpi label="Outstanding" value={fmtK(outstanding).replace(' ', ' ')} sub={`${fmtK(overdueAmt)} overdue`} onClick={() => nav('/billing')} />
      </div>

      <div className="grid g-main mt">
        <Card title="Needs Your Attention" sub="Priority items across the firm" action={<button className="btn sm" onClick={() => nav('/engagements?f=overdue')}>View all</button>} flush>
          {attention.length === 0 && <div className="empty">Nothing needs attention in this office. 🎉</div>}
          {attention.map(e => {
            const n = daysFromToday(e.due)
            const sub = n < 0 ? `Overdue · ${empName(e.assigneeId)}` : e.status === 'In Review' ? `Ready for approval · ${empName(e.assigneeId)}` : e.docsPending ? `${e.docsPending} documents pending · ${empName(e.assigneeId)}` : `Due in ${n} days · ${empName(e.assigneeId)}`
            return (
              <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => nav(e.status === 'In Review' ? '/reviews' : '/engagements')}>
                <Dot tone={n < 0 ? 'red' : e.docsPending ? 'amber' : e.status === 'In Review' ? 'amber' : 'red'} />
                <div className="grow"><div className="t">{e.title}</div><div className="s">{sub}</div></div>
                <button className="btn sm" onClick={ev => { ev.stopPropagation(); nav(e.status === 'In Review' ? '/reviews' : '/engagements') }}>{e.status === 'In Review' ? 'Review' : e.docsPending ? 'View Engagement' : 'Open Engagement'}</button>
              </div>
            )
          })}
        </Card>

        <Card title="Team Workload" sub="Current capacity by owner" action={<button className="btn sm" onClick={() => nav('/team')}>View Team</button>} flush>
          <table className="t">
            <thead><tr><th>Team member</th><th>Open</th><th>Today</th><th>Overdue</th></tr></thead>
            <tbody>{workload.map(w => (
              <tr key={w.id} className="click" onClick={() => nav(`/engagements?who=${w.id}`)}><td><span className="link">{w.name}</span></td><td className="mono">{w.open}</td><td className="mono">{w.today}</td>
                <td>{w.overdue ? <span className="badge red nodot" style={{ minWidth: 28, justifyContent: 'center' }}>{w.overdue}</span> : <span className="muted">0</span>}</td></tr>))}</tbody>
          </table>
        </Card>
      </div>

      <div className="grid g3 mt">
        <Card title="Upcoming Compliance" sub="Next filing and review dates" action={<button className="btn sm" onClick={() => nav('/compliance')}>Calendar</button>} flush>
          {upcoming.map(e => (
            <div className="list-item" key={e.id} style={{ padding: '12px 20px', cursor: 'pointer' }} onClick={() => nav('/compliance')}>
              <div style={{ width: 46, textAlign: 'center', background: '#f5f6fa', borderRadius: 8, padding: '4px 0' }}><div className="small muted" style={{ fontWeight: 700 }}>{fmtShort(e.due).slice(3)}</div><div style={{ fontWeight: 700, fontSize: 16 }}>{fmtShort(e.due).slice(0, 2)}</div></div>
              <div className="grow"><div className="t" style={{ fontSize: 13 }}>{kindLabel(e.kind)}</div><div className="s">{clientName(e.clientId)}</div></div>
              <Badge tone={daysFromToday(e.due) <= 14 ? 'amber' : 'gray'} dot={false}>{daysFromToday(e.due)}d</Badge>
            </div>))}
        </Card>

        <Card title="Revenue Performance" sub={`${fy === 2026 ? 'December 2026 snapshot' : fy > 2026 ? `FY ${fy} projection` : `FY ${fy} archive`} · AED thousands`} action={<button className="btn sm" onClick={() => nav('/reports')}>Reports</button>}>
          <div style={{ height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={spark.slice(-6)} barGap={4}>
                <CartesianGrid vertical={false} stroke="#eef0f5" />
                <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={34} />
                <Tooltip cursor={{ fill: '#f5f6fa' }} formatter={(v: number) => `AED ${v}K`} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="billed" name="Billed" fill="#264269" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#c4a468" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Recent Activity" sub="Across the firm" action={<button className="btn sm" onClick={() => nav('/settings?tab=audit')}>Activity</button>} flush>
          {activityFeed.slice(0, 5).map((a, i) => (
            <div className="list-item" key={i} style={{ padding: '11px 20px', alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => nav('/settings?tab=audit')}>
              <Dot tone={a.tone} />
              <div className="grow" style={{ fontSize: 13 }}><b>{a.who}</b> {a.what} <b>{a.on}</b><div className="s">{a.when}</div></div>
            </div>))}
        </Card>
      </div>
    </>
  )
}
