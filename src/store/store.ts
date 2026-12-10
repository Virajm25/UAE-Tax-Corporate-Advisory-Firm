import { create } from 'zustand'
import { useCallback } from 'react'
import {
  Role, Engagement, EngStatus, Task, Doc, Quotation, Letter, SignatureRec, signatures, Invoice, Automation, Festival, LeaveReq, Audit, Lead,
  engagements, tasks, docs, quotations, letters, invoices, automations, festivals, leaveRequests, auditSeed, leads, notices, Notice, employees, officeOfClient,
} from '../data/seed'
import { Rules, defaultRules } from '../lib/compliance'
import { TODAY, uid } from '../lib/utils'

export interface Session { role: Role; userId: string; name: string; title: string; email: string; groupId?: string }
export const DEMO_USERS: Record<Role, Session & { password: string; label: string; blurb: string }> = {
  management: { role: 'management', userId: 'e1', name: 'Hitesh Bafana', title: 'Managing Partner', email: 'admin@sanghaviandbafan.com', password: '', label: 'Management', blurb: 'Partners & directors' },
  employee: { role: 'employee', userId: 'e4', name: 'Aisha Khan', title: 'Senior Tax Associate', email: 'aisha.khan@sanghaviandbafana.com', password: '', label: 'Employee', blurb: 'Accountants & reviewers' },
  client: { role: 'client', userId: 'c001', name: 'James Reid', title: 'Finance Director · Meridian Group', email: 'james@meridian-demo.ae', password: '', label: 'Client', blurb: 'Client portal access', groupId: 'g01' },
}

export const DEMO_OTP = '123456'
export const roleForEmail = (email: string): Role | null => {
  const e = email.trim().toLowerCase().replace('sanghaviandbafana.com', 'sanghaviandbafan.com') // accept the full spelling of the domain too
  return (Object.keys(DEMO_USERS) as Role[]).find(r => DEMO_USERS[r].email.replace('sanghaviandbafana.com', 'sanghaviandbafan.com') === e) ?? null
}

interface Toast { id: string; text: string }
interface State {
  session: Session | null
  login: (r: Role) => void
  logout: () => void
  signOutOpen: boolean
  askSignOut: (open: boolean) => void

  engagements: Engagement[]; tasks: Task[]; docs: Doc[]; quotations: Quotation[]; letters: Letter[]; invoices: Invoice[]
  automations: Automation[]; festivals: Festival[]; leave: LeaveReq[]; audit: Audit[]; leads: Lead[]; notices: Notice[]
  rules: Rules; toasts: Toast[]
  office: string; fy: number; portalCo: string
  setOffice: (o: string) => void
  setFy: (y: number) => void
  setPortalCo: (c: string) => void
  switchPortal: (r: Role) => void

  toast: (text: string) => void
  log: (action: string, entity: string) => void
  setEngStatus: (id: string, status: EngStatus) => void
  setTaskStatus: (id: string, status: Task['status']) => void
  addTask: (t: Omit<Task, 'id'>) => void
  addEngagement: (e: Omit<Engagement, 'id'>) => void
  setQuoteStatus: (id: string, status: Quotation['status']) => void
  addQuote: (q: Omit<Quotation, 'id'>) => void
  setLetterStatus: (id: string, status: Letter['status']) => void
  addLetter: (l: Omit<Letter, 'id'>) => void
  setLetterSignatures: (id: string, ids: string[]) => void
  signatures: SignatureRec[]
  addSignature: (s: { name: string; title: string; image: string }) => void
  updateSignature: (id: string, s: { name: string; title: string }) => void
  removeSignature: (id: string) => void
  recordPayment: (id: string, amount: number) => void
  addDoc: (d: Omit<Doc, 'id'>) => void
  fulfilRequest: (id: string, fileName: string) => void
  toggleAutomation: (id: string) => void
  toggleFestival: (id: string) => void
  setLeave: (id: string, status: LeaveReq['status']) => void
  setLeadStage: (id: string, stage: Lead['stage']) => void
  addLead: (l: Omit<Lead, 'id'>) => void
  setRules: (r: Partial<Rules>) => void
  resetRules: () => void
  clearNotices: () => void
}

const saved = (() => {
  try {
    const s = JSON.parse(localStorage.getItem('mizan.session') || 'null') as Session | null
    return s && DEMO_USERS[s.role]?.email === s.email ? s : null // drop sessions saved before the rebrand
  } catch { return null }
})()
const SIG_KEY = 'sb.signatures'
const savedSignatures = (): SignatureRec[] => { try { return JSON.parse(localStorage.getItem(SIG_KEY) || '[]') } catch { return [] } }
const persistSignatures = (all: SignatureRec[]) => { try { localStorage.setItem(SIG_KEY, JSON.stringify(all.filter(s => !s.builtin))) } catch { /* storage full — keep in memory */ } }

export const useStore = create<State>((set, get) => ({
  session: saved,
  login: role => {
    const { password, label, blurb, ...s } = DEMO_USERS[role]
    localStorage.setItem('mizan.session', JSON.stringify(s)); set({ session: s })
    get().log('Login (MFA verified)', `${label} portal`)
  },
  logout: () => { localStorage.removeItem('mizan.session'); set({ session: null, signOutOpen: false }) },
  signOutOpen: false,
  askSignOut: open => set({ signOutOpen: open }),
  signatures: [...signatures, ...savedSignatures()],

  engagements: [...engagements], tasks: [...tasks], docs: [...docs], quotations: [...quotations], letters: [...letters], invoices: [...invoices],
  automations: [...automations], festivals: [...festivals], leave: [...leaveRequests], audit: [...auditSeed], leads: [...leads], notices: [...notices],
  rules: defaultRules, toasts: [],
  office: localStorage.getItem('mizan.office') || 'all', fy: +(localStorage.getItem('mizan.fy') || 2026), portalCo: 'all',
  setOffice: o => { localStorage.setItem('mizan.office', o); set({ office: o }); get().toast(o === 'all' ? 'Showing all offices' : `Scoped to ${o}`) },
  setFy: y => { localStorage.setItem('mizan.fy', String(y)); set({ fy: y }); get().toast(`Financial year switched to FY ${y}`) },
  setPortalCo: c => set({ portalCo: c }),
  switchPortal: r => { const { password, label, blurb, ...s } = DEMO_USERS[r]; localStorage.setItem('mizan.session', JSON.stringify(s)); set({ session: s }); get().toast(`Switched to the ${label} portal`) },

  toast: text => { const id = uid('t'); set(s => ({ toasts: [...s.toasts, { id, text }] })); setTimeout(() => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })), 3400) },
  log: (action, entity) => set(s => ({ audit: [{ id: uid('AU'), when: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`, who: s.session?.name ?? 'System', action, entity, ip: '10.20.4.17' }, ...s.audit] })),

  setEngStatus: (id, status) => { set(s => ({ engagements: s.engagements.map(e => e.id === id ? { ...e, status, progress: status === 'Completed' ? 100 : e.progress } : e) })); get().log('Changed engagement status', `${id} → ${status}`); get().toast(`Engagement ${id} moved to “${status}”`) },
  setTaskStatus: (id, status) => { set(s => ({ tasks: s.tasks.map(t => t.id === id ? { ...t, status } : t) })); get().log('Updated task', `${id} → ${status}`); if (status === 'Submitted') get().toast('Submitted for review — reviewer notified by email') },
  addTask: t => { set(s => ({ tasks: [{ ...t, id: uid('T') }, ...s.tasks] })); get().toast('Task created and assignee notified') },
  addEngagement: e => { const id = `ENG-2026-${String(get().engagements.length + 1).padStart(4, '0')}`; set(s => ({ engagements: [{ ...e, id }, ...s.engagements] })); get().log('Created engagement', id); get().toast(`Engagement ${id} created and allocated`) },
  setQuoteStatus: (id, status) => { set(s => ({ quotations: s.quotations.map(q => q.id === id ? { ...q, status } : q) })); get().log(`Quotation ${status.toLowerCase()}`, id); get().toast(`Quotation ${id}: ${status}`) },
  addQuote: q => { const id = `QT-2026-${String(143 + get().quotations.length - 8).padStart(4, '0')}`; set(s => ({ quotations: [{ ...q, id }, ...s.quotations] })); get().log('Created quotation', id); get().toast(`Quotation ${id} generated`) },
  setLetterStatus: (id, status) => { set(s => ({ letters: s.letters.map(l => l.id === id ? { ...l, status, signedAt: status === 'Signed' ? TODAY : l.signedAt } : l) })); get().log(`Engagement letter ${status.toLowerCase()}`, id); get().toast(status === 'Signed' ? 'Signed electronically — audit trail recorded' : `Letter ${id}: ${status}`) },
  setLetterSignatures: (id, ids) => { set(s => ({ letters: s.letters.map(l => l.id === id ? { ...l, signatureIds: ids } : l) })); get().log('Updated firm signatures on letter', id); get().toast(ids.length ? `${ids.length} signature${ids.length > 1 ? 's' : ''} attached to ${id}` : `Signatures removed from ${id}`) },
  addSignature: ({ name, title, image }) => {
    const rec: SignatureRec = { id: uid('sg'), name, title, image, createdAt: TODAY, createdBy: get().session?.userId ?? 'e1' }
    const all = [...get().signatures, rec]; set({ signatures: all }); persistSignatures(all)
    get().log('Created signature', name); get().toast(`Signature for ${name} saved`)
  },
  updateSignature: (id, v) => { const all = get().signatures.map(s => s.id === id ? { ...s, ...v } : s); set({ signatures: all }); persistSignatures(all); get().toast('Signature details updated') },
  removeSignature: id => {
    const sig = get().signatures.find(s => s.id === id); const all = get().signatures.filter(s => s.id !== id)
    set(s => ({ signatures: all, letters: s.letters.map(l => l.signatureIds?.includes(id) ? { ...l, signatureIds: l.signatureIds.filter(x => x !== id) } : l) })); persistSignatures(all)
    get().log('Deleted signature', sig?.name ?? id); get().toast('Signature deleted')
  },
  addLetter: l => { const id = `EL-2026-${String(67 + get().letters.length - 6).padStart(3, '0')}`; set(s => ({ letters: [{ ...l, id }, ...s.letters] })); get().log('Prepared engagement letter', id); get().toast('Engagement letter prepared from client data') },
  recordPayment: (id, amount) => { set(s => ({ invoices: s.invoices.map(i => i.id === id ? { ...i, paid: Math.min(i.amount, i.paid + amount) } : i) })); get().log('Recorded payment', `${id} · AED ${amount.toLocaleString()}`); get().toast('Payment recorded and receipt issued') },
  addDoc: dd => { set(s => ({ docs: [{ ...dd, id: uid('D') }, ...s.docs] })); get().log('Uploaded document', dd.name); get().toast(`“${dd.name}” uploaded — OCR queued`) },
  fulfilRequest: (id, fileName) => { set(s => ({ docs: s.docs.map(x => x.id === id ? { ...x, requested: false, name: fileName, uploadedBy: s.session?.name ?? 'Client portal', uploadedAt: TODAY, sizeKb: 640, category: 'Client upload' } : x) })); get().log('Uploaded requested document', fileName); get().toast('Document received — team notified') },
  toggleAutomation: id => set(s => ({ automations: s.automations.map(a => a.id === id ? { ...a, active: !a.active } : a) })),
  toggleFestival: id => set(s => ({ festivals: s.festivals.map(f => f.id === id ? { ...f, active: !f.active } : f) })),
  setLeave: (id, status) => { set(s => ({ leave: s.leave.map(l => l.id === id ? { ...l, status } : l) })); get().log(`Leave ${status.toLowerCase()}`, id); get().toast(`Leave request ${status.toLowerCase()}`) },
  setLeadStage: (id, stage) => { set(s => ({ leads: s.leads.map(l => l.id === id ? { ...l, stage } : l) })); get().toast(`Lead moved to ${stage}`) },
  addLead: l => { set(s => ({ leads: [{ ...l, id: uid('L') }, ...s.leads] })); get().toast('Lead added to pipeline') },
  setRules: r => { set(s => ({ rules: { ...s.rules, ...r } })); get().log('Changed deadline rule', Object.keys(r).join(', ')) },
  resetRules: () => { set({ rules: defaultRules }); get().toast('Regulatory rules reset to UAE defaults') },
  clearNotices: () => set({ notices: [] }),
}))

/** Returns a predicate: is this client inside the office currently selected in the top bar? */
export function useScope() {
  const office = useStore(s => s.office)
  return useCallback((clientId: string) => office === 'all' || officeOfClient(clientId) === office, [office])
}
export const userEmployee = (id?: string) => employees.find(e => e.id === id)
