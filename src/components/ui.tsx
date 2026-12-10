import { ReactNode, useMemo, useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, ChevronUp, ChevronDown, X, ChevronLeft, ChevronRight, Check } from 'lucide-react'
import { avatarColor, initials, cx } from '../lib/utils'
import { useStore } from '../store/store'

/* ---------- badges ---------- */
export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'gold' | 'navy' | 'gray'
const TONES: Record<string, Tone> = {
  Completed: 'green', Filed: 'green', Paid: 'green', Valid: 'green', Active: 'green', Approved: 'green', Signed: 'green', Accepted: 'green', Low: 'green', Done: 'green', Delivered: 'green', Opened: 'green', Submitted: 'green', Current: 'green', Won: 'green', Present: 'green', 'Assignment created': 'blue',
  'In Progress': 'blue', 'In Review': 'gold', Sent: 'blue', 'Sent for Signature': 'blue', Onboarding: 'blue', Scheduled: 'gray', 'Partially Paid': 'amber', Queued: 'gray', Standard: 'blue', Simplified: 'green',
  'Waiting for Client': 'amber', Expiring: 'amber', Medium: 'amber', Pending: 'amber', 'Pending Approval': 'amber', 'Pending Partner Approval': 'amber', 'Due soon': 'amber', Unpaid: 'amber', 'Review Due': 'amber', Submitted_t: 'gold',
  Overdue: 'red', Expired: 'red', High: 'red', Rejected: 'red', Failed: 'red', Enhanced: 'red', Incomplete: 'red',
  'Not Started': 'gray', Draft: 'gray', Dormant: 'gray', 'No expiry': 'gray', 'To Do': 'gray', Rejected_x: 'red',
}
export const toneOf = (s: string): Tone => TONES[s] ?? 'gray'
export const Badge = ({ children, tone, dot = true }: { children: ReactNode; tone?: Tone; dot?: boolean }) => (
  <span className={cx('badge', tone ?? toneOf(String(children)), !dot && 'nodot')}>{children}</span>
)
export const Dot = ({ tone }: { tone: 'red' | 'amber' | 'green' | 'blue' | 'gray' }) => <span className={`dot-s ${tone}`} />

/* ---------- basics ---------- */
export const Avatar = ({ name, size }: { name: string; size?: 'sm' | 'lg' }) => (
  <span className={cx('avatar', size)} style={{ background: avatarColor(name) }}>{initials(name)}</span>
)
export const Card = ({ title, sub, action, children, flush, className }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) => (
  <section className={cx('card', className)}>
    {title && <div className="card-head"><div><h3>{title}</h3>{sub && <div className="sub">{sub}</div>}</div>{action}</div>}
    <div className={cx('card-body', flush && 'flush')}>{children}</div>
  </section>
)
export const PageHeader = ({ title, sub, eyebrow, children }: { title: ReactNode; sub?: ReactNode; eyebrow?: string; children?: ReactNode }) => (
  <div className="page-head">
    <div>{eyebrow && <div className="eyebrow" style={{ marginBottom: 6 }}>{eyebrow}</div>}<h1>{title}</h1>{sub && <p>{sub}</p>}</div>
    {children && <div className="page-actions">{children}</div>}
  </div>
)
export const Kpi = ({ label, value, sub, warn, onClick }: { label: string; value: ReactNode; sub?: ReactNode; warn?: boolean; onClick?: () => void }) => (
  <div className={cx('card kpi', warn && 'warn')} onClick={e => {
    if (onClick) return onClick()
    // fallback: bring the detail below into view
    const grid = (e.currentTarget as HTMLElement).parentElement
    let n = grid?.nextElementSibling as HTMLElement | null
    while (n && !n.matches('.card, .tabs, .seg, .grid, .kanban, .stack')) n = n.nextElementSibling as HTMLElement | null
    n?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }}>
    <div className="lbl"><span>{label}</span><ChevronRight size={13} /></div>
    <div className="val mono">{value}</div>
    <div className="sub">{sub}</div>
  </div>
)
export const Progress = ({ value, tone }: { value: number; tone?: 'gold' | 'green' | 'red' | 'amber' }) => <div className={cx('progress', tone)}><i style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>
export const Callout = ({ children, tone, icon }: { children: ReactNode; tone?: 'blue' | 'red'; icon?: ReactNode }) => <div className={cx('callout', tone)}>{icon}<div>{children}</div></div>
export const Switch = ({ on, onChange }: { on: boolean; onChange: () => void }) => <button className={cx('switch', on && 'on')} onClick={onChange} aria-pressed={on} />
export const Field = ({ label, children, className, error, hint }: { label: string; children: ReactNode; className?: string; error?: string; hint?: string }) => <div className={cx('field', className)}><label>{label}</label>{children}{error ? <div className="err-text">{error}</div> : hint ? <div className="small faint" style={{ marginTop: 4 }}>{hint}</div> : null}</div>
export const Tabs = ({ tabs, value, onChange }: { tabs: { id: string; label: string; count?: number }[]; value: string; onChange: (v: string) => void }) => (
  <div className="tabs">{tabs.map(t => <button key={t.id} className={cx('tab', value === t.id && 'active')} onClick={() => onChange(t.id)}>{t.label}{t.count !== undefined && <span className="faint"> · {t.count}</span>}</button>)}</div>
)
export const Seg = <T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) => (
  <div className="seg">{options.map(o => <button key={o.id} className={cx(value === o.id && 'active')} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>
)
export const Person = ({ name, sub }: { name: string; sub?: string }) => <div className="row"><Avatar name={name} size="sm" /><div><div className="cell-main" style={{ fontSize: 13 }}>{name}</div>{sub && <div className="cell-sub">{sub}</div>}</div></div>

/* ---------- modal & toasts ---------- */
export function Modal({ title, onClose, children, footer, wide, xl }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; xl?: boolean }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])
  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={cx("modal", wide && "wide", xl && "xl")}>
        <div className="modal-head"><h3>{title}</h3><button className="btn ghost sm" onClick={onClose}><X size={16} /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}
export function Toasts() {
  const toasts = useStore(s => s.toasts)
  return <div className="toasts">{toasts.map(t => <div key={t.id} className="toast"><Check size={16} color="#e4d1a1" />{t.text}</div>)}</div>
}

/* ---------- data table ---------- */
export interface Col<T> { key: string; header: string; render?: (r: T) => ReactNode; sort?: (r: T) => string | number; align?: 'right'; width?: number | string }
interface TableProps<T> {
  rows: T[]; cols: Col<T>[]; pageSize?: number; searchText?: (r: T) => string; filters?: ReactNode; toolbarRight?: ReactNode
  onRow?: (r: T) => void; empty?: ReactNode; rowKey: (r: T) => string; initialSort?: { key: string; dir: 'asc' | 'desc' }
}
export function Menu({ trigger, children, align = 'right', width = 260 }: { trigger: (open: boolean) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; width?: number }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', h); window.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('keydown', k) }
  }, [open])
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div onClick={() => setOpen(o => !o)}>{trigger(open)}</div>
      {open && <div className="card menu" style={{ [align]: 0, width }}>{children(() => setOpen(false))}</div>}
    </div>
  )
}
export const MenuItem = ({ children, onClick, active, sub, icon }: { children: ReactNode; onClick: () => void; active?: boolean; sub?: ReactNode; icon?: ReactNode }) => (
  <div className={cx('menu-item', active && 'active')} onClick={onClick}>{icon}<div className="grow"><div className="t">{children}</div>{sub && <div className="s">{sub}</div>}</div>{active && <Check size={14} color="#9c7c3f" />}</div>
)

export function DataTable<T>({ rows, cols, pageSize = 10, searchText, filters, toolbarRight, onRow, empty, rowKey, initialSort }: TableProps<T>) {
  const [sp] = useSearchParams()
  const urlQ = sp.get('q') ?? ''
  const [q, setQ] = useState(urlQ)
  useEffect(() => setQ(urlQ), [urlQ])
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | undefined>(initialSort)
  const data = useMemo(() => {
    let r = rows
    if (q && searchText) { const n = q.toLowerCase(); r = r.filter(x => searchText(x).toLowerCase().includes(n)) }
    if (sort) { const c = cols.find(c => c.key === sort.key); if (c?.sort) { const f = c.sort; r = [...r].sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.dir === 'asc' ? 1 : -1) }) } }
    return r
  }, [rows, q, sort, cols, searchText])
  useEffect(() => setPage(0), [q, rows.length])
  const pages = Math.max(1, Math.ceil(data.length / pageSize))
  const cur = Math.min(page, pages - 1)
  const view = data.slice(cur * pageSize, cur * pageSize + pageSize)
  return (
    <div>
      {(searchText || filters || toolbarRight) && (
        <div className="toolbar">
          {searchText && <div className="search"><Search size={15} /><input placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} /></div>}
          {filters}<div className="grow" />{toolbarRight}
        </div>
      )}
      <div className="table-wrap">
        <table className="t">
          <thead><tr>{cols.map(c => (
            <th key={c.key} className={cx(c.sort && 'sortable', c.align === 'right' && 'right')} style={{ width: c.width }} onClick={() => c.sort && setSort(s => s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: 'asc' })}>
              {c.header}{sort?.key === c.key && (sort.dir === 'asc' ? <ChevronUp size={11} style={{ marginLeft: 4 }} /> : <ChevronDown size={11} style={{ marginLeft: 4 }} />)}
            </th>))}</tr></thead>
          <tbody>
            {view.map(r => <tr key={rowKey(r)} className={cx(onRow && 'click')} onClick={() => onRow?.(r)}>{cols.map(c => <td key={c.key} className={cx(c.align === 'right' && 'right', 'mono')}>{c.render ? c.render(r) : String((r as any)[c.key] ?? '')}</td>)}</tr>)}
          </tbody>
        </table>
        {view.length === 0 && (empty ?? <Empty>No records match your filters.</Empty>)}
      </div>
      {data.length > pageSize && (
        <div className="pager">
          <span>{cur * pageSize + 1}–{Math.min(data.length, cur * pageSize + pageSize)} of {data.length}</span>
          <div className="row"><button className="btn xs" disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft size={14} /></button><span>Page {cur + 1} / {pages}</span><button className="btn xs" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight size={14} /></button></div>
        </div>
      )}
    </div>
  )
}

export const FilterSelect = ({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) => (
  <select className="input sm" value={value} onChange={e => onChange(e.target.value)}><option value="">{label}</option>{options.map(o => <option key={o}>{o}</option>)}</select>
)
