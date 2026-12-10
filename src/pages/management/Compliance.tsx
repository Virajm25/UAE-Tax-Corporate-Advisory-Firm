import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Calculator, Zap } from 'lucide-react'
import { Badge, Callout, Card, DataTable, Field, FilterSelect, Kpi, Modal, PageHeader, Seg, Col } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { clients, clientName, empName } from '../../data/seed'
import { CEvent, EventKind, buildEvents, calcDeadline, eventStatus, kindAuthority, kindLabel, overdueKeys } from '../../lib/compliance'
import { MONTHS_LONG, TODAY, d, daysFromToday, fmtDate, iso, relDue, addDays } from '../../lib/utils'

const KINDS: EventKind[] = ['ct', 'vat', 'audit', 'lic', 'ubo', 'aml']

export function ComplianceCalendar({ clientIds, portal }: { clientIds?: string[]; portal?: boolean }) {
  const rules = useStore(s => s.rules)
  const session = useStore(s => s.session)!
  const eng = useStore(s => s.engagements)
  const nav = useNavigate()
  const [view, setView] = useState<'month' | 'list'>(portal ? 'list' : 'month')
  const fy = useStore(s => s.fy)
  const inScope = useScope()
  const start = (y: number) => (y === 2026 ? { y: 2026, m: 11 } : y < 2026 ? { y, m: 11 } : { y, m: 0 })
  const [cursor, setCursor] = useState(start(portal ? 2026 : fy)) // Dec 2026
  useEffect(() => { if (!portal) { setCursor(start(fy)); setSel(fy === 2026 ? TODAY : null) } }, [fy])
  const [kind, setKind] = useState('')
  const [sel, setSel] = useState<string | null>(TODAY)
  const [ev, setEv] = useState<CEvent | null>(null)
  const toast = useStore(s => s.toast)
  const scoped = useMemo(() => {
    if (clientIds) return clients.filter(c => clientIds.includes(c.id))
    if (session.role === 'employee') { const ids = new Set(eng.filter(e => e.assigneeId === session.userId || e.reviewerId === session.userId).map(e => e.clientId)); return clients.filter(c => ids.has(c.id) || c.managerId === session.userId) }
    return clients.filter(c => inScope(c.id))
  }, [clientIds, session, eng, inScope])
  const od = useMemo(() => overdueKeys(eng), [eng])
  const events = useMemo(() => (portal || fy === 2026 ? buildEvents(scoped, rules) : buildEvents(scoped, rules, `${fy}-01-01`, `${fy}-12-31`)).filter(e => !kind || e.kind === kind), [scoped, rules, kind, fy, portal])
  const isOver = (e: CEvent) => eventStatus(e, rules, od) === 'Overdue'
  const byDay = useMemo(() => { const m: Record<string, CEvent[]> = {}; events.forEach(e => (m[e.due] ||= []).push(e)); return m }, [events])

  const first = new Date(cursor.y, cursor.m, 1)
  const startOffset = (first.getDay() + 6) % 7 // Monday-first
  const cells = Array.from({ length: 42 }, (_, i) => { const dt = new Date(cursor.y, cursor.m, 1 - startOffset + i); return { dt, s: iso(dt), out: dt.getMonth() !== cursor.m } })
  const move = (n: number) => setCursor(c => { const dt = new Date(c.y, c.m + n, 1); return { y: dt.getFullYear(), m: dt.getMonth() } })
  const dayEvents = sel ? byDay[sel] ?? [] : []

  const cols: Col<CEvent>[] = [
    { key: 'due', header: 'Due date', sort: e => e.due, render: e => <div><div className="cell-main">{fmtDate(e.due)}</div><div className="cell-sub">{relDue(e.due)}</div></div> },
    { key: 'k', header: 'Obligation', sort: e => e.kind, render: e => <div><div className="cell-main">{kindLabel(e.kind)}</div><div className="cell-sub">{e.title}</div></div> },
    ...(portal ? [] : [{ key: 'c', header: 'Client', sort: (e: CEvent) => clientName(e.clientId), render: (e: CEvent) => clientName(e.clientId) }]),
    { key: 'a', header: 'Authority', render: e => kindAuthority[e.kind] },
    { key: 's', header: portal ? 'Status' : 'Automation', render: e => { const s = eventStatus(e, rules, od); return <Badge>{s}</Badge> } },
  ]
  return (
    <>
      {!portal && <PageHeader title="Compliance Calendar" sub="CT, VAT, audit, licence, UBO and AML deadlines — calculated automatically from each client's profile and the configurable rules">
        <Seg value={view} onChange={setView} options={[{ id: 'month', label: 'Month' }, { id: 'list', label: 'List' }]} />
      </PageHeader>}
      {portal && <div className="row between" style={{ marginBottom: 14 }}><span className="muted">Next 12 months for your companies</span><Seg value={view} onChange={setView} options={[{ id: 'list', label: 'List' }, { id: 'month', label: 'Month' }]} /></div>}
      {!portal && (
        <div className="grid g4" style={{ marginBottom: 18 }}>
          <Kpi label="Overdue" value={events.filter(isOver).length} warn sub="Escalated to management" />
          <Kpi label="Due in 14 days" value={events.filter(e => { const n = daysFromToday(e.due); return n >= 0 && n <= 14 }).length} sub="Assignments in progress" />
          <Kpi label="Auto-assigned" value={events.filter(e => { const n = daysFromToday(e.due); return n >= 0 && n <= rules.autoAssignDays }).length} sub={`${rules.autoAssignDays} days before due date`} />
          <Kpi label="Tracked this year" value={events.length} sub={`${scoped.length} clients monitored`} />
        </div>
      )}
      {view === 'month' ? (
        <div className="grid g-main">
          <Card flush>
            <div className="toolbar"><button className="btn xs" onClick={() => move(-1)}><ChevronLeft size={14} /></button><b style={{ minWidth: 150, textAlign: 'center' }}>{MONTHS_LONG[cursor.m]} {cursor.y}</b><button className="btn xs" onClick={() => move(1)}><ChevronRight size={14} /></button>
              <button className="btn xs" onClick={() => setCursor(start(fy))}>{fy === 2026 ? 'Today' : 'Reset'}</button><div className="grow" />
              <FilterSelect label="All obligations" value={kind} onChange={setKind} options={KINDS} />
            </div>
            <div className="cal">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => <div key={x} className="cal-h">{x}</div>)}
              {cells.map(c => { const ev = byDay[c.s] ?? []; return (
                <div key={c.s} className={`cal-d ${c.out ? 'out' : ''} ${c.s === TODAY ? 'today' : ''} ${c.s === sel ? 'sel' : ''}`} onClick={() => setSel(c.s)}>
                  <span className="n">{c.dt.getDate()}</span>
                  {ev.length > 0 && !c.out && (() => {
                    const g = KINDS.map(k => [k, ev.filter(e => e.kind === k).length] as const).filter(x => x[1] > 0)
                    return <>{g.slice(0, 3).map(([k, n]) => <div key={k} className={`cal-ev ${k}`}>{n} {k === 'ct' ? 'CT' : k === 'vat' ? 'VAT' : k === 'audit' ? 'Audit' : k === 'lic' ? 'Licence' : k === 'ubo' ? 'UBO' : 'AML'}</div>)}{g.length > 3 && <div className="small faint">+{g.length - 3} more</div>}</>
                  })()}
                </div>) })}
            </div>
          </Card>
          <Card title={sel ? fmtDate(sel) : 'Select a day'} sub={`${dayEvents.length} obligations`} flush>
            {dayEvents.length === 0 && <div className="empty">No deadlines on this day.</div>}
            {dayEvents.slice(0, 14).map(e => <div className="list-item" key={e.id} style={{ padding: '11px 18px', cursor: 'pointer' }} onClick={() => setEv(e)}><span className={`cal-ev ${e.kind}`} style={{ margin: 0 }}>{e.kind.toUpperCase()}</span><div className="grow"><div className="t" style={{ fontSize: 13 }}>{portal ? kindLabel(e.kind) : clientName(e.clientId)}</div><div className="s">{kindLabel(e.kind)}</div></div></div>)}
            {dayEvents.length > 14 && <div className="empty small">+{dayEvents.length - 14} more — switch to list view</div>}
          </Card>
        </div>
      ) : (
        <Card flush>
          <DataTable rows={events.filter(e => fy !== 2026 || portal ? true : e.due >= addDays(TODAY, -45))} cols={cols} rowKey={e => e.id} pageSize={14} onRow={setEv} initialSort={{ key: 'due', dir: 'asc' }} searchText={e => `${kindLabel(e.kind)} ${clientName(e.clientId)}`}
            filters={<FilterSelect label="All obligations" value={kind} onChange={setKind} options={KINDS} />} />
        </Card>
      )}
      {!portal && session.role === 'management' && <DeadlineCalculator />}
      {ev && (
        <Modal title={kindLabel(ev.kind)} onClose={() => setEv(null)} footer={<>
          {portal ? <button className="btn primary" onClick={() => { setEv(null); nav('/portal/documents') }}>Upload documents</button> : <>
            <button className="btn" onClick={() => { setEv(null); nav(`/clients/${ev.clientId}`) }}>Open client</button>
            <button className="btn primary" onClick={() => { setEv(null); nav(`/engagements?new=1&client=${ev.clientId}`) }}>Create engagement</button></>}
        </>}>
          <dl className="kv">
            <dt>Company</dt><dd>{clientName(ev.clientId)}</dd><dt>Obligation</dt><dd>{ev.title}</dd><dt>Due date</dt><dd>{fmtDate(ev.due)} · {relDue(ev.due)}</dd>
            <dt>Authority</dt><dd>{ev.authority}</dd>{ev.period && <><dt>Period</dt><dd>{ev.period}</dd></>}
            <dt>Status</dt><dd><Badge>{eventStatus(ev, rules, od)}</Badge></dd>
          </dl>
          <div className="small muted" style={{ marginTop: 12 }}>Assignments are created {rules.autoAssignDays} days before the deadline and reminders go out automatically.</div>
        </Modal>
      )}
    </>
  )
}

function DeadlineCalculator() {
  const rules = useStore(s => s.rules)
  const [kind, setKind] = useState<'ct' | 'vat'>('ct')
  const [date, setDate] = useState('2026-12-31')
  const [freq, setFreq] = useState<'Quarterly' | 'Monthly'>('Quarterly')
  const r = calcDeadline(kind, date, rules, freq)
  return (
    <Card title="Deadline calculator" sub="Uses the current rule set — change rules under Settings when legislation changes" className="mt" action={<Calculator size={18} className="faint" />}>
      <div className="grid g4" style={{ alignItems: 'end' }}>
        <Field label="Obligation"><select className="input" value={kind} onChange={e => setKind(e.target.value as any)}><option value="ct">Corporate Tax return</option><option value="vat">VAT return</option></select></Field>
        <Field label={kind === 'ct' ? 'Financial year end' : 'Tax period end'}><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></Field>
        {kind === 'vat' ? <Field label="Filing frequency"><select className="input" value={freq} onChange={e => setFreq(e.target.value as any)}><option>Quarterly</option><option>Monthly</option></select></Field> : <div />}
        <div><div className="small muted">Filing & payment deadline</div><div style={{ fontSize: 22, fontWeight: 700 }}>{fmtDate(r.due)}</div></div>
      </div>
      <div className="small muted" style={{ marginTop: 10 }}><Zap size={12} style={{ verticalAlign: -2 }} /> {r.note}</div>
    </Card>
  )
}
export const CompliancePage = () => <ComplianceCalendar />
