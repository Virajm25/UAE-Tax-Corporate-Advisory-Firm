import { ReactNode, useMemo, useRef, useState, useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Briefcase, Users, Building2, Contact, Target, ClipboardList, ListChecks, UsersRound, BadgeCheck, FolderOpen, KeyRound,
  CalendarClock, ShieldCheck, FileSignature, ReceiptText, Wallet, Mail, PartyPopper, UserCog, BarChart3, Settings, Search, Bell, HelpCircle, LogOut,
  Menu as MenuIcon, PenTool, ChevronDown, CalendarDays, FileText, Upload, CircleDollarSign, Activity, Quote,
} from 'lucide-react'
import { DEMO_USERS, useStore } from '../store/store'
import { Role } from '../data/seed'
import { Avatar, Menu, MenuItem, Modal, Toasts } from './ui'
import { clients, contacts, employees, FYS, OFFICES, officeOf } from '../data/seed'
import { cx, daysFromToday } from '../lib/utils'

export const BRAND = { name: 'Sanghavi & Bafana', tag: 'Consultants', firm: 'Sanghavi & Bafana Consultants', short: 'S&B' }
export const Logo = ({ size = 40 }: { size?: number }) => (
  <img className="brand-logo" src="/icon.png" alt="Sanghavi & Bafana Consultants" width={size} height={size} style={{ width: size, height: size }} />
)

interface NavGroup { title: string; items: { to: string; label: string; icon: ReactNode; badge?: number }[] }
const ic = (I: any) => <I />

function useNav(): NavGroup[] {
  const role = useStore(s => s.session!.role)
  const eng = useStore(s => s.engagements)
  const quotes = useStore(s => s.quotations)
  const overdue = eng.filter(e => e.status !== 'Completed' && daysFromToday(e.due) < 0).length
  const review = eng.filter(e => e.status === 'In Review').length
  const pendingQ = quotes.filter(q => q.status === 'Pending Approval').length
  if (role === 'client') return [
    { title: 'My Portal', items: [
      { to: '/portal', label: 'Dashboard', icon: ic(LayoutDashboard) },
      { to: '/portal/work', label: 'Work Progress', icon: ic(Activity) },
      { to: '/portal/deadlines', label: 'Compliance Deadlines', icon: ic(CalendarClock) },
    ] },
    { title: 'Documents & Agreements', items: [
      { to: '/portal/documents', label: 'Documents', icon: ic(FolderOpen) },
      { to: '/portal/agreements', label: 'Quotations & Letters', icon: ic(FileSignature) },
      { to: '/portal/invoices', label: 'Invoices & Payments', icon: ic(ReceiptText) },
    ] },
  ]
  if (role === 'employee') return [
    { title: 'Overview', items: [{ to: '/dashboard', label: 'My Workspace', icon: ic(LayoutDashboard) }] },
    { title: 'My Work', items: [
      { to: '/tasks', label: 'My Tasks', icon: ic(ListChecks) },
      { to: '/engagements', label: 'Engagements', icon: ic(ClipboardList) },
      { to: '/reviews', label: 'Reviews & Approvals', icon: ic(BadgeCheck), badge: review },
      { to: '/compliance', label: 'Compliance Calendar', icon: ic(CalendarClock) },
    ] },
    { title: 'Clients & Documents', items: [
      { to: '/clients', label: 'Assigned Clients', icon: ic(Users) },
      { to: '/documents', label: 'Document Library', icon: ic(FolderOpen) },
      { to: '/credentials', label: 'Credential Vault', icon: ic(KeyRound) },
    ] },
    { title: 'Me', items: [{ to: '/hr', label: 'Leave & Attendance', icon: ic(UserCog) }] },
  ]
  return [
    { title: 'Overview', items: [
      { to: '/dashboard', label: 'Command Center', icon: ic(LayoutDashboard) },
      { to: '/workspace', label: 'My Workspace', icon: ic(Briefcase) },
    ] },
    { title: 'Client Operations', items: [
      { to: '/clients', label: 'Clients', icon: ic(Users) },
      { to: '/groups', label: 'Client Groups', icon: ic(Building2) },
      { to: '/contacts', label: 'Contacts', icon: ic(Contact) },
      { to: '/leads', label: 'Leads & Opportunities', icon: ic(Target) },
    ] },
    { title: 'Service Delivery', items: [
      { to: '/engagements', label: 'Engagements', icon: ic(ClipboardList), badge: overdue },
      { to: '/tasks', label: 'My Tasks', icon: ic(ListChecks) },
      { to: '/team', label: 'Team Work', icon: ic(UsersRound) },
      { to: '/reviews', label: 'Reviews & Approvals', icon: ic(BadgeCheck), badge: review },
    ] },
    { title: 'Documents', items: [
      { to: '/documents', label: 'Document Library', icon: ic(FolderOpen) },
      { to: '/credentials', label: 'Credential Vault', icon: ic(KeyRound) },
    ] },
    { title: 'Compliance & Risk', items: [
      { to: '/compliance', label: 'Compliance Calendar', icon: ic(CalendarClock) },
      { to: '/kyc', label: 'KYC & AML', icon: ic(ShieldCheck) },
    ] },
    { title: 'Commercial', items: [
      { to: '/quotations', label: 'Quotations', icon: ic(Quote), badge: pendingQ },
      { to: '/letters', label: 'Engagement Letters', icon: ic(FileSignature) },
      { to: '/signatures', label: 'Signatures', icon: ic(PenTool) },
      { to: '/billing', label: 'Billing & Collection', icon: ic(Wallet) },
    ] },
    { title: 'Communication', items: [
      { to: '/automation', label: 'Email Automation', icon: ic(Mail) },
      { to: '/greetings', label: 'Birthdays & Festivals', icon: ic(PartyPopper) },
    ] },
    { title: 'People & Admin', items: [
      { to: '/hr', label: 'HR Management', icon: ic(UserCog) },
      { to: '/reports', label: 'Reports', icon: ic(BarChart3) },
      { to: '/settings', label: 'Settings & Audit', icon: ic(Settings) },
    ] },
  ]
}

function Sidebar({ open, close }: { open: boolean; close: () => void }) {
  const nav = useNav()
  const session = useStore(s => s.session)!
  const askSignOut = useStore(s => s.askSignOut)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  return (
    <aside className={cx('sidebar', open && 'open')}>
      <div className="brand"><Logo /><div><div className="brand-name">{BRAND.name}</div><div className="brand-sub">{BRAND.tag}</div></div></div>
      <nav className="nav">
        {nav.map(g => (
          <div key={g.title}>
            <button className="nav-group-title" onClick={() => setCollapsed(c => ({ ...c, [g.title]: !c[g.title] }))}>{g.title}<ChevronDown size={12} style={{ transform: collapsed[g.title] ? 'rotate(-90deg)' : undefined, transition: '.15s' }} /></button>
            {!collapsed[g.title] && g.items.map(i => (
              <NavLink key={i.to} to={i.to} end={i.to === '/portal'} className={({ isActive }) => cx('nav-item', isActive && 'active')} onClick={close}>
                {i.icon}<span>{i.label}</span>{!!i.badge && <span className="count">{i.badge}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-user">
        <Avatar name={session.name} />
        <div style={{ minWidth: 0 }}><div className="nm">{session.name}</div><div className="rl">{session.title}</div></div>
        <button title="Sign out" aria-label="Sign out" onClick={() => askSignOut(true)}><LogOut size={16} /></button>
      </div>
    </aside>
  )
}

interface Hit { key: string; group: string; title: string; sub: string; icon: ReactNode; go: () => void }

function GlobalSearch() {
  const [q, setQ] = useState('')
  const [focus, setFocus] = useState(false)
  const [hl, setHl] = useState(0)
  const nav = useNavigate()
  const role = useStore(s => s.session!.role)
  const groupId = useStore(s => s.session!.groupId)
  const docs = useStore(s => s.docs)
  const eng = useStore(s => s.engagements)
  const inv = useStore(s => s.invoices)
  const quotes = useStore(s => s.quotations)
  const navGroups = useNav()
  const ref = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setFocus(false) }
    const k = (e: KeyboardEvent) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); input.current?.focus(); setFocus(true) }
    }
    document.addEventListener('mousedown', h); window.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('keydown', k) }
  }, [])

  const hits: Hit[] = useMemo(() => {
    const n = q.trim().toLowerCase()
    const done = (to: string) => () => { nav(to); setQ(''); setFocus(false); input.current?.blur() }
    const pages: Hit[] = navGroups.flatMap(g => g.items.map(i => ({ key: 'p' + i.to, group: 'Go to', title: i.label, sub: g.title, icon: <span style={{ display: 'grid' }}>{i.icon}</span>, go: done(i.to) })))
    if (!n) return pages.slice(0, 7)
    const has = (...v: (string | undefined)[]) => v.some(x => x?.toLowerCase().includes(n))
    const out: Hit[] = pages.filter(p => has(p.title, p.sub)).slice(0, 4)
    if (role === 'client') {
      const mine = new Set(clients.filter(c => c.groupId === groupId).map(c => c.id))
      docs.filter(d => mine.has(d.clientId) && has(d.name, d.category)).slice(0, 5).forEach(d => out.push({ key: d.id, group: 'Documents', title: d.name, sub: d.category + (d.requested ? ' · requested' : ''), icon: <FolderOpen size={15} />, go: done('/portal/documents') }))
      inv.filter(i => mine.has(i.clientId) && has(i.id, i.desc)).slice(0, 4).forEach(i => out.push({ key: i.id, group: 'Invoices', title: i.id, sub: i.desc, icon: <ReceiptText size={15} />, go: done('/portal/invoices') }))
      eng.filter(e => mine.has(e.clientId) && has(e.title, e.id)).slice(0, 4).forEach(e => out.push({ key: e.id, group: 'Work', title: e.title, sub: `${e.id} · ${e.status}`, icon: <Activity size={15} />, go: done('/portal/work') }))
      return out
    }
    clients.filter(c => has(c.name, c.trn, c.licenceNo, c.industry)).slice(0, 5).forEach(c => out.push({ key: c.id, group: 'Clients', title: c.name, sub: `${c.entity} · TRN ${c.trn}`, icon: <Users size={15} />, go: done(`/clients/${c.id}`) }))
    eng.filter(e => has(e.title, e.id)).slice(0, 4).forEach(e => out.push({ key: e.id, group: 'Engagements', title: e.title, sub: `${e.id} · ${e.status}`, icon: <ClipboardList size={15} />, go: done(`/engagements?q=${encodeURIComponent(e.id)}`) }))
    docs.filter(d => !d.requested && has(d.name)).slice(0, 4).forEach(d => out.push({ key: d.id, group: 'Documents', title: d.name, sub: clients.find(c => c.id === d.clientId)?.name ?? '', icon: <FileText size={15} />, go: done(`/documents?q=${encodeURIComponent(d.name)}`) }))
    contacts.filter(c => has(c.name, c.email)).slice(0, 3).forEach(c => out.push({ key: c.id, group: 'Contacts', title: c.name, sub: c.email, icon: <Contact size={15} />, go: done(`/clients/${c.clientId}`) }))
    if (role === 'management') {
      inv.filter(i => has(i.id, i.desc)).slice(0, 3).forEach(i => out.push({ key: i.id, group: 'Invoices', title: i.id, sub: i.desc, icon: <ReceiptText size={15} />, go: done(`/billing?q=${i.id}`) }))
      quotes.filter(x => has(x.id, x.title, x.party)).slice(0, 3).forEach(x => out.push({ key: x.id, group: 'Quotations', title: x.id, sub: x.title, icon: <Quote size={15} />, go: done(`/quotations?q=${x.id}`) }))
      employees.filter(e => has(e.name, e.title)).slice(0, 3).forEach(e => out.push({ key: e.id, group: 'People', title: e.name, sub: e.title, icon: <UserCog size={15} />, go: done(`/hr?q=${encodeURIComponent(e.name)}`) }))
    }
    return out
  }, [q, role, groupId, docs, eng, inv, quotes, navGroups])

  const loc = useLocation()
  useEffect(() => { setQ(''); setFocus(false) }, [loc.pathname])
  useEffect(() => setHl(0), [q])
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHl(h => Math.min(hits.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl(h => Math.max(0, h - 1)) }
    else if (e.key === 'Enter') { hits[hl]?.go() }
    else if (e.key === 'Escape') { setFocus(false); input.current?.blur() }
  }
  let last = ''
  return (
    <div ref={ref} className="search-wrap" style={{ position: 'relative', flex: '100 1 0', maxWidth: 560 }}>
      <div className="search" style={{ maxWidth: 'none' }}>
        <Search size={15} />
        <input ref={input} value={q} onFocus={() => setFocus(true)} onChange={e => { setQ(e.target.value); setFocus(true) }} onKeyDown={onKey} placeholder={role === 'client' ? 'Search documents, invoices, work…' : 'Search clients, engagements, documents…'} />
        <kbd className="hide-m">/</kbd>
      </div>
      {focus && (
        <div className="card menu search-menu" style={{ left: 0, width: 'max(100%, 460px)', top: 48 }}>
          {hits.length === 0 && <div className="empty" style={{ padding: 24 }}>No results for “{q}”</div>}
          {hits.map((h, i) => {
            const head = h.group !== last; last = h.group
            return (
              <div key={h.key + i}>
                {head && <div className="menu-head">{h.group}</div>}
                <div className={cx('menu-item', i === hl && 'hl')} onMouseEnter={() => setHl(i)} onClick={h.go}>{h.icon}<div className="grow" style={{ minWidth: 0 }}><div className="t" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.title}</div><div className="s">{h.sub}</div></div></div>
              </div>
            )
          })}
          <div className="menu-sep" /><div className="small faint" style={{ padding: '2px 10px 6px' }}><kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</div>
        </div>
      )}
    </div>
  )
}

function HelpModal({ onClose }: { onClose: () => void }) {
  const role = useStore(s => s.session!.role)
  return (
    <Modal wide title="Help & shortcuts" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Got it</button>}>
      <div className="grid g2">
        <div>
          <h4 style={{ marginBottom: 10 }}>Keyboard shortcuts</h4>
          {[['/', 'or Ctrl+K — focus search'], ['↑ ↓ Enter', 'move through and open results'], ['Esc', 'close menus and dialogs']].map(([k, d]) => <div key={k} className="row" style={{ padding: '6px 0' }}><kbd>{k}</kbd><span className="muted">{d}</span></div>)}
          <h4 style={{ margin: '18px 0 10px' }}>Top bar</h4>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li><b>Office</b> — scope every list and KPI to one office</li>
            <li><b>FY</b> — change the financial year for charts and the compliance calendar</li>
            <li><b>Role badge</b> — jump between the three demo portals</li>
          </ul>
        </div>
        <div>
          <h4 style={{ marginBottom: 10 }}>Things to try</h4>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            {role === 'management' && <><li>Open <b>Reviews & Approvals</b> and approve a quotation</li><li>Change a rule in <b>Settings → Regulatory rules</b> and watch the calendar move</li><li>Reveal a credential, then read the <b>audit log</b></li></>}
            {role === 'employee' && <><li>Start a task and <b>submit it for review</b></li><li>Open an engagement to update its checklist</li><li>Request leave under <b>Leave & Attendance</b></li></>}
            {role === 'client' && <><li>Upload a requested document</li><li>Accept a quotation and sign an engagement letter</li><li>Pay an outstanding invoice</li></>}
          </ul>
          <div className="callout blue" style={{ marginTop: 16 }}>This is a demo build with no backend — changes reset when you reload.</div>
        </div>
      </div>
    </Modal>
  )
}

function Topbar({ openMenu }: { openMenu: () => void }) {
  const session = useStore(s => s.session)!
  const notices = useStore(s => s.notices)
  const clear = useStore(s => s.clearNotices)
  const askSignOut = useStore(s => s.askSignOut)
  const office = useStore(s => s.office); const setOffice = useStore(s => s.setOffice)
  const fy = useStore(s => s.fy); const setFy = useStore(s => s.setFy)
  const portalCo = useStore(s => s.portalCo); const setPortalCo = useStore(s => s.setPortalCo)
  const switchPortal = useStore(s => s.switchPortal)
  const nav = useNavigate()
  const [bell, setBell] = useState(false)
  const [help, setHelp] = useState(false)
  const roleLabel = session.role === 'management' ? 'Managing Partner' : session.role === 'employee' ? 'Senior Associate' : 'Client'
  const mine = clients.filter(c => c.groupId === session.groupId)
  const pill = (label: ReactNode, open: boolean, icon?: ReactNode) => <div className="pill-select">{icon}<span className="pill-label">{label}</span><ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: '.15s' }} /></div>
  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={openMenu}><MenuIcon size={18} /></button>
      <GlobalSearch />
      <div className="topbar-spacer" />

      <div className="top-filters">
      {session.role === 'client' ? (
        <div className="tf"><Menu width={300} trigger={o => pill(portalCo === 'all' ? 'Meridian Group' : clients.find(c => c.id === portalCo)?.name, o, <Building2 size={15} />)}>
          {close => <><div className="menu-head">Your companies</div>
            <MenuItem active={portalCo === 'all'} sub={`${mine.length} companies`} onClick={() => { setPortalCo('all'); close() }}>All companies in Meridian Group</MenuItem>
            {mine.map(c => <MenuItem key={c.id} active={portalCo === c.id} sub={c.entity} onClick={() => { setPortalCo(c.id); close() }}>{c.name}</MenuItem>)}</>}
        </Menu></div>
      ) : (
        <div className="tf"><Menu width={300} trigger={o => pill(office === 'all' ? BRAND.firm : `${BRAND.short} · ${office}`, o, <Building2 size={15} />)}>
          {close => <><div className="menu-head">Office / entity</div>
            <MenuItem active={office === 'all'} sub={`${clients.length} clients · group view`} onClick={() => { setOffice('all'); close() }}>All offices</MenuItem>
            {OFFICES.map(o => <MenuItem key={o} active={office === o} sub={`${clients.filter(c => officeOf(c) === o).length} clients`} onClick={() => { setOffice(o); close() }}>{o}</MenuItem>)}</>}
        </Menu></div>
      )}

      {session.role !== 'client' && (
        <div className="tf tf-sm"><Menu width={230} trigger={o => pill(`FY ${fy}`, o)}>
          {close => <><div className="menu-head">Financial year</div>
            {[...FYS].reverse().map(y => <MenuItem key={y} active={fy === y} sub={y === 2026 ? 'Current year' : y < 2026 ? 'Archive · read-only' : 'Planning'} onClick={() => { setFy(y); close() }}>FY {y}</MenuItem>)}</>}
        </Menu></div>
      )}

      <div className="tf tf-role"><Menu width={250} trigger={() => <div className="pill" style={{ cursor: 'pointer', color: 'var(--text)' }}><span className="pill-label">{roleLabel}</span><ChevronDown size={14} /></div>}>
        {close => <><div className="menu-head">Switch demo portal</div>
          {(['management', 'employee', 'client'] as Role[]).map(r => <MenuItem key={r} active={session.role === r} sub={DEMO_USERS[r].title} onClick={() => { close(); if (r !== session.role) { switchPortal(r); nav(r === 'client' ? '/portal' : '/dashboard') } }}>{DEMO_USERS[r].label} portal</MenuItem>)}</>}
      </Menu></div>
      </div>

      <button className="icon-btn hide-m" title="Compliance calendar" onClick={() => nav(session.role === 'client' ? '/portal/deadlines' : '/compliance')}><CalendarDays size={17} /></button>
      <div className="bell-wrap" style={{ position: 'relative' }}>
        <button className="icon-btn" title="Notifications" onClick={() => setBell(b => !b)}><Bell size={17} />{notices.length > 0 && <span className="dot" />}</button>
        {bell && (
          <div className="card menu bell-menu" style={{ right: 0, width: 360, padding: 0 }}>
            <div className="card-head"><h3>Notifications</h3><button className="btn xs" onClick={clear}>Mark all read</button></div>
            {notices.length === 0 ? <div className="empty">You're all caught up.</div> : notices.map(n => (
              <div key={n.id} className="list-item" style={{ cursor: 'pointer', alignItems: 'flex-start' }} onClick={() => { setBell(false); n.link && session.role !== 'client' && nav(n.link) }}>
                <span className={`dot-s ${n.tone}`} style={{ marginTop: 6 }} /><div><div className="t" style={{ fontSize: 13 }}>{n.text}</div><div className="s">{n.time}</div></div>
              </div>))}
          </div>
        )}
      </div>
      <button className="icon-btn hide-m" title="Help & shortcuts" onClick={() => setHelp(true)}><HelpCircle size={17} /></button>
      <Menu width={250} trigger={() => <button className="icon-btn" style={{ borderRadius: '50%', padding: 0, border: 0 }}><Avatar name={session.name} /></button>}>
        {close => <><div style={{ padding: '8px 10px' }}><div className="bold">{session.name}</div><div className="small muted">{session.email}</div></div><div className="menu-sep" />
          <div className="menu-head">Switch demo portal</div>
          {(['management', 'employee', 'client'] as Role[]).map(r => <MenuItem key={r} active={session.role === r} sub={DEMO_USERS[r].title} onClick={() => { close(); if (r !== session.role) { switchPortal(r); nav(r === 'client' ? '/portal' : '/dashboard') } }}>{DEMO_USERS[r].label} portal</MenuItem>)}
          <div className="menu-sep" />
          <MenuItem icon={<CalendarDays size={15} />} onClick={() => { close(); nav(session.role === 'client' ? '/portal/deadlines' : '/compliance') }}>Compliance calendar</MenuItem>
          <MenuItem icon={<HelpCircle size={15} />} onClick={() => { close(); setHelp(true) }}>Help & shortcuts</MenuItem>
          <MenuItem icon={<LogOut size={15} />} onClick={() => { close(); askSignOut(true) }}>Sign out</MenuItem></>}
      </Menu>
      {help && <HelpModal onClose={() => setHelp(false)} />}
    </header>
  )
}

function SignOutDialog() {
  const open = useStore(s => s.signOutOpen)
  const ask = useStore(s => s.askSignOut)
  const logout = useStore(s => s.logout)
  const session = useStore(s => s.session)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!open) setBusy(false) }, [open])
  if (!open || !session) return null
  const go = () => { setBusy(true); setTimeout(logout, 600) }
  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && !busy && ask(false)} onKeyDown={e => e.key === 'Escape' && !busy && ask(false)}>
      <div className="modal" style={{ maxWidth: 420, textAlign: 'center' }} role="alertdialog" aria-modal="true" aria-labelledby="so-title">
        <div className="modal-body" style={{ padding: '32px 28px 22px' }}>
          <div className="success-mark" style={{ background: '#fdf3e1', color: 'var(--amber)', margin: '0 auto 16px' }}><LogOut size={28} /></div>
          <h3 id="so-title" style={{ fontSize: 19 }}>Sign out of {BRAND.name}?</h3>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 13.5 }}>You’re signed in as <b>{session.name}</b>.<br />You’ll need your email and a new code to sign back in.</p>
          <div className="callout" style={{ marginTop: 16, textAlign: 'left', fontSize: 12.5 }}>This is a demo build — any changes you made on screen will be lost.</div>
        </div>
        <div className="modal-foot" style={{ justifyContent: 'center', gap: 12 }}>
          <button className="btn" style={{ minWidth: 120 }} onClick={() => ask(false)} disabled={busy} autoFocus>Stay signed in</button>
          <button className="btn primary" style={{ minWidth: 120 }} onClick={go} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </div>
    </div>
  )
}

function FyBanner() {
  const fy = useStore(s => s.fy); const setFy = useStore(s => s.setFy); const role = useStore(s => s.session!.role)
  if (fy === 2026 || role === 'client') return null
  return <div className="banner"><b>FY {fy}</b><span>{fy < 2026 ? 'Archive view — revenue charts and the compliance calendar show this year. Live work queues stay on the current year.' : 'Planning view — future deadlines and projected billing. Live work queues stay on the current year.'}</span><button className="btn xs" style={{ marginLeft: 'auto' }} onClick={() => setFy(2026)}>Back to FY 2026</button></div>
}

export default function Shell() {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { scroller.current?.scrollTo(0, 0) }, [loc.pathname])
  return (
    <div className="app">
      <Sidebar open={open} close={() => setOpen(false)} />
      {open && <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 30 }} onClick={() => setOpen(false)} />}
      <div className="main">
        <Topbar openMenu={() => setOpen(true)} />
        <FyBanner />
        <div className="content" ref={scroller}><div className="container"><Outlet /></div></div>
      </div>
      <Toasts />
      <SignOutDialog />
    </div>
  )
}
