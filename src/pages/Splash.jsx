import { useEffect, useState } from 'react'
import { Zap } from 'lucide-react'

/** Opening animation shown for ~2.6s when the app loads. */
export default function Splash({ onDone }) {
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setLeaving(true), 2500)
    const b = setTimeout(onDone, 3050)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [onDone])

  return (
    <div className={`splash fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-brand-900 text-white ${leaving ? 'splash-out' : ''}`}>
      <div className="splash-glow" />
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="splash-ring" />
        <span className="splash-ring splash-ring-2" />
        <span className="splash-logo flex h-20 w-20 items-center justify-center rounded-2xl bg-amber-volt text-brand-900 shadow-2xl"><Zap size={42} fill="currentColor" /></span>
      </div>
      <h1 className="mt-6 flex text-4xl font-bold tracking-tight">
        {'VoltWise'.split('').map((c, i) => <span key={i} className="splash-letter" style={{ animationDelay: `${0.5 + i * 0.07}s` }}>{c}</span>)}
      </h1>
      <p className="splash-tag mt-2 text-sm tracking-[0.25em] text-brand-200/90 uppercase">Understand · Predict · Save</p>
      <div className="mt-10 h-1 w-48 overflow-hidden rounded-full bg-white/15"><div className="splash-bar h-full rounded-full bg-amber-volt" /></div>
    </div>
  )
}
