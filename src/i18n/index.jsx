import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { HI } from './hi'
import { MR } from './mr'

export const LANGS = [
  { code: 'en', label: 'English', native: 'English', short: 'EN' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', short: 'हि' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', short: 'मरा' },
]
const DICT = { hi: HI, mr: MR }
const KEY = 'voltwise.lang'

function initial() {
  try {
    const s = localStorage.getItem(KEY)
    if (LANGS.some((l) => l.code === s)) return s
  } catch { /* ignore */ }
  return 'en'
}

// Translate an English source string. Unknown strings fall back to English.
// Supports {name} placeholders:  t('Imported {n} bills.', { n: 3 })
export function translate(lang, s, vars) {
  if (typeof s !== 'string') return s
  let out = (lang !== 'en' && DICT[lang]?.[s]) || s
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`))
  return out
}

const Ctx = createContext({ lang: 'en', setLang: () => {}, t: (s, v) => translate('en', s, v) })

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(initial)
  const setLang = useCallback((l) => {
    setLangState(l)
    try { localStorage.setItem(KEY, l) } catch { /* ignore */ }
  }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const value = useMemo(() => ({ lang, setLang, t: (s, v) => translate(lang, s, v) }), [lang, setLang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useLang = () => useContext(Ctx)
export const useT = () => useContext(Ctx).t

// Translate a template and turn **bold** markers into <b> elements.
export function renderRich(text) {
  if (typeof text !== 'string') return text
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))
}
export function useRich() {
  const t = useT()
  return useCallback((s, v) => renderRich(t(s, v)), [t])
}

// Translate only when the value is a plain string (leaves JSX untouched).
export function useTr() {
  const t = useT()
  return useCallback((v) => (typeof v === 'string' ? t(v) : v), [t])
}

export function LanguageSwitcher({ compact = false, className = '' }) {
  const { lang, setLang } = useLang()
  return (
    <div role="group" aria-label="Language / भाषा / भाषा" className={`inline-flex rounded-lg border border-line bg-white p-0.5 ${className}`}>
      {LANGS.map((l) => (
        <button key={l.code} type="button" onClick={() => setLang(l.code)} aria-pressed={lang === l.code} title={l.label}
          className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${lang === l.code ? 'bg-brand-600 text-white shadow-sm' : 'text-muted hover:text-ink'}`}>
          {compact ? l.short : l.native}
        </button>
      ))}
    </div>
  )
}
