import { useState } from 'react'
import { ShieldCheck, AlertTriangle, UserCheck, RefreshCw } from 'lucide-react'
import { Badge, Callout, Card, DataTable, FilterSelect, Kpi, Modal, PageHeader, Progress } from '../../components/ui'
import { useStore, useScope } from '../../store/store'
import { Kyc, clients, clientName, kyc } from '../../data/seed'
import { daysFromToday, fmtDate } from '../../lib/utils'

const reviewState = (k: Kyc) => !k.docsComplete ? 'Incomplete' : daysFromToday(k.nextReview) < 0 ? 'Overdue' : daysFromToday(k.nextReview) <= 60 ? 'Review Due' : 'Current'

export function KycPage() {
  const toast = useStore(s => s.toast)
  const log = useStore(s => s.log)
  const [rating, setRating] = useState(''); const [st, setSt] = useState('')
  const [sel, setSel] = useState<Kyc | null>(null)
  const inScope = useScope()
  const rows = kyc.filter(k => inScope(k.clientId) && (!rating || k.rating === rating) && (!st || reviewState(k) === st))
  return (
    <>
      <PageHeader title="KYC & AML" sub="Client verification, UBO checks, risk assessment and periodic reviews aligned to UAE AML/CFT requirements" />
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Kpi onClick={() => { setRating('High'); setSt('') }} label="High-risk clients" value={kyc.filter(k => k.rating === 'High').length} sub="Enhanced due diligence" warn />
        <Kpi onClick={() => { setRating(''); setSt('Overdue') }} label="Reviews overdue" value={kyc.filter(k => reviewState(k) === 'Overdue').length} sub="Escalated to MLRO" warn />
        <Kpi onClick={() => { setRating(''); setSt('Review Due') }} label="Reviews due in 60 days" value={kyc.filter(k => reviewState(k) === 'Review Due').length} />
        <Kpi onClick={() => { setRating('High'); setSt('') }} label="PEP matches" value={kyc.filter(k => k.pep).length} sub="Screened weekly" />
      </div>
      <Callout icon={<ShieldCheck size={18} />}>Risk-based review cycle: <b>High 12 months · Medium 24 months · Low 36 months</b>. Cycles are configurable under Settings → Regulatory rules.</Callout>
      <Card flush className="mt">
        <DataTable rows={rows} rowKey={k => k.clientId} pageSize={12} onRow={setSel} searchText={k => clientName(k.clientId)} initialSort={{ key: 's', dir: 'desc' }}
          filters={<><FilterSelect label="All risk ratings" value={rating} onChange={setRating} options={['Low', 'Medium', 'High']} /><FilterSelect label="All review states" value={st} onChange={setSt} options={['Current', 'Review Due', 'Overdue', 'Incomplete']} /></>}
          cols={[
            { key: 'c', header: 'Client', sort: k => clientName(k.clientId), render: k => <span className="cell-main">{clientName(k.clientId)}</span> },
            { key: 'r', header: 'Risk', sort: k => k.rating, render: k => <Badge>{k.rating}</Badge> },
            { key: 's', header: 'Score', sort: k => k.score, width: 130, render: k => <div><Progress value={k.score} tone={k.score > 65 ? 'red' : k.score > 35 ? 'amber' : 'green'} /><div className="cell-sub">{k.score}/100</div></div> },
            { key: 'd', header: 'CDD level', render: k => <Badge>{k.cdd}</Badge> },
            { key: 'p', header: 'PEP / sanctions', render: k => <div>{k.pep ? <Badge tone="red">PEP match</Badge> : <Badge tone="green">Clear</Badge>}<div className="cell-sub">Screened {fmtDate(k.sanctions)}</div></div> },
            { key: 'u', header: 'UBO verified', render: k => k.uboVerified ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Pending</Badge> },
            { key: 'n', header: 'Next review', sort: k => k.nextReview, render: k => <div>{fmtDate(k.nextReview)}<div><Badge>{reviewState(k)}</Badge></div></div> },
          ]} />
      </Card>
      {sel && (
        <Modal wide title={`KYC file — ${clientName(sel.clientId)}`} onClose={() => setSel(null)} footer={<><button className="btn" onClick={() => { toast('Sanctions & PEP screening re-run — no new matches'); log('Re-ran screening', clientName(sel.clientId)) }}><RefreshCw size={14} /> Re-screen</button><button className="btn primary" onClick={() => { toast('Periodic review completed and next date scheduled'); setSel(null) }}><UserCheck size={14} /> Complete review</button></>}>
          <div className="grid g2">
            <div><h4 style={{ marginBottom: 10 }}>Risk assessment</h4>
              <dl className="kv"><dt>Rating</dt><dd><Badge>{sel.rating}</Badge></dd><dt>Score</dt><dd>{sel.score}/100</dd><dt>CDD</dt><dd>{sel.cdd}</dd><dt>Last review</dt><dd>{fmtDate(sel.lastReview)}</dd><dt>Next review</dt><dd>{fmtDate(sel.nextReview)}</dd></dl></div>
            <div><h4 style={{ marginBottom: 10 }}>Checklist</h4>
              {[['Identification documents on file', sel.docsComplete], ['UBO register verified', sel.uboVerified], ['Sanctions screening clear', true], ['PEP status assessed', !sel.pep], ['Source of funds documented', sel.rating !== 'High']].map(([t, ok]) => <div key={t as string} className="row" style={{ padding: '6px 0' }}>{ok ? <ShieldCheck size={16} color="#238a5e" /> : <AlertTriangle size={16} color="#c9801a" />}<span>{t as string}</span></div>)}
            </div>
          </div>
          <h4 style={{ margin: '18px 0 8px' }}>Beneficial owners & directors</h4>
          <table className="t"><thead><tr><th>Name</th><th>Role</th><th>Nationality</th><th>Share</th></tr></thead><tbody>{clients.find(c => c.id === sel.clientId)!.people.map(p => <tr key={p.name}><td className="cell-main">{p.name}</td><td>{p.role}</td><td>{p.nationality}</td><td>{p.share}%{p.ubo && ' · UBO'}</td></tr>)}</tbody></table>
        </Modal>
      )}
    </>
  )
}
