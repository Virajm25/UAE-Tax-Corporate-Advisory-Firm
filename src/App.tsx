import { ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useStore } from './store/store'
import { Role } from './data/seed'
import Shell from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/management/Dashboard'
import { ClientsPage, ClientDetail, ContactsPage, GroupsPage, LeadsPage } from './pages/management/Clients'
import { EngagementsPage, TasksPage, TeamWorkPage, ReviewsPage, WorkspacePage } from './pages/management/Work'
import { DocumentsPage, CredentialsPage } from './pages/management/Docs'
import { CompliancePage } from './pages/management/Compliance'
import { QuotationsPage, LettersPage, BillingPage } from './pages/management/Commercial'
import SignaturesPage from './pages/management/Signatures'
import { KycPage } from './pages/management/Risk'
import { AutomationPage, GreetingsPage } from './pages/management/Comms'
import { HRPage } from './pages/management/HR'
import { ReportsPage, SettingsPage } from './pages/management/Admin'
import { PortalHome, PortalWork, PortalDeadlines, PortalDocuments, PortalAgreements, PortalInvoices } from './pages/client/Portal'

const home = (r: Role) => (r === 'client' ? '/portal' : '/dashboard')

function Gate({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const s = useStore(x => x.session)
  if (!s) return <Navigate to="/login" replace />
  if (!allow.includes(s.role)) return <Navigate to={home(s.role)} replace />
  return <>{children}</>
}
const M: Role[] = ['management'], S: Role[] = ['management', 'employee'], C: Role[] = ['client']

export default function App() {
  const session = useStore(s => s.session)
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={session ? <Navigate to={home(session.role)} replace /> : <Login />} />
        <Route element={session ? <Shell /> : <Navigate to="/login" replace />}>
          <Route path="/" element={<Navigate to={session ? home(session.role) : '/login'} replace />} />
          <Route path="/dashboard" element={<Gate allow={S}>{session?.role === 'management' ? <Dashboard /> : <WorkspacePage />}</Gate>} />
          <Route path="/workspace" element={<Gate allow={M}><WorkspacePage /></Gate>} />
          <Route path="/clients" element={<Gate allow={S}><ClientsPage /></Gate>} />
          <Route path="/clients/:id" element={<Gate allow={S}><ClientDetail /></Gate>} />
          <Route path="/groups" element={<Gate allow={M}><GroupsPage /></Gate>} />
          <Route path="/contacts" element={<Gate allow={M}><ContactsPage /></Gate>} />
          <Route path="/leads" element={<Gate allow={M}><LeadsPage /></Gate>} />
          <Route path="/engagements" element={<Gate allow={S}><EngagementsPage /></Gate>} />
          <Route path="/tasks" element={<Gate allow={S}><TasksPage /></Gate>} />
          <Route path="/team" element={<Gate allow={M}><TeamWorkPage /></Gate>} />
          <Route path="/reviews" element={<Gate allow={S}><ReviewsPage /></Gate>} />
          <Route path="/documents" element={<Gate allow={S}><DocumentsPage /></Gate>} />
          <Route path="/credentials" element={<Gate allow={S}><CredentialsPage /></Gate>} />
          <Route path="/compliance" element={<Gate allow={S}><CompliancePage /></Gate>} />
          <Route path="/kyc" element={<Gate allow={M}><KycPage /></Gate>} />
          <Route path="/quotations" element={<Gate allow={M}><QuotationsPage /></Gate>} />
          <Route path="/letters" element={<Gate allow={M}><LettersPage /></Gate>} />
          <Route path="/signatures" element={<Gate allow={M}><SignaturesPage /></Gate>} />
          <Route path="/billing" element={<Gate allow={M}><BillingPage /></Gate>} />
          <Route path="/automation" element={<Gate allow={M}><AutomationPage /></Gate>} />
          <Route path="/greetings" element={<Gate allow={M}><GreetingsPage /></Gate>} />
          <Route path="/hr" element={<Gate allow={S}><HRPage /></Gate>} />
          <Route path="/reports" element={<Gate allow={M}><ReportsPage /></Gate>} />
          <Route path="/settings" element={<Gate allow={M}><SettingsPage /></Gate>} />
          <Route path="/portal" element={<Gate allow={C}><PortalHome /></Gate>} />
          <Route path="/portal/work" element={<Gate allow={C}><PortalWork /></Gate>} />
          <Route path="/portal/deadlines" element={<Gate allow={C}><PortalDeadlines /></Gate>} />
          <Route path="/portal/documents" element={<Gate allow={C}><PortalDocuments /></Gate>} />
          <Route path="/portal/agreements" element={<Gate allow={C}><PortalAgreements /></Gate>} />
          <Route path="/portal/invoices" element={<Gate allow={C}><PortalInvoices /></Gate>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
