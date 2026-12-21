import { Suspense, lazy, useState } from 'react'
import { ArrowRight, BarChart3, Eye, EyeOff, FileScan, Lightbulb, Loader2, Lock, Mail, ShieldCheck, TrendingDown, User, Zap } from 'lucide-react'
import { useAuth } from '../state/AuthContext'
import { cx } from '../components/ui'
import { LanguageSwitcher, useT } from '../i18n'
import { ListenButton } from '../i18n/Listen'

const AuthScene3D = lazy(() => import('../components/Hero3D').then((m) => ({ default: m.AuthScene3D })))

const FEATURES = [
  [FileScan, 'Scan any bill', 'Upload a PDF or photo — OCR reads it in your browser.'],
  [BarChart3, 'See where it goes', 'Appliance-wise usage, trends and anomaly alerts.'],
  [Lightbulb, 'Save every month', 'Predictions and recommendations from your own data.'],
]

function strength(p) {
  let s = 0
  if (p.length >= 8) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p)) s++
  return s
}

function IconInput({ icon: Icon, error, right, ...p }) {
  return (
    <div className="relative">
      <Icon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input {...p} className={cx('input !py-2.5 !pl-9', right && '!pr-10', error && 'invalid')} />
      {right}
    </div>
  )
}

export default function AuthPage() {
  const t = useT()
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState({})
  const [serverErr, setServerErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const reg = mode === 'register'
  const st = strength(f.password)
  const guide = reg
    ? t('Welcome to VoltWise. To create an account, type your full name, your email, and a password with at least eight characters, letters and numbers. Type the password again to confirm, then press Create account.')
    : t('Welcome to VoltWise. To log in, type your email and password, then press Log in.')

  const validate = () => {
    const e = {}
    if (reg && f.name.trim().length < 2) e.name = 'Enter your full name'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Enter a valid email address'
    if (reg) {
      if (f.password.length < 8) e.password = 'Use at least 8 characters'
      else if (!/\d/.test(f.password) || !/[A-Za-z]/.test(f.password)) e.password = 'Include letters and numbers'
      if (f.confirm !== f.password) e.confirm = 'Passwords do not match'
    } else if (!f.password) e.password = 'Enter your password'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    setServerErr('')
    const e = validate(); setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await (reg ? register(f) : login(f))
    } catch (err) { setServerErr(err.message); setBusy(false) }
  }

  return (
    <div className="auth-enter flex min-h-full bg-white">
      {/* brand panel */}
      <div className="auth-brand relative hidden w-[46%] overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <span className="orb orb-1" /><span className="orb orb-2" /><span className="orb orb-3" />
        <div className="absolute inset-0 z-0"><Suspense fallback={null}><AuthScene3D /></Suspense></div>
        <div className="pointer-events-none relative z-10 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-volt text-brand-900"><Zap size={22} fill="currentColor" /></span>
          <span className="text-xl font-bold tracking-tight">VoltWise</span>
        </div>
        <div className="pointer-events-none relative z-10">
          <h2 className="max-w-md text-4xl font-bold leading-tight tracking-tight">{t('Know your electricity bill')} <span className="text-amber-volt">{t('before')}</span> {t('it surprises you.')}</h2>
          <p className="mt-3 max-w-md text-brand-100/80">{t('Analyse bills, spot unusual usage, predict next month and cut costs — all for your household.')}</p>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(([I, ft, d], i) => (
              <li key={ft} className="feature-in flex items-start gap-3" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10"><I size={18} /></span>
                <div><div className="font-semibold">{t(ft)}</div><div className="text-sm text-brand-100/75">{t(d)}</div></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="pointer-events-none relative z-10 flex items-end gap-6">
          <div className="flex h-16 items-end gap-1.5" aria-hidden>
            {[40, 62, 90, 74, 52, 60, 48, 70].map((h, i) => <span key={i} className="mini-bar w-3 rounded-t bg-white/35" style={{ height: `${h}%`, animationDelay: `${0.8 + i * 0.08}s` }} />)}
          </div>
        </div>
      </div>

      {/* form panel */}
      <div className="flex flex-1 items-center justify-center overflow-y-auto bg-canvas px-5 py-10">
        <div className="auth-card w-full max-w-[420px]">
          <div className="mb-4 flex flex-wrap items-center justify-end gap-2"><ListenButton text={guide} /><LanguageSwitcher /></div>
          <div className="mb-6 flex items-center gap-2 lg:hidden"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"><Zap size={19} fill="currentColor" /></span><span className="text-lg font-bold">VoltWise</span></div>
          <h1 className="text-[26px] font-bold tracking-tight">{reg ? t('Create your account') : t('Welcome back')}</h1>
          <p className="mt-1 text-sm text-muted">{reg ? t('Start tracking your household electricity in minutes.') : t('Log in to your energy dashboard.')}</p>

          <div className="mt-6 grid grid-cols-2 rounded-xl bg-[#e4ecea] p-1">
            {[['login', t('Log in')], ['register', t('Register')]].map(([id, l]) => (
              <button key={id} type="button" onClick={() => { setMode(id); setErrors({}); setServerErr('') }} className={cx('rounded-lg py-2 text-sm font-semibold transition-all', mode === id ? 'bg-white text-ink shadow' : 'text-muted hover:text-ink')}>{l}</button>
            ))}
          </div>

          <form onSubmit={submit} noValidate className="mt-5 space-y-3.5">
            {reg && <div><label className="label">{t('Full name')}</label><IconInput icon={User} value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" />{errors.name && <p className="err">{t(errors.name)}</p>}</div>}
            <div><label className="label">{t('Email')}</label><IconInput icon={Mail} type="email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" />{errors.email && <p className="err">{t(errors.email)}</p>}</div>
            <div>
              <label className="label">{t('Password')}</label>
              <IconInput icon={Lock} type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} error={errors.password} autoComplete={reg ? 'new-password' : 'current-password'} right={<button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label={show ? t('Hide password') : t('Show password')}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
              {errors.password && <p className="err">{t(errors.password)}</p>}
              {reg && f.password && <div className="mt-2 flex items-center gap-2"><div className="flex flex-1 gap-1">{[1, 2, 3, 4].map((i) => <span key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors', i <= st ? ['', 'bg-red-400', 'bg-amber-400', 'bg-emerald-400', 'bg-emerald-600'][st] : 'bg-[#dbe5e4]')} />)}</div><span className="text-[11px] text-muted">{t(['', 'Weak', 'Fair', 'Good', 'Strong'][st])}</span></div>}
            </div>
            {reg && <div><label className="label">{t('Confirm password')}</label><IconInput icon={ShieldCheck} type={show ? 'text' : 'password'} value={f.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />{errors.confirm && <p className="err">{t(errors.confirm)}</p>}</div>}
            {serverErr && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">{serverErr}</div>}
            <button disabled={busy} className="btn-shine flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-brand-700 disabled:opacity-60">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <>{reg ? t('Create account') : t('Log in')}<ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">{t('Your account and bills are stored in your private VoltWise database.')}</p>
        </div>
      </div>
    </div>
  )
}
