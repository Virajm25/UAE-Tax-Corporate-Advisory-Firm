import { DragEvent, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Upload, Trash2, Pencil, PenTool, AlertCircle, ImageUp, X } from 'lucide-react'
import { Badge, Card, Field, Modal, PageHeader } from '../../components/ui'
import { useStore } from '../../store/store'
import { empName } from '../../data/seed'
import { fmtDate } from '../../lib/utils'

const MAX_BYTES = 4 * 1024 * 1024
const OK_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']

const readDataUrl = (file: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('read')); r.readAsDataURL(file) })
const loadImage = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = src })

/** Turns an uploaded scan/photo into a compact PNG, optionally making the paper background transparent. */
export async function processSignatureFile(file: File, removeBg: boolean): Promise<string> {
  const url = await readDataUrl(file)
  if (file.type === 'image/svg+xml') return url
  const img = await loadImage(url)
  const scale = Math.min(1, 640 / img.width)
  const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale))
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const ctx = cv.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  if (removeBg) {
    const d = ctx.getImageData(0, 0, w, h); const px = d.data
    for (let i = 0; i < px.length; i += 4) {
      const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
      if (lum > 232) px[i + 3] = 0
      else if (lum > 185) px[i + 3] = Math.round(px[i + 3] * ((232 - lum) / 47))
    }
    ctx.putImageData(d, 0, 0)
  }
  return cv.toDataURL('image/png')
}

export function SignatureImg({ src, height = 64, alt }: { src: string; height?: number; alt: string }) {
  return <img src={src} alt={alt} style={{ height, maxWidth: '100%', objectFit: 'contain', display: 'block' }} draggable={false} />
}

function SignatureModal({ edit, onClose }: { edit?: { id: string; name: string; title: string; image: string }; onClose: () => void }) {
  const add = useStore(s => s.addSignature)
  const update = useStore(s => s.updateSignature)
  const [name, setName] = useState(edit?.name ?? '')
  const [title, setTitle] = useState(edit?.title ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [image, setImage] = useState(edit?.image ?? '')
  const [removeBg, setRemoveBg] = useState(true)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [err, setErr] = useState<{ name?: string; image?: string }>({})
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) return
    let live = true
    setBusy(true)
    processSignatureFile(file, removeBg).then(u => { if (live) { setImage(u); setErr(e => ({ ...e, image: undefined })) } }).catch(() => live && setErr(e => ({ ...e, image: 'We couldn’t read that image. Try a PNG or JPG.' }))).finally(() => live && setBusy(false))
    return () => { live = false }
  }, [file, removeBg])

  const pick = (f?: File | null) => {
    if (!f) return
    if (!OK_TYPES.includes(f.type)) return setErr(e => ({ ...e, image: 'Please upload a PNG, JPG, WEBP or SVG image.' }))
    if (f.size > MAX_BYTES) return setErr(e => ({ ...e, image: 'That file is larger than 4 MB. Please upload a smaller image.' }))
    setErr(e => ({ ...e, image: undefined })); setFile(f)
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]) }
  const save = () => {
    const e: typeof err = {}
    if (!name.trim()) e.name = 'Enter the name of the person this signature belongs to.'
    if (!image) e.image = 'Upload the signature image.'
    setErr(e); if (e.name || e.image) return
    if (edit) update(edit.id, { name: name.trim(), title: title.trim() })
    else add({ name: name.trim(), title: title.trim(), image })
    onClose()
  }
  return (
    <Modal title={edit ? 'Edit signature' : 'Create signature'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save} disabled={busy}>{edit ? 'Save changes' : 'Save signature'}</button></>}>
      <div className="stack" style={{ gap: 16 }}>
        <Field label="Name of the person *">
          <input className={`input${err.name ? ' invalid' : ''}`} autoFocus value={name} onChange={e => { setName(e.target.value); setErr(x => ({ ...x, name: undefined })) }} placeholder="e.g. Hitesh Bafana" />
          {err.name && <div className="field-err"><AlertCircle size={14} />{err.name}</div>}
        </Field>
        <Field label="Designation (optional)"><input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Managing Partner" /></Field>
        {!edit && (
          <div className="field">
            <label>Signature image *</label>
            <div className={`sig-drop${drag ? ' drag' : ''}${err.image ? ' invalid' : ''}`} onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}>
              {image ? (
                <div className="sig-preview"><SignatureImg src={image} alt="Signature preview" height={90} /></div>
              ) : (
                <div className="muted" style={{ textAlign: 'center' }}><ImageUp size={26} /><div style={{ marginTop: 6, fontSize: 13 }}>Drag & drop a signature here, or use the button below</div><div className="small faint">PNG, JPG, WEBP or SVG · up to 4 MB</div></div>
              )}
              <div className="row" style={{ justifyContent: 'center', gap: 10, marginTop: 12 }}>
                <button type="button" className="btn gold sm" onClick={() => input.current?.click()} disabled={busy}><Upload size={14} /> {image ? 'Replace image' : 'Upload signature'}</button>
                {image && <button type="button" className="btn sm" onClick={() => { setImage(''); setFile(null); if (input.current) input.current.value = '' }}><X size={14} /> Remove</button>}
              </div>
              <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={e => pick(e.target.files?.[0])} />
            </div>
            {err.image && <div className="field-err"><AlertCircle size={14} />{err.image}</div>}
            {file && file.type !== 'image/svg+xml' && (
              <label className="row small" style={{ marginTop: 10, cursor: 'pointer' }}><input type="checkbox" checked={removeBg} onChange={e => setRemoveBg(e.target.checked)} />Remove the white paper background (keeps only the ink)</label>
            )}
          </div>
        )}
        {edit && <div className="sig-preview"><SignatureImg src={edit.image} alt={edit.name} height={80} /></div>}
      </div>
    </Modal>
  )
}

export default function SignaturesPage() {
  const sigs = useStore(s => s.signatures)
  const letters = useStore(s => s.letters)
  const remove = useStore(s => s.removeSignature)
  const [sp, setSp] = useSearchParams()
  const [creating, setCreating] = useState(sp.get('new') === '1')
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  useEffect(() => { if (sp.get('new')) setSp({}, { replace: true }) }, [])
  const used = (id: string) => letters.filter(l => l.signatureIds?.includes(id)).length
  const ed = sigs.find(s => s.id === editing)
  const del = sigs.find(s => s.id === deleting)
  return (
    <>
      <PageHeader title="Signatures" sub="Authorised signatories for the firm — upload once, then attach them to engagement letters and proposals">
        <button className="btn primary sm" onClick={() => setCreating(true)}><Plus size={14} /> Create signature</button>
      </PageHeader>
      {sigs.length === 0 ? (
        <Card><div className="empty"><PenTool size={30} /><div style={{ marginTop: 8 }}>No signatures yet.</div><button className="btn primary sm" style={{ marginTop: 12 }} onClick={() => setCreating(true)}><Plus size={14} /> Create signature</button></div></Card>
      ) : (
        <div className="grid g3">
          {sigs.map(s => (
            <div className="card sig-card" key={s.id}>
              <div className="sig-pad"><SignatureImg src={s.image} alt={`Signature of ${s.name}`} height={84} /><span className="sig-x">✕</span></div>
              <div className="sig-body">
                <div className="row between"><div><div className="bold">{s.name}</div><div className="small muted">{s.title || 'No designation'}</div></div>{s.builtin && <Badge tone="blue" dot={false}>Partner</Badge>}</div>
                <div className="small muted" style={{ marginTop: 10 }}>Added {fmtDate(s.createdAt)} by {empName(s.createdBy)}</div>
                <div className="small muted">Attached to <b>{used(s.id)}</b> engagement letter{used(s.id) === 1 ? '' : 's'}</div>
                <div className="row" style={{ marginTop: 14, gap: 8 }}>
                  <button className="btn xs" onClick={() => setEditing(s.id)}><Pencil size={12} /> Edit</button>
                  <button className="btn xs danger" onClick={() => setDeleting(s.id)}><Trash2 size={12} /> Delete</button>
                </div>
              </div>
            </div>
          ))}
          <button className="card sig-card sig-new" onClick={() => setCreating(true)}><div className="sig-pad" style={{ border: '1.5px dashed var(--border-strong)', margin: 14, borderRadius: 10, height: 100 }}><Plus size={26} color="#9c7c3f" /></div><div className="sig-body" style={{ textAlign: 'center' }}><div className="bold">Create signature</div><div className="small muted">Add a new authorised signatory</div></div></button>
        </div>
      )}
      {creating && <SignatureModal onClose={() => setCreating(false)} />}
      {ed && <SignatureModal edit={ed} onClose={() => setEditing(null)} />}
      {del && (
        <Modal title="Delete signature?" onClose={() => setDeleting(null)} footer={<><button className="btn" onClick={() => setDeleting(null)}>Keep it</button><button className="btn danger" onClick={() => { remove(del.id); setDeleting(null) }}>Delete signature</button></>}>
          <p style={{ marginTop: 0 }}>You’re about to delete the signature of <b>{del.name}</b>.{used(del.id) > 0 && <> It will also be removed from <b>{used(del.id)}</b> engagement letter{used(del.id) === 1 ? '' : 's'}.</>}</p>
          <p className="muted" style={{ marginBottom: 0 }}>This can’t be undone.</p>
        </Modal>
      )}
    </>
  )
}

/** Pick one or more saved signatures (used on engagement letters and quotations). */
export function SignaturePicker({ value, onChange, multi = true }: { value: string[]; onChange: (ids: string[]) => void; multi?: boolean }) {
  const sigs = useStore(s => s.signatures)
  if (!sigs.length) return <div className="small muted">No signatures saved yet — create one under Commercial → Signatures.</div>
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(x => x !== id) : multi ? [...value, id] : [id])
  return (
    <div className="sig-pick">
      {sigs.map(s => (
        <button type="button" key={s.id} className={`sig-opt${value.includes(s.id) ? ' on' : ''}`} onClick={() => toggle(s.id)} aria-pressed={value.includes(s.id)}>
          <span className="th"><SignatureImg src={s.image} alt="" height={36} /></span>
          <span><span className="bold" style={{ display: 'block', fontSize: 13 }}>{s.name}</span><span className="small muted">{s.title || 'Signatory'}</span></span>
        </button>
      ))}
    </div>
  )
}
