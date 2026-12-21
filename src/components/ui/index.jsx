import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTr } from '../../i18n'
import { SpeakText } from '../../i18n/Listen'
import { X, TrendingUp, TrendingDown, Minus, Inbox, Info, Box } from 'lucide-react'

const View3D = lazy(() => import('../charts/View3D'))

export const cx = (...a) => a.filter(Boolean).join(' ')

export function PageHeader({ title, subtitle, children }) {
  const t = useTr()
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-ink"><span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-brand-500 to-amber-volt" />{t(title)}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-muted">{t(subtitle)}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Card({ title: titleRaw, subtitle: subRaw, action, children, className = '', pad = true, chart = false, view3d }) {
  const t = useTr()
  const title = t(titleRaw), subtitle = t(subRaw)
  const tilt = useTilt(0.35)
  const [open, setOpen] = useState(false)
  const rv = useRef(null)
  useEffect(() => {
    const el = rv.current
    if (!el) return
    if (!('IntersectionObserver' in window)) { el.classList.remove('reveal-pending'); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.remove('reveal-pending'); el.classList.add('reveal-in'); io.disconnect() } }, { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const label = typeof title === 'string' ? title : 'Chart'
  const btn = view3d && (
    <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100" title={t('See this chart as an interactive 3D scene')}>
      <Box size={14} />{t('3D view')}
    </button>
  )
  return (
    <section ref={(el) => { rv.current = el; if (chart) tilt.ref.current = el }} className={cx('card reveal-pending', chart && 'chart-card chart-3d', className)} onMouseMove={chart ? tilt.move : undefined} onMouseLeave={chart ? tilt.leave : undefined}>
      {(title || action || btn) && (
        <header className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4">
          <div>
            {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">{action}{btn}</div>
        </header>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
      {open && createPortal(<Suspense fallback={null}><View3D spec={view3d} title={label} onClose={() => setOpen(false)} /></Suspense>, document.body)}
    </section>
  )
}

const BTN = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm',
  secondary: 'bg-white text-ink border border-[#cfdad9] hover:bg-[#f3f7f7]',
  danger: 'bg-white text-red-600 border border-red-200 hover:bg-red-50',
  ghost: 'text-muted hover:bg-[#eef3f2] hover:text-ink',
}
export function Button({ variant = 'primary', size = 'md', icon: Icon, children, className = '', ...p }) {
  const t = useTr()
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold shadow-sm transition-all active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm',
        BTN[variant], className,
      )}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {t(children)}
    </button>
  )
}

const BADGE = {
  gray: 'bg-[#eef3f2] text-[#3d4f4e]',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  blue: 'bg-blue-50 text-blue-700',
  teal: 'bg-brand-50 text-brand-700',
}
export function Badge({ tone = 'gray', children, className = '' }) {
  const t = useTr()
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold', BADGE[tone], className)}>{t(children)}</span>
}
export const SampleTag = () => <Badge tone="amber">Sample</Badge>
export const sevTone = (s) => ({ high: 'red', High: 'red', medium: 'amber', Medium: 'amber', low: 'blue', Low: 'blue' }[s] || 'gray')

export function StatCard({ label: labelRaw, value, sub: subRaw, icon: Icon, delta, invertDelta = false, accent = 'brand', onClick }) {
  const t = useTr()
  const label = t(labelRaw), sub = t(subRaw)
  const tilt = useTilt()
  const good = delta == null ? null : invertDelta ? delta >= 0 : delta <= 0
  const DIcon = delta == null ? null : Math.abs(delta) < 0.05 ? Minus : delta > 0 ? TrendingUp : TrendingDown
  return (
    <div ref={tilt.ref} className={cx('card stat relative overflow-hidden p-4', onClick && 'tilt-card cursor-pointer select-none hover:border-brand-500')} onClick={onClick}
      onMouseMove={onClick ? tilt.move : undefined} onMouseLeave={onClick ? tilt.leave : undefined}
      role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} aria-label={onClick ? `${label} – tap to understand` : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}>
      {onClick && <span className="tilt-glare pointer-events-none absolute inset-0" />}
      <div className="flex items-center justify-between" style={onClick ? { transform: 'translateZ(24px)' } : undefined}>
        <span className="text-xs font-medium text-muted">{label}</span>
        <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <SpeakText text={[label, typeof value === 'string' || typeof value === 'number' ? String(value) : '', sub].filter(Boolean).join('. ')} />
        {Icon && <span className={cx('flex h-8 w-8 items-center justify-center rounded-lg', accent === 'amber' ? 'bg-amber-50 text-amber-600' : accent === 'blue' ? 'bg-blue-50 text-blue-600' : 'bg-brand-50 text-brand-600')}><Icon size={16} /></span>}
        </span>
      </div>
      <div className="mt-2 text-[22px] font-bold leading-tight tracking-tight text-ink">{typeof value === 'string' || typeof value === 'number' ? <CountUp value={value} /> : value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        {DIcon && (
          <span className={cx('inline-flex items-center gap-0.5 font-semibold', Math.abs(delta) < 0.05 ? 'text-muted' : good ? 'text-emerald-600' : 'text-red-600')}>
            <DIcon size={13} />{Math.abs(delta).toFixed(1)}%
          </span>
        )}
        {sub && <span>{sub}</span>}
      </div>
      {onClick && <div className="explain-hint mt-2 flex items-center gap-1 text-[11px] font-semibold text-brand-600"><Info size={12} />{t('Tap to understand')}</div>}
    </div>
  )
}

export function EmptyState({ title, text, action, icon: Icon = Inbox }) {
  const t = useTr()
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#cfdad9] bg-white px-6 py-12 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600"><Icon size={22} /></span>
      <h3 className="text-base font-semibold">{t(title)}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-muted">{t(text)}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Notice({ tone = 'info', children, className = '' }) {
  const tr = useTr()
  const t = { info: 'border-blue-200 bg-blue-50 text-blue-900', warn: 'border-amber-200 bg-amber-50 text-amber-900', error: 'border-red-200 bg-red-50 text-red-900', ok: 'border-emerald-200 bg-emerald-50 text-emerald-900' }[tone]
  return (
    <div className={cx('flex gap-2 rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed', t, className)}>
      <Info size={16} className="mt-0.5 shrink-0" />
      <div>{tr(children)}</div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide }) {
  const t = useTr()
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[6vh]" onMouseDown={onClose}>
      <div className={cx('page-enter w-full rounded-2xl bg-white shadow-xl', wide ? 'max-w-3xl' : 'max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h3 className="text-base font-semibold">{t(title)}</h3>
          <button onClick={onClose} className="rounded-md p-1 text-muted hover:bg-[#eef3f2]" aria-label={t('Close')}><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, error, hint, children }) {
  const t = useTr()
  return (
    <div>
      {label && <label className="label">{t(label)}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-[11px] text-muted">{t(hint)}</p>}
      {error && <p className="mt-1 text-[11px] font-medium text-red-600">{t(error)}</p>}
    </div>
  )
}

export const Input = ({ error, className = '', ...p }) => <input {...p} className={cx('input', error && 'invalid', className)} />
export const Select = ({ error, className = '', children, ...p }) => <select {...p} className={cx('input', error && 'invalid', className)}>{children}</select>

export function Table({ head, children, className = '' }) {
  const t = useTr()
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className="w-full border-collapse">
        <thead><tr>{head.map((h, i) => <th key={i} className={cx('th', typeof h === 'object' && h.right && 'text-right')}>{t(typeof h === 'object' ? h.label : h)}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Tabs({ tabs, value, onChange }) {
  const t = useTr()
  return (
    <div className="inline-flex rounded-lg bg-[#e9f0ef] p-0.5">
      {tabs.map((tab) => (
        <button key={tab.id} onClick={() => onChange(tab.id)} className={cx('rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors', value === tab.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink')}>{t(tab.label)}</button>
      ))}
    </div>
  )
}

export function ProgressBar({ value, max = 100, tone = 'brand' }) {
  const p = Math.max(0, Math.min(100, (value / (max || 1)) * 100))
  const c = { brand: 'bg-brand-500', amber: 'bg-amber-400', red: 'bg-red-500' }[tone]
  return <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9f0ef]"><div className={cx('h-full rounded-full transition-all', c)} style={{ width: `${p}%` }} /></div>
}

/** Animates the first number found inside a string (e.g. "₹3,544", "334 kWh"). */
export function CountUp({ value, duration = 900 }) {
  const str = String(value)
  const m = str.match(/\d[\d,]*(\.\d+)?/)
  const target = m ? parseFloat(m[0].replace(/,/g, '')) : null
  const dec = m && m[1] ? m[1].length - 1 : 0
  const [cur, setCur] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    if (target == null) return
    const start = performance.now(), a = from.current
    let raf
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration)
      const e = 1 - (1 - p) ** 3
      setCur(a + (target - a) * e)
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  if (target == null) return str
  const shown = cur.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec })
  return <>{str.slice(0, m.index)}{shown}{str.slice(m.index + m[0].length)}</>
}



/** Mouse-follow 3D tilt for a card (updates CSS variables directly, no re-render). */
function useTilt(amp = 1) {
  const ref = useRef(null)
  return {
    ref,
    move(e) {
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
      el.style.setProperty('--ry', `${(x - 0.5) * 16 * amp}deg`)
      el.style.setProperty('--rx', `${(0.5 - y) * 14 * amp}deg`)
      el.style.setProperty('--gx', `${x * 100}%`)
      el.style.setProperty('--gy', `${y * 100}%`)
    },
    leave() {
      const el = ref.current
      if (!el) return
      el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg')
    },
  }
}
