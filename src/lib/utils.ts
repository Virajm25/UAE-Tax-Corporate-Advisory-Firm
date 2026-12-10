export const TODAY = '2026-12-09' // fixed demo date so every screen stays consistent

const pad = (n: number) => String(n).padStart(2, '0')
export const d = (s: string) => new Date(s + 'T00:00:00')
export const iso = (x: Date) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
export const addDays = (s: string, n: number) => { const x = d(s); x.setDate(x.getDate() + n); return iso(x) }
export const endOfMonth = (y: number, m: number) => iso(new Date(y, m, 0)) // m is 1-based month
export const addMonthsEnd = (s: string, n: number) => { const x = d(s); return endOfMonth(x.getFullYear(), x.getMonth() + 1 + n) }
export const diffDays = (a: string, b: string) => Math.round((d(a).getTime() - d(b).getTime()) / 86400000)
export const daysFromToday = (s: string) => diffDays(s, TODAY)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const fmtDate = (s?: string) => { if (!s) return '—'; const x = d(s); return `${pad(x.getDate())} ${MONTHS[x.getMonth()]} ${x.getFullYear()}` }
export const fmtShort = (s: string) => { const x = d(s); return `${pad(x.getDate())} ${MONTHS[x.getMonth()]}` }
export const fmtAED = (n: number) => 'AED ' + Math.round(n).toLocaleString('en-US')
export const fmtK = (n: number) => n >= 1e6 ? `AED ${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `AED ${Math.round(n / 1e3)}K` : `AED ${Math.round(n)}`

export function relDue(s: string) {
  const n = daysFromToday(s)
  if (n === 0) return 'Due today'
  if (n === 1) return 'Due tomorrow'
  if (n > 0) return `Due in ${n} days`
  return `Overdue by ${-n} day${n === -1 ? '' : 's'}`
}
export const initials = (name: string) => name.split(/[\s.]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
const AV = ['#3b5b8c', '#8c6a3b', '#3b8c78', '#7a3b8c', '#8c3b4f', '#4f6b3b', '#3b7a8c', '#6b4f3b']
export const avatarColor = (name: string) => AV[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length]
export const greeting = () => 'Good morning'
export const longDate = (s: string) => { const x = d(s); return x.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }) }
export const uid = (p = 'id') => `${p}-${Math.random().toString(36).slice(2, 8)}`
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')
