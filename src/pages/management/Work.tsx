import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, AlertTriangle, Send, Check, CornerUpLeft, Mail } from 'lucide-react'
import { Badge, Callout, Card, DataTable, Field, FilterSelect, Kpi, Modal, PageHeader, Person, Progress, Seg, Tabs, Col, Dot } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { Engagement, EngStatus, Task, clientName, clients, employees, empName, staffIds, quotations, letters } from '../../data/seed'
import { TODAY, addDays, daysFromToday, fmtAED, fmtDate, greeting, longDate, relDue, sum } from '../../lib/utils'
import { buildEvents, kindLabel } from '../../lib/compliance'

const TYPES = ['VAT Return', 'Corporate Tax', 'Audit', 'Licence Renewal', 'Bookkeeping', 'UBO Filing', 'AML Review']
const STATUSES: EngStatus[] = ['Not Started', 'In Progress', 'Waiting for Client', 'In Review', 'Completed']
const isOverdue = (e: Engagement) => e.status !== 'Completed' && daysFromToday(e.due) < 0
const shownStatus = (e: Engagement) => (isOverdue(e) ? 'Overdue' : e.status)

/* ------------------------------------------------------------ Engagements */
export function EngagementsPage() {
  const eng = useStore(s => s.engagements)
  const session = useStore(s => s.session)!
  const [sp, setSp] = useSearchParams()
  const [status, setStatus] = useState(sp.get('f') === 'overdue' ? 'Overdue' : sp.get('f') === 'waiting' ? 'Waiting for Client' : '')
  const [type, setType] = useState(''); const [who, setWho] = useState(sp.get('who') ?? '')
  const [sel, setSel] = useState<string | null>(null)
  const [creating, setCreating] = useState(sp.get('new') === '1')
  useEffect(() => { if (sp.get('new')) setSp({}, { replace: true }) }, [])
  const mine = session.role === 'employee'
  const inScope = useScope()
  const rows = eng.filter(e => inScope(e.clientId) && (!mine || e.assigneeId === session.userId || e.reviewerId === session.userId) && (!status || shownStatus(e) === status) && (!type || e.type === type) && (!who || e.assigneeId === who))
  const cols: Col<Engagement>[] = [
    { key: 't', header: 'Engagement', sort: e => e.title, render: e => <div><div className="cell-main">{e.title.split(' — ')[0]}</div><div className="cell-sub">{clientName(e.clientId)} · {e.id}</div></div> },
    { key: 'a', header: 'Assignee', render: e => <Person name={empName(e.assigneeId)} sub={`Reviewer: ${empName(e.reviewerId).split(' ')[0]}`} /> },
    { key: 'd', header: 'Due', sort: e => e.due, render: e => <div>{fmtDate(e.due)}<div className="cell-sub" style={{ color: isOverdue(e) ? 'var(--red)' : undefined }}>{e.status === 'Completed' ? 'Completed' : relDue(e.due)}</div></div> },
    { key: 's', header: 'Status', render: e => <Badge>{shownStatus(e)}</Badge> },
    { key: 'p', header: 'Priority', sort: e => e.priority, render: e => <Badge>{e.priority}</Badge> },
    { key: 'pr', header: 'Progress', width: 140, sort: e => e.progress, render: e => <div><Progress value={e.progress} tone={isOverdue(e) ? 'red' : undefined} /><div className="cell-sub">{e.progress}%{e.docsPending ? ` · ${e.docsPending} docs pending` : ''}</div></div> },
  ]
  return (
    <>
      <PageHeader title="Engagements" sub={`${rows.filter(r => r.status !== 'Completed').length} open · assignments are auto-created from compliance deadlines and allocated to the team`}>
        {session.role === 'management' && <button className="btn primary sm" onClick={() => setCreating(true)}><Plus size={14} /> New engagement</button>}
      </PageHeader>
      <Card flush>
        <DataTable rows={rows} cols={cols} rowKey={e => e.id} pageSize={12} onRow={e => setSel(e.id)} initialSort={{ key: 'd', dir: 'asc' }} searchText={e => `${e.title} ${e.id}`}
          filters={<><FilterSelect label="All statuses" value={status} onChange={setStatus} options={['Overdue', ...STATUSES]} /><FilterSelect label="All types" value={type} onChange={setType} options={TYPES} />
            {!mine && <select className="input sm" value={who} onChange={e => setWho(e.target.value)}><option value="">All staff</option>{staffIds.map(i => <option key={i} value={i}>{empName(i)}</option>)}</select>}</>} />
      </Card>
      {sel && <EngagementModal id={sel} onClose={() => setSel(null)} />}
      {creating && <NewEngagement onClose={() => setCreating(false)} />}
    </>
  )
}

export function EngagementModal({ id, onClose }: { id: string; onClose: () => void }) {
  const e = useStore(s => s.engagements.find(x => x.id === id))!
  const tasks = useStore(s => s.tasks).filter(t => t.engId === id)
  const setStatus = useStore(s => s.setEngStatus)
  const setTask = useStore(s => s.setTaskStatus)
  const toast = useStore(s => s.toast)
  const role = useStore(s => s.session!.role)
  return (
    <Modal wide title={e.title} onClose={onClose} footer={<>
      {isOverdue(e) && role === 'management' && <button className="btn danger" onClick={() => toast(`Escalation sent to ${empName(e.partnerId)} and ${empName(e.assigneeId)}`)}><AlertTriangle size={14} /> Escalate</button>}
      <button className="btn" onClick={() => toast('Reminder email queued to client contact')}><Mail size={14} /> Chase client</button>
      <button className="btn primary" onClick={onClose}>Done</button></>}>
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div><div className="small muted">Client</div><div className="bold">{clientName(e.clientId)}</div></div>
        <div><div className="small muted">Due</div><div className="bold">{fmtDate(e.due)}</div><div className="small" style={{ color: isOverdue(e) ? 'var(--red)' : 'var(--muted)' }}>{relDue(e.due)}</div></div>
        <div><div className="small muted">Assignee → Reviewer → Partner</div><div className="bold small">{empName(e.assigneeId).split(' ')[0]} → {empName(e.reviewerId).split(' ')[0]} → {empName(e.partnerId).split(' ')[0]}</div></div>
        <div><div className="small muted">Status</div><select className="input sm" value={e.status} onChange={ev => setStatus(e.id, ev.target.value as EngStatus)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
      </div>
      <Progress value={e.progress} tone={isOverdue(e) ? 'red' : 'gold'} />
      <h4 style={{ margin: '20px 0 10px' }}>Work checklist</h4>
      {tasks.length === 0 ? <div className="muted">No tasks generated.</div> : tasks.map(t => (
        <div className="list-item" key={t.id} style={{ padding: '10px 0' }}>
          <Dot tone={t.status === 'Done' ? 'green' : t.status === 'Submitted' ? 'amber' : t.status === 'In Progress' ? 'blue' : 'gray'} />
          <div className="grow"><div className="t" style={{ textDecoration: t.status === 'Done' ? 'line-through' : undefined, color: t.status === 'Done' ? 'var(--muted)' : undefined }}>{t.title}</div><div className="s">{empName(t.assigneeId)} · due {fmtDate(t.due)}</div></div>
          <select className="input sm" value={t.status} onChange={ev => setTask(t.id, ev.target.value as Task['status'])}>{['To Do', 'In Progress', 'Submitted', 'Done'].map(s => <option key={s}>{s}</option>)}</select>
        </div>))}
    </Modal>
  )
}

function NewEngagement({ onClose }: { onClose: () => void }) {
  const add = useStore(s => s.addEngagement)
  const [sp] = useSearchParams()
  const [f, setF] = useState({ client: sp.get('client') ?? clients[0].id, type: 'VAT Return', assignee: 'e4', reviewer: 'e3', due: addDays(TODAY, 21), fee: '4500' })
  return (
    <Modal title="New engagement" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => {
      const c = clients.find(x => x.id === f.client)!
      add({ title: `${f.type} — ${c.name}`, type: f.type, clientId: c.id, assigneeId: f.assignee, reviewerId: f.reviewer, partnerId: c.partnerId, due: f.due, status: 'Not Started', priority: 'Medium', progress: 0, fee: +f.fee || 0, docsPending: 0, auto: false }); onClose()
    }}>Create & allocate</button></>}>
      <div className="form-grid">
        <Field label="Client"><select className="input" value={f.client} onChange={e => setF({ ...f, client: e.target.value })}>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Engagement type"><select className="input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Assign to"><select className="input" value={f.assignee} onChange={e => setF({ ...f, assignee: e.target.value })}>{staffIds.map(i => <option key={i} value={i}>{empName(i)}</option>)}</select></Field>
        <Field label="Reviewer"><select className="input" value={f.reviewer} onChange={e => setF({ ...f, reviewer: e.target.value })}>{['e3', 'e2', 'e1'].map(i => <option key={i} value={i}>{empName(i)}</option>)}</select></Field>
        <Field label="Internal due date"><input className="input" type="date" value={f.due} onChange={e => setF({ ...f, due: e.target.value })} /></Field>
        <Field label="Fee (AED)"><input className="input" value={f.fee} onChange={e => setF({ ...f, fee: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------ Tasks */
export function TasksPage() {
  const session = useStore(s => s.session)!
  const all = useStore(s => s.tasks)
  const eng = useStore(s => s.engagements)
  const setTask = useStore(s => s.setTaskStatus)
  const [who, setWho] = useState(session.role === 'employee' ? session.userId : 'e4')
  const [view, setView] = useState<'open' | 'today' | 'overdue' | 'done'>('open')
  const [selEng, setSelEng] = useState<string | null>(null)
  const mine = all.filter(t => t.assigneeId === who)
  const rows = mine.filter(t => view === 'open' ? t.status !== 'Done' : view === 'today' ? t.due === TODAY && t.status !== 'Done' : view === 'overdue' ? t.due < TODAY && t.status !== 'Done' : t.status === 'Done').filter(t => eng.find(e => e.id === t.engId)?.status !== 'Completed' || view === 'done')
  const done = mine.filter(t => t.status === 'Done').length
  return (
    <>
      <PageHeader title="My Tasks" sub={session.role === 'management' ? `Viewing tasks for ${empName(who)}` : 'Update status and submit work for review — reviewers are notified automatically'}>
        {session.role === 'management' && <select className="input sm" value={who} onChange={e => setWho(e.target.value)}>{staffIds.map(i => <option key={i} value={i}>{empName(i)}</option>)}</select>}
        <Seg value={view} onChange={setView} options={[{ id: 'open', label: 'Open' }, { id: 'today', label: 'Due today' }, { id: 'overdue', label: 'Overdue' }, { id: 'done', label: 'Done' }]} />
      </PageHeader>
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => setView('open')} label="Open tasks" value={mine.filter(t => t.status !== 'Done').length} />
        <Kpi onClick={() => setView('today')} label="Due today" value={mine.filter(t => t.due === TODAY && t.status !== 'Done').length} />
        <Kpi onClick={() => setView('overdue')} label="Overdue" value={mine.filter(t => t.due < TODAY && t.status !== 'Done').length} warn />
        <Kpi onClick={() => setView('done')} label="Completion" value={`${Math.round((done / Math.max(1, mine.length)) * 100)}%`} sub={`${done} of ${mine.length} tasks`} />
      </div>
      <Card flush>
        <DataTable rows={rows} rowKey={t => t.id} pageSize={12} onRow={t => setSelEng(t.engId)} searchText={t => t.title} initialSort={{ key: 'due', dir: 'asc' }} cols={[
          { key: 'title', header: 'Task', sort: t => t.title, render: t => { const e = eng.find(x => x.id === t.engId)!; return <div><div className="cell-main">{t.title}</div><div className="cell-sub">{e?.title}</div></div> } },
          { key: 'due', header: 'Due', sort: t => t.due, render: t => <div>{fmtDate(t.due)}<div className="cell-sub" style={{ color: t.due < TODAY && t.status !== 'Done' ? 'var(--red)' : undefined }}>{t.status !== 'Done' && relDue(t.due)}</div></div> },
          { key: 'pri', header: 'Priority', render: t => <Badge>{t.priority}</Badge> },
          { key: 'st', header: 'Status', render: t => <Badge>{t.status === 'Submitted' ? 'In Review' : t.status}</Badge> },
          { key: 'act', header: 'Update', align: 'right', render: t => (
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              {t.status === 'To Do' && <button className="btn xs" onClick={ev => { ev.stopPropagation(); setTask(t.id, 'In Progress') }}>Start</button>}
              {t.status === 'In Progress' && <><button className="btn xs" onClick={() => setTask(t.id, 'Done')}><Check size={12} /> Done</button><button className="btn xs primary" onClick={() => setTask(t.id, 'Submitted')}><Send size={12} /> Submit for review</button></>}
              {t.status === 'Submitted' && <span className="small muted">Awaiting reviewer</span>}
            </div>) },
        ]} />
      </Card>
      {selEng && <EngagementModal id={selEng} onClose={() => setSelEng(null)} />}
    </>
  )
}

/* ------------------------------------------------------------ Team work */
export function TeamWorkPage() {
  const nav = useNavigate()
  const inScope = useScope()
  const eng = useStore(s => s.engagements).filter(e => inScope(e.clientId))
  const tasks = useStore(s => s.tasks)
  const toast = useStore(s => s.toast)
  const rows = useMemo(() => employees.filter(e => staffIds.includes(e.id)).map(e => {
    const mine = eng.filter(x => x.assigneeId === e.id && x.status !== 'Completed')
    const t = tasks.filter(x => x.assigneeId === e.id && x.status !== 'Done')
    const util = Math.min(130, Math.round((t.length * 2.6 / e.capacity) * 100))
    return { e, open: mine.length, tasks: t.length, overdue: mine.filter(isOverdue).length, review: eng.filter(x => x.reviewerId === e.id && x.status === 'In Review').length, util }
  }), [eng, tasks])
  const escal = eng.filter(e => isOverdue(e) && daysFromToday(e.due) <= -1)
  return (
    <>
      <PageHeader title="Team Work" sub="Allocation, utilisation and escalations — rebalance work before deadlines slip" />
      <div className="grid g-main">
        <Card title="Capacity by team member" flush>
          <DataTable rows={rows} rowKey={r => r.e.id} pageSize={10} onRow={r => nav(`/engagements?who=${r.e.id}`)} cols={[
            { key: 'n', header: 'Team member', render: r => <Person name={r.e.name} sub={r.e.title} /> },
            { key: 'o', header: 'Engagements', sort: r => r.open, render: r => r.open },
            { key: 't', header: 'Open tasks', sort: r => r.tasks, render: r => r.tasks },
            { key: 'od', header: 'Overdue', sort: r => r.overdue, render: r => r.overdue ? <Badge tone="red" dot={false}>{r.overdue}</Badge> : '0' },
            { key: 'u', header: 'Utilisation', width: 170, sort: r => r.util, render: r => <div><Progress value={r.util} tone={r.util > 100 ? 'red' : r.util > 85 ? 'amber' : 'green'} /><div className="cell-sub">{r.util}% of {r.e.capacity}h/week</div></div> },
            { key: 'a', header: '', align: 'right', render: r => <button className="btn xs" onClick={ev => { ev.stopPropagation(); nav(`/engagements?new=1`) }}>Allocate</button> },
          ]} />
        </Card>
        <Card title="Escalations" sub={`${escal.length} overdue assignments flagged to management`} flush>
          {escal.slice(0, 8).map(e => <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/engagements?who=${e.assigneeId}`)}><Dot tone="red" /><div className="grow"><div className="t" style={{ fontSize: 13 }}>{e.title}</div><div className="s">{empName(e.assigneeId)} · {relDue(e.due)}</div></div><button className="btn xs" onClick={ev => { ev.stopPropagation(); toast('Reminder sent to ' + empName(e.assigneeId)) }}>Nudge</button></div>)}
          {escal.length === 0 && <div className="empty">Nothing overdue 🎉</div>}
        </Card>
      </div>
    </>
  )
}

/* ------------------------------------------------------------ Reviews */
export function ReviewsPage() {
  const inScope = useScope()
  const eng = useStore(s => s.engagements).filter(e => inScope(e.clientId))
  const session = useStore(s => s.session)!
  const setStatus = useStore(s => s.setEngStatus)
  const quotes = useStore(s => s.quotations)
  const lets = useStore(s => s.letters)
  const setQ = useStore(s => s.setQuoteStatus)
  const setL = useStore(s => s.setLetterStatus)
  const [tab, setTab] = useState('work')
  const [selEng, setSelEng] = useState<string | null>(null)
  const isMgmt = session.role === 'management'
  const work = eng.filter(e => e.status === 'In Review' && (isMgmt || e.reviewerId === session.userId || e.assigneeId === session.userId))
  const pq = quotes.filter(q => q.status === 'Pending Approval'); const pl = lets.filter(l => l.status === 'Pending Partner Approval')
  return (
    <>
      <PageHeader title="Reviews & Approvals" sub="Reviewer and partner sign-off before anything is filed or sent to a client" />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'work', label: 'Work for review', count: work.length }, ...(isMgmt ? [{ id: 'q', label: 'Quotations', count: pq.length }, { id: 'l', label: 'Engagement letters', count: pl.length }] : [])]} />
      {tab === 'work' && <Card flush>{work.length === 0 ? <div className="empty">Nothing is waiting for review.</div> : work.map(e => (
        <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => setSelEng(e.id)}>
          <div className="grow"><div className="t">{e.title}</div><div className="s">Prepared by {empName(e.assigneeId)} · Reviewer {empName(e.reviewerId)} · due {fmtDate(e.due)} · {e.progress}% complete</div></div>
          <Badge>{e.priority}</Badge>
          <button className="btn sm" onClick={ev => { ev.stopPropagation(); setStatus(e.id, 'In Progress') }}><CornerUpLeft size={13} /> Send back</button>
          <button className="btn sm primary" onClick={ev => { ev.stopPropagation(); setStatus(e.id, 'Completed') }}><Check size={13} /> Approve</button>
        </div>))}</Card>}
      {tab === 'q' && <Card flush>{pq.length === 0 ? <div className="empty">No quotations pending.</div> : pq.map(q => <div className="list-item" key={q.id}><div className="grow"><div className="t">{q.id} · {q.clientId ? clientName(q.clientId) : q.party}</div><div className="s">{q.title} · {fmtAED(sum(q.lines.map(l => l.fee)))}</div></div><button className="btn sm danger" onClick={() => setQ(q.id, 'Rejected')}>Reject</button><button className="btn sm primary" onClick={() => setQ(q.id, 'Approved')}>Approve</button></div>)}</Card>}
      {selEng && <EngagementModal id={selEng} onClose={() => setSelEng(null)} />}
      {tab === 'l' && <Card flush>{pl.length === 0 ? <div className="empty">No letters pending.</div> : pl.map(l => <div className="list-item" key={l.id}><div className="grow"><div className="t">{l.title}</div><div className="s">{clientName(l.clientId)} · template: {l.template}</div></div><button className="btn sm primary" onClick={() => setL(l.id, 'Sent for Signature')}>Approve & send for e-signature</button></div>)}</Card>}
    </>
  )
}

/* ------------------------------------------------------------ Workspace (my day) */
export function WorkspacePage() {
  const nav = useNavigate()
  const session = useStore(s => s.session)!
  const tasks = useStore(s => s.tasks)
  const eng = useStore(s => s.engagements)
  const quotes = useStore(s => s.quotations)
  const lets = useStore(s => s.letters)
  const leave = useStore(s => s.leave)
  const setTask = useStore(s => s.setTaskStatus)
  const rules = useStore(s => s.rules)
  const me = employees.find(e => e.id === session.userId)!
  const isMgmt = session.role === 'management'
  const mine = tasks.filter(t => t.assigneeId === me.id && t.status !== 'Done')
  const myClients = new Set(eng.filter(e => e.assigneeId === me.id).map(e => e.clientId))
  const events = useMemo(() => buildEvents(clients.filter(c => isMgmt || myClients.has(c.id) || c.managerId === me.id), rules, TODAY, addDays(TODAY, 30)).slice(0, 6), [rules, eng])
  const pendingQ = quotes.filter(q => q.status === 'Pending Approval').length, pendingL = lets.filter(l => l.status === 'Pending Partner Approval').length
  const pendingLeave = leave.filter(l => l.status === 'Pending').length
  return (
    <>
      <PageHeader title={`${greeting()}, ${me.name.split(' ')[0]}`} sub={`${isMgmt ? 'Your approvals and follow-ups' : 'Your allocated work, deadlines and productivity'} · ${longDate(TODAY)}`} />
      {isMgmt ? (
        <div className="grid g4">
          <Kpi label="Quotations to approve" value={pendingQ} onClick={() => nav('/reviews')} sub="Waiting for partner" />
          <Kpi label="Letters to approve" value={pendingL} onClick={() => nav('/reviews')} sub="Before e-signature" />
          <Kpi label="Work awaiting sign-off" value={eng.filter(e => e.status === 'In Review').length} onClick={() => nav('/reviews')} />
          <Kpi label="Leave requests" value={pendingLeave} onClick={() => nav('/hr')} sub="Pending decision" />
        </div>
      ) : (
        <div className="grid g4">
          <Kpi label="Open tasks" value={mine.length} sub={`${eng.filter(e => e.assigneeId === me.id && e.status !== 'Completed').length} engagements`} onClick={() => nav('/tasks')} />
          <Kpi label="Due today" value={mine.filter(t => t.due === TODAY).length} onClick={() => nav('/tasks')} />
          <Kpi label="Overdue" value={mine.filter(t => t.due < TODAY).length} warn onClick={() => nav('/tasks')} />
          <Kpi onClick={() => nav('/tasks')} label="Productivity (30 days)" value={`${me.productivity}%`} sub="On-time completion rate" />
        </div>
      )}
      <div className="grid g-main mt">
        <Card title={isMgmt ? 'Awaiting your approval' : 'Next up'} sub={isMgmt ? 'Items blocked on you' : 'Sorted by due date'} action={<button className="btn sm" onClick={() => nav(isMgmt ? '/reviews' : '/tasks')}>{isMgmt ? 'Open approvals' : 'All tasks'}</button>} flush>
          {isMgmt ? eng.filter(e => e.status === 'In Review').slice(0, 6).map(e => <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => nav('/reviews')}><Dot tone="amber" /><div className="grow"><div className="t">{e.title}</div><div className="s">Prepared by {empName(e.assigneeId)} · {relDue(e.due)}</div></div><button className="btn sm" onClick={() => nav('/reviews')}>Review</button></div>)
            : [...mine].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 7).map(t => (
              <div className="list-item" key={t.id} style={{ cursor: 'pointer' }} onClick={() => nav('/tasks')}><Dot tone={t.due < TODAY ? 'red' : t.due === TODAY ? 'amber' : 'blue'} /><div className="grow"><div className="t">{t.title}</div><div className="s">{eng.find(e => e.id === t.engId)?.title} · {relDue(t.due)}</div></div>
                {t.status === 'To Do' ? <button className="btn sm" onClick={ev => { ev.stopPropagation(); setTask(t.id, 'In Progress') }}>Start</button> : t.status === 'In Progress' ? <button className="btn sm primary" onClick={ev => { ev.stopPropagation(); setTask(t.id, 'Submitted') }}>Submit for review</button> : <Badge>In Review</Badge>}</div>))}
        </Card>
        <Card title="Deadlines — next 30 days" sub={isMgmt ? 'Firm-wide' : 'Your clients'} flush>
          {events.map(e => <div className="list-item" key={e.id} style={{ padding: '11px 20px', cursor: 'pointer' }} onClick={() => nav('/compliance')}><div className="grow"><div className="t" style={{ fontSize: 13 }}>{kindLabel(e.kind)}</div><div className="s">{clientName(e.clientId)}</div></div><div className="right small"><b>{fmtDate(e.due).slice(0, 6)}</b><div className="muted">{relDue(e.due)}</div></div></div>)}
          {events.length === 0 && <div className="empty">No deadlines in the next 30 days.</div>}
        </Card>
      </div>
      {!isMgmt && <div className="grid g2 mt">
        <Card title="Leave & attendance"><div className="row between"><div><div className="small muted">Leave balance</div><div style={{ fontSize: 26, fontWeight: 700 }}>{me.leaveBalance} days</div></div><button className="btn sm" onClick={() => nav('/hr')}>Request leave</button></div></Card>
        <Callout tone="blue">Submitting work for review automatically emails the reviewer and updates the engagement status for management.</Callout>
      </div>}
    </>
  )
}
