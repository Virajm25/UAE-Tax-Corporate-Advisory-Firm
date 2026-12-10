import { TODAY, addDays, daysFromToday, endOfMonth } from '../lib/utils'
import { ANKIT_SVG, HITESH_SVG, svgToDataUrl } from './signatureArt'

/* ---------------------------------------------------------------- types */
export type Role = 'management' | 'employee' | 'client'

export interface Employee {
  id: string; name: string; title: string; dept: string; role: 'management' | 'employee'
  email: string; phone: string; joined: string; birthday: string
  passportExp: string; visaExp: string; eidExp: string
  leaveBalance: number; leaveTaken: number; capacity: number; productivity: number
  attendance: ('P' | 'L' | 'W' | 'A')[]
}
export interface Person { name: string; role: string; nationality: string; share: number; passportNo: string; passportExp: string; eidExp: string; ubo: boolean }
export interface Contact { id: string; clientId: string; name: string; position: string; email: string; phone: string; whatsapp: boolean; birthday: string; primary: boolean }
export interface Client {
  id: string; name: string; groupId: string; entity: string; emirate: string; industry: string
  trn: string; ctTrn: string; licenceNo: string; licenceExp: string; fyEndMonth: number; vatFreq: 'Monthly' | 'Quarterly'; vatStagger: 1 | 2 | 3
  status: 'Active' | 'Onboarding' | 'Dormant'; risk: 'Low' | 'Medium' | 'High'
  managerId: string; partnerId: string; fee: number; since: string; services: string[]
  email: string; phone: string; people: Person[]
  // optional onboarding details captured by the Add client form
  tradeName?: string; address?: string; incorporated?: string; website?: string; source?: string; notes?: string; vatRegistered?: boolean; ctRegistered?: boolean; licenceAuthority?: string; activity?: string
}
export interface Group { id: string; name: string }
export type EngStatus = 'Not Started' | 'In Progress' | 'Waiting for Client' | 'In Review' | 'Completed'
export interface Engagement {
  id: string; title: string; type: string; clientId: string; assigneeId: string; reviewerId: string; partnerId: string
  due: string; status: EngStatus; priority: 'High' | 'Medium' | 'Low'; progress: number; fee: number; docsPending: number; auto: boolean
}
export interface Task { id: string; engId: string; title: string; assigneeId: string; due: string; status: 'To Do' | 'In Progress' | 'Submitted' | 'Done'; priority: 'High' | 'Medium' | 'Low' }
export interface Doc {
  id: string; clientId: string; name: string; category: string; owner?: string; expiry?: string
  uploadedBy: string; uploadedAt: string; sizeKb: number; requested?: boolean; ocr?: boolean; confidential?: boolean
}
export interface QuoteLine { name: string; fee: number; qty?: number; rate?: number; unit?: string }
export interface Quotation { id: string; party: string; clientId?: string; title: string; lines: QuoteLine[]; status: 'Draft' | 'Pending Approval' | 'Approved' | 'Sent' | 'Accepted' | 'Rejected'; createdBy: string; createdAt: string; validUntil: string
  contactName?: string; contactEmail?: string; contactPhone?: string; ref?: string; category?: string; period?: string; paymentTerms?: string; billing?: string; discount?: number; vat?: boolean; scope?: string; notes?: string; approverId?: string; signatureId?: string; currency?: string
}
export interface Letter { id: string; clientId: string; title: string; template: string; status: 'Draft' | 'Pending Partner Approval' | 'Sent for Signature' | 'Signed'; date: string; signedAt?: string; signatory: string
  signatoryTitle?: string; fee?: number; scope?: string[]; periodFrom?: string; periodTo?: string; billing?: string; notes?: string; signatureIds?: string[]
}
export interface SignatureRec { id: string; name: string; title: string; image: string; createdAt: string; createdBy: string; builtin?: boolean }
export interface Invoice { id: string; clientId: string; desc: string; issued: string; due: string; amount: number; paid: number; einvoice: 'Submitted' | 'Pending' | 'Rejected' }
export interface Kyc { clientId: string; score: number; rating: 'Low' | 'Medium' | 'High'; pep: boolean; sanctions: string; uboVerified: boolean; lastReview: string; nextReview: string; docsComplete: boolean; cdd: 'Standard' | 'Enhanced' | 'Simplified' }
export interface Credential { id: string; clientId: string; portal: string; username: string; secret: string; updated: string; access: string[]; mfaOwner: string }
export interface Lead { id: string; name: string; contact: string; source: string; stage: 'New' | 'Contacted' | 'Proposal' | 'Negotiation' | 'Won'; value: number; ownerId: string; service: string; next: string }
export interface Automation { id: string; name: string; trigger: string; audience: string; channel: 'Email' | 'WhatsApp' | 'Email + WhatsApp'; active: boolean; sent: number; category: 'Documents' | 'Deadlines' | 'Escalation' | 'Completion' | 'Greetings' }
export interface Outbox { id: string; when: string; to: string; subject: string; channel: string; status: 'Delivered' | 'Opened' | 'Queued' | 'Failed'; ruleId: string }
export interface Festival { id: string; name: string; date: string; audience: string; active: boolean }
export interface Audit { id: string; when: string; who: string; action: string; entity: string; ip: string }
export interface LeaveReq { id: string; empId: string; type: string; from: string; to: string; days: number; status: 'Pending' | 'Approved' | 'Rejected' }
export interface Notice { id: string; text: string; time: string; tone: 'red' | 'amber' | 'blue' | 'green'; link?: string }

/* ---------------------------------------------------------------- rng */
function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const R = mulberry(20261209)
function pick<T>(a: T[]): T { return a[Math.floor(R() * a.length)] }
const int = (a: number, b: number) => Math.floor(R() * (b - a + 1)) + a
const chance = (p: number) => R() < p
const wpick = <T,>(items: [T, number][]): T => { let r = R() * items.reduce((s, i) => s + i[1], 0); for (const [v, w] of items) { if ((r -= w) <= 0) return v } return items[0][0] }
const pad = (n: number, l = 4) => String(n).padStart(l, '0')
const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join('')

/* ---------------------------------------------------------------- employees */
const mkAtt = (): Employee['attendance'] => Array.from({ length: 7 }, () => wpick<'P' | 'L' | 'W' | 'A'>([['P', 70], ['W', 18], ['L', 8], ['A', 4]]))
const emp = (id: string, name: string, title: string, dept: string, role: 'management' | 'employee', cap: number, prod: number, birthday: string): Employee => ({
  id, name, title, dept, role, email: name.toLowerCase().replace(/[^a-z ]/g, '').replace(/ al /g, ' ').split(' ').join('.') + '@sanghaviandbafana.com',
  phone: '+971 5' + int(0, 9) + ' ' + digits(3) + ' ' + digits(4), joined: `20${int(16, 25)}-${pad(int(1, 12), 2)}-${pad(int(1, 27), 2)}`, birthday,
  passportExp: addDays(TODAY, int(120, 1900)), visaExp: addDays(TODAY, int(-4, 700)), eidExp: addDays(TODAY, int(20, 900)),
  leaveBalance: int(6, 24), leaveTaken: int(0, 12), capacity: cap, productivity: prod, attendance: mkAtt(),
})
export const employees: Employee[] = [
  emp('e1', 'Hitesh Bafana', 'Managing Partner', 'Leadership', 'management', 36, 92, '1978-12-14'),
  emp('e2', 'Ankit Sanghavi', 'Partner — Tax & Advisory', 'Leadership', 'management', 36, 90, '1982-03-22'),
  emp('e3', 'Omar Haddad', 'Audit Manager', 'Audit & Assurance', 'employee', 40, 88, '1985-12-18'),
  emp('e4', 'Aisha Khan', 'Senior Tax Associate', 'Tax & VAT', 'employee', 42, 94, '1990-07-09'),
  emp('e5', 'Zayd Malik', 'Corporate Tax Associate', 'Tax & VAT', 'employee', 40, 81, '1993-12-12'),
  emp('e6', 'Leila Hassan', 'Audit Senior', 'Audit & Assurance', 'employee', 44, 86, '1991-01-30'),
  emp('e7', 'Sami Nasser', 'VAT Specialist', 'Tax & VAT', 'employee', 40, 90, '1989-09-05'),
  emp('e8', 'Priya Nair', 'Senior Accountant', 'Accounting', 'employee', 40, 91, '1992-11-27'),
  emp('e9', 'Karthik Menon', 'Compliance Associate', 'Corporate Services', 'employee', 40, 84, '1995-05-16'),
  emp('e10', 'Hana Yusuf', 'HR & Admin Executive', 'Operations', 'employee', 40, 89, '1994-12-11'),
]
export const staffIds = ['e3', 'e4', 'e5', 'e6', 'e7', 'e8', 'e9']
export const empName = (id: string) => employees.find(e => e.id === id)?.name ?? '—'

/* ---------------------------------------------------------------- clients */
const prefixes = ['Meridian', 'Crescent', 'Northstar', 'Atlas', 'Falcon', 'Oasis', 'Zenith', 'Pearl', 'Horizon', 'Al Noor', 'Sahara', 'Palm Crown', 'Skyline', 'Marina', 'Azure', 'Silk Road', 'Phoenix', 'Amber', 'Cedar', 'Lotus', 'Gulf Star', 'Emerald', 'Desert Rose', 'Summit']
const suffixes = ['Industrial Holdings', 'Retail Group', 'Technology', 'Property Partners', 'Trading LLC', 'Logistics', 'Consulting FZE', 'Hospitality', 'Foods', 'Capital', 'Medical Centre', 'Engineering', 'Real Estate', 'Marine Services', 'Digital Solutions', 'Contracting', 'Energy', 'Ventures', 'Education', 'Auto Group']
const featured: Record<string, string> = { Meridian: 'Industrial Holdings', Crescent: 'Retail Group', Northstar: 'Technology', Atlas: 'Property Partners' }
const entities = [['Mainland LLC', 'Dubai'], ['Mainland LLC', 'Abu Dhabi'], ['Mainland LLC', 'Sharjah'], ['Free Zone – DMCC', 'Dubai'], ['Free Zone – JAFZA', 'Dubai'], ['Free Zone – DIFC', 'Dubai'], ['Free Zone – ADGM', 'Abu Dhabi'], ['Free Zone – IFZA', 'Dubai'], ['Free Zone – RAKEZ', 'Ras Al Khaimah'], ['Branch of Foreign Co.', 'Dubai']]
const industries = ['Trading', 'Technology', 'Real Estate', 'Hospitality', 'Healthcare', 'Logistics', 'Construction', 'Financial Services', 'Retail', 'Manufacturing', 'Education', 'Professional Services']
const firstNames: [string, string][] = [['Mohammed', 'Emirati'], ['Khalid', 'Emirati'], ['Saeed', 'Emirati'], ['Mariam', 'Emirati'], ['Rahul', 'Indian'], ['Anjali', 'Indian'], ['Vikram', 'Indian'], ['Sunil', 'Indian'], ['James', 'British'], ['Emily', 'British'], ['Daniel', 'British'], ['Ahmed', 'Egyptian'], ['Nour', 'Egyptian'], ['Omar', 'Jordanian'], ['Layla', 'Lebanese'], ['Tariq', 'Pakistani'], ['Imran', 'Pakistani'], ['Elena', 'Russian'], ['Marco', 'Italian'], ['Chen', 'Chinese'], ['Fatima', 'Emirati'], ['Hassan', 'Jordanian']]
const lastNames = ['Al Falasi', 'Al Nuaimi', 'Sharma', 'Mehta', 'Khan', 'Hassan', 'Reid', 'Thompson', 'Fernandes', 'Petrov', 'Rossi', 'Wang', 'Siddiqui', 'Nair', 'Al Ketbi', 'Haddad', 'Iyer', 'Qureshi']
const allServices = ['VAT Compliance', 'Corporate Tax', 'Statutory Audit', 'Bookkeeping', 'Licence Renewal', 'UBO & Corporate Secretarial', 'AML / KYC Support', 'Payroll & WPS', 'Tax Advisory']

export const groups: Group[] = prefixes.map((p, i) => ({ id: 'g' + pad(i + 1, 2), name: p + ' Group' }))
export const clients: Client[] = []
export const contacts: Contact[] = []

let cn = 0
for (const [gi, p] of prefixes.entries()) {
  const pool = suffixes.filter(s => s !== featured[p])
  const picked: string[] = featured[p] ? [featured[p]] : []
  while (picked.length < (gi < 4 ? 5 : 4)) { const s = pick(pool); if (!picked.includes(s)) picked.push(s) }
  for (const sfx of picked) {
    cn++
    const [entity, emirate] = pick(entities)
    const name = `${p} ${sfx}`
    const slug = name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14)
    const status: Client['status'] = wpick([['Active', 90], ['Onboarding', 6], ['Dormant', 4]])
    const people: Person[] = Array.from({ length: int(2, 4) }, (_, i) => {
      const [fn, nat] = pick(firstNames)
      const share = i === 0 ? int(40, 70) : int(10, 30)
      return { name: `${fn} ${pick(lastNames)}`, role: i === 0 ? 'Director & Shareholder' : pick(['Director', 'Shareholder', 'Director & Shareholder']), nationality: nat, share, passportNo: pick(['A', 'P', 'N', 'K']) + digits(7), passportExp: addDays(TODAY, int(-20, 1800)), eidExp: addDays(TODAY, int(-10, 900)), ubo: share >= 25 }
    })
    const c: Client = {
      id: 'c' + pad(cn, 3), name, groupId: groups[gi].id, entity, emirate, industry: pick(industries),
      trn: '1002' + digits(11), ctTrn: '1003' + digits(11), licenceNo: pick(['CN-', 'DMCC-', 'JAFZA-', 'FZ-']) + digits(7),
      licenceExp: addDays(TODAY, int(-6, 340)), fyEndMonth: wpick([[12, 70], [3, 14], [6, 16]]),
      vatFreq: wpick<'Monthly' | 'Quarterly'>([['Quarterly', 85], ['Monthly', 15]]), vatStagger: pick([1, 2, 3]) as 1 | 2 | 3,
      status, risk: wpick<Client['risk']>([['Low', 58], ['Medium', 32], ['High', 10]]),
      managerId: pick(staffIds), partnerId: pick(['e1', 'e2']), fee: int(18, 140) * 1000, since: `20${int(18, 26)}-${pad(int(1, 12), 2)}-${pad(int(1, 27), 2)}`,
      services: [...allServices].sort(() => R() - 0.5).slice(0, int(2, 5)),
      email: `finance@${slug}.ae`, phone: '+971 4 ' + digits(3) + ' ' + digits(4), people,
    }
    if (!c.services.includes('VAT Compliance')) c.services.unshift('VAT Compliance')
    if (!c.services.includes('Corporate Tax')) c.services.push('Corporate Tax')
    clients.push(c)
    const nContacts = int(1, 2)
    for (let k = 0; k < nContacts; k++) {
      const [fn] = pick(firstNames); const ln = pick(lastNames)
      contacts.push({ id: `ct${contacts.length + 1}`, clientId: c.id, name: `${fn} ${ln}`, position: k === 0 ? pick(['Finance Director', 'CFO', 'Finance Manager', 'Managing Director']) : pick(['Accountant', 'Admin Manager', 'Compliance Officer']), email: `${fn.toLowerCase()}.${ln.toLowerCase().replace(/ /g, '')}@${slug}.ae`, phone: '+971 5' + int(0, 9) + ' ' + digits(3) + ' ' + digits(4), whatsapp: chance(0.75), birthday: `19${int(70, 95)}-${pad(int(1, 12), 2)}-${pad(int(1, 28), 2)}`, primary: k === 0 })
    }
  }
}
for (const id of ['c001', 'c006', 'c011', 'c016']) { const c = clients.find(x => x.id === id)!; c.emirate = 'Dubai'; c.entity = 'Mainland LLC' }
// tune featured demo contacts so greetings & portal have something sensible
contacts.find(c => c.clientId === 'c001')!.birthday = '1984-12-12'
export const OFFICES = ['Dubai HQ', 'Abu Dhabi', 'Northern Emirates'] as const
export const officeOf = (c: { emirate: string }) => (c.emirate === 'Dubai' ? 'Dubai HQ' : c.emirate === 'Abu Dhabi' ? 'Abu Dhabi' : 'Northern Emirates')
export const officeOfClient = (id: string) => { const c = clients.find(x => x.id === id); return c ? officeOf(c) : 'Dubai HQ' }
export const clientName = (id: string) => clients.find(c => c.id === id)?.name ?? '—'
export const groupName = (id: string) => groups.find(g => g.id === id)?.name ?? '—'

/* ---------------------------------------------------------------- engagements & tasks */
const engTypes: { type: string; label: string; fee: [number, number]; checklist: string[] }[] = [
  { type: 'VAT Return', label: 'VAT Return', fee: [2, 6], checklist: ['Collect sales & purchase ledgers', 'Reconcile input / output VAT', 'Prepare VAT 201 return', 'Reviewer sign-off', 'File on EmaraTax & confirm payment'] },
  { type: 'Corporate Tax', label: 'Corporate Tax Return', fee: [6, 18], checklist: ['Obtain trial balance & adjustments', 'Compute taxable income', 'Free zone / QFZP assessment', 'Partner review', 'Submit CT return'] },
  { type: 'Audit', label: 'Annual Audit', fee: [15, 55], checklist: ['Planning & risk assessment', 'Fieldwork & testing', 'Draft financial statements', 'Quality review', 'Issue audit report'] },
  { type: 'Licence Renewal', label: 'Licence Renewal', fee: [3, 9], checklist: ['Verify licence & lease', 'Collect updated MOA / EID copies', 'Submit renewal application', 'Collect renewed licence'] },
  { type: 'Bookkeeping', label: 'Monthly Bookkeeping', fee: [3, 10], checklist: ['Bank reconciliation', 'Post invoices & expenses', 'Prepare management accounts'] },
  { type: 'UBO Filing', label: 'UBO Register Update', fee: [1, 3], checklist: ['Confirm ownership structure', 'Update UBO register', 'Partner sign-off'] },
  { type: 'AML Review', label: 'AML / KYC Review', fee: [2, 6], checklist: ['Refresh identification documents', 'Screen directors & UBOs', 'Update risk assessment', 'MLRO approval'] },
]
export const engagements: Engagement[] = []
export const tasks: Task[] = []

function addEng(clientId: string, et: typeof engTypes[number], dueOffset: number, over: Partial<Engagement> = {}) {
  const c = clients.find(x => x.id === clientId)!
  const n = engagements.length + 1
  let status: EngStatus
  if (dueOffset < 0) status = chance(0.3) ? pick<EngStatus>(['In Progress', 'Waiting for Client', 'In Review']) : 'Completed'
  else status = wpick<EngStatus>([['Not Started', 25], ['In Progress', 34], ['Waiting for Client', 20], ['In Review', 14]])
  const e: Engagement = {
    id: `ENG-2026-${pad(n)}`, title: `${et.label} — ${c.name}`, type: et.type, clientId, assigneeId: pick(staffIds.filter(i => i !== 'e3')), reviewerId: pick(['e3', 'e2']), partnerId: c.partnerId,
    due: addDays(TODAY, dueOffset), status, priority: dueOffset < 7 ? 'High' : dueOffset < 25 ? wpick<'High' | 'Medium'>([['High', 30], ['Medium', 70]]) : pick(['Medium', 'Low']),
    progress: status === 'Completed' ? 100 : status === 'Not Started' ? 0 : status === 'In Review' ? int(80, 95) : int(15, 75),
    fee: int(et.fee[0], et.fee[1]) * 1000, docsPending: status === 'Waiting for Client' ? int(1, 5) : 0, auto: chance(0.6), ...over,
  }
  engagements.push(e)
  const open = e.status !== 'Completed'
  et.checklist.forEach((t, i) => {
    const doneUpTo = Math.round((e.progress / 100) * et.checklist.length)
    const st: Task['status'] = !open || i < doneUpTo - 1 ? 'Done' : i === doneUpTo - 1 && e.status === 'In Review' ? 'Submitted' : i === Math.max(0, doneUpTo - 1) || i === doneUpTo ? 'In Progress' : 'To Do'
    tasks.push({ id: `T-${pad(tasks.length + 1, 5)}`, engId: e.id, title: t, assigneeId: i === et.checklist.length - 2 && et.checklist.length > 3 ? e.reviewerId : e.assigneeId, due: addDays(e.due, -(et.checklist.length - 1 - i) * 3), status: st, priority: e.priority })
  })
  return e
}
// featured engagements – mirror the design reference
const featuredSpec: [string, string, number, Partial<Engagement>][] = [
  ['c001', 'VAT Return', 6, { assigneeId: 'e4', status: 'In Progress', progress: 55, priority: 'High' }],
  ['c006', 'Corporate Tax', -3, { assigneeId: 'e5', status: 'In Progress', progress: 70, priority: 'High' }],
  ['c011', 'Audit', 12, { assigneeId: 'e6', status: 'Waiting for Client', docsPending: 3, progress: 35, priority: 'Medium' }],
  ['c016', 'Corporate Tax', 9, { assigneeId: 'e7', status: 'In Review', progress: 92, priority: 'Medium', reviewerId: 'e2' }],
]
for (const [cid, type, off, over] of featuredSpec) addEng(cid, engTypes.find(t => t.type === type)!, off, over)
// demo client-portal login (Meridian Group) should have documents to upload
addEng('c002', engTypes[4], 8, { assigneeId: 'e8', status: 'Waiting for Client', docsPending: 3, progress: 30, priority: 'Medium' })
addEng('c001', engTypes[1], 40, { assigneeId: 'e5', status: 'In Progress', progress: 40 })
for (const c of clients) {
  if (c.status === 'Dormant') continue
  addEng(c.id, engTypes[0], int(-30, 75))
  if (chance(0.5)) addEng(c.id, engTypes[1], int(-20, 120))
  if (chance(0.15)) addEng(c.id, engTypes[2], int(5, 150))
  if (chance(0.2)) addEng(c.id, engTypes[3], int(-10, 90))
  if (chance(0.15)) addEng(c.id, engTypes[4], int(-3, 28))
  if (chance(0.1)) addEng(c.id, engTypes[5], int(10, 160))
  if (chance(0.1)) addEng(c.id, engTypes[6], int(-5, 100))
}
// make sure the workload table shows a believable "due today" spread
let tdy = 0
for (const t of tasks) { if (t.status !== 'Done' && tdy < 24 && chance(0.04)) { t.due = TODAY; tdy++ } }

/* ---------------------------------------------------------------- documents */
export const docs: Doc[] = []
const uploaders = ['Client portal', 'Aisha Khan', 'Karthik Menon', 'Priya Nair', 'Sami Nasser']
const addDoc = (c: Client, name: string, category: string, expiry?: string, owner?: string, extra: Partial<Doc> = {}) => {
  docs.push({ id: 'D' + pad(docs.length + 1, 5), clientId: c.id, name, category, expiry, owner, uploadedBy: pick(uploaders), uploadedAt: addDays(TODAY, -int(5, 500)), sizeKb: int(120, 5200), ocr: chance(0.8), confidential: category === 'Passport' || category === 'Emirates ID', ...extra })
}
for (const c of clients) {
  addDoc(c, 'Trade Licence', 'Trade Licence', c.licenceExp)
  addDoc(c, 'Memorandum of Association', 'MOA')
  if (chance(0.7)) addDoc(c, 'Articles of Association', 'AOA')
  addDoc(c, 'Corporate Tax Registration Certificate', 'Corporate Tax')
  addDoc(c, 'VAT Registration Certificate', 'VAT')
  if (chance(0.55)) addDoc(c, `Audited Financial Statements FY ${c.fyEndMonth === 12 ? 2025 : 2026}`, 'Audit Report')
  for (const p of c.people.slice(0, 3)) {
    addDoc(c, `Passport — ${p.name}`, 'Passport', p.passportExp, p.name)
    addDoc(c, `Emirates ID — ${p.name}`, 'Emirates ID', p.eidExp, p.name)
  }
}
// documents requested from clients (pending upload)
for (const e of engagements.filter(x => x.docsPending > 0)) {
  const c = clients.find(x => x.id === e.clientId)!
  const names = ['Bank statements (Q3)', 'Purchase invoices', 'Sales ledger export', 'Payroll register', 'Lease agreement (Ejari)']
  for (let i = 0; i < e.docsPending; i++) docs.push({ id: 'D' + pad(docs.length + 1, 5), clientId: c.id, name: names[i % names.length], category: 'Requested', uploadedBy: '—', uploadedAt: '', sizeKb: 0, requested: true, expiry: addDays(TODAY, int(2, 10)) })
}

/* ---------------------------------------------------------------- commercial */
export const packages = [
  { id: 'p1', name: 'VAT Compliance (quarterly returns)', fee: 4800, unit: 'per year' },
  { id: 'p2', name: 'Corporate Tax Registration & Return', fee: 9500, unit: 'per year' },
  { id: 'p3', name: 'Statutory Audit (SME)', fee: 24000, unit: 'per audit' },
  { id: 'p4', name: 'Monthly Bookkeeping & MIS', fee: 2800, unit: 'per month' },
  { id: 'p5', name: 'Licence Renewal & PRO', fee: 3500, unit: 'per renewal' },
  { id: 'p6', name: 'UBO Register & Corporate Secretarial', fee: 2200, unit: 'per year' },
  { id: 'p7', name: 'AML / KYC Programme Setup', fee: 7500, unit: 'one-off' },
  { id: 'p8', name: 'Free Zone QFZP Assessment', fee: 6500, unit: 'one-off' },
]
export const quotations: Quotation[] = [
  { id: 'QT-2026-0142', party: 'Falcon Logistics', clientId: 'c021', title: 'Annual compliance package', lines: [{ name: packages[0].name, fee: 4800 }, { name: packages[1].name, fee: 9500 }, { name: packages[3].name, fee: 33600 }], status: 'Pending Approval', createdBy: 'e4', createdAt: addDays(TODAY, -2), validUntil: addDays(TODAY, 28) },
  { id: 'QT-2026-0141', party: 'Bluewave Marine FZE (Lead)', title: 'Setup, VAT & CT registration', lines: [{ name: packages[1].name, fee: 9500 }, { name: packages[0].name, fee: 4800 }, { name: packages[5].name, fee: 2200 }], status: 'Sent', createdBy: 'e2', createdAt: addDays(TODAY, -5), validUntil: addDays(TODAY, 25) },
  { id: 'QT-2026-0140', party: 'Pearl Medical Centre', clientId: 'c031', title: 'Statutory audit FY 2026', lines: [{ name: packages[2].name, fee: 32000 }], status: 'Accepted', createdBy: 'e3', createdAt: addDays(TODAY, -12), validUntil: addDays(TODAY, 18) },
  { id: 'QT-2026-0139', party: 'Zenith Capital', clientId: 'c025', title: 'AML / KYC programme', lines: [{ name: packages[6].name, fee: 7500 }, { name: 'MLRO outsourcing (12 months)', fee: 18000 }], status: 'Pending Approval', createdBy: 'e7', createdAt: addDays(TODAY, -1), validUntil: addDays(TODAY, 30) },
  { id: 'QT-2026-0138', party: 'Skyline Contracting', clientId: 'c057', title: 'Corporate tax & QFZP review', lines: [{ name: packages[7].name, fee: 6500 }, { name: packages[1].name, fee: 9500 }], status: 'Draft', createdBy: 'e5', createdAt: addDays(TODAY, -1), validUntil: addDays(TODAY, 30) },
  { id: 'QT-2026-0137', party: 'Nova Trading (Lead)', title: 'Bookkeeping & VAT', lines: [{ name: packages[3].name, fee: 33600 }, { name: packages[0].name, fee: 4800 }], status: 'Rejected', createdBy: 'e4', createdAt: addDays(TODAY, -20), validUntil: addDays(TODAY, -2) },
  { id: 'QT-2026-0136', party: 'Marina Hospitality', clientId: 'c053', title: 'Licence renewal & UBO filing', lines: [{ name: packages[4].name, fee: 3500 }, { name: packages[5].name, fee: 2200 }], status: 'Approved', createdBy: 'e9', createdAt: addDays(TODAY, -6), validUntil: addDays(TODAY, 24) },
  { id: 'QT-2026-0135', party: 'Oasis Foods', clientId: 'c002', title: 'VAT health check', lines: [{ name: 'VAT health check & voluntary disclosure', fee: 8500 }], status: 'Sent', createdBy: 'e7', createdAt: addDays(TODAY, -8), validUntil: addDays(TODAY, 22) },
]
export const signatures: SignatureRec[] = [
  { id: 'sg1', name: 'Hitesh Bafana', title: 'Managing Partner', image: svgToDataUrl(HITESH_SVG), createdAt: addDays(TODAY, -120), createdBy: 'e1', builtin: true },
  { id: 'sg2', name: 'Ankit Sanghavi', title: 'Partner — Tax & Advisory', image: svgToDataUrl(ANKIT_SVG), createdAt: addDays(TODAY, -120), createdBy: 'e1', builtin: true },
]
export const letters: Letter[] = [
  { id: 'EL-2026-061', clientId: 'c031', title: 'Audit engagement letter — FY 2026', template: 'Statutory Audit (ISA 210)', status: 'Signed', date: addDays(TODAY, -9), signedAt: addDays(TODAY, -7), signatory: 'Mariam Al Nuaimi', signatoryTitle: 'Managing Director', signatureIds: ['sg1'] },
  { id: 'EL-2026-062', clientId: 'c021', title: 'Tax compliance engagement letter', template: 'Tax Compliance Services', status: 'Pending Partner Approval', date: addDays(TODAY, -2), signatory: 'Khalid Al Falasi' },
  { id: 'EL-2026-063', clientId: 'c003', title: 'Corporate services engagement letter', template: 'Corporate Secretarial', status: 'Sent for Signature', date: addDays(TODAY, -4), signatory: 'Rahul Sharma', signatoryTitle: 'Director', signatureIds: ['sg1', 'sg2'] },
  { id: 'EL-2026-064', clientId: 'c001', title: 'VAT & CT annual engagement letter', template: 'Tax Compliance Services', status: 'Signed', date: addDays(TODAY, -40), signedAt: addDays(TODAY, -36), signatory: 'James Reid', signatoryTitle: 'Chief Executive Officer', signatureIds: ['sg2'] },
  { id: 'EL-2026-065', clientId: 'c025', title: 'AML advisory engagement letter', template: 'AML / KYC Advisory', status: 'Draft', date: addDays(TODAY, -1), signatory: 'Elena Petrov' },
  { id: 'EL-2026-066', clientId: 'c006', title: 'Corporate tax engagement letter', template: 'Tax Compliance Services', status: 'Sent for Signature', date: addDays(TODAY, -6), signatory: 'Ahmed Haddad' },
]
export const invoices: Invoice[] = []
for (const c of clients) {
  if (c.status === 'Onboarding') continue
  const n = int(1, 2)
  for (let i = 0; i < n; i++) {
    const state = wpick<'paid' | 'part' | 'unpaid'>([['paid', 74], ['part', 6], ['unpaid', 20]])
    const issued = addDays(TODAY, state === 'paid' ? -int(10, 200) : -int(1, 52)); const amount = Math.round(c.fee / 4 / 100) * 100 * 1.05
    invoices.push({ id: `INV-2026-${pad(invoices.length + 1)}`, clientId: c.id, desc: pick(['Annual compliance retainer', 'VAT return filing — Q3', 'Corporate tax advisory', 'Statutory audit — progress billing', 'Monthly bookkeeping', 'Licence renewal & PRO']), issued, due: addDays(issued, 30), amount: Math.round(amount), paid: state === 'paid' ? Math.round(amount) : state === 'part' ? Math.round(amount * 0.5) : 0, einvoice: wpick<Invoice['einvoice']>([['Submitted', 80], ['Pending', 17], ['Rejected', 3]]) })
  }
}
export const invoiceStatus = (i: Invoice): 'Paid' | 'Partially Paid' | 'Overdue' | 'Unpaid' => i.paid >= i.amount ? 'Paid' : daysFromToday(i.due) < 0 ? 'Overdue' : i.paid > 0 ? 'Partially Paid' : 'Unpaid'
export const revenueSeries = [
  ['Jan', 412, 380], ['Feb', 436, 402], ['Mar', 598, 521], ['Apr', 470, 455], ['May', 455, 433], ['Jun', 541, 489],
  ['Jul', 468, 450], ['Aug', 452, 440], ['Sep', 612, 548], ['Oct', 504, 471], ['Nov', 531, 466], ['Dec', 388, 214],
].map(([m, billed, collected]) => ({ m: m as string, billed: billed as number, collected: collected as number }))

export const FYS = [2024, 2025, 2026, 2027]
export const revenueFor = (fy: number) => fy === 2026 ? revenueSeries : revenueSeries.map(r => {
  const k = fy === 2025 ? 0.86 : fy === 2024 ? 0.72 : 1.12
  return { m: r.m, billed: Math.round(r.billed * k), collected: fy >= 2027 ? 0 : Math.round(r.billed * k * 0.96) }
})

/* ---------------------------------------------------------------- KYC / credentials / leads */
export const kyc: Kyc[] = clients.map(c => {
  const score = c.risk === 'High' ? int(68, 92) : c.risk === 'Medium' ? int(38, 62) : int(8, 32)
  const gap = c.risk === 'High' ? 12 : c.risk === 'Medium' ? 24 : 36
  const last = addDays(TODAY, -int(30, gap * 30 - 20)); const next = addDays(last, gap * 30)
  return { clientId: c.id, score, rating: c.risk, pep: chance(c.risk === 'High' ? 0.35 : 0.04), sanctions: addDays(TODAY, -int(1, 45)), uboVerified: chance(0.88), lastReview: last, nextReview: next, docsComplete: chance(0.85), cdd: c.risk === 'High' ? 'Enhanced' : c.risk === 'Low' ? 'Simplified' : 'Standard' }
})
const portals = ['FTA EmaraTax', 'MOHRE', 'ICP / GDRFA', 'Free Zone Portal', 'DED / TAMM', 'Ejari']
export const credentials: Credential[] = []
for (const c of clients.slice(0, 44)) {
  for (const p of [...portals].sort(() => R() - 0.5).slice(0, int(1, 3))) {
    credentials.push({ id: 'CR' + pad(credentials.length + 1), clientId: c.id, portal: p, username: `${c.name.split(' ')[0].toLowerCase()}.${c.id}@${p === 'FTA EmaraTax' ? 'tax' : 'ops'}`, secret: '••••••••••', updated: addDays(TODAY, -int(3, 300)), access: [c.managerId, c.partnerId, ...(chance(0.4) ? [pick(staffIds)] : [])].filter((v, i, a) => a.indexOf(v) === i), mfaOwner: pick(['Client', 'Firm (shared authenticator)']) })
  }
}
export const leads: Lead[] = [
  { id: 'L1', name: 'Bluewave Marine FZE', contact: 'Imran Qureshi', source: 'Referral', stage: 'Proposal', value: 42000, ownerId: 'e2', service: 'Setup, VAT & CT', next: addDays(TODAY, 2) },
  { id: 'L2', name: 'Nova Trading LLC', contact: 'Sunil Mehta', source: 'Website', stage: 'New', value: 38000, ownerId: 'e4', service: 'Bookkeeping & VAT', next: addDays(TODAY, 1) },
  { id: 'L3', name: 'Sandstone Developers', contact: 'Daniel Thompson', source: 'LinkedIn', stage: 'Contacted', value: 96000, ownerId: 'e1', service: 'Audit & CT', next: addDays(TODAY, 4) },
  { id: 'L4', name: 'Gulf Pulse Media', contact: 'Layla Haddad', source: 'Event', stage: 'Negotiation', value: 54000, ownerId: 'e2', service: 'Full compliance', next: addDays(TODAY, 3) },
  { id: 'L5', name: 'Kite Robotics DMCC', contact: 'Chen Wang', source: 'Referral', stage: 'Proposal', value: 28000, ownerId: 'e7', service: 'CT & QFZP review', next: addDays(TODAY, 6) },
  { id: 'L6', name: 'Orchid Wellness', contact: 'Anjali Iyer', source: 'Website', stage: 'New', value: 22000, ownerId: 'e5', service: 'VAT & Bookkeeping', next: addDays(TODAY, 2) },
  { id: 'L7', name: 'Harbor Freight Services', contact: 'Tariq Siddiqui', source: 'Partner bank', stage: 'Won', value: 61000, ownerId: 'e1', service: 'Annual retainer', next: addDays(TODAY, 8) },
  { id: 'L8', name: 'Ivory Tower Education', contact: 'Emily Reid', source: 'Referral', stage: 'Contacted', value: 47000, ownerId: 'e2', service: 'Audit', next: addDays(TODAY, 5) },
  { id: 'L9', name: 'Delta Cold Chain', contact: 'Hassan Al Ketbi', source: 'Cold outreach', stage: 'Negotiation', value: 72000, ownerId: 'e1', service: 'Compliance + Advisory', next: addDays(TODAY, 1) },
]

/* ---------------------------------------------------------------- automation */
export const automations: Automation[] = [
  { id: 'A1', name: 'Passport / EID expiry reminder', trigger: '90, 60 & 30 days before expiry', audience: 'Client contact + account manager', channel: 'Email + WhatsApp', active: true, sent: 312, category: 'Documents' },
  { id: 'A2', name: 'Trade licence renewal reminder', trigger: '60, 30 & 7 days before expiry', audience: 'Client director', channel: 'Email + WhatsApp', active: true, sent: 148, category: 'Documents' },
  { id: 'A3', name: 'Pending document request', trigger: 'Engagement is “Waiting for Client” — every 3 days', audience: 'Client primary contact', channel: 'Email', active: true, sent: 640, category: 'Documents' },
  { id: 'A4', name: 'VAT / CT deadline reminder', trigger: '21, 14 & 7 days before filing deadline', audience: 'Client finance contact', channel: 'Email', active: true, sent: 905, category: 'Deadlines' },
  { id: 'A5', name: 'Overdue assignment escalation', trigger: '1 day after internal due date', audience: 'Manager → Partner (after 3 days)', channel: 'Email', active: true, sent: 57, category: 'Escalation' },
  { id: 'A6', name: 'Reviewer notification', trigger: 'Task submitted for review', audience: 'Assigned reviewer', channel: 'Email', active: true, sent: 421, category: 'Escalation' },
  { id: 'A7', name: 'Filing completed — deliverables ready', trigger: 'Engagement marked completed', audience: 'Client primary contact', channel: 'Email + WhatsApp', active: true, sent: 276, category: 'Completion' },
  { id: 'A8', name: 'Birthday wishes', trigger: 'On contact birthday, 09:00 GST', audience: 'Client contacts & directors', channel: 'Email', active: true, sent: 118, category: 'Greetings' },
  { id: 'A9', name: 'Festival & national day greetings', trigger: 'On the day of each configured festival', audience: 'All active clients', channel: 'Email + WhatsApp', active: true, sent: 1_840, category: 'Greetings' },
  { id: 'A10', name: 'Invoice payment follow-up', trigger: '3, 15 & 30 days after due date', audience: 'Client finance contact', channel: 'Email', active: false, sent: 0, category: 'Deadlines' },
]
const subjects = ['Reminder: Emirates ID expiring in 30 days', 'Documents required for your VAT return', 'Your Corporate Tax return has been filed', 'Trade licence renewal due in 60 days', 'Happy birthday from the team', 'Escalation: overdue assignment ENG-2026-0003', 'VAT return deadline in 7 days']
export const outbox: Outbox[] = Array.from({ length: 16 }, (_, i) => {
  const c = pick(clients); const r = pick(['A1', 'A2', 'A3', 'A4', 'A5', 'A7', 'A8'])
  return { id: 'M' + (i + 1), when: `${TODAY} ${pad(int(6, 9), 2)}:${pad(int(0, 59), 2)}`, to: contacts.find(x => x.clientId === c.id)!.email, subject: pick(subjects), channel: pick(['Email', 'Email', 'WhatsApp']), status: wpick<Outbox['status']>([['Opened', 40], ['Delivered', 48], ['Queued', 8], ['Failed', 4]]), ruleId: r }
})
export const festivals: Festival[] = [
  { id: 'F1', name: 'Christmas', date: '2026-12-25', audience: 'Clients who celebrate', active: true },
  { id: 'F2', name: 'New Year 2027', date: '2027-01-01', audience: 'All clients', active: true },
  { id: 'F3', name: 'Ramadan Kareem', date: '2027-02-08', audience: 'All clients', active: true },
  { id: 'F4', name: 'Eid Al Fitr', date: '2027-03-10', audience: 'All clients', active: true },
  { id: 'F5', name: 'Eid Al Adha', date: '2027-05-17', audience: 'All clients', active: true },
  { id: 'F6', name: 'Islamic New Year', date: '2027-06-06', audience: 'All clients', active: false },
  { id: 'F7', name: 'Diwali', date: '2027-10-29', audience: 'Clients who celebrate', active: true },
  { id: 'F8', name: 'UAE National Day', date: '2027-12-02', audience: 'All clients', active: true },
]

/* ---------------------------------------------------------------- HR / audit / notices */
export const leaveRequests: LeaveReq[] = [
  { id: 'LV1', empId: 'e5', type: 'Annual leave', from: addDays(TODAY, 14), to: addDays(TODAY, 20), days: 5, status: 'Pending' },
  { id: 'LV2', empId: 'e8', type: 'Sick leave', from: addDays(TODAY, -2), to: addDays(TODAY, -1), days: 2, status: 'Approved' },
  { id: 'LV3', empId: 'e6', type: 'Annual leave', from: addDays(TODAY, 21), to: addDays(TODAY, 32), days: 9, status: 'Pending' },
  { id: 'LV4', empId: 'e9', type: 'Compassionate', from: addDays(TODAY, 3), to: addDays(TODAY, 4), days: 2, status: 'Approved' },
  { id: 'LV5', empId: 'e4', type: 'Annual leave', from: addDays(TODAY, 40), to: addDays(TODAY, 46), days: 5, status: 'Pending' },
]
const who = ['Hitesh Bafana', 'Aisha Khan', 'Zayd Malik', 'Leila Hassan', 'Sami Nasser', 'Priya Nair', 'System (automation)', 'Client portal']
const acts: [string, string][] = [['Viewed credentials', 'FTA EmaraTax — Meridian Industrial Holdings'], ['Approved quotation', 'QT-2026-0140'], ['Uploaded document', 'Trade Licence — Pearl Medical Centre'], ['Submitted for review', 'ENG-2026-0004'], ['Sent reminder', 'VAT return deadline — 14 clients'], ['Escalated assignment', 'ENG-2026-0002 → Partner'], ['Signed engagement letter', 'EL-2026-061'], ['Changed deadline rule', 'CT return: +9 months from FY end'], ['Exported client list', '96 records (CSV)'], ['Login (MFA verified)', 'Management portal'], ['Created engagement', 'VAT Return — Falcon Logistics'], ['Downloaded report', 'Audit Report FY2025 — Atlas Property Partners']]
export const auditSeed: Audit[] = Array.from({ length: 28 }, (_, i) => {
  const [action, entity] = acts[i % acts.length]
  return { id: 'AU' + (i + 1), when: `${addDays(TODAY, -Math.floor(i / 6))} ${pad(int(7, 18), 2)}:${pad(int(0, 59), 2)}`, who: who[i % who.length], action, entity, ip: `10.20.${int(1, 40)}.${int(2, 250)}` }
})
export const activityFeed = [
  { who: 'Aisha Khan', what: 'submitted VAT 201 for review', on: 'Meridian Industrial Holdings', when: '12 min ago', tone: 'blue' as const },
  { who: 'Client portal', what: 'received 3 documents from', on: 'Northstar Technology', when: '47 min ago', tone: 'green' as const },
  { who: 'System', what: 'escalated overdue assignment', on: 'Corporate Tax — Crescent Retail Group', when: '1 hr ago', tone: 'red' as const },
  { who: 'Ankit Sanghavi', what: 'approved quotation QT-2026-0136 for', on: 'Marina Hospitality', when: '2 hrs ago', tone: 'green' as const },
  { who: 'System', what: 'sent 14 Emirates ID expiry reminders', on: '', when: '3 hrs ago', tone: 'amber' as const },
  { who: 'Leila Hassan', what: 'requested documents for audit —', on: 'Northstar Technology', when: 'Yesterday', tone: 'blue' as const },
]
export const notices: Notice[] = [
  { id: 'n1', text: 'Corporate Tax — Crescent Retail Group is 3 days overdue', time: '1 hr ago', tone: 'red', link: '/engagements' },
  { id: 'n2', text: '2 quotations are waiting for your approval', time: '2 hrs ago', tone: 'amber', link: '/quotations' },
  { id: 'n3', text: 'Atlas Property Partners CT return is ready for approval', time: '3 hrs ago', tone: 'blue', link: '/reviews' },
  { id: 'n4', text: '14 Emirates ID expiry reminders were sent automatically', time: '3 hrs ago', tone: 'green', link: '/communications' },
  { id: 'n5', text: 'Daily management report generated', time: '07:00', tone: 'green', link: '/reports' },
]

export const docStatus = (expiry?: string): 'Valid' | 'Expiring' | 'Expired' | 'No expiry' => {
  if (!expiry) return 'No expiry'
  const n = daysFromToday(expiry)
  return n < 0 ? 'Expired' : n <= 60 ? 'Expiring' : 'Valid'
}
export { endOfMonth }
