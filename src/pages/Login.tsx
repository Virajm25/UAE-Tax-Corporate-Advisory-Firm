import { useState, useRef, useEffect, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Lock, ArrowLeft, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { DEMO_OTP, DEMO_USERS, roleForEmail, useStore } from '../store/store'
import { Role } from '../data/seed'
import { BRAND, Logo } from '../components/Layout'
import { cx } from '../lib/utils'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const EMPTY = ['', '', '', '', '', '']
const MAX_TRIES = 5

type Step = 'email' | 'otp' | 'verified'

export default function Login() {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [emailErr, setEmailErr] = useState('')
  const [otp, setOtp] = useState<string[]>(EMPTY)
  const [otpErr, setOtpErr] = useState('')
  const [tries, setTries] = useState(0)
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)
  const [role, setRole] = useState<Role | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const vals = useRef<string[]>([...EMPTY])
  const login = useStore(s => s.login)
  const toast = useStore(s => s.toast)
  const nav = useNavigate()

  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn(n => n - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const resetOtp = () => { vals.current = [...EMPTY]; setOtp([...EMPTY]) }

  /* ---- step 1: email ---- */
  const submitEmail = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const v = email.trim().toLowerCase()
    if (!v) return setEmailErr('Please enter your work email.')
    if (!EMAIL_RE.test(v)) return setEmailErr('That doesn’t look like a valid email address.')
    setBusy(true); setEmailErr('')
    await sleep(650)
    const r = roleForEmail(v)
    setBusy(false)
    if (!r) return setEmailErr('We couldn’t find a workspace linked to this email. Check the address or contact your administrator.')
    setRole(r); setTries(0); setOtpErr(''); resetOtp(); setResendIn(30); setStep('otp')
    setTimeout(() => refs.current[0]?.focus(), 80)
  }

  /* ---- step 2: otp ---- */
  const verify = async (code: string) => {
    if (busy) return
    setBusy(true); setOtpErr('')
    await sleep(600)
    if (code === DEMO_OTP) { setBusy(false); setStep('verified'); return }
    const used = tries + 1
    setTries(used); setBusy(false); setShake(true); setTimeout(() => setShake(false), 450)
    if (used >= MAX_TRIES) {
      setStep('email'); setEmailErr('Too many incorrect codes. Please request a new code.'); resetOtp(); return
    }
    setOtpErr(`Incorrect code. ${MAX_TRIES - used} attempt${MAX_TRIES - used === 1 ? '' : 's'} left.`)
    resetOtp(); setTimeout(() => refs.current[0]?.focus(), 60)
  }
  const setDigit = (i: number, v: string) => {
    if (busy) return
    const ds = v.replace(/\D/g, '').split('')
    if (ds.length === 0) { vals.current[i] = ''; setOtp([...vals.current]); return }
    let k = i
    for (const c of ds) { if (k > 5) break; vals.current[k++] = c }
    setOtp([...vals.current]); setOtpErr('')
    refs.current[Math.min(k, 5)]?.focus()
    if (vals.current.every(Boolean)) setTimeout(() => verify(vals.current.join('')), 120)
  }
  const submitOtp = () => {
    const code = vals.current.join('')
    if (code.length < 6) { setOtpErr('Enter all 6 digits of your code.'); setShake(true); setTimeout(() => setShake(false), 450); return }
    verify(code)
  }
  const resend = () => { if (resendIn > 0) return; resetOtp(); setOtpErr(''); setResendIn(30); toast('A new code has been sent'); refs.current[0]?.focus() }

  /* ---- step 3: continue ---- */
  const proceed = async () => {
    if (!role || busy) return
    setBusy(true); await sleep(500)
    login(role); nav(role === 'client' ? '/portal' : '/dashboard', { replace: true })
  }

  const user = role ? DEMO_USERS[role] : null
  const back = () => { setStep('email'); setOtpErr(''); resetOtp(); setBusy(false) }

  return (
    <div className="login">
      <div className="login-hero">
        <div className="ring" style={{ width: 640, height: 640, left: '20%', top: '16%' }} />
        <div className="ring" style={{ width: 420, height: 420, left: '34%', top: '30%' }} />
        <div className="ring" style={{ width: 880, height: 880, left: '8%', top: '2%' }} />
        <div className="orb" />
        <div className="row" style={{ gap: 14 }}>
          <Logo size={44} />
          <div><div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>{BRAND.name}</div><div style={{ fontSize: 10, letterSpacing: '.18em', textTransform: 'uppercase', color: '#8c9ab0', fontWeight: 600 }}>{BRAND.tag}</div></div>
        </div>
        <div>
          <div className="eyebrow" style={{ color: '#c8a766' }}>Live visibility across your firm</div>
          <h1 className="hero-title">Every Client.<span>Every Deadline.</span></h1>
          <p className="hero-copy">One live dashboard for clients, compliance deadlines, teams, quotations and collections across your UAE tax and advisory firm — so nothing slips through.</p>
        </div>
        <div className="hero-feats">
          <div><b>VAT · CT · AML</b>UAE regulatory calendar</div>
          <div><b>3 portals</b>Partner, staff & client</div>
          <div><b>MFA + audit log</b>Secure by default</div>
        </div>
      </div>

      <div className="login-panel">
        <div className="login-box">
          <div className="login-mobile-brand"><Logo size={36} /><div><b>{BRAND.name}</b><span>{BRAND.tag}</span></div></div>
          <div className="eyebrow">Welcome to {BRAND.name}</div>

          {step === 'email' && (
            <div key="email" className="step-in">
              <h2>Sign in to your workspace</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Enter your work email and we’ll send you a one-time code.</p>
              <form onSubmit={submitEmail} noValidate className="stack" style={{ gap: 16, marginTop: 28 }}>
                <div className="field">
                  <label htmlFor="email">Work email</label>
                  <input id="email" className={cx('input', emailErr && 'invalid')} type="email" autoFocus autoComplete="username" placeholder="name@company.com" value={email} disabled={busy}
                    onChange={e => { setEmail(e.target.value); setEmailErr('') }} aria-invalid={!!emailErr} />
                  {emailErr && <div className="field-err"><AlertCircle size={14} />{emailErr}</div>}
                </div>
                <button className="btn primary" style={{ height: 46, fontSize: 14 }} type="submit" disabled={busy}>
                  {busy ? <><Loader2 size={16} className="spin" /> Sending code…</> : <>Send code <ArrowRight size={16} /></>}
                </button>
              </form>
            </div>
          )}

          {step === 'otp' && (
            <div key="otp" className="step-in">
              <h2>Enter your code</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>We sent a 6-digit code to <b>{email.trim()}</b>.</p>
              <div className="stack" style={{ marginTop: 28, gap: 16 }}>
                <div className={cx('otp', shake && 'shake')}>{otp.map((v, i) => (
                  <input key={i} ref={el => (refs.current[i] = el)} inputMode="numeric" autoComplete="one-time-code" value={v} maxLength={6} disabled={busy} aria-label={`Digit ${i + 1}`}
                    className={cx(otpErr && 'invalid')} onChange={e => setDigit(i, e.target.value)}
                    onKeyDown={e => { if (e.key === 'Backspace' && !v && i > 0) refs.current[i - 1]?.focus(); if (e.key === 'Enter') submitOtp() }}
                    onPaste={e => { const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6); if (t.length === 6) { e.preventDefault(); vals.current = t.split(''); setOtp(t.split('')); setOtpErr(''); setTimeout(() => verify(t), 120) } }} />
                ))}</div>
                {otpErr && <div className="field-err" style={{ marginTop: -6 }}><AlertCircle size={14} />{otpErr}</div>}
                <button className="btn primary" style={{ height: 46 }} onClick={submitOtp} disabled={busy}>{busy ? <><Loader2 size={16} className="spin" /> Verifying…</> : 'Verify code'}</button>
                <div className="row between small">
                  <button className="btn ghost sm" onClick={back} disabled={busy}><ArrowLeft size={14} /> Change email</button>
                  <button className="btn ghost sm" onClick={resend} disabled={resendIn > 0 || busy}>{resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}</button>
                </div>
                <div className="callout blue">Demo build: the code is always <b>{DEMO_OTP}</b>.</div>
              </div>
            </div>
          )}

          {step === 'verified' && user && (
            <div key="ok" className="step-in">
              <div className="success-mark"><CheckCircle2 size={34} /></div>
              <h2 style={{ marginTop: 18 }}>You’re verified</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Welcome back, <b>{user.name}</b>. You’re signing in to the <b>{user.label.toLowerCase()}</b> portal.</p>
              <div className="stack" style={{ marginTop: 28, gap: 12 }}>
                <button className="btn gold" style={{ height: 48, fontSize: 14 }} onClick={proceed} disabled={busy} autoFocus>
                  {busy ? <><Loader2 size={16} className="spin" /> Opening your workspace…</> : <>Continue to {role === 'client' ? 'your portal' : 'dashboard'} <ArrowRight size={16} /></>}
                </button>
                <button className="btn ghost" onClick={back} disabled={busy}>Not you? Use a different email</button>
              </div>
            </div>
          )}

          <div className="row" style={{ marginTop: 32, gap: 18, color: 'var(--muted)', fontSize: 12, flexWrap: 'wrap' }}>
            <span className="row" style={{ gap: 6 }}><ShieldCheck size={14} color="var(--gold-dark)" />MFA enforced</span>
            <span className="row" style={{ gap: 6 }}><Lock size={14} color="var(--gold-dark)" />UAE PDPL aligned</span>
            <span className="row" style={{ gap: 6 }}>Every action audit-logged</span>
          </div>
          <p className="faint small" style={{ marginTop: 18 }}>Demo build · all data on screen is fictitious. No backend is connected.</p>
        </div>
      </div>
    </div>
  )
}
