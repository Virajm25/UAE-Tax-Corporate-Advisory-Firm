import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Avatar, Badge, Callout, Card, DataTable, Field, Kpi, Modal, PageHeader, Person, Progress, Tabs } from '../../components/ui'
import { useStore } from '../../store/store'
import { employees, docStatus, empName, Employee } from '../../data/seed'
import { TODAY, addDays, fmtDate, daysFromToday } from '../../lib/utils'

const ATT: Record<string, [string, string]> = { P: ['Present', 'green'], W: ['Remote', 'blue'], L: ['Leave', 'amber'], A: ['Absent', 'red'] }
const DAYS = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed']

export function HRPage() {
  const session = useStore(s => s.session)!
  const leave = useStore(s => s.leave)
  const setLeave = useStore(s => s.setLeave)
  const toast = useStore(s => s.toast)
  const isMgmt = session.role === 'management'
  const [tab, setTab] = useState(isMgmt ? 'dir' : 'leave')
  const [sp] = useSearchParams()
  const [req, setReq] = useState(sp.get('new') === '1')
  const [emp, setEmp] = useState<Employee | null>(null)
  const [f, setF] = useState({ type: 'Annual leave', from: addDays(TODAY, 14), to: addDays(TODAY, 18) })
  const me = employees.find(e => e.id === session.userId)!
  const myLeave = leave.filter(l => isMgmt || l.empId === session.userId)
  const expiring = employees.flatMap(e => [['Passport', e.passportExp], ['Residence visa', e.visaExp], ['Emirates ID', e.eidExp]].map(([k, v]) => ({ e, k, v }))).filter(x => docStatus(x.v) !== 'Valid')
  return (
    <>
      <PageHeader title={isMgmt ? 'HR Management' : 'Leave & Attendance'} sub={isMgmt ? 'Employee records, visa & Emirates ID expiry, leave and attendance' : 'Your leave balance, requests and attendance'}>
        <button className="btn primary sm" onClick={() => setReq(true)}><Plus size={14} /> Request leave</button>
      </PageHeader>
      {isMgmt && <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => setTab('dir')} label="Headcount" value={employees.length} sub="Across 5 departments" />
        <Kpi onClick={() => setTab('att')} label="Present today" value={employees.filter(e => e.attendance[6] !== 'L' && e.attendance[6] !== 'A').length} sub={`${employees.filter(e => e.attendance[6] === 'W').length} working remotely`} />
        <Kpi onClick={() => setTab('leave')} label="Leave requests" value={leave.filter(l => l.status === 'Pending').length} sub="Awaiting approval" />
        <Kpi onClick={() => setTab('docs')} label="Document alerts" value={expiring.length} sub="Visa / EID / passport" warn={expiring.length > 0} />
      </div>}
      {!isMgmt && <div className="grid g3" style={{ marginBottom: 18 }}><Kpi onClick={() => setReq(true)} label="Leave balance" value={`${me.leaveBalance} days`} /><Kpi onClick={() => setTab('leave')} label="Taken this year" value={`${me.leaveTaken} days`} /><Kpi onClick={() => setTab('att')} label="Attendance (7 days)" value={`${me.attendance.filter(a => a === 'P' || a === 'W').length}/7`} /></div>}
      <Tabs value={tab} onChange={setTab} tabs={[...(isMgmt ? [{ id: 'dir', label: 'Directory' }, { id: 'docs', label: 'Visa & ID expiry', count: expiring.length }] : []), { id: 'leave', label: 'Leave', count: myLeave.length }, { id: 'att', label: 'Attendance' }]} />
      {tab === 'dir' && <Card flush><DataTable rows={employees} rowKey={e => e.id} onRow={setEmp} searchText={e => `${e.name} ${e.title}`} cols={[
        { key: 'n', header: 'Employee', sort: e => e.name, render: e => <Person name={e.name} sub={e.title} /> },
        { key: 'd', header: 'Department', render: e => e.dept },
        { key: 'e', header: 'Contact', render: e => <div>{e.email}<div className="cell-sub">{e.phone}</div></div> },
        { key: 'j', header: 'Joined', render: e => fmtDate(e.joined) },
        { key: 'l', header: 'Leave balance', render: e => `${e.leaveBalance} days` },
        { key: 'p', header: 'Productivity', width: 130, render: e => <div><Progress value={e.productivity} tone="gold" /><div className="cell-sub">{e.productivity}%</div></div> },
      ]} /></Card>}
      {tab === 'docs' && <Card flush><DataTable rows={employees} rowKey={e => e.id} onRow={setEmp} cols={[
        { key: 'n', header: 'Employee', render: e => <Person name={e.name} sub={e.title} /> },
        ...([['Passport', 'passportExp'], ['Residence visa', 'visaExp'], ['Emirates ID', 'eidExp']] as [string, keyof Employee][]).map(([h, k]) => ({ key: k, header: h, sort: (e: Employee) => e[k] as string, render: (e: Employee) => <div>{fmtDate(e[k] as string)}<div><Badge>{docStatus(e[k] as string)}</Badge></div></div> })),
      ]} /></Card>}
      {tab === 'leave' && <Card flush>{myLeave.map(l => (
        <div className="list-item" key={l.id} style={{ cursor: 'pointer' }} onClick={() => setEmp(employees.find(x => x.id === l.empId)!)}><Person name={empName(l.empId)} sub={`${l.type} · ${fmtDate(l.from)} → ${fmtDate(l.to)} (${l.days} days)`} /><div className="grow" /><Badge>{l.status}</Badge>
          {isMgmt && l.status === 'Pending' && <><button className="btn xs danger" onClick={e => { e.stopPropagation(); setLeave(l.id, 'Rejected') }}>Reject</button><button className="btn xs primary" onClick={e => { e.stopPropagation(); setLeave(l.id, 'Approved') }}>Approve</button></>}</div>))}
        {myLeave.length === 0 && <div className="empty">No leave requests yet.</div>}</Card>}
      {tab === 'att' && <Card title="Attendance — last 7 days" flush><table className="t"><thead><tr><th>Employee</th>{DAYS.map(x => <th key={x}>{x}</th>)}</tr></thead><tbody>
        {(isMgmt ? employees : [me]).map(e => <tr key={e.id}><td><Person name={e.name} /></td>{e.attendance.map((a, i) => <td key={i}><Badge tone={ATT[a][1] as any} dot={false}>{ATT[a][0]}</Badge></td>)}</tr>)}</tbody></table></Card>}
      {emp && (
        <Modal title={emp.name} onClose={() => setEmp(null)} footer={<button className="btn primary" onClick={() => setEmp(null)}>Close</button>}>
          <div className="row" style={{ marginBottom: 14 }}><Avatar name={emp.name} size="lg" /><div><div className="bold" style={{ fontSize: 16 }}>{emp.name}</div><div className="muted">{emp.title} · {emp.dept}</div></div></div>
          <dl className="kv"><dt>Email</dt><dd>{emp.email}</dd><dt>Phone</dt><dd>{emp.phone}</dd><dt>Joined</dt><dd>{fmtDate(emp.joined)}</dd><dt>Passport</dt><dd>{fmtDate(emp.passportExp)} <Badge>{docStatus(emp.passportExp)}</Badge></dd><dt>Residence visa</dt><dd>{fmtDate(emp.visaExp)} <Badge>{docStatus(emp.visaExp)}</Badge></dd><dt>Emirates ID</dt><dd>{fmtDate(emp.eidExp)} <Badge>{docStatus(emp.eidExp)}</Badge></dd><dt>Leave balance</dt><dd>{emp.leaveBalance} days ({emp.leaveTaken} taken)</dd><dt>Productivity</dt><dd>{emp.productivity}%</dd></dl>
        </Modal>
      )}
      {req && <Modal title="Request leave" onClose={() => setReq(false)} footer={<><button className="btn" onClick={() => setReq(false)}>Cancel</button><button className="btn primary" onClick={() => { setReq(false); toast('Leave request submitted to your manager') }}>Submit request</button></>}>
        <div className="form-grid"><Field label="Type"><select className="input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{['Annual leave', 'Sick leave', 'Compassionate', 'Unpaid'].map(t => <option key={t}>{t}</option>)}</select></Field><div /><Field label="From"><input type="date" className="input" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} /></Field><Field label="To"><input type="date" className="input" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} /></Field></div></Modal>}
    </>
  )
}
