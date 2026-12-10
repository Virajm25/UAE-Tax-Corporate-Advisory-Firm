import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, Plus, Building2, ClipboardList, Quote, Target, Upload, FileSignature, UserRound } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, Kpi, PageHeader, Dot, Badge, Menu, MenuItem } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { activityFeed, clients as allClients, clientName, empName, invoiceStatus, revenueFor, staffIds } from '../../data/seed'
import { buildEvents, kindLabel } from '../../lib/compliance'
import { TODAY, daysFromToday, fmtAED, fmtK, fmtShort, greeting, longDate, relDue, sum } from '../../lib/utils'

export default function Dashboard() {
  const nav = useNavigate()
  const session = useStore(s => s.session)!
  const eng = useStore(s => s.engagements)
  const tasks = useStore(s => s.tasks)
  const rules = useStore(s => s.rules)
  const toast = useStore(s => s.toast)
  const leads = useStore(s => s.leads)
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

  /* ---- analytics data ---- */
  const scoped = eng.filter(e => inScope(e.clientId))
  const statusData = useMemo(() => STATUS_ORDER.map(([name, color]) => ({ name, color, value: scoped.filter(e => e.status === name).length })), [eng, office])
  const trend = useMemo(() => { let cum = 0; return spark.map(r => { cum += r.collected; return { ...r, cum } }) }, [fy])
  const billedTotal = sum(spark.map(r => r.billed)), collectedTotal = sum(spark.map(r => r.collected))
  const collectionRate = billedTotal ? Math.round((collectedTotal / billedTotal) * 100) : 0
  const ageing = useMemo(() => {
    const b = [['Current', 0], ['1–30d', 0], ['31–60d', 0], ['61–90d', 0], ['90d+', 0]] as [string, number][]
    inv.filter(i => i.amount > i.paid).forEach(i => { const o = -daysFromToday(i.due); b[o <= 0 ? 0 : o <= 30 ? 1 : o <= 60 ? 2 : o <= 90 ? 3 : 4][1] += i.amount - i.paid })
    return b.map(([n, v]) => ({ n, v: Math.round(v / 1000) }))
  }, [allInv, office])
  const load = useMemo(() => {
    const [y, m] = TODAY.split('-').map(Number)
    const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(y, m - 1 + i, 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString('en', { month: 'short' }), ct: 0, vat: 0, other: 0 } })
    const last = months[5].key
    buildEvents(clients, rules, TODAY, `${last}-31`).forEach(e => { const row = months.find(x => x.key === e.due.slice(0, 7)); if (row) row[e.kind === 'ct' ? 'ct' : e.kind === 'vat' ? 'vat' : 'other']++ })
    return months
  }, [rules, office])
  const team = useMemo(() => staffIds.map(id => {
    const mine = open.filter(e => e.assigneeId === id); const od = mine.filter(e => daysFromToday(e.due) < 0).length
    return { name: empName(id).split(' ')[0], onTrack: mine.length - od, overdue: od }
  }).filter(t => t.onTrack + t.overdue > 0), [eng, office])
  const pipeline = useMemo(() => PIPE.map(st => ({ st, v: Math.round(sum(leads.filter(l => l.stage === st).map(l => l.value)) / 1000), n: leads.filter(l => l.stage === st).length })), [leads])
  const mix = useMemo(() => [['Mainland', '#264269'], ['Free zone', '#c4a468'], ['Foreign branch', '#3563c4']].map(([name, color]) => ({ name, color, value: clients.filter(c => (name === 'Mainland' ? c.entity.startsWith('Mainland') : name === 'Free zone' ? c.entity.startsWith('Free Zone') : !c.entity.startsWith('Mainland') && !c.entity.startsWith('Free Zone'))).length })), [office])
  const risk = (['Low', 'Medium', 'High'] as const).map(r => ({ r, n: clients.filter(c => c.risk === r).length }))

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

      <div className="grid g-main mt">
        <Card title="Revenue Trend" sub={`FY ${fy} · billed vs collected, AED thousands`} action={<button className="btn sm" onClick={() => nav('/billing')}>Billing</button>}>
          <div className="row" style={{ gap: 28, marginBottom: 6, flexWrap: 'wrap' }}>
            <div><div className="small muted">Billed</div><div className="bold" style={{ fontSize: 18 }}>{fmtK(billedTotal * 1000)}</div></div>
            <div><div className="small muted">Collected</div><div className="bold" style={{ fontSize: 18 }}>{fmtK(collectedTotal * 1000)}</div></div>
            <div><div className="small muted">Collection rate</div><div className="bold" style={{ fontSize: 18, color: collectionRate >= 90 ? 'var(--green)' : 'var(--amber)' }}>{collectionRate}%</div></div>
          </div>
          <div style={{ height: 250 }}>
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="gBilled" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#264269" stopOpacity={0.28} /><stop offset="100%" stopColor="#264269" stopOpacity={0.02} /></linearGradient>
                  <linearGradient id="gColl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c4a468" stopOpacity={0.4} /><stop offset="100%" stopColor="#c4a468" stopOpacity={0.03} /></linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#eef0f5" />
                <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} />
                <Tooltip formatter={(v: number) => `AED ${v}K`} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="billed" name="Billed" stroke="#264269" strokeWidth={2.2} fill="url(#gBilled)" />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#b8975a" strokeWidth={2.2} fill="url(#gColl)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Engagements by Status" sub={`${scoped.length} engagements this year`} action={<button className="btn sm" onClick={() => nav('/engagements')}>Open</button>}>
          <Donut data={statusData} centre={String(scoped.length)} centreSub="total" onSlice={() => nav('/engagements')} />
        </Card>
      </div>

      <div className="grid g3 mt">
        <Card title="Compliance Load" sub="Filing deadlines due in the next 6 months" action={<button className="btn sm" onClick={() => nav('/compliance')}>Calendar</button>}>
          <div style={{ height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={load}>
                <CartesianGrid vertical={false} stroke="#eef0f5" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={30} allowDecimals={false} />
                <Tooltip cursor={{ fill: '#f5f6fa' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="vat" name="VAT" stackId="a" fill="#264269" />
                <Bar dataKey="ct" name="Corporate Tax" stackId="a" fill="#c4a468" />
                <Bar dataKey="other" name="Audit / licence / UBO / AML" stackId="a" fill="#9fb3d1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Receivables Ageing" sub={`${fmtK(outstanding)} outstanding · AED thousands`} action={<button className="btn sm" onClick={() => nav('/billing')}>Billing</button>}>
          <div style={{ height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={ageing}>
                <CartesianGrid vertical={false} stroke="#eef0f5" />
                <XAxis dataKey="n" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={34} domain={[0, (m: number) => Math.ceil(m / 100) * 100]} tickCount={5} />
                <Tooltip cursor={{ fill: '#f5f6fa' }} formatter={(v: number) => `AED ${v}K`} />
                <Bar dataKey="v" name="Outstanding" radius={[5, 5, 0, 0]}>{ageing.map((_, i) => <Cell key={i} fill={['#238a5e', '#9fb3d1', '#c9801a', '#d9663f', '#d64545'][i]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Collection Rate" sub={`FY ${fy} · collected ÷ billed`} action={<button className="btn sm" onClick={() => nav('/reports')}>Reports</button>}>
          <div style={{ height: 190, position: 'relative' }}>
            <ResponsiveContainer>
              <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ v: collectionRate }]} startAngle={210} endAngle={-30}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="v" cornerRadius={12} background={{ fill: '#eef0f5' }} fill={collectionRate >= 90 ? '#238a5e' : '#c9801a'} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>{collectionRate}%</div><div className="small muted">collected</div></div></div>
          </div>
          <div className="grid g2" style={{ gap: 10, marginTop: 6 }}>
            <div style={{ background: '#f5f6fa', borderRadius: 9, padding: '8px 12px' }}><div className="small muted">Overdue</div><b>{fmtK(overdueAmt)}</b></div>
            <div style={{ background: '#f5f6fa', borderRadius: 9, padding: '8px 12px' }}><div className="small muted">Open invoices</div><b>{inv.filter(i => i.amount > i.paid).length}</b></div>
          </div>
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

      <div className="grid g3 mt">
        <Card title="Team Workload" sub="Open engagements per person" action={<button className="btn sm" onClick={() => nav('/team')}>Team</button>}>
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={team} layout="vertical" margin={{ left: 4 }}>
                <CartesianGrid horizontal={false} stroke="#eef0f5" />
                <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} fontSize={12} width={58} />
                <Tooltip cursor={{ fill: '#f5f6fa' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="onTrack" name="On track" stackId="a" fill="#264269" />
                <Bar dataKey="overdue" name="Overdue" stackId="a" fill="#d64545" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Sales Pipeline" sub={`${leads.length} open opportunities · ${fmtK(sum(leads.map(l => l.value)))}`} action={<button className="btn sm" onClick={() => nav('/leads')}>Leads</button>}>
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={pipeline}>
                <CartesianGrid vertical={false} stroke="#eef0f5" />
                <XAxis dataKey="st" tickLine={false} axisLine={false} fontSize={11} interval={0} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={34} />
                <Tooltip cursor={{ fill: '#f5f6fa' }} formatter={(v: number, _n, p: any) => [`AED ${v}K · ${p.payload.n} lead${p.payload.n === 1 ? '' : 's'}`, 'Value']} />
                <Bar dataKey="v" radius={[5, 5, 0, 0]}>{pipeline.map((_, i) => <Cell key={i} fill={['#9fb3d1', '#6f8fbd', '#264269', '#c4a468', '#238a5e'][i]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Client Portfolio" sub={`${clients.length} clients by jurisdiction`} action={<button className="btn sm" onClick={() => nav('/clients')}>Clients</button>}>
          <Donut data={mix} centre={String(clients.length)} centreSub="clients" onSlice={() => nav('/clients')} />
          <div className="small muted" style={{ margin: '10px 0 6px' }}>AML risk profile</div>
          <div style={{ display: 'flex', height: 10, borderRadius: 99, overflow: 'hidden', background: '#eef0f5' }}>
            {risk.map(x => <div key={x.r} title={`${x.r}: ${x.n}`} style={{ width: `${(x.n / Math.max(1, clients.length)) * 100}%`, background: x.r === 'Low' ? '#238a5e' : x.r === 'Medium' ? '#c9801a' : '#d64545' }} />)}
          </div>
          <div className="row small muted" style={{ marginTop: 6, gap: 14 }}>{risk.map(x => <span key={x.r}>{x.r} <b style={{ color: 'var(--text)' }}>{x.n}</b></span>)}</div>
        </Card>
      </div>
    </>
  )
}

const STATUS_ORDER: [string, string][] = [['Not Started', '#aab3c4'], ['In Progress', '#3563c4'], ['Waiting for Client', '#c9801a'], ['In Review', '#c4a468'], ['Completed', '#238a5e']]
const PIPE = ['New', 'Contacted', 'Proposal', 'Negotiation', 'Won'] as const

function Donut({ data, centre, centreSub, onSlice }: { data: { name: string; color: string; value: number }[]; centre: string; centreSub: string; onSlice?: () => void }) {
  const total = Math.max(1, sum(data.map(d => d.value)))
  return (
    <>
      <div style={{ height: 190, position: 'relative' }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" onClick={onSlice} style={{ cursor: onSlice ? 'pointer' : undefined }}>
              {data.map(d => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip formatter={(v: number, n: string) => [`${v} (${Math.round((v / total) * 100)}%)`, n]} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>{centre}</div><div className="small muted">{centreSub}</div></div></div>
      </div>
      <div className="stack" style={{ gap: 6, marginTop: 8 }}>
        {data.map(d => <div key={d.name} className="row small" style={{ gap: 8 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: d.color, flexShrink: 0 }} /><span className="grow">{d.name}</span><b>{d.value}</b><span className="muted" style={{ width: 38, textAlign: 'right' }}>{Math.round((d.value / total) * 100)}%</span></div>)}
      </div>
    </>
  )
}
