import { Client, kyc } from '../data/seed'
import { TODAY, addDays, endOfMonth, d, iso, daysFromToday } from './utils'

export interface Rules {
  ctMonthsAfterFy: number      // Corporate Tax return: months after FY end
  vatDaysAfterPeriod: number   // VAT return: days after tax period end
  auditMonthsAfterFy: number   // Audited FS (free zone / contractual)
  licenceLeadDays: number      // internal renewal start before expiry
  uboAnnualMonths: number      // UBO confirmation cadence
  docReminderDays: number[]    // passport / EID / licence reminders
  autoAssignDays: number       // create assignment N days before deadline
  escalateAfterDays: number    // escalate overdue tasks to management
  amlHigh: number; amlMedium: number; amlLow: number // review cadence (months)
}
export const defaultRules: Rules = {
  ctMonthsAfterFy: 9, vatDaysAfterPeriod: 28, auditMonthsAfterFy: 4, licenceLeadDays: 30, uboAnnualMonths: 12,
  docReminderDays: [90, 60, 30], autoAssignDays: 45, escalateAfterDays: 1, amlHigh: 12, amlMedium: 24, amlLow: 36,
}

export type EventKind = 'ct' | 'vat' | 'audit' | 'lic' | 'ubo' | 'aml'
export interface CEvent { id: string; clientId: string; kind: EventKind; title: string; due: string; authority: string; period?: string }

const KIND_LABEL: Record<EventKind, string> = { ct: 'Corporate Tax Return', vat: 'VAT Return', audit: 'Audited Financial Statements', lic: 'Trade Licence Renewal', ubo: 'UBO Confirmation', aml: 'AML / KYC Review' }
export const kindLabel = (k: EventKind) => KIND_LABEL[k]
export const kindAuthority: Record<EventKind, string> = { ct: 'FTA', vat: 'FTA', audit: 'Auditor / Regulator', lic: 'Licensing Authority', ubo: 'Ministry of Economy', aml: 'Internal / MLRO' }

const monthEnd = (y: number, m: number) => endOfMonth(y, m)

/** Generates regulatory events for every client from configurable rules. */
export function buildEvents(clients: Client[], rules: Rules, windowStart = addDays(TODAY, -45), windowEnd = addDays(TODAY, 330)): CEvent[] {
  const out: CEvent[] = []
  const inWin = (s: string) => s >= windowStart && s <= windowEnd
  const push = (e: CEvent) => { if (inWin(e.due)) out.push(e) }
  for (const c of clients) {
    if (c.status === 'Dormant') continue
    // Corporate tax + audit — every FY that ends within a 2 year horizon
    for (const y of [2025, 2026, 2027]) {
      const fyEnd = monthEnd(y, c.fyEndMonth)
      const ctDue = monthEnd(d(fyEnd).getFullYear() + Math.floor((d(fyEnd).getMonth() + rules.ctMonthsAfterFy) / 12), ((d(fyEnd).getMonth() + rules.ctMonthsAfterFy) % 12) + 1)
      push({ id: `${c.id}-ct-${y}`, clientId: c.id, kind: 'ct', title: `CT return FY ${y}`, due: ctDue, authority: 'FTA', period: `FY ending ${fyEnd}` })
      if (c.entity.startsWith('Free Zone') || c.services.includes('Statutory Audit')) {
        const aDue = monthEnd(d(fyEnd).getFullYear() + Math.floor((d(fyEnd).getMonth() + rules.auditMonthsAfterFy) / 12), ((d(fyEnd).getMonth() + rules.auditMonthsAfterFy) % 12) + 1)
        push({ id: `${c.id}-au-${y}`, clientId: c.id, kind: 'audit', title: `Audited FS FY ${y}`, due: aDue, authority: 'Free Zone Authority' })
      }
    }
    // VAT — staggered quarters or monthly
    const ends: string[] = []
    for (const y of [2025, 2026, 2027]) {
      if (c.vatFreq === 'Monthly') for (let m = 1; m <= 12; m++) ends.push(monthEnd(y, m))
      else for (let q = 0; q < 4; q++) ends.push(monthEnd(y, ((q * 3 + 1 + c.vatStagger) % 12) + 1))
    }
    for (const pe of [...new Set(ends)]) {
      const due = addDays(pe, rules.vatDaysAfterPeriod)
      push({ id: `${c.id}-vat-${pe}`, clientId: c.id, kind: 'vat', title: `VAT return — period ending ${pe}`, due, authority: 'FTA', period: pe })
    }
    // licence renewal
    push({ id: `${c.id}-lic`, clientId: c.id, kind: 'lic', title: 'Trade licence renewal', due: c.licenceExp, authority: 'Licensing Authority' })
    // UBO annual confirmation – tied to client anniversary
    const since = d(c.since); const yr = d(TODAY).getFullYear()
    for (const y of [yr - 1, yr, yr + 1]) push({ id: `${c.id}-ubo-${y}`, clientId: c.id, kind: 'ubo', title: 'UBO register confirmation', due: iso(new Date(y, since.getMonth(), Math.min(since.getDate(), 28))), authority: 'Ministry of Economy' })
    // AML periodic review
    const k = kyc.find(x => x.clientId === c.id)
    if (k) push({ id: `${c.id}-aml`, clientId: c.id, kind: 'aml', title: 'AML / KYC periodic review', due: k.nextReview, authority: 'Internal / MLRO' })
  }
  return out.sort((a, b) => a.due.localeCompare(b.due))
}

const ENG_KIND: Record<string, EventKind> = { 'VAT Return': 'vat', 'Corporate Tax': 'ct', Audit: 'audit', 'Licence Renewal': 'lic', 'UBO Filing': 'ubo', 'AML Review': 'aml' }
/** Keys (clientId:kind) of obligations that still have an open, overdue engagement. */
export function overdueKeys(engs: { clientId: string; type: string; status: string; due: string }[]): Set<string> {
  const s = new Set<string>()
  for (const e of engs) if (e.status !== 'Completed' && daysFromToday(e.due) < 0 && ENG_KIND[e.type]) s.add(`${e.clientId}:${ENG_KIND[e.type]}`)
  return s
}
export type EventState = 'Overdue' | 'Filed' | 'Due soon' | 'Assignment created' | 'Scheduled'
export function eventStatus(e: CEvent, rules: Rules, overdue: Set<string>): EventState {
  const n = daysFromToday(e.due)
  if (n < 0) return overdue.has(`${e.clientId}:${e.kind}`) || e.kind === 'lic' ? 'Overdue' : 'Filed'
  if (n <= 14) return 'Due soon'
  if (n <= rules.autoAssignDays) return 'Assignment created'
  return 'Scheduled'
}

/** Standalone deadline calculator used on the Compliance page. */
export function calcDeadline(kind: 'ct' | 'vat', input: string, rules: Rules, freq: 'Quarterly' | 'Monthly' = 'Quarterly'): { due: string; note: string } {
  if (kind === 'ct') {
    const fy = d(input)
    const m = fy.getMonth() + rules.ctMonthsAfterFy
    const due = monthEnd(fy.getFullYear() + Math.floor(m / 12), (m % 12) + 1)
    return { due, note: `${rules.ctMonthsAfterFy} months after financial year end (Federal Decree-Law No. 47 of 2022).` }
  }
  return { due: addDays(input, rules.vatDaysAfterPeriod), note: `${rules.vatDaysAfterPeriod} days after the end of the ${freq.toLowerCase()} tax period (Federal Decree-Law No. 8 of 2017).` }
}
