import { Suspense, lazy } from 'react'
import { Panel } from '../explain/Primitives'
import { mean, num } from '../../utils/format'

const Scene3D = lazy(() => import('../explain/Scenes'))

/** Full 3D version of any chart: a spec describes bars or a pie; the user can rotate it with the mouse. */
export default function View3D({ spec, title, onClose }) {
  const bars = spec.type === 'bars' ? spec.bars : []
  const vals = bars.map((b) => b.value)
  const hi = bars.length ? bars[vals.indexOf(Math.max(...vals))] : null
  const lo = bars.length ? bars[vals.indexOf(Math.min(...vals))] : null
  const avg = spec.avg ?? (vals.length ? mean(vals) : 0)
  const last = bars[bars.length - 1], prev = bars[bars.length - 2]
  const unit = spec.unit || ''
  const f = (v) => `${spec.unit === '₹' ? '₹' : ''}${num(v)}${spec.unit && spec.unit !== '₹' ? ` ${spec.unit}` : ''}`
  const total = spec.type === 'pie' ? spec.parts.reduce((s, p) => s + p.value, 0) : 0

  return (
    <Panel
      onClose={onClose}
      title={`${title} · 3D view`}
      subtitle="Move your mouse over the scene to rotate it"
      caption="Towers grow to show the values — taller means more"
      scene={<Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-white/70">Loading 3D…</div>}><Scene3D kind={spec.type} spec={spec} d={null} /></Suspense>}
    >
      {spec.type === 'bars' ? (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['Highest', hi, '#eb6834'], ['Average', null, '#2a78d6'], ['Lowest', lo, '#1baf7a']].map(([k, b, c]) => (
              <div key={k} className="pop-in rounded-xl border border-line p-3"><div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{k}</div>
                <div className="mt-1 text-lg font-bold tabular-nums" style={{ color: c }}>{f(k === 'Average' ? avg : b.value)}</div>{b && <div className="text-xs text-muted">{b.label}</div>}</div>
            ))}
          </div>
          {last && prev && <div className="step-in rounded-xl bg-brand-50 p-3 text-sm" style={{ animationDelay: '.3s' }}>Latest ({last.label}) is <b>{f(last.value)}</b>, which is <b className={last.value > prev.value ? 'text-red-600' : 'text-emerald-600'}>{Math.abs(((last.value - prev.value) / (prev.value || 1)) * 100).toFixed(1)}% {last.value > prev.value ? 'higher' : 'lower'}</b> than {prev.label}.</div>}
          <ul className="space-y-1.5">{bars.map((b, i) => (
            <li key={b.label + i} className="flex items-center gap-2 text-xs"><span className="w-14 text-muted">{b.label}</span>
              <div className="h-3 flex-1 overflow-hidden rounded bg-[#e9f0ef]"><div className="grow-right h-full rounded" style={{ width: `${(b.value / Math.max(...vals)) * 100}%`, background: b.color, animationDelay: `${0.2 + i * 0.07}s` }} /></div>
              <span className="w-20 text-right font-semibold tabular-nums">{b.valueText}</span></li>))}</ul>
          <p className="text-[11px] text-muted">{unit ? `Values in ${unit}. ` : ''}The scene and this list use exactly the same data as the 2D chart.</p>
        </>
      ) : (
        <ul className="space-y-2">{spec.parts.map((p, i) => (
          <li key={p.label} className="step-in flex items-center gap-2 text-sm" style={{ animationDelay: `${0.15 + i * 0.12}s` }}><span className="h-3 w-3 rounded-full" style={{ background: p.color }} /><span className="flex-1">{p.label}</span><b className="tabular-nums">{spec.fmt ? spec.fmt(p.value) : num(p.value, 1)}</b><span className="w-12 text-right text-xs text-muted">{((p.value / total) * 100).toFixed(0)}%</span></li>))}</ul>
      )}
    </Panel>
  )
}
