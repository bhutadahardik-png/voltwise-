import { useEffect, useMemo, useState } from 'react'
import { Lightbulb, X } from 'lucide-react'
import { Select, cx } from '../ui'
import { inr, num } from '../../utils/format'
import { useT, useTr } from '../../i18n'
import { SpeakText } from '../../i18n/Listen'

/** Centered 3D panel: a live 3D scene on one side, the step-by-step explanation on the other. */
export function Panel({ onClose, title, subtitle, scene, caption, children }) {
  const t = useT()
  const [closing, setClosing] = useState(false)
  const close = () => { setClosing(true); setTimeout(onClose, 300) }
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title} style={{ perspective: '1600px' }}>
      <div className={cx('absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(8,58,55,.82),rgba(3,20,19,.92))] backdrop-blur-sm', closing ? 'backdrop-out' : 'backdrop-in')} onClick={close} />
      <div className={cx('relative flex h-[min(88vh,780px)] w-full max-w-[1120px] flex-col overflow-hidden rounded-3xl bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,.6)]', closing ? 'panel-out' : 'panel-in')}>
        <header className="flex items-start justify-between gap-3 border-b border-line bg-gradient-to-r from-brand-50 to-white px-6 py-3.5">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-600"><Lightbulb size={13} />{t('Explained simply · 3D')}</div>
            <h2 className="mt-0.5 flex items-center gap-2 text-xl font-bold tracking-tight">{title}<SpeakText text={() => document.getElementById('explain-body')?.innerText || ''} /></h2>
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          <button onClick={close} aria-label={t('Close explanation')} className="rounded-lg p-1.5 text-muted hover:bg-[#eef3f2]"><X size={20} /></button>
        </header>
        <div className="grid min-h-0 flex-1 grid-rows-[260px_1fr] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
          <div className="scene-bg relative min-h-0">
            <div className="absolute inset-0">{scene}</div>
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/35 px-3 py-1 text-[11px] text-white/85 backdrop-blur">{caption || t('Move your mouse over the scene to tilt it')}</div>
          </div>
          <div id="explain-body" className="min-h-0 space-y-6 overflow-y-auto px-6 py-5">{children}</div>
        </div>
      </div>
    </div>
  )
}

/** A numbered step that fades in one after another. */
export function Step({ n, title, i = 0, children }) {
  const t = useTr()
  return (
    <section className="step-in flex gap-3.5" style={{ animationDelay: `${0.15 + i * 0.28}s` }}>
      <div className="flex flex-col items-center">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{n}</span>
        <span className="mt-1 w-px flex-1 bg-brand-200/70" />
      </div>
      <div className="min-w-0 flex-1 pb-1">
        <h3 className="text-[15px] font-semibold leading-snug">{t(title)}</h3>
        <div className="mt-1.5 space-y-3 text-[13.5px] leading-relaxed text-[#2c3e3d]">{children}</div>
      </div>
    </section>
  )
}

export function Callout({ tone = 'teal', icon, children }) {
  return (
  <div className={cx('rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed', tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-900' : tone === 'blue' ? 'border-blue-200 bg-blue-50 text-blue-900' : 'border-brand-200 bg-brand-50 text-brand-900')}>
    {icon && <span className="mr-1.5">{icon}</span>}{children}
  </div>
  )
}

/** Calculation shown piece by piece: items alternate between values and operators. */
export function Equation({ items }) {
  const t = useTr()
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-xl bg-[#f3f7f7] p-3">
      {items.map((it, i) => it.op ? (
        <span key={i} className="pop-in text-lg font-bold text-brand-600" style={{ animationDelay: `${0.2 + i * 0.22}s` }}>{it.op}</span>
      ) : (
        <div key={i} className={cx('pop-in rounded-lg px-3 py-1.5 text-center', it.final ? 'bg-brand-600 text-white' : 'border border-line bg-white')} style={{ animationDelay: `${0.2 + i * 0.22}s` }}>
          <div className="text-base font-bold tabular-nums">{it.v}</div>
          <div className={cx('text-[10.5px]', it.final ? 'text-brand-100' : 'text-muted')}>{t(it.l)}</div>
        </div>
      ))}
    </div>
  )
}

/** Rolling-digit meter, like the one on your wall. */
export function Odometer({ value, label }) {
  const t = useTr()
  const digits = String(Math.round(value)).padStart(6, '0').split('').map(Number)
  const [on, setOn] = useState(false)
  useEffect(() => { const t = setTimeout(() => setOn(true), 250); return () => clearTimeout(t) }, [])
  return (
    <div>
      <div className="inline-flex gap-1 rounded-xl bg-[#1d2b2a] p-2.5 shadow-inner">
        {digits.map((d, i) => (
          <div key={i} className="h-10 w-7 overflow-hidden rounded bg-white text-center text-2xl font-bold leading-10 text-ink">
            <div style={{ transform: `translateY(${on ? -d * 40 : 0}px)`, transition: `transform ${1 + i * 0.18}s cubic-bezier(.2,.8,.2,1)` }}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <div key={n} className="h-10">{n}</div>)}
            </div>
          </div>
        ))}
      </div>
      {label && <div className="mt-1 text-[11px] text-muted">{t(label)}</div>}
    </div>
  )
}

/** Horizontal bar that grows, split into labelled parts. */
export function StackBar({ parts }) {
  const t = useTr()
  const total = parts.reduce((s, p) => s + p.value, 0) || 1
  const [on, setOn] = useState(false)
  useEffect(() => { const t = setTimeout(() => setOn(true), 300); return () => clearTimeout(t) }, [])
  return (
    <div>
      <div className="flex h-5 w-full gap-0.5 overflow-hidden rounded-full bg-[#e9f0ef]">
        {parts.map((p) => (
          <div key={p.label} title={`${p.label}: ${inr(p.value, 2)}`} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: on ? `${(p.value / total) * 100}%` : '0%', background: p.color, transition: 'width 1.2s cubic-bezier(.2,.8,.2,1)' }} />
        ))}
      </div>
      <ul className="mt-3 space-y-2">
        {parts.map((p) => (
          <li key={p.label} className="flex items-start gap-2.5 text-[13px]">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><b>{t(p.label)}</b><span className="tabular-nums">{inr(p.value, 2)} <span className="text-muted">({((p.value / total) * 100).toFixed(0)}%)</span></span></div>
              {p.text && <div className="text-xs text-muted">{t(p.text)}</div>}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Glow({ watts }) {
  const power = Math.min(1, Math.sqrt(watts / 2000))
  return <Lightbulb size={44} className="bulb-glow shrink-0 text-amber-500" style={{ filter: `drop-shadow(0 0 ${6 + power * 22}px rgba(245,165,36,${0.35 + power * 0.55}))` }} fill="rgba(251,191,36,.35)" />
}

const PRESETS = [
  ['LED bulb', 9], ['Ceiling fan', 70], ['Laptop', 60], ['TV', 100], ['Refrigerator', 150], ['Washing machine', 500], ['Microwave', 1200], ['Air conditioner', 1500], ['Water heater', 2000],
]

/** Interactive watt → unit → rupee calculator. */
export function WattDemo({ appliances = [], rate, onChange }) {
  const t = useT()
  const options = useMemo(() => [...appliances.slice(0, 6).map((a) => [a.name, a.watts * (a.quantity || 1)]), ...PRESETS], [appliances])
  const [idx, setIdx] = useState(0)
  const [hours, setHours] = useState(3)
  const [name, watts] = options[idx] || options[0]
  const kwh = (watts * hours) / 1000
  const cost = kwh * rate
  useEffect(() => { onChange?.({ watts, hours, kwh }) }, [watts, hours, kwh]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-4">
      <div className="flex items-center gap-3">
        <Glow watts={watts} />
        <div className="min-w-0 flex-1"><label className="label">{t('Pick a device')}</label>
          <Select value={idx} onChange={(e) => setIdx(+e.target.value)}>{options.map(([n, w], i) => <option key={n + i} value={i}>{t(n)} — {num(w)} W</option>)}</Select></div>
      </div>
      <div className="mt-3"><div className="flex justify-between text-xs"><span className="font-semibold">{t('Runs for')}</span><b className="tabular-nums text-brand-700">{t('{n} hours a day', { n: hours })}</b></div>
        <input type="range" min="0.5" max="24" step="0.5" value={hours} onChange={(e) => setHours(+e.target.value)} className="mt-1 w-full accent-teal-700" aria-label={t('Hours per day')} /></div>
      <div className="mt-3 rounded-xl bg-white p-3 text-center text-sm shadow-sm">
        <span className="font-mono">{num(watts)} W × {hours} h ÷ 1000 =</span>
        <div key={kwh} className="pop-in mt-1 text-2xl font-bold tabular-nums text-brand-700">{num(kwh, 2)} {t('units')} <span className="text-sm font-medium text-muted">{t('(kWh) a day')}</span></div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#e9f0ef]"><div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, kwh * 100)}%`, transition: 'width .5s ease' }} /></div>
        <div className="mt-0.5 text-[10.5px] text-muted">{t('The bar fills up to 1 unit')}</div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
        <div className="rounded-lg bg-white p-2 shadow-sm"><div className="text-base font-bold tabular-nums">{inr(cost * 30)}</div><div className="text-muted">{t('per month ({n} units)', { n: num(kwh * 30, 1) })}</div></div>
        <div className="rounded-lg bg-white p-2 shadow-sm"><div className="text-base font-bold tabular-nums">{inr(cost)}</div><div className="text-muted">{t('per day at {rate}/unit', { rate: inr(rate, 2) })}</div></div>
      </div>
    </div>
  )
}
